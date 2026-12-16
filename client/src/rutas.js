// Reglas de navegación según la sesión (HU-1.1), sin React ni DOM.
// `sesion` es la respuesta 200 de GET /api/sesion, o null si no hay sesión.
// Devuelve { pantalla } para dibujar o { redirigir } para cambiar de ruta.

import { destinoDeSesion } from "./sesion/entrar.js";

const esRutaDelPanel = (ruta) =>
  ruta === "/admin" || ruta.startsWith("/admin/");

// La bandeja del admin (Spec 10): a ella lleva /admin.
const SOLICITUDES = "/admin/solicitudes";

// /admin/cuentas/<id>/bloquear y /admin/cuentas/<id>/baja (Spec 06), y
// /admin/cuentas/<id>/incidencia: registrar una incidencia (Spec 35).
const ACCION_CUENTA = /^\/admin\/cuentas\/([^/]+)\/(bloquear|baja|incidencia)$/;
// /admin/cuentas/<id>: perfil del estudiante (Spec 30).
const PERFIL = /^\/admin\/cuentas\/([^/]+)$/;

// /admin/solicitudes/<id>/editar y /admin/solicitudes/<id>/agregar (Spec 20).
const EDITAR_RESERVA = /^\/admin\/solicitudes\/([1-9]\d*)\/(editar|agregar)$/;

// Catálogo del panel (Spec 21): /admin/catalogo/nuevo, /admin/catalogo/<id>,
// /admin/catalogo/<id>/editar, /admin/unidades/<id> y /admin/unidades/<id>/baja.
// Con /horario, el formulario de horario especial (Spec 24).
const PRODUCTO = /^\/admin\/catalogo\/([1-9]\d*)(\/editar|\/horario)?$/;
const UNIDAD = /^\/admin\/unidades\/([1-9]\d*)(\/baja)?$/;

// Kits del panel (Spec 22): /admin/kits/nuevo, /admin/kits/<id> y
// /admin/kits/<id>/editar. La lista es la pestaña Kits de /admin/catalogo.
const KIT = /^\/admin\/kits\/([1-9]\d*)(\/editar)?$/;

// Espacios del panel (Spec 23): /admin/espacios/nuevo, /admin/espacios/<id> y
// /admin/espacios/<id>/editar. La lista es la pestaña Espacios de /admin/catalogo.
const ESPACIO = /^\/admin\/espacios\/([1-9]\d*)(\/editar|\/horario)?$/;

// Reserva hecha por el admin (Spec 29): «¿Para quién es?», fechas, catálogo y
// «Revisar y crear».
const NUEVA_RESERVA = {
  "/admin/reservas/nueva": "nuevaReserva",
  "/admin/reservas/nueva/fechas": "nuevaFechas",
  "/admin/reservas/nueva/catalogo": "nuevaCatalogo",
  "/admin/reservas/nueva/revisar": "nuevaRevisar",
};

// Pantalla de cada ruta de producto o espacio según su sufijo.
const pantallaDe = (sufijo, ver, editar, horario) =>
  sufijo === "/editar" ? editar : sufijo === "/horario" ? horario : ver;

export function resolverRuta(ruta, sesion) {
  // El enlace de la invitación (Spec 04) abre esta pantalla con o sin sesión:
  // ella misma decide si el enlace sirve.
  if (ruta === "/crear-clave") return { pantalla: "crearClave" };
  // Lo mismo con el enlace de recuperación (Spec 05).
  if (ruta === "/nueva-clave") return { pantalla: "nuevaClave" };

  if (!sesion) {
    if (ruta === "/entrar") return { pantalla: "entrar" };
    if (ruta === "/recuperar") return { pantalla: "recuperar" };
    return { redirigir: "/entrar" };
  }

  if (sesion.rol === "admin") {
    if (ruta === SOLICITUDES) return { pantalla: "solicitudes" };
    if (ruta === "/admin/cuentas") return { pantalla: "cuentas" };
    if (ruta === "/admin/horario") return { pantalla: "horario" };
    if (ruta === "/admin/correos") return { pantalla: "correos" };
    // Reserva hecha por el admin (Spec 29).
    const nueva = NUEVA_RESERVA[ruta];
    if (nueva) return { pantalla: nueva };
    if (ruta === "/admin/catalogo") return { pantalla: "catalogoAdmin" };
    if (ruta === "/admin/catalogo/nuevo") return { pantalla: "nuevoProducto" };
    // Importar desde Excel (Spec 34).
    if (ruta === "/admin/catalogo/importar") {
      return { pantalla: "importarCatalogo" };
    }
    // Reporte de uso (Spec 40), antes que /admin/catalogo/:id.
    if (ruta === "/admin/catalogo/reporte") return { pantalla: "reporteUso" };
    const producto = PRODUCTO.exec(ruta);
    if (producto) {
      return {
        pantalla: pantallaDe(
          producto[2],
          "producto",
          "editarProducto",
          "horarioProducto",
        ),
        id: producto[1],
      };
    }
    if (ruta === "/admin/kits/nuevo") return { pantalla: "nuevoKit" };
    const kit = KIT.exec(ruta);
    if (kit) return { pantalla: kit[2] ? "editarKit" : "kit", id: kit[1] };
    if (ruta === "/admin/espacios/nuevo") return { pantalla: "nuevoEspacio" };
    const espacio = ESPACIO.exec(ruta);
    if (espacio) {
      return {
        pantalla: pantallaDe(
          espacio[2],
          "espacio",
          "editarEspacio",
          "horarioEspacio",
        ),
        id: espacio[1],
      };
    }
    const unidad = UNIDAD.exec(ruta);
    if (unidad) {
      return { pantalla: unidad[2] ? "bajaUnidad" : "unidad", id: unidad[1] };
    }
    const edicion = EDITAR_RESERVA.exec(ruta);
    if (edicion) {
      return {
        pantalla: edicion[2] === "editar" ? "editarReserva" : "agregarItem",
        id: edicion[1],
      };
    }
    const accion = ACCION_CUENTA.exec(ruta);
    const perfil = PERFIL.exec(ruta);
    if (accion || perfil) {
      try {
        return accion
          ? { pantalla: accion[2], id: decodeURIComponent(accion[1]) }
          : { pantalla: "perfil", id: decodeURIComponent(perfil[1]) };
      } catch {
        return { redirigir: SOLICITUDES }; // un % mal formado en la URL
      }
    }
    // /admin y cualquier otra ruta del panel llevan a la bandeja (Spec 10).
    return esRutaDelPanel(ruta)
      ? { redirigir: SOLICITUDES }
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
  if (ruta === "/catalogo") return { pantalla: "catalogo" };
  if (ruta === "/revisar") return { pantalla: "revisar" };
  if (ruta === "/enviada") return { pantalla: "enviada" };
  if (ruta === "/mis-reservas") return { pantalla: "misReservas" };
  if (ruta === "/politicas") return { pantalla: "politicas" };
  return { redirigir: destinoDeSesion(sesion) };
}
