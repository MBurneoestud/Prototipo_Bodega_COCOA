// Envía correos en segundo plano, sin frenar la respuesta de la ruta (CA-5.1.2).
//   avisar(locals, tipo, armar)
// `armar` (puede ser async) devuelve la lista de mensajes { para, asunto, texto }.
// Cada mensaje se envía por separado: si uno falla, los demás salen igual.
// Un fallo se escribe en la consola con el tipo de correo y el código del
// error, nunca con destinatarios, nombres ni el texto (sin datos personales).
// Sin reintentos ni aviso en el panel (CA-5.1.3 sale del 2 dic).
// Las tareas en curso quedan en `locals.correosEnCurso` para que los tests las esperen.

function codigoDe(error) {
  return error?.code ?? error?.name ?? "Error";
}

function avisar(locals, tipo, armar) {
  const { correo, correosEnCurso } = locals;
  if (!correo) return;

  const tarea = (async () => {
    const mensajes = (await armar()).filter((m) =>
      Array.isArray(m.para) ? m.para.length > 0 : Boolean(m.para),
    );
    const resultados = await Promise.allSettled(
      mensajes.map(async (m) => correo.enviar(m)),
    );
    const fallidos = resultados.filter((r) => r.status === "rejected");
    if (fallidos.length > 0) {
      console.error(
        `No se pudo enviar ${fallidos.length} de ${mensajes.length} correo(s) de ${tipo} (${codigoDe(fallidos[0].reason)}).`,
      );
    }
  })()
    .catch((error) => {
      console.error(
        `No se pudo armar el correo de ${tipo} (${codigoDe(error)}).`,
      );
    })
    .finally(() => correosEnCurso.delete(tarea));
  correosEnCurso.add(tarea);
}

module.exports = { avisar };
