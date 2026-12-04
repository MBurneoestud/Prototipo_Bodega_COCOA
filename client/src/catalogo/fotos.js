// Fotos de un producto (Spec 21, RN-34). La imagen no pasa por la API: la API
// da una URL firmada del bucket `catalogo`, el navegador sube el archivo con el
// cliente de Supabase (clave publicable) y después la API la registra.
import { supabase } from "../supabase.js";
import { pedirSubidaFoto, quitarFoto, registrarFoto } from "../sesion/api.js";

async function subirUna(token, productoId, archivo) {
  const firmada = await pedirSubidaFoto(token, productoId, archivo.type);
  if (firmada.status !== 200) return false;
  const { ruta, token: tokenSubida } = firmada.cuerpo;
  const { error } = await supabase.storage
    .from("catalogo")
    .uploadToSignedUrl(ruta, tokenSubida, archivo, {
      contentType: archivo.type,
    });
  if (error) return false;
  return (await registrarFoto(token, productoId, ruta)).status === 201;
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
