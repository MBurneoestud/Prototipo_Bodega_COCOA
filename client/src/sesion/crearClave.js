// Crear la clave desde el enlace de la invitación (HU-1.2, CA-1.2.5; S42).
// Sin React ni DOM, para poder probarlo con dobles.

import { texto } from "../textos/index.js";
import { continuarConSesion } from "./entrar.js";

export const LARGO_MINIMO_CLAVE = 8;

// "vencido" si la URL trae un error de Supabase (enlace usado o vencido) o si no
// quedó sesión al abrir el enlace; "valido" si hay sesión.
export function estadoEnlace(hash, sesion) {
  const parametros = new URLSearchParams(
    typeof hash === "string" ? hash.replace(/^#/, "") : "",
  );
  if (parametros.has("error_code") || parametros.has("error")) {
    return "vencido";
  }
  return sesion ? "valido" : "vencido";
}

// Devuelve uno de:
//   { errores: { clave?, repetida? } }  errores de campo, sin llamar a auth
//   { error }                           mensaje general
//   { destino, sesion }                 como `entrar` (Spec 03)
export async function guardarClave(
  { clave, repetida } = {},
  { auth, pedirSesion },
) {
  const valor = typeof clave === "string" ? clave : "";
  const errores = {};
  if (valor.length < LARGO_MINIMO_CLAVE) {
    errores.clave = texto("crearClave.error.corta");
  }
  if (valor !== repetida && !(valor === "" && repetida === undefined)) {
    errores.repetida = texto("crearClave.error.distintas");
  }
  if (Object.keys(errores).length > 0) return { errores };

  try {
    const { error } = await auth.updateUser({ password: valor });
    if (error) return { error: texto("crearClave.error.general") };
  } catch {
    return { error: texto("crearClave.error.general") };
  }

  let token;
  try {
    const { data } = await auth.getSession();
    token = data?.session?.access_token;
  } catch {
    token = null;
  }
  if (!token) return { error: texto("crearClave.error.general") };

  return continuarConSesion(token, { auth, pedirSesion });
}
