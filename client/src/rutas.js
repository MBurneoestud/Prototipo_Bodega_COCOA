// Reglas de navegación según la sesión (HU-1.1), sin React ni DOM.
// `sesion` es la respuesta 200 de GET /api/sesion, o null si no hay sesión.
// Devuelve { pantalla } para dibujar o { redirigir } para cambiar de ruta.

import { destinoDeSesion } from "./sesion/entrar.js";

const esRutaDelPanel = (ruta) =>
  ruta === "/admin" || ruta.startsWith("/admin/");

export function resolverRuta(ruta, sesion) {
  // El enlace de la invitación (Spec 04) abre esta pantalla con o sin sesión:
  // ella misma decide si el enlace sirve.
  if (ruta === "/crear-clave") return { pantalla: "crearClave" };

  if (!sesion) {
    return ruta === "/entrar"
      ? { pantalla: "entrar" }
      : { redirigir: "/entrar" };
  }

  if (sesion.rol === "admin") {
    if (ruta === "/admin/cuentas") return { pantalla: "cuentas" };
    // Las demás pantallas del panel llegan con HU-4.1.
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
