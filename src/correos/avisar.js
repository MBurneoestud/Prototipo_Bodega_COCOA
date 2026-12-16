// Envía correos en segundo plano, sin frenar la respuesta de la ruta (CA-5.1.2).
//   avisar(locals, tipo, armar)
// `armar` (puede ser async) devuelve la lista de mensajes
// { para, asunto, texto, destino, reservaId, estudianteNombre, venceEn?,
//   adjuntos? }. La cola no guarda los adjuntos: al reintentar se vuelven a
// armar desde la reserva (src/correos/reintentar.js, Spec 37).
// Cada mensaje se envía por separado: si uno falla, los demás salen igual.
// Un fallo se escribe en la consola con el tipo de correo y el código del
// error, nunca con destinatarios, nombres ni el texto (sin datos personales).
// Spec 27 (CA-5.1.3, DD-24): el mensaje que falla se guarda en
// `correos_pendientes` para reintentarlo (src/correos/reintentar.js).
// Las tareas en curso quedan en `locals.correosEnCurso` para que los tests las esperen.

const { siguienteIntento } = require("./pendientes");

function codigoDe(error) {
  return error?.code ?? error?.name ?? "Error";
}

// Lo que se guarda en la cola: el mensaje tal como se envía, sin el mensaje
// del error (solo su código).
function filaPendiente(tipo, mensaje, error, ahora) {
  return {
    tipo,
    destino: mensaje.destino,
    reserva_id: mensaje.reservaId ?? null,
    estudiante_nombre: mensaje.estudianteNombre ?? null,
    para: [mensaje.para].flat(),
    asunto: mensaje.asunto,
    texto: mensaje.texto,
    intentos: 1,
    ultimo_intento: ahora.toISOString(),
    siguiente_intento: siguienteIntento(1, ahora).toISOString(),
    ultimo_error: codigoDe(error),
    // Spec 38: un recordatorio no sirve después del inicio de su reserva.
    vence_en: mensaje.venceEn ?? null,
  };
}

async function guardarFallidos(locals, tipo, fallidos) {
  if (fallidos.length === 0) return;
  const { supabase, reloj } = locals;
  const ahora = reloj();
  try {
    const { error } = await supabase
      .from("correos_pendientes")
      .insert(
        fallidos.map(({ m, error: e }) => filaPendiente(tipo, m, e, ahora)),
      );
    if (error) throw error;
  } catch (error) {
    console.error(
      `No se pudo guardar el correo de ${tipo} para reintentarlo (${codigoDe(error)}).`,
    );
  }
}

function avisar(locals, tipo, armar) {
  const { correo, correosEnCurso } = locals;
  if (!correo) return;

  const tarea = (async () => {
    const mensajes = (await armar()).filter((m) =>
      Array.isArray(m.para) ? m.para.length > 0 : Boolean(m.para),
    );
    // Spec 37: `adjuntos` es una función que los arma; si falla, ese correo
    // no salió y va a la cola como los demás (CA-37.6, DD-24).
    const resultados = await Promise.allSettled(
      mensajes.map(async (m) =>
        correo.enviar(m.adjuntos ? { ...m, adjuntos: await m.adjuntos() } : m),
      ),
    );
    const fallidos = resultados
      .map((r, i) => ({
        m: mensajes[i],
        error: r.reason,
        fallo: r.status === "rejected",
      }))
      .filter((f) => f.fallo);
    if (fallidos.length > 0) {
      console.error(
        `No se pudo enviar ${fallidos.length} de ${mensajes.length} correo(s) de ${tipo} (${codigoDe(fallidos[0].error)}).`,
      );
    }
    await guardarFallidos(locals, tipo, fallidos);
  })()
    .catch((error) => {
      console.error(
        `No se pudo armar el correo de ${tipo} (${codigoDe(error)}).`,
      );
    })
    .finally(() => correosEnCurso.delete(tarea));
  correosEnCurso.add(tarea);
}

module.exports = { avisar, codigoDe };
