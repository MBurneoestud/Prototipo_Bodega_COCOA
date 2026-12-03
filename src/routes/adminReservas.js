const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { datosDe } = require("./catalogo");
const {
  COLUMNA_ID,
  primerNombre,
  idValido,
  etiquetasDeItems,
  unirConflictos,
  armarReserva,
  contarBandeja,
  canceladasVisibles,
  mensajeConflicto,
  detallesConflicto,
} = require("../dominio/bandeja");
const { avisar } = require("../correos/avisar");
const {
  aprobadaEstudiante,
  aprobadaAdmin,
  rechazadaEstudiante,
} = require("../correos/plantillas");

// Bandeja del admin: /api/admin/reservas (Spec 10; HU-4.1, HU-4.3. Spec 13; HU-4.4).
//   GET  /?estado=pendiente   pendientes por inicio, con sus choques (S35)
//   GET  /?estado=aprobada    aprobadas por inicio, sin choques (Spec 13)
//   GET  /?estado=retirada    retiradas por fin, con `atrasada` (Spec 13)
//   GET  /?estado=cancelada   aprobadas que el estudiante canceló, hasta su
//                             inicio, con `canceladaEn` (Spec 19, S58)
//   POST /:id/aprobar         cambiar_estado_reserva → aprobada  (S27)
//   POST /:id/rechazar        cambiar_estado_reserva → rechazada (sin motivo, RN-21)
//   POST /:id/retirada        cambiar_estado_reserva → retirada  (Spec 13)
//   POST /:id/devuelta        cambiar_estado_reserva → devuelta  (Spec 13)
//   POST /:id/no-retirada     cambiar_estado_reserva → no retirada (Spec 13)
// Las cuatro listas traen los mismos `contadores`, que no cuentan canceladas.
// La reserva se aprueba o se rechaza completa (RN-20). La revisión de choques al aprobar y las
// transiciones de RN-16 son atómicas en la base de datos (Spec 07). Nada marca
// una reserva como «no retirada» por su cuenta: solo el admin (RN-23).

const MENSAJES = {
  estado: "Ese estado no está en la bandeja.",
  noExiste: "No encontramos esa reserva.",
  yaNoPendiente: "Esta solicitud ya no está pendiente.",
};

// 409 de una transición que RN-16 no permite, por estado nuevo.
const MENSAJES_TRANSICION = {
  aprobada: MENSAJES.yaNoPendiente,
  rechazada: MENSAJES.yaNoPendiente,
  retirada: "Esta reserva no se puede marcar como retirada.",
  devuelta: "Esta reserva no se puede marcar como devuelta.",
  "no retirada": "Esta reserva no se puede marcar como no retirada.",
};

// Listas de la bandeja: orden de cada una y si se consultan sus choques. Las
// retiradas, la que vence antes primero, para que las atrasadas queden arriba.
const LISTAS = {
  pendiente: { orden: "inicio", conChoques: true },
  aprobada: { orden: "inicio", conChoques: false },
  retirada: { orden: "fin", conChoques: false },
};
// Los contadores (CA-4.1.1) solo miran estas tres; nunca las canceladas.
const ESTADOS_CONTADOS = Object.keys(LISTAS);

// Spec 19 (CA-4.9.2): 409 de marcar una reserva que el estudiante canceló.
const MENSAJES_CANCELADA = {
  retirada: (nombre) =>
    `${nombre} canceló esta reserva. Ya no se puede marcar como retirada.`,
  "no retirada": (nombre) =>
    `${nombre} canceló esta reserva. Ya no se puede marcar como no retirada.`,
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
// y, si `conChoques`, los choques de cada una con conflictos_reserva (si no,
// la reserva sale sin el campo `conflictos`).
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
          : undefined,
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

// «Ana canceló esta reserva…» (Spec 19), o null si no se puede leer la
// reserva o el nombre del estudiante: entonces queda el mensaje de la Spec 13.
async function mensajeCancelada(supabase, id, nuevo, ahora) {
  try {
    const leida = await leerReserva(supabase, id, ahora);
    const nombre = primerNombre(leida?.reserva.estudiante.nombre);
    return nombre ? MENSAJES_CANCELADA[nuevo](nombre) : null;
  } catch {
    return null;
  }
}

// GET /?estado=cancelada: las canceladas que todavía no empiezan y sus
// eventos; canceladasVisibles deja solo las que eran aprobadas (CA-4.9.4).
// El filtro `inicio > ahora` de la consulta solo reduce filas: la regla
// (S58) la aplica canceladasVisibles.
async function leerCanceladas(supabase, ahora) {
  const filas = datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("estado", "cancelada")
      .gt("inicio", ahora.toISOString())
      .order("inicio"),
    "las reservas canceladas",
  );
  if (filas.length === 0) return [];
  const eventos = datosDe(
    await supabase
      .from("reserva_eventos")
      .select("reserva_id, estado_anterior, estado_nuevo, hecho_en")
      .in(
        "reserva_id",
        filas.map((f) => f.id),
      )
      .eq("estado_nuevo", "cancelada"),
    "los eventos de las reservas canceladas",
  );
  const visibles = canceladasVisibles(filas, eventos, ahora);
  const completas = await completar(supabase, visibles, {
    ahora,
    conChoques: false,
  });
  return completas.map((c, i) => ({
    ...c.reserva,
    canceladaEn: visibles[i].canceladaEn,
  }));
}

// POST /:id/aprobar, /rechazar, /retirada, /devuelta y /no-retirada.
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
        const mensaje =
          resultado.estado === "cancelada" && nuevo in MENSAJES_CANCELADA
            ? await mensajeCancelada(supabase, id, nuevo, reloj())
            : null;
        throw new ErrorApi(409, mensaje ?? MENSAJES_TRANSICION[nuevo]);
      }
      throw new Error(
        `cambiar_estado_reserva respondió algo inesperado: ${resultado?.motivo}`,
      );
    }

    const leida = await leerReserva(supabase, id, reloj());
    if (!leida) throw new ErrorApi(404, MENSAJES.noExiste);
    res.json({ reserva: leida.reserva });

    // Retiro, devolución y no retiro no mandan correos (Spec 13).
    if (nuevo !== "aprobada" && nuevo !== "rechazada") return;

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
    const estado = req.query.estado;
    const lista =
      typeof estado === "string" && Object.hasOwn(LISTAS, estado)
        ? LISTAS[estado]
        : null;
    if (!lista && estado !== "cancelada") {
      throw new ErrorApi(400, MENSAJES.estado);
    }

    const ahora = reloj();
    const leerLista = async () => {
      if (!lista) return leerCanceladas(supabase, ahora);
      const filas = datosDe(
        await supabase
          .from("reservas")
          .select(COLUMNAS_RESERVA)
          .eq("estado", estado)
          .order(lista.orden),
        "las reservas de la bandeja",
      );
      const completas = await completar(supabase, filas, {
        ahora,
        conChoques: lista.conChoques,
      });
      return completas.map((c) => c.reserva);
    };
    const [reservas, paraContar] = await Promise.all([
      leerLista(),
      // Solo lo que hace falta para los contadores.
      supabase
        .from("reservas")
        .select("id, estado, inicio, fin")
        .in("estado", ESTADOS_CONTADOS)
        .then((r) => datosDe(r, "los contadores de la bandeja")),
    ]);
    res.json({ contadores: contarBandeja(paraContar, ahora), reservas });
  });

  router.post("/:id/aprobar", cambiarEstado("aprobada"));
  router.post("/:id/rechazar", cambiarEstado("rechazada"));
  router.post("/:id/retirada", cambiarEstado("retirada"));
  router.post("/:id/devuelta", cambiarEstado("devuelta"));
  router.post("/:id/no-retirada", cambiarEstado("no retirada"));

  return router;
}

// `leerNombres` también lo usa «Mis reservas» (Spec 12) para las etiquetas.
module.exports = { rutasAdminReservas, leerNombres };
