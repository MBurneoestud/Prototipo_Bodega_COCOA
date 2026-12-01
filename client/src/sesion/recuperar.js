// Pedir el enlace para crear una clave nueva (HU-1.3, Spec 05), sin React ni DOM,
// para poder probarlo con dobles. `pedir(correo)` hace POST /api/sesion/recuperar
// y devuelve { status, cuerpo } (o lanza si no hay conexión).
//
// Devuelve uno de:
//   { errores: { correo } }    error de campo
//   { error }                  mensaje general arriba del formulario
//   { enviado: true, correo }  «Revisa tu correo», con el correo normalizado
//
// La API responde 202 exista o no la cuenta (CA-1.3.2): aquí tampoco se distingue.

import { texto } from "../textos/index.js";
import { errorDeCorreo, normalizarCorreo } from "./correo.js";

export async function pedirEnlace({ correo } = {}, { pedir }) {
  const email = normalizarCorreo(correo);
  const errorCorreo = errorDeCorreo(email);
  if (errorCorreo) return { errores: { correo: errorCorreo } };

  let respuesta;
  try {
    respuesta = await pedir(email);
  } catch {
    return { error: texto("conexion.error") };
  }

  if (respuesta.status === 202) return { enviado: true, correo: email };
  const detalle = respuesta.cuerpo?.detalles?.correo;
  if (respuesta.status === 400 && detalle) {
    return { errores: { correo: detalle } };
  }
  return { error: texto("conexion.error") };
}
