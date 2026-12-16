// Tareas programadas (Spec 38; HU-5.4, RN-37, RN-38, S65).
//   POST /api/tareas/avisos  la llama pg_cron cada 5 min (migración 020)
// La API de Render duerme sin tráfico: esta llamada la despierta. Se protege
// con su propia clave (cabecera x-clave-tarea = CLAVE_TAREAS), no con sesión.
// Responde con los conteos sin esperar los correos, que salen con `avisar`.

const crypto = require("node:crypto");
const express = require("express");
const { ErrorApi } = require("../errores");
const { avisar, codigoDe } = require("../correos/avisar");
const { reintentarPendientes } = require("../correos/reintentar");
const {
  recordatorioEstudiante,
  retrasoEstudiante,
  resumenDiario,
} = require("../correos/plantillas");
const { leerReserva, completar } = require("./adminReservas");
const { datosDe } = require("./catalogo");
const {
  HORARIO_GENERAL,
  tocaResumen,
  RESUMEN_HASTA,
} = require("../dominio/horario");
const { hoyEnEcuador } = require("../dominio/cuentas");
const { estaAtrasada, etiquetaUnidad } = require("../dominio/bandeja");

const MENSAJE_CLAVE = "Falta la clave de la tarea.";

// Compara en tiempo constante. Sin clave configurada, nada pasa.
function claveValida(recibida, esperada) {
  if (typeof esperada !== "string" || esperada === "") return false;
  if (typeof recibida !== "string") return false;
  // El hash iguala los largos que pide timingSafeEqual.
  const hash = (texto) => crypto.createHash("sha256").update(texto).digest();
  return crypto.timingSafeEqual(hash(recibida), hash(esperada));
}

const PLANTILLAS = {
  recordatorio: recordatorioEstudiante,
  retraso: retrasoEstudiante,
};

// Un correo al estudiante de la reserva. Un recordatorio que falla vence al
// inicio de la reserva: después ya no sirve (CA-5.4.6).
function avisarReserva(locals, { reserva_id: id, tipo }, ahora) {
  avisar(locals, tipo, async () => {
    const leida = await leerReserva(locals.supabase, id, ahora);
    const reserva = leida?.reserva;
    if (!reserva?.estudiante?.correo) return [];
    return [
      {
        para: reserva.estudiante.correo,
        destino: "estudiante",
        reservaId: reserva.id,
        estudianteNombre: reserva.estudiante.nombre ?? null,
        venceEn: tipo === "recordatorio" ? reserva.inicio : null,
        ...PLANTILLAS[tipo]({ reserva, ahora }),
      },
    ];
  });
}

// ---------------------------------------------------------------- resumen (Spec 39)

// Los días del horario general y los feriados (Spec 24), para tocaResumen.
async function leerDiasAbiertos(supabase) {
  const [config, feriados] = await Promise.all([
    supabase
      .from("configuracion_bodega")
      .select("dias")
      .eq("id", 1)
      .maybeSingle(),
    supabase.from("feriados").select("fecha"),
  ]);
  return {
    dias: datosDe(config, "la configuración")?.dias ?? HORARIO_GENERAL.dias,
    feriados: datosDe(feriados, "los feriados").map((f) => f.fecha),
  };
}

const porFecha = (campo) => (a, b) =>
  Date.parse(a[campo]) - Date.parse(b[campo]);

// Lo que lleva el resumen (CA-5.5.2). Solo se completan, con las lecturas de
// la bandeja, las reservas que van en alguna sección.
async function leerResumen(supabase, ahora) {
  const hoy = hoyEnEcuador(ahora);
  const esHoy = (iso) => hoyEnEcuador(new Date(iso)) === hoy;
  const [filas, unidades, espacios] = await Promise.all([
    supabase
      .from("reservas")
      .select("id, estudiante_id, estado, inicio, fin, nota")
      .in("estado", ["pendiente", "aprobada", "retirada"])
      .then((r) => datosDe(r, "las reservas")),
    supabase
      .from("assets")
      .select("id, product_id, unit_number, space_id")
      .eq("status", "mantenimiento")
      .then((r) => datosDe(r, "las unidades en mantenimiento")),
    supabase
      .from("spaces")
      .select("id, name")
      .eq("status", "mantenimiento")
      .then((r) => datosDe(r, "los espacios en mantenimiento")),
  ]);

  const enAlguna = (f) =>
    f.estado === "pendiente" ||
    (f.estado === "aprobada" && esHoy(f.inicio)) ||
    esHoy(f.fin) ||
    estaAtrasada(f, ahora);
  const reservas = (
    await completar(supabase, filas.filter(enAlguna), {
      ahora,
      conChoques: false,
    })
  ).map((c) => c.reserva);
  const de = (filtro, campo) => reservas.filter(filtro).sort(porFecha(campo));

  // Las unidades con su nombre; una estación, con el de su espacio (Spec 23).
  const sinRepetir = (v) => [...new Set(v.filter((x) => x != null))];
  const [productos, espaciosEstacion] = await Promise.all(
    [
      ["products", sinRepetir(unidades.map((u) => u.product_id))],
      ["spaces", sinRepetir(unidades.map((u) => u.space_id))],
    ].map(async ([tabla, ids]) =>
      ids.length === 0
        ? []
        : datosDe(
            await supabase.from(tabla).select("id, name").in("id", ids),
            "los nombres del mantenimiento",
          ),
    ),
  );
  const mapa = (filas) => new Map(filas.map((f) => [f.id, f]));
  const etiquetas = unidades
    .map((u) => etiquetaUnidad(u, mapa(productos), mapa(espaciosEstacion)))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

  return {
    pendientes: de((r) => r.estado === "pendiente", "inicio"),
    retiros: de((r) => r.estado === "aprobada" && esHoy(r.inicio), "inicio"),
    devoluciones: de(
      (r) => ["aprobada", "retirada"].includes(r.estado) && esHoy(r.fin),
      "fin",
    ),
    atrasadas: de((r) => r.atrasada, "fin"),
    mantenimiento: [
      ...etiquetas,
      ...espacios.map((e) => e.name).sort((a, b) => a.localeCompare(b, "es")),
    ],
  };
}

// Un resumen al día que la bodega abre, desde las 07:30 (CA-5.5.1, CA-5.5.5).
// Sin correo configurado no se toma el día: se perdería sin enviarse.
// Si falla, responde false: los avisos de la Spec 38 ya marcados tienen que
// salir igual. A la consola solo va el código del error.
async function tomarResumen(locals, ahora) {
  if (!locals.correo) return false;
  try {
    if (!tocaResumen(ahora, await leerDiasAbiertos(locals.supabase))) {
      return false;
    }
    const { data, error } = await locals.supabase.rpc("tomar_resumen", {
      p_hoy: hoyEnEcuador(ahora),
    });
    if (error) throw error;
    return data === true;
  } catch (error) {
    console.error(`No se pudo tomar el resumen del día (${codigoDe(error)}).`);
    return false;
  }
}

// A los admins; si falla, la cola lo descarta después de las 17:20 (CA-5.5.6).
function avisarResumen(locals, ahora) {
  const { supabase, correosAdmin, urlCliente } = locals;
  avisar(locals, "resumen", async () => [
    {
      para: correosAdmin,
      destino: "admins",
      venceEn: new Date(
        `${hoyEnEcuador(ahora)}T${RESUMEN_HASTA}:00-05:00`,
      ).toISOString(),
      ...resumenDiario({
        hoy: ahora,
        urlCliente,
        ...(await leerResumen(supabase, ahora)),
      }),
    },
  ]);
}

function rutasTareas() {
  const router = express.Router();

  router.post("/avisos", async (req, res) => {
    const locals = req.app.locals;
    if (!claveValida(req.get("x-clave-tarea"), locals.claveTareas)) {
      throw new ErrorApi(401, MENSAJE_CLAVE);
    }
    const ahora = locals.reloj();
    const { data, error } = await locals.supabase.rpc("tomar_avisos", {
      p_ahora: ahora.toISOString(),
    });
    if (error)
      throw new Error(`No se pudieron tomar los avisos: ${error.message}`);
    const avisos = (data ?? []).filter((a) => a.tipo in PLANTILLAS);
    const resumen = await tomarResumen(locals, ahora);
    res.json({
      recordatorios: avisos.filter((a) => a.tipo === "recordatorio").length,
      retrasos: avisos.filter((a) => a.tipo === "retraso").length,
      resumen,
    });

    for (const a of avisos) avisarReserva(locals, a, ahora);
    if (resumen) avisarResumen(locals, ahora);
    // Que la cola de la Spec 27 avance aunque nadie use la app.
    if (locals.correo) {
      const tarea = reintentarPendientes(locals).finally(() =>
        locals.correosEnCurso.delete(tarea),
      );
      locals.correosEnCurso.add(tarea);
    }
  });

  return router;
}

module.exports = { rutasTareas, claveValida };
