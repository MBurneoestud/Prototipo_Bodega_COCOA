// Llamadas a la API con sesión. Devuelven { status, cuerpo } y lanzan si no
// hay conexión, para que quien llama decida el mensaje.

async function pedir(ruta, token, { cuerpo, ...opciones } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  const respuesta = await fetch(ruta, {
    ...opciones,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const json = await respuesta.json().catch(() => null);
  return { status: respuesta.status, cuerpo: json };
}

export const pedirSesion = (token) => pedir("/api/sesion", token);

// Pedir el enlace de recuperación (Spec 05): sin sesión, por eso sin token.
export async function pedirRecuperacion(correo) {
  const respuesta = await fetch("/api/sesion/recuperar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ correo }),
  });
  const json = await respuesta.json().catch(() => null);
  return { status: respuesta.status, cuerpo: json };
}

export const guardarAvisoPrivacidad = (token) =>
  pedir("/api/sesion/aviso-privacidad", token, { method: "POST" });

// Cuentas de estudiante (Spec 04): solo el admin.
export const pedirCuentas = (token) => pedir("/api/admin/cuentas", token);

export const crearCuenta = (token, datos) =>
  pedir("/api/admin/cuentas", token, { method: "POST", cuerpo: datos });
