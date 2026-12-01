// Reglas de navegación según la sesión (HU-1.1), sin React ni DOM.
// `sesion` es la respuesta 200 de GET /api/sesion, o null si no hay sesión.
// Devuelve { pantalla } para dibujar o { redirigir } para cambiar de ruta.

import { destinoDeSesion } from "./sesion/entrar.js";

const esRutaDelPanel = (ruta) =>
  ruta === "/admin" || ruta.startsWith("/admin/");

export function resolverRuta(ruta, sesion) {
  if (!sesion) {
    return ruta === "/entrar"
      ? { pantalla: "entrar" }
      : { redirigir: "/entrar" };
  }

  if (sesion.rol === "admin") {
    // Las pantallas reales del panel llegan con HU-4.1.
    return esRutaDelPanel(ruta)
      ? { pantalla: "panel" }
      : { redirigir: "/admin" };
  }

  // Estudiante
  if (esRutaDelPanel(ruta)) return { pantalla: "sinAcceso" };
  if (sesion.avisoPrivacidadPendiente) {
    return ruta === "/privacidad"
      ? { pantalla: "privacidad" }
      : { redirigir: "/privacidad" };
  }
  if (ruta === "/fechas") return { pantalla: "fechas" };
  return { redirigir: destinoDeSesion(sesion) };
}
