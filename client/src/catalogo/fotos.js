// Fotos de un producto (Spec 21, RN-34). La imagen no pasa por la API: la API
// da una URL firmada del bucket `catalogo`, el navegador sube el archivo con el
// cliente de Supabase (clave publicable) y después la API la registra.
import { supabase } from "../supabase.js";
import {
  pedirSubidaFoto,
  pedirSubidaFotoKit,
  quitarFoto,
  quitarFotoKit,
  registrarFoto,
  registrarFotoKit,
} from "../sesion/api.js";

// Pide la URL firmada, sube el archivo y lo registra. `ok` es el status que
// devuelve el registro cuando sale bien.
async function subir(token, id, archivo, { pedirSubida, registrar, ok }) {
  const firmada = await pedirSubida(token, id, archivo.type);
  if (firmada.status !== 200) return false;
  const { ruta, token: tokenSubida } = firmada.cuerpo;
  const { error } = await supabase.storage
    .from("catalogo")
    .uploadToSignedUrl(ruta, tokenSubida, archivo, {
      contentType: archivo.type,
    });
  if (error) return false;
  return (await registrar(token, id, ruta)).status === ok;
}

const subirUna = (token, productoId, archivo) =>
  subir(token, productoId, archivo, {
    pedirSubida: pedirSubidaFoto,
    registrar: registrarFoto,
    ok: 201,
  });

// La foto del kit (Spec 22): una sola. `archivo` la cambia; `quitar` sin
// archivo la quita. Devuelve true si salió bien.
export async function cambiarFotoKit(token, kitId, { archivo, quitar }) {
  try {
    if (archivo) {
      return await subir(token, kitId, archivo, {
        pedirSubida: pedirSubidaFotoKit,
        registrar: registrarFotoKit,
        ok: 200,
      });
    }
    if (quitar) return (await quitarFotoKit(token, kitId)).status === 200;
    return true;
  } catch {
    return false;
  }
}

// Quita las fotos `quitar` (ids) y sube los `archivos`, en ese orden, para no
// pasar de dos. Devuelve true si todo salió bien; si algo falla, sigue con lo demás.
export async function sincronizarFotos(
  token,
  productoId,
  { quitar = [], archivos = [] },
) {
  let todoBien = true;
  for (const fotoId of quitar) {
    try {
      const r = await quitarFoto(token, productoId, fotoId);
      if (r.status !== 200) todoBien = false;
    } catch {
      todoBien = false;
    }
  }
  for (const archivo of archivos) {
    try {
      if (!(await subirUna(token, productoId, archivo))) todoBien = false;
    } catch {
      todoBien = false;
    }
  }
  return todoBien;
}
