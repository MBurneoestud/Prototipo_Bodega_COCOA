// La última respuesta 200 del catálogo, en memoria. «Tus fechas» la pide para
// validar el rango (los 400 se muestran debajo de cada campo) y el catálogo la
// usa al abrirse, sin volver a pedirla. Si el rango no coincide, se ignora.
// No se borra al leerla: React (StrictMode) puede llamar dos veces al
// inicializador del estado. Se reemplaza con la siguiente respuesta.

let ultima = null;

export function recordarCatalogo(rango, respuesta) {
  ultima = { rango, respuesta };
}

// Respuesta guardada para ese rango, o null.
export function tomarCatalogo(rango) {
  if (!ultima || !rango) return null;
  const coincide =
    ultima.rango.inicio === rango.inicio && ultima.rango.fin === rango.fin;
  return coincide ? ultima.respuesta : null;
}

// La reserva recién enviada (Spec 09), para la pantalla de solicitud enviada.
// Si se recarga esa pantalla ya no está y se vuelve a «Tus fechas».
let enviada = null;

export function recordarEnviada(reserva) {
  enviada = reserva;
}

export const tomarEnviada = () => enviada;

// «Editar la reserva» (Spec 20): la reserva, su catálogo y el borrador sin
// guardar, para ir a «Agregar un ítem» y volver sin perder los cambios. Solo
// en memoria, nunca en localStorage; «Cancelar» y «Guardar» lo descartan.
let edicion = null;

export function recordarEdicion(datos) {
  edicion = datos;
}

// La edición guardada de esa reserva, o null.
export const tomarEdicion = (reservaId) =>
  edicion && edicion.borrador?.reservaId === reservaId ? edicion : null;

export function olvidarEdicion() {
  edicion = null;
}

// El carrito venció (Spec 26, DD-23): el catálogo muestra el aviso hasta la
// siguiente acción. No se borra al leerla, por el mismo motivo que `ultima`.
let vencido = false;

export function marcarVencido() {
  vencido = true;
}

export const carritoVencido = () => vencido;

export function olvidarVencido() {
  vencido = false;
}

// Al cerrar la sesión (Spec 18) no queda nada de la sesión anterior en memoria.
export function olvidarMemoria() {
  ultima = null;
  enviada = null;
  edicion = null;
  vencido = false;
}
