// Tareas programadas (Spec 38; HU-5.4, RN-37, RN-38, S65).
//   POST /api/tareas/avisos  la llama pg_cron cada 5 min (migración 020)
// La API de Render duerme sin tráfico: esta llamada la despierta. Se protege
// con su propia clave (cabecera x-clave-tarea = CLAVE_TAREAS), no con sesión.
// Responde con los conteos sin esperar los correos, que salen con `avisar`.

const crypto = require("node:crypto");
const express = require("express");
const { ErrorApi } = require("../errores");
const { avisar } = require("../correos/avisar");
const { reintentarPendientes } = require("../correos/reintentar");
const {
  recordatorioEstudiante,
  retrasoEstudiante,
} = require("../correos/plantillas");
const { leerReserva } = require("./adminReservas");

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
    res.json({
      recordatorios: avisos.filter((a) => a.tipo === "recordatorio").length,
      retrasos: avisos.filter((a) => a.tipo === "retraso").length,
    });

    for (const a of avisos) avisarReserva(locals, a, ahora);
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
