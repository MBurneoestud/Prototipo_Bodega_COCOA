// Flujo de entrada (HU-1.1), sin React ni DOM, para poder probarlo con dobles.
// `auth` es supabase.auth; `pedirSesion(token)` pide GET /api/sesion y devuelve
// { status, cuerpo } (o lanza si no hay conexión).
//
// Devuelve uno de:
//   { errores: { correo?, clave? } }  errores de campo, sin llamar a auth
//   { error }                         mensaje general arriba del formulario
//   { destino, sesion }               ruta a la que ir y la respuesta de /api/sesion

import { texto } from "../textos/index.js";

// Mismos dominios que src/dominio/cuentas.js (S54). El servidor vuelve a validarlo.
const DOMINIO_USFQ = /^[^@\s]+@(estud\.)?usfq\.edu\.ec$/;

export function normalizarCorreo(valor) {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

export function errorDeCorreo(correo) {
  if (!correo) return texto("entrar.error.correoVacio");
  if (!DOMINIO_USFQ.test(correo)) return texto("entrar.error.dominio");
  return null;
}

// Destino según la respuesta 200 de GET /api/sesion.
export function destinoDeSesion(sesion) {
  if (sesion.rol === "admin") return "/admin";
  if (sesion.avisoPrivacidadPendiente) return "/privacidad";
  return "/fechas";
}

// Error de credenciales: Supabase lo responde con un 4xx. Sin status (o 0, o 5xx)
// es un problema de conexión.
function esErrorDeCredenciales(error) {
  return error.status >= 400 && error.status < 500;
}

export async function entrar({ correo, clave }, { auth, pedirSesion }) {
  const email = normalizarCorreo(correo);
  const errores = {};
  const errorCorreo = errorDeCorreo(email);
  if (errorCorreo) errores.correo = errorCorreo;
  if (typeof clave !== "string" || clave === "") {
    errores.clave = texto("entrar.error.claveVacia");
  }
  if (Object.keys(errores).length > 0) return { errores };

  let respuesta;
  try {
    respuesta = await auth.signInWithPassword({ email, password: clave });
  } catch {
    return { error: texto("conexion.error") };
  }
  const { data, error } = respuesta;
  if (error) {
    // Mismo mensaje para clave incorrecta y para correo no dado de alta (CA-1.1.5).
    return {
      error: esErrorDeCredenciales(error)
        ? texto("entrar.error.credenciales")
        : texto("conexion.error"),
    };
  }
  const token = data?.session?.access_token;
  if (!token) return { error: texto("entrar.error.credenciales") };

  return continuarConSesion(token, { auth, pedirSesion });
}

// Con la sesión de Supabase ya abierta: pide GET /api/sesion y devuelve
// { destino, sesion } o { error }. Si la API rechaza la cuenta, cierra la sesión.
// Lo usan `entrar` y `guardarClave` (Spec 04).
export async function continuarConSesion(token, { auth, pedirSesion }) {
  let sesion;
  try {
    sesion = await pedirSesion(token);
  } catch {
    await cerrarSesion(auth);
    return { error: texto("conexion.error") };
  }

  if (sesion.status === 200) {
    return { destino: destinoDeSesion(sesion.cuerpo), sesion: sesion.cuerpo };
  }

  // La API rechaza la cuenta (bloqueada, dominio…): no se queda la sesión abierta.
  await cerrarSesion(auth);
  if (
    (sesion.status === 401 || sesion.status === 403) &&
    sesion.cuerpo?.error
  ) {
    return { error: sesion.cuerpo.error };
  }
  return { error: texto("conexion.error") };
}

async function cerrarSesion(auth) {
  try {
    await auth.signOut({ scope: "local" });
  } catch {
    // Aunque falle la red, la sesión local se descarta.
  }
}
