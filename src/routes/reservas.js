const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion } = require("../sesion");
const { validarSolicitud, revisarItems } = require("../dominio/solicitud");
const { leerCalendario, leerCatalogo, datosDe } = require("./catalogo");
const { avisar } = require("../correos/avisar");
const { nuevaSolicitud, canceladaAdmin } = require("../correos/plantillas");
const {
  limiteCancelacion,
  puedeCancelar,
  ordenarMisReservas,
  transicionValida,
} = require("../dominio/reservas");
const { idValido, etiquetasDeItems } = require("../dominio/bandeja");
const { leerNombres, leerReserva } = require("./adminReservas");

// «Mis reservas» y cancelar (Spec 12; HU-3.5, HU-3.6; RN-16, RN-22, S10).
//   GET  /api/reservas                solo las del estudiante de la sesión
//   POST /api/reservas/:id/cancelar   hasta 1 h antes del inicio
// La API usa la clave secreta, así que cada consulta filtra por
// `estudiante_id` (CA-3.5.2). Cancelar una aprobada avisa a seguridad y a los
// admins (Spec 37); una pendiente, a nadie.

// En el idioma de la petición (Spec 42).
const MENSAJES_MIAS = {
  es: {
    admin: "Solo los estudiantes tienen reservas.",
    noExiste: "No encontramos esa reserva.",
    estado: "Esta reserva ya no se puede cancelar.",
    limite:
      "Ya no puedes cancelar esta reserva desde el sistema. Habla con la bodega.",
  },
  en: {
    admin: "Only students have bookings.",
    noExiste: "We couldn’t find that booking.",
    estado: "This booking can no longer be cancelled.",
    limite:
      "You can no longer cancel this booking from the system. Talk to the equipment room.",
  },
};

const COLUMNAS_MIA = "id, estudiante_id, estado, inicio, fin, nota";
const COLUMNAS_ITEM_MIA =
  "id, reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad";

function soloEstudiante(req, _res, next) {
  if (req.usuario.rol !== "estudiante")
    throw new ErrorApi(403, MENSAJES_MIAS[req.idioma].admin);
  next();
}

// Filas de `reservas` en el formato de «Mis reservas», con sus ítems y etiquetas
// (Spec 42: los nombres en `idioma`).
async function completarMias(supabase, filas, ahora, idioma) {
  if (filas.length === 0) return [];
  const items = datosDe(
    await supabase
      .from("reserva_items")
      .select(COLUMNAS_ITEM_MIA)
      .in(
        "reserva_id",
        filas.map((f) => f.id),
      )
      .order("id"),
    "los ítems de las reservas",
  );
  const nombres = await leerNombres(supabase, items);
  return filas.map((fila) => {
    const suyos = items.filter((it) => it.reserva_id === fila.id);
    const etiquetas = etiquetasDeItems(suyos, nombres, { idioma });
    return {
      id: fila.id,
      estado: fila.estado,
      inicio: new Date(fila.inicio).toISOString(),
      fin: new Date(fila.fin).toISOString(),
      nota: fila.nota ?? null,
      items: suyos.map((item, i) => ({
        tipo: item.tipo,
        etiqueta: etiquetas[i],
        cantidad: item.cantidad,
      })),
      cancelable: puedeCancelar(fila, ahora),
      cancelarHasta: limiteCancelacion(fila.inicio).toISOString(),
    };
  });
}

// La reserva `id` si es del estudiante; si no, null (404, sin decir si existe).
async function leerMia(supabase, id, estudianteId) {
  return datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_MIA)
      .eq("id", id)
      .eq("estudiante_id", estudianteId)
      .maybeSingle(),
    "la reserva",
  );
}

// Solicitud de reserva del estudiante (Spec 09; HU-3.4, CA-2.4.3).
//   POST /api/reservas   { inicio, fin, nota, clave, items: [{ tipo, id, cantidad }] }
// Comprueba cada ítem con las mismas fuentes que el catálogo de la Spec 08 (S51)
// y la ocupación del rango con `ocupacion` (S5), y crea la reserva pendiente con
// `crear_reserva` (Spec 07), que también ataja el envío doble por la clave.

const MENSAJES = {
  es: {
    revisa: "Revisa tu reserva.",
    admin: "Solo los estudiantes envían solicitudes.",
  },
  en: {
    revisa: "Check your booking.",
    admin: "Only students send requests.",
  },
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

// La reserva que ese estudiante ya creó con esa clave (envío doble, CA-3.4.4).
async function buscarPorClave(supabase, estudianteId, clave, idioma) {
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
  const { etiquetasIdioma } = revisarItems({
    items,
    ...catalogo,
    ocupacion: [],
    idioma,
  });
  return aReserva(fila, items, etiquetasIdioma);
}

function rutasReservas() {
  const router = express.Router();

  router.get("/", requerirSesion, soloEstudiante, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const ahora = reloj();
    const filas = datosDe(
      await supabase
        .from("reservas")
        .select(COLUMNAS_MIA)
        .eq("estudiante_id", req.usuario.id),
      "tus reservas",
    );
    const reservas = await completarMias(supabase, filas, ahora, req.idioma);
    res.json({ reservas: ordenarMisReservas(reservas, ahora) });
  });

  router.post(
    "/:id/cancelar",
    requerirSesion,
    soloEstudiante,
    async (req, res) => {
      const { supabase, reloj } = req.app.locals;
      const id = idValido(req.params.id);
      if (id === null)
        throw new ErrorApi(404, MENSAJES_MIAS[req.idioma].noExiste);

      const fila = await leerMia(supabase, id, req.usuario.id);
      if (!fila) throw new ErrorApi(404, MENSAJES_MIAS[req.idioma].noExiste);
      if (!transicionValida(fila.estado, "cancelada")) {
        throw new ErrorApi(409, MENSAJES_MIAS[req.idioma].estado);
      }
      if (!puedeCancelar(fila, reloj())) {
        throw new ErrorApi(409, MENSAJES_MIAS[req.idioma].limite);
      }

      const resultado = datosDe(
        await supabase.rpc("cambiar_estado_reserva", {
          p_reserva_id: id,
          p_nuevo: "cancelada",
          p_por: req.usuario.id,
        }),
        "el cambio de estado",
      );
      if (!resultado?.ok) {
        if (resultado?.motivo === "no_existe") {
          throw new ErrorApi(404, MENSAJES_MIAS[req.idioma].noExiste);
        }
        // El admin la cambió entre la lectura y la cancelación.
        if (resultado?.motivo === "transicion") {
          throw new ErrorApi(409, MENSAJES_MIAS[req.idioma].estado);
        }
        throw new Error(
          `cambiar_estado_reserva respondió algo inesperado: ${resultado?.motivo}`,
        );
      }

      const [reserva] = await completarMias(
        supabase,
        [{ ...fila, estado: "cancelada" }],
        reloj(),
        req.idioma,
      );
      res.json({ reserva });

      // Spec 37 (CA-37.5, S39): seguridad y los admins se enteran de que una
      // aprobada se canceló, sin adjuntos. Una pendiente no avisa.
      if (fila.estado !== "aprobada") return;
      const { correosAdmin, correoSeguridad } = req.app.locals;
      avisar(req.app.locals, "cancelación", async () => {
        const leida = await leerReserva(supabase, id, reloj());
        if (!leida) return [];
        const r = leida.reserva;
        const comun = {
          reservaId: r.id,
          estudianteNombre: r.estudiante?.nombre ?? null,
          ...canceladaAdmin({ reserva: r }),
        };
        return [
          { para: correosAdmin, destino: "admins", ...comun },
          { para: correoSeguridad, destino: "seguridad", ...comun },
        ];
      });
    },
  );

  router.post("/", requerirSesion, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    // HU-4.5 (reservar para un profesor) sale del 2 dic.
    if (req.usuario.rol !== "estudiante")
      throw new ErrorApi(403, MENSAJES[req.idioma].admin);

    const calendario = await leerCalendario(supabase);
    const { detalles, datos } = validarSolicitud(req.body, {
      ahora: reloj(),
      ...calendario,
      idioma: req.idioma,
    });
    if (!datos) throw new ErrorApi(400, MENSAJES[req.idioma].revisa, detalles);

    const previa = await buscarPorClave(
      supabase,
      req.usuario.id,
      datos.clave,
      req.idioma,
    );
    if (previa) return res.status(200).json({ reserva: previa });

    const [catalogo, ocupacion] = await Promise.all([
      leerCatalogo(supabase),
      supabase.rpc("ocupacion", { p_inicio: datos.inicio, p_fin: datos.fin }),
    ]);
    const revision = revisarItems({
      items: datos.items,
      ...catalogo,
      ocupacion: datosDe(ocupacion, "la ocupación"),
      horario: calendario.horario,
      especiales: calendario.especiales,
      feriados: calendario.feriados,
      rango: { inicio: datos.inicio, fin: datos.fin },
      idioma: req.idioma,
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
    const fila = {
      id,
      estado: "pendiente",
      inicio: datos.inicio,
      fin: datos.fin,
      nota: datos.nota,
    };
    // El estudiante la ve en su idioma; el correo a los admins, en español.
    const reserva = aReserva(fila, datos.items, revision.etiquetas);
    res.status(201).json({
      reserva: aReserva(fila, datos.items, revision.etiquetasIdioma),
    });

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
          // Spec 27: para guardarlo en la cola si falla.
          destino: "admins",
          reservaId: reserva.id,
          estudianteNombre: estudiante?.nombre ?? null,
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

module.exports = { rutasReservas, MENSAJES, MENSAJES_MIAS };
