// Reintentos de los correos que fallaron (Spec 27; CA-5.1.3, S30, DD-24).
// La API de Render se duerme sin tráfico, así que no hay temporizador: se
// reintenta al arrancar y después de responder cualquier petición a /api,
// como mucho una vez por minuto, sin frenar la respuesta.

const { siguienteIntento } = require("./pendientes");
const { codigoDe } = require("./avisar");

const POR_VUELTA = 10;
const CADA_MS = 60_000;

// Envía uno de la cola. Si sale, borra la fila; si falla, suma un intento.
// Devuelve { enviado, intentos }. Lo usa también «Reintentar» del panel.
async function reenviar(locals, fila) {
  const { correo, supabase, reloj } = locals;
  const ahora = reloj();
  try {
    await correo.enviar({
      para: fila.para,
      asunto: fila.asunto,
      texto: fila.texto,
    });
  } catch (error) {
    const intentos = fila.intentos + 1;
    const r = await supabase
      .from("correos_pendientes")
      .update({
        intentos,
        ultimo_intento: ahora.toISOString(),
        ultimo_error: codigoDe(error),
        siguiente_intento:
          siguienteIntento(intentos, ahora)?.toISOString() ?? null,
      })
      .eq("id", fila.id);
    if (r.error) throw r.error;
    return { enviado: false, intentos };
  }
  const r = await supabase
    .from("correos_pendientes")
    .delete()
    .eq("id", fila.id);
  if (r.error) throw r.error;
  return { enviado: true, intentos: fila.intentos };
}

// Toma hasta 10 correos vencidos y los reenvía. No corre dos veces a la vez en
// el mismo proceso; sin `correo` configurado, no hace nada.
async function reintentarPendientes(locals) {
  const { correo, supabase, reloj } = locals;
  if (!correo || locals.reintentando) return;
  locals.reintentando = true;
  try {
    const r = await supabase.rpc("tomar_correos_para_reintentar", {
      p_ahora: reloj().toISOString(),
      p_limite: POR_VUELTA,
    });
    if (r.error) throw r.error;
    const ahora = reloj().getTime();
    for (const fila of r.data ?? []) {
      // Spec 38 (CA-5.4.6): el que ya venció se borra sin enviarlo.
      if (fila.vence_en && Date.parse(fila.vence_en) <= ahora) {
        const b = await supabase
          .from("correos_pendientes")
          .delete()
          .eq("id", fila.id);
        if (b.error) throw b.error;
        continue;
      }
      await reenviar(locals, fila);
    }
  } catch (error) {
    console.error(
      `No se pudieron reintentar los correos (${codigoDe(error)}).`,
    );
  } finally {
    locals.reintentando = false;
  }
}

// Lanza los reintentos en segundo plano si pasó 1 min desde la última vez.
function lanzarReintentos(locals) {
  const { correo, correosEnCurso, reloj } = locals;
  if (!correo) return;
  const ahora = reloj().getTime();
  if (
    locals.ultimoReintento !== undefined &&
    ahora - locals.ultimoReintento < CADA_MS
  ) {
    return;
  }
  locals.ultimoReintento = ahora;
  const tarea = reintentarPendientes(locals).finally(() =>
    correosEnCurso.delete(tarea),
  );
  correosEnCurso.add(tarea);
}

module.exports = { reintentarPendientes, lanzarReintentos, reenviar };
