const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { datosDe } = require("./catalogo");
const {
  COLUMNA_ID,
  idValido,
  etiquetasDeItems,
  unirConflictos,
  armarReserva,
  mensajeConflicto,
  detallesConflicto,
} = require("../dominio/bandeja");
const { avisar } = require("../correos/avisar");
const {
  aprobadaEstudiante,
  aprobadaAdmin,
  rechazadaEstudiante,
} = require("../correos/plantillas");

// Bandeja del admin: /api/admin/reservas (Spec 10; HU-4.1, HU-4.3).
//   GET  /?estado=pendiente   pendientes por inicio, con sus choques (S35)
//   POST /:id/aprobar         cambiar_estado_reserva → aprobada  (S27)
//   POST /:id/rechazar        cambiar_estado_reserva → rechazada (sin motivo, RN-21)
// La reserva se aprueba o se rechaza completa (RN-20). La revisión de choques
// al aprobar es atómica en la base de datos (cambiar_estado_reserva, Spec 07).

const MENSAJES = {
  estado: "Ese estado no está en la bandeja.",
  noExiste: "No encontramos esa reserva.",
  yaNoPendiente: "Esta solicitud ya no está pendiente.",
};

const COLUMNAS_RESERVA = "id, estudiante_id, estado, inicio, fin, nota";
const COLUMNAS_ITEM =
  "id, reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad";
// Solo lo que muestra la bandeja: nunca bloqueos ni el aviso de privacidad.
const COLUMNAS_ESTUDIANTE = "id, nombre, correo, semestre";

const sinRepetir = (valores) => [...new Set(valores.filter((v) => v != null))];

// Filas de `tabla` con esos ids, o [] sin consultar si no hay ids.
async function porIds(supabase, tabla, columnas, ids, que) {
  if (ids.length === 0) return [];
  return datosDe(
    await supabase.from(tabla).select(columnas).in("id", ids),
    que,
  );
}

// Nombres del catálogo para las etiquetas de los ítems. Las unidades salen de
// v_unidades_estudiante (sin dañadas ni extraviadas: Pendientes de la spec).
async function leerNombres(supabase, items) {
  const ids = (tipo) =>
    sinRepetir(
      items.filter((i) => i.tipo === tipo).map((i) => i[COLUMNA_ID[tipo]]),
    );
  const [unidades, kits, espacios] = await Promise.all([
    porIds(
      supabase,
      "v_unidades_estudiante",
      "id, product_id, unit_number",
      ids("unidad"),
      "las unidades",
    ),
    porIds(supabase, "kits", "id, name", ids("kit"), "los kits"),
    porIds(supabase, "spaces", "id, name", ids("espacio"), "los espacios"),
  ]);
  const productos = await porIds(
    supabase,
    "products",
    "id, name",
    sinRepetir([...ids("cantidad"), ...unidades.map((u) => u.product_id)]),
    "los productos",
  );
  return { productos, unidades, kits, espacios };
}

// Reservas (filas de `reservas`) completas: estudiante, ítems con su etiqueta
// y, si `conChoques`, los choques de cada una con conflictos_reserva.
async function completar(supabase, filas, { ahora, conChoques }) {
  if (filas.length === 0) return [];
  const [items, estudiantes] = await Promise.all([
    supabase
      .from("reserva_items")
      .select(COLUMNAS_ITEM)
      .in(
        "reserva_id",
        filas.map((f) => f.id),
      )
      .order("id")
      .then((r) => datosDe(r, "los ítems de las reservas")),
    porIds(
      supabase,
      "perfiles",
      COLUMNAS_ESTUDIANTE,
      sinRepetir(filas.map((f) => f.estudiante_id)),
      "los estudiantes",
    ),
  ]);
  const [nombres, choques] = await Promise.all([
    leerNombres(supabase, items),
    Promise.all(
      filas.map(async (f) =>
        conChoques
          ? datosDe(
              await supabase.rpc("conflictos_reserva", { p_reserva_id: f.id }),
              "los choques de la reserva",
            )
          : [],
      ),
    ),
  ]);
  const estudiantePorId = new Map(estudiantes.map((e) => [e.id, e]));

  return filas.map((fila, i) => {
    const suyos = items.filter((it) => it.reserva_id === fila.id);
    const etiquetas = etiquetasDeItems(suyos, nombres);
    const e = estudiantePorId.get(fila.estudiante_id);
    return {
      reserva: armarReserva({
        fila,
        estudiante: e && {
          nombre: e.nombre,
          correo: e.correo,
          semestre: e.semestre,
        },
        items: suyos,
        etiquetas,
        conflictos: choques[i],
        ahora,
      }),
      items: suyos,
      etiquetas,
    };
  });
}

async function leerReserva(supabase, id, ahora) {
  const fila = datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("id", id)
      .maybeSingle(),
    "la reserva",
  );
  if (!fila) return null;
  const [completa] = await completar(supabase, [fila], {
    ahora,
    conChoques: false,
  });
  return completa;
}

// POST /:id/aprobar y /:id/rechazar.
function cambiarEstado(nuevo) {
  return async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const id = idValido(req.params.id);
    if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);

    const resultado = datosDe(
      await supabase.rpc("cambiar_estado_reserva", {
        p_reserva_id: id,
        p_nuevo: nuevo,
        p_por: req.usuario.id,
      }),
      "el cambio de estado",
    );

    if (!resultado?.ok) {
      if (resultado?.motivo === "no_existe") {
        throw new ErrorApi(404, MENSAJES.noExiste);
      }
      if (resultado?.motivo === "conflicto") {
        const leida = await leerReserva(supabase, id, reloj());
        const conflictos = leida
          ? unirConflictos(resultado.conflictos, leida.items, leida.etiquetas)
          : [];
        if (conflictos.length === 0) {
          throw new Error("cambiar_estado_reserva: conflicto sin ítems");
        }
        throw new ErrorApi(
          409,
          mensajeConflicto(conflictos[0]),
          detallesConflicto(conflictos),
        );
      }
      if (resultado?.motivo === "transicion") {
        throw new ErrorApi(409, MENSAJES.yaNoPendiente);
      }
      throw new Error(
        `cambiar_estado_reserva respondió algo inesperado: ${resultado?.motivo}`,
      );
    }

    const leida = await leerReserva(supabase, id, reloj());
    if (!leida) throw new ErrorApi(404, MENSAJES.noExiste);
    res.json({ reserva: leida.reserva });

    // Correos en segundo plano, solo tras un `ok` (Spec 11; RN-36, RN-21).
    const { correosAdmin, correoSeguridad } = req.app.locals;
    const reserva = leida.reserva;
    const tipo = nuevo === "aprobada" ? "aprobación" : "rechazo";
    avisar(req.app.locals, tipo, () => {
      const alEstudiante = reserva.estudiante.correo;
      if (nuevo === "rechazada") {
        return [{ para: alEstudiante, ...rechazadaEstudiante({ reserva }) }];
      }
      const alAdmin = aprobadaAdmin({ reserva });
      return [
        { para: alEstudiante, ...aprobadaEstudiante({ reserva }) },
        { para: correosAdmin, ...alAdmin },
        { para: correoSeguridad, ...alAdmin },
      ];
    });
  };
}

function rutasAdminReservas() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);

  router.get("/", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    // La Spec 13 agrega `aprobada` y `retirada`.
    if (req.query.estado !== "pendiente") {
      throw new ErrorApi(400, MENSAJES.estado);
    }
    const filas = datosDe(
      await supabase
        .from("reservas")
        .select(COLUMNAS_RESERVA)
        .eq("estado", "pendiente")
        .order("inicio"),
      "las reservas pendientes",
    );
    const completas = await completar(supabase, filas, {
      ahora: reloj(),
      conChoques: true,
    });
    res.json({
      contadores: { pendientes: completas.length },
      reservas: completas.map((c) => c.reserva),
    });
  });

  router.post("/:id/aprobar", cambiarEstado("aprobada"));
  router.post("/:id/rechazar", cambiarEstado("rechazada"));

  return router;
}

// `leerNombres` también lo usa «Mis reservas» (Spec 12) para las etiquetas.
module.exports = { rutasAdminReservas, leerNombres };
