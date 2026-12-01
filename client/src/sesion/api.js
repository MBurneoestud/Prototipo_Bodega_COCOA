// Llamadas a la API de la sesión. Devuelven { status, cuerpo } y lanzan si no
// hay conexión, para que quien llama decida el mensaje.

async function pedir(ruta, token, opciones = {}) {
  const respuesta = await fetch(ruta, {
    ...opciones,
    headers: { Authorization: `Bearer ${token}` },
  });
  const cuerpo = await respuesta.json().catch(() => null);
  return { status: respuesta.status, cuerpo };
}

export const pedirSesion = (token) => pedir("/api/sesion", token);

export const guardarAvisoPrivacidad = (token) =>
  pedir("/api/sesion/aviso-privacidad", token, { method: "POST" });
