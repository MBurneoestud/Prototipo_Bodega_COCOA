const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion } = require("../sesion");
const { validarSolicitud, revisarItems } = require("../dominio/solicitud");
const { leerCalendario, datosDe, COLUMNAS } = require("./catalogo");
const { avisar } = require("../correos/avisar");
const { nuevaSolicitud } = require("../correos/plantillas");

// Solicitud de reserva del estudiante (Spec 09; HU-3.4, CA-2.4.3).
//   POST /api/reservas   { inicio, fin, nota, clave, items: [{ tipo, id, cantidad }] }
// Comprueba cada ítem con las mismas fuentes que el catálogo de la Spec 08 (S51)
// y la ocupación del rango con `ocupacion` (S5), y crea la reserva pendiente con
// `crear_reserva` (Spec 07), que también ataja el envío doble por la clave.

const MENSAJES = {
  revisa: "Revisa tu reserva.",
  admin: "Solo los estudiantes envían solicitudes.",
};

const COLUMNAS_RESERVA = "id, estado, inicio, fin, nota";
const COLUMNAS_ITEM = "tipo, asset_id, product_id, kit_id, space_id, cantidad";

// Etiqueta de respaldo si el ítem ya no está en el catálogo del estudiante.
const RESPALDO = {
  unidad: "Unidad",
  cantidad: "Ítem por cantidad",
  kit: "Kit",
  espacio: "Espacio",
};

const COLUMNA_ID = {
  unidad: "asset_id",
  cantidad: "product_id",
  kit: "kit_id",
  espacio: "space_id",
};

// Reserva en el formato de la API.
function aReserva(fila, items, etiquetas) {
  return {
    id: fila.id,
    estado: fila.estado,
    inicio: new Date(fila.inicio).toISOString(),
    fin: new Date(fila.fin).toISOString(),
    nota: fila.nota ?? null,
    items: items.map((item, i) => ({
      tipo: item.tipo,
      etiqueta: etiquetas[i] ?? RESPALDO[item.tipo],
      cantidad: item.cantidad,
    })),
  };
}

async function leerCatalogo(supabase) {
  const [productos, unidades, kits, espacios] = await Promise.all([
    supabase.from("v_catalogo_estudiante").select(COLUMNAS.productos),
    supabase.from("v_unidades_estudiante").select(COLUMNAS.unidades),
    supabase.from("v_kits").select(COLUMNAS.kits),
    supabase.from("spaces").select(COLUMNAS.espacios),
  ]);
  return {
    productos: datosDe(productos, "el catálogo"),
    unidades: datosDe(unidades, "las unidades"),
    kits: datosDe(kits, "los kits"),
    espacios: datosDe(espacios, "los espacios"),
  };
}

// La reserva que ese estudiante ya creó con esa clave (envío doble, CA-3.4.4).
async function buscarPorClave(supabase, estudianteId, clave) {
  const fila = datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("estudiante_id", estudianteId)
      .eq("clave_envio", clave)
      .maybeSingle(),
    "la reserva",
  );
  if (!fila) return null;
  const items = datosDe(
    await supabase
      .from("reserva_items")
      .select(COLUMNAS_ITEM)
      .eq("reserva_id", fila.id)
      .order("id"),
    "los ítems de la reserva",
  ).map((it) => ({
    tipo: it.tipo,
    id: it[COLUMNA_ID[it.tipo]],
    cantidad: it.cantidad,
  }));
  const catalogo = await leerCatalogo(supabase);
  const { etiquetas } = revisarItems({ items, ...catalogo, ocupacion: [] });
  return aReserva(fila, items, etiquetas);
}

function rutasReservas() {
  const router = express.Router();

  router.post("/", requerirSesion, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    // HU-4.5 (reservar para un profesor) sale del 2 dic.
    if (req.usuario.rol !== "estudiante")
      throw new ErrorApi(403, MENSAJES.admin);

    const { feriados, finSemestre } = await leerCalendario(supabase);
    const { detalles, datos } = validarSolicitud(req.body, {
      ahora: reloj(),
      feriados,
      finSemestre,
    });
    if (!datos) throw new ErrorApi(400, MENSAJES.revisa, detalles);

    const previa = await buscarPorClave(supabase, req.usuario.id, datos.clave);
    if (previa) return res.status(200).json({ reserva: previa });

    const [catalogo, ocupacion] = await Promise.all([
      leerCatalogo(supabase),
      supabase.rpc("ocupacion", { p_inicio: datos.inicio, p_fin: datos.fin }),
    ]);
    const revision = revisarItems({
      items: datos.items,
      ...catalogo,
      ocupacion: datosDe(ocupacion, "la ocupación"),
    });

    const invalidos = Object.values(revision.invalidos);
    if (invalidos.length > 0) {
      throw new ErrorApi(400, invalidos[0], revision.invalidos);
    }
    const conflictos = Object.values(revision.conflictos);
    if (conflictos.length > 0) {
      throw new ErrorApi(409, conflictos[0], revision.conflictos);
    }

    const id = datosDe(
      await supabase.rpc("crear_reserva", {
        p_estudiante: req.usuario.id,
        p_inicio: datos.inicio,
        p_fin: datos.fin,
        p_nota: datos.nota,
        p_items: datos.items,
        p_clave: datos.clave,
      }),
      "la reserva nueva",
    );
    const reserva = aReserva(
      {
        id,
        estado: "pendiente",
        inicio: datos.inicio,
        fin: datos.fin,
        nota: datos.nota,
      },
      datos.items,
      revision.etiquetas,
    );
    res.status(201).json({ reserva });

    // Aviso a los admins (RN-35, CA-5.1.1), en segundo plano: si falla, la
    // reserva ya está creada (CA-5.1.2). Con una clave repetida no se llega aquí.
    const { urlCliente, correosAdmin } = req.app.locals;
    avisar(req.app.locals, "nueva solicitud", async () => {
      const estudiante = datosDe(
        await supabase
          .from("perfiles")
          .select("nombre, correo, semestre")
          .eq("id", req.usuario.id)
          .maybeSingle(),
        "el perfil del estudiante",
      );
      return [
        {
          para: correosAdmin,
          ...nuevaSolicitud({
            reserva: { ...reserva, estudiante: estudiante ?? {} },
            urlCliente,
          }),
        },
      ];
    });
  });

  return router;
}

module.exports = { rutasReservas };
