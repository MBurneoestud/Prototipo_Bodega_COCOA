// Fotos de un producto (Spec 21, RN-34). La imagen no pasa por la API: la API
// da una URL firmada del bucket `catalogo`, el navegador sube el archivo con el
// cliente de Supabase (clave publicable) y después la API la registra.
import { supabase } from "../supabase.js";
import {
  pedirSubidaFoto,
  pedirSubidaFotoEspacio,
  pedirSubidaFotoKit,
  quitarFoto,
  quitarFotoEspacio,
  quitarFotoKit,
  registrarFoto,
  registrarFotoEspacio,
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

// Una sola foto (kit, Spec 22; espacio, Spec 23). `archivo` la cambia;
// `quitar` sin archivo la quita. Devuelve true si salió bien.
async function cambiarFotoUnica(token, id, { archivo, quitar }, api) {
  try {
    if (archivo) {
      return await subir(token, id, archivo, {
        pedirSubida: api.pedirSubida,
        registrar: api.registrar,
        ok: 200,
      });
    }
    if (quitar) return (await api.quitar(token, id)).status === 200;
    return true;
  } catch {
    return false;
  }
}

export const cambiarFotoKit = (token, kitId, opciones) =>
  cambiarFotoUnica(token, kitId, opciones, {
    pedirSubida: pedirSubidaFotoKit,
    registrar: registrarFotoKit,
    quitar: quitarFotoKit,
  });

export const cambiarFotoEspacio = (token, espacioId, opciones) =>
  cambiarFotoUnica(token, espacioId, opciones, {
    pedirSubida: pedirSubidaFotoEspacio,
    registrar: registrarFotoEspacio,
    quitar: quitarFotoEspacio,
  });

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
