// Llamadas a la API con sesión. Devuelven { status, cuerpo } y lanzan si no
// hay conexión, para que quien llama decida el mensaje.
//
// Toda llamada con sesión pasa por debeCerrarSesion (Spec 06, CA-1.4.5): si la
// API dice que la sesión ya no sirve (401, cuenta bloqueada o dada de baja), se
// avisa a quien se registró con alPerderSesion, que cierra la sesión de Supabase
// y lleva a /entrar con el mensaje de la API.

import { debeCerrarSesion } from "./respuestaApi.js";
import { idioma } from "../textos/index.js";

// Spec 42: la API responde sus mensajes en el idioma de la pantalla.
const IDIOMA = { "X-Idioma": idioma };

let avisarSesionPerdida = null;

// App registra aquí qué hacer cuando la API corta la sesión. Devuelve la
// función para quitar el registro.
export function alPerderSesion(funcion) {
  avisarSesionPerdida = funcion;
  return () => {
    if (avisarSesionPerdida === funcion) avisarSesionPerdida = null;
  };
}

// `archivo` (Spec 34): un File que se manda tal cual, con su tipo.
async function pedir(ruta, token, { cuerpo, archivo, tipo, ...opciones } = {}) {
  const headers = { ...IDIOMA, Authorization: `Bearer ${token}` };
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  if (archivo !== undefined) headers["Content-Type"] = tipo;
  const respuesta = await fetch(ruta, {
    ...opciones,
    headers,
    body:
      archivo !== undefined
        ? archivo
        : cuerpo === undefined
          ? undefined
          : JSON.stringify(cuerpo),
  });
  const json = await respuesta.json().catch(() => null);
  if (debeCerrarSesion(respuesta.status, json) && avisarSesionPerdida) {
    await avisarSesionPerdida(json?.error ?? null);
  }
  return { status: respuesta.status, cuerpo: json };
}

export const pedirSesion = (token) => pedir("/api/sesion", token);

// Pedir el enlace de recuperación (Spec 05): sin sesión, por eso sin token.
export async function pedirRecuperacion(correo) {
  const respuesta = await fetch("/api/sesion/recuperar", {
    method: "POST",
    headers: { ...IDIOMA, "Content-Type": "application/json" },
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

// Bloqueo y baja (Spec 06): solo el admin.
const rutaCuenta = (id, accion) =>
  `/api/admin/cuentas/${encodeURIComponent(id)}/${accion}`;

export const bloquearCuenta = (token, id, hasta) =>
  pedir(rutaCuenta(id, "bloqueo"), token, {
    method: "POST",
    cuerpo: { hasta },
  });

export const quitarBloqueo = (token, id) =>
  pedir(rutaCuenta(id, "bloqueo"), token, { method: "DELETE" });

export const darDeBajaCuenta = (token, id) =>
  pedir(rutaCuenta(id, "baja"), token, { method: "POST" });

// Perfil del estudiante y su semestre (Spec 30): solo el admin.
export const pedirPerfil = (token, id) =>
  pedir(`/api/admin/cuentas/${encodeURIComponent(id)}`, token);

export const guardarSemestre = (token, id, semestre) =>
  pedir(rutaCuenta(id, "semestre"), token, {
    method: "PATCH",
    cuerpo: { semestre },
  });

// Registrar una incidencia (Spec 35): { tipo, fecha, reservaId, anulaId, nota }.
export const registrarIncidencia = (token, id, incidencia) =>
  pedir(rutaCuenta(id, "incidencias"), token, {
    method: "POST",
    cuerpo: incidencia,
  });

// Horario, feriados y fin de semestre (Spec 08).
export const pedirHorario = (token) => pedir("/api/horario", token);

// Catálogo disponible en un rango (Spec 08). 400 con `detalles` si las fechas
// no sirven.
// Con `admin` (Spec 29), el de la reserva del admin, con los espacios «Solo
// profesores y admin».
export const pedirCatalogo = (token, { inicio, fin }, admin = false) =>
  pedir(
    `${admin ? "/api/admin/reservas/nueva/catalogo" : "/api/catalogo"}?inicio=${encodeURIComponent(inicio)}&fin=${encodeURIComponent(fin)}`,
    token,
  );

// Reserva hecha por el admin (Spec 29): la cuenta del estudiante (200, o 422
// con el motivo) y crearla (201, 200 si la clave se repitió, 400, 409 o 422).
export const pedirDestinatario = (token, correo) =>
  pedir(
    `/api/admin/reservas/nueva/destinatario?correo=${encodeURIComponent(correo)}`,
    token,
  );

export const crearReservaAdmin = (token, reserva) =>
  pedir("/api/admin/reservas", token, { method: "POST", cuerpo: reserva });

// Enviar la solicitud de reserva (Spec 09): 201 nueva, 200 si la clave ya se
// usó, 400 o 409 con `detalles`.
export const enviarSolicitud = (token, solicitud) =>
  pedir("/api/reservas", token, { method: "POST", cuerpo: solicitud });

// Bandeja del admin (Specs 10 y 13): una lista por estado (`pendiente`,
// `aprobada` o `retirada`), y una acción por reserva.
export const pedirBandeja = (token, estado) =>
  pedir(`/api/admin/reservas?estado=${encodeURIComponent(estado)}`, token);

// Correos sin enviar (Spec 27).
export const pedirCorreos = (token) => pedir("/api/admin/correos", token);
export const reintentarCorreo = (token, id) =>
  pedir(`/api/admin/correos/${encodeURIComponent(id)}/reintentar`, token, {
    method: "POST",
  });
export const descartarCorreo = (token, id) =>
  pedir(`/api/admin/correos/${encodeURIComponent(id)}`, token, {
    method: "DELETE",
  });

// `accion`: aprobar, rechazar, retirada, devuelta o no-retirada.
export const actuarReserva = (token, id, accion) =>
  pedir(
    `/api/admin/reservas/${encodeURIComponent(id)}/${encodeURIComponent(accion)}`,
    token,
    { method: "POST" },
  );

// «Mis reservas» y cancelar (Spec 12).
export const pedirMisReservas = (token) => pedir("/api/reservas", token);

export const cancelarReserva = (token, id) =>
  pedir(`/api/reservas/${encodeURIComponent(id)}/cancelar`, token, {
    method: "POST",
  });

// Modificar una reserva (Spec 20): la reserva con sus cambios, lo libre en su
// rango y la lista completa de ítems.
export const pedirReservaAdmin = (token, id) =>
  pedir(`/api/admin/reservas/${encodeURIComponent(id)}`, token);

export const pedirCatalogoReserva = (token, id) =>
  pedir(`/api/admin/reservas/${encodeURIComponent(id)}/catalogo`, token);

export const guardarItemsReserva = (token, id, items) =>
  pedir(`/api/admin/reservas/${encodeURIComponent(id)}/items`, token, {
    method: "PUT",
    cuerpo: { items },
  });

// Catálogo del panel (Spec 21).
const idRuta = (id) => encodeURIComponent(id);
export const pedirCategoriasAdmin = (token) =>
  pedir("/api/admin/categorias", token);
export const pedirProductosAdmin = (token, grupo) =>
  pedir(`/api/admin/productos?grupo=${encodeURIComponent(grupo)}`, token);
// Spec 32: por nombre, o por número de unidad con «#3».
export const buscarCatalogoAdmin = (token, texto) =>
  pedir(`/api/admin/busqueda?texto=${encodeURIComponent(texto)}`, token);
export const pedirProductoAdmin = (token, id) =>
  pedir(`/api/admin/productos/${idRuta(id)}`, token);
export const crearProducto = (token, datos) =>
  pedir("/api/admin/productos", token, { method: "POST", cuerpo: datos });
export const guardarProducto = (token, id, datos) =>
  pedir(`/api/admin/productos/${idRuta(id)}`, token, {
    method: "PATCH",
    cuerpo: datos,
  });
export const agregarUnidad = (token, id, serie) =>
  pedir(`/api/admin/productos/${idRuta(id)}/unidades`, token, {
    method: "POST",
    cuerpo: { serie },
  });
export const pedirUnidadAdmin = (token, id) =>
  pedir(`/api/admin/unidades/${idRuta(id)}`, token);
export const guardarUnidad = (token, id, datos) =>
  pedir(`/api/admin/unidades/${idRuta(id)}`, token, {
    method: "PATCH",
    cuerpo: datos,
  });
export const darDeBajaUnidad = (token, id) =>
  pedir(`/api/admin/unidades/${idRuta(id)}/baja`, token, { method: "POST" });
export const pedirSubidaFoto = (token, id, tipo) =>
  pedir(`/api/admin/productos/${idRuta(id)}/fotos/subida`, token, {
    method: "POST",
    cuerpo: { tipo },
  });
export const registrarFoto = (token, id, ruta) =>
  pedir(`/api/admin/productos/${idRuta(id)}/fotos`, token, {
    method: "POST",
    cuerpo: { ruta },
  });
export const quitarFoto = (token, id, fotoId) =>
  pedir(`/api/admin/productos/${idRuta(id)}/fotos/${idRuta(fotoId)}`, token, {
    method: "DELETE",
  });

// Kits del panel (Spec 22).
export const pedirKitsAdmin = (token) => pedir("/api/admin/kits", token);
export const pedirProductosParaKit = (token) =>
  pedir("/api/admin/kits/productos", token);
export const pedirKitAdmin = (token, id) =>
  pedir(`/api/admin/kits/${idRuta(id)}`, token);
export const crearKit = (token, datos) =>
  pedir("/api/admin/kits", token, { method: "POST", cuerpo: datos });
export const guardarKit = (token, id, datos) =>
  pedir(`/api/admin/kits/${idRuta(id)}`, token, {
    method: "PATCH",
    cuerpo: datos,
  });
export const pedirSubidaFotoKit = (token, id, tipo) =>
  pedir(`/api/admin/kits/${idRuta(id)}/foto/subida`, token, {
    method: "POST",
    cuerpo: { tipo },
  });
export const registrarFotoKit = (token, id, ruta) =>
  pedir(`/api/admin/kits/${idRuta(id)}/foto`, token, {
    method: "POST",
    cuerpo: { ruta },
  });
export const quitarFotoKit = (token, id) =>
  pedir(`/api/admin/kits/${idRuta(id)}/foto`, token, { method: "DELETE" });

// Espacios y estaciones del panel (Spec 23).
export const pedirEspaciosAdmin = (token) =>
  pedir("/api/admin/espacios", token);
export const pedirEspacioAdmin = (token, id) =>
  pedir(`/api/admin/espacios/${idRuta(id)}`, token);
export const crearEspacio = (token, datos) =>
  pedir("/api/admin/espacios", token, { method: "POST", cuerpo: datos });
export const guardarEspacio = (token, id, datos) =>
  pedir(`/api/admin/espacios/${idRuta(id)}`, token, {
    method: "PATCH",
    cuerpo: datos,
  });
// Horario del panel (Spec 24).
export const pedirHorarioAdmin = (token) => pedir("/api/admin/horario", token);
export const guardarHorarioGeneral = (token, horario) =>
  pedir("/api/admin/horario/general", token, {
    method: "PUT",
    cuerpo: horario,
  });
export const guardarFinSemestre = (token, finSemestre) =>
  pedir("/api/admin/horario/semestre", token, {
    method: "PUT",
    cuerpo: { finSemestre },
  });
export const agregarFeriado = (token, feriado) =>
  pedir("/api/admin/feriados", token, { method: "POST", cuerpo: feriado });
export const quitarFeriado = (token, fecha) =>
  pedir(`/api/admin/feriados/${idRuta(fecha)}`, token, { method: "DELETE" });
// `tipo`: "productos" o "espacios".
export const pedirHorarioEspecial = (token, tipo, id) =>
  pedir(`/api/admin/${tipo}/${idRuta(id)}/horario`, token);
export const guardarHorarioEspecial = (token, tipo, id, tramos) =>
  pedir(`/api/admin/${tipo}/${idRuta(id)}/horario`, token, {
    method: "PUT",
    cuerpo: { tramos },
  });
export const quitarHorarioEspecial = (token, tipo, id) =>
  pedir(`/api/admin/${tipo}/${idRuta(id)}/horario`, token, {
    method: "DELETE",
  });

export const agregarEstacion = (token, id, serie) =>
  pedir(`/api/admin/espacios/${idRuta(id)}/estaciones`, token, {
    method: "POST",
    cuerpo: { serie },
  });
export const pedirSubidaFotoEspacio = (token, id, tipo) =>
  pedir(`/api/admin/espacios/${idRuta(id)}/foto/subida`, token, {
    method: "POST",
    cuerpo: { tipo },
  });
export const registrarFotoEspacio = (token, id, ruta) =>
  pedir(`/api/admin/espacios/${idRuta(id)}/foto`, token, {
    method: "POST",
    cuerpo: { ruta },
  });
export const quitarFotoEspacio = (token, id) =>
  pedir(`/api/admin/espacios/${idRuta(id)}/foto`, token, { method: "DELETE" });

// Importar el catálogo desde el Excel (Spec 34): revisar sin cambiar nada, o
// aplicar. El mismo archivo en los dos pasos.
const TIPO_XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const revisarImportacion = (token, archivo) =>
  pedir("/api/admin/importacion/revision", token, {
    method: "POST",
    archivo,
    tipo: TIPO_XLSX,
  });
export const importarCatalogo = (token, archivo) =>
  pedir("/api/admin/importacion", token, {
    method: "POST",
    archivo,
    tipo: TIPO_XLSX,
  });

// Reporte de uso (Spec 40): solo el admin.
const consultaReporte = ({ desde, hasta }) =>
  new URLSearchParams({ desde, hasta }).toString();

export const pedirReporte = (token, fechas) =>
  pedir(`/api/admin/reporte?${consultaReporte(fechas)}`, token);

// El Excel baja con fetch y el token, no con un enlace. Devuelve
// { status, archivo, nombre } o, si no es un 200, { status, cuerpo }.
export async function descargarReporte(token, fechas, idioma) {
  const respuesta = await fetch(
    `/api/admin/reporte/excel?${consultaReporte(fechas)}&idioma=${idioma}`,
    { headers: { ...IDIOMA, Authorization: `Bearer ${token}` } },
  );
  if (respuesta.ok) {
    return {
      status: respuesta.status,
      archivo: await respuesta.blob(),
      cabecera: respuesta.headers.get("Content-Disposition"),
    };
  }
  const json = await respuesta.json().catch(() => null);
  if (debeCerrarSesion(respuesta.status, json) && avisarSesionPerdida) {
    await avisarSesionPerdida(json?.error ?? null);
  }
  return { status: respuesta.status, cuerpo: json };
}
