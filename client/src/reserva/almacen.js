// Lo que el estudiante va armando para su reserva, guardado en el teléfono
// (localStorage, clave «cocoa.reserva»): `{ rango, items, nota, actualizadoEn }`.
// La Spec 08 guarda el rango y la Spec 09 el carrito, en el mismo objeto: cada
// función cambia lo suyo y conserva lo demás. `actualizadoEn` es la última
// actividad: tras 1 h sin ella vence el carrito, no las fechas (Spec 26, DD-23).
// Cambiar las fechas no borra nada.
// `almacen` se inyecta para los tests; si no hay localStorage, no se guarda nada.
import { esItemValido } from "./carrito.js";

const CLAVE = "cocoa.reserva";

const almacenPorDefecto = () =>
  typeof globalThis.localStorage === "undefined"
    ? undefined
    : globalThis.localStorage;

function leerTodo(almacen) {
  try {
    const valor = JSON.parse(almacen?.getItem(CLAVE) ?? "null");
    return valor && typeof valor === "object" ? valor : {};
  } catch {
    return {};
  }
}

function escribir(cambios, almacen) {
  if (!almacen) return;
  try {
    almacen.setItem(
      CLAVE,
      JSON.stringify({
        ...leerTodo(almacen),
        ...cambios,
        actualizadoEn: new Date().toISOString(),
      }),
    );
  } catch {
    // Sin espacio o en modo privado: lo elegido vive solo en esta pantalla.
  }
}

// Todo lo guardado, y guardar campos sueltos conservando lo demás: la reserva
// del admin (Spec 29) guarda además para quién es, la nota y la clave.
export const leerReserva = (almacen = almacenPorDefecto()) => leerTodo(almacen);

export function guardarEnReserva(cambios, almacen = almacenPorDefecto()) {
  escribir(cambios, almacen);
}

// { inicio, fin } en ISO 8601, o null.
export function leerRango(almacen = almacenPorDefecto()) {
  const rango = leerTodo(almacen).rango;
  if (
    rango &&
    typeof rango.inicio === "string" &&
    typeof rango.fin === "string"
  ) {
    return { inicio: rango.inicio, fin: rango.fin };
  }
  return null;
}

export function guardarRango(rango, almacen = almacenPorDefecto()) {
  escribir({ rango: { inicio: rango.inicio, fin: rango.fin } }, almacen);
}

// Ítems del carrito; descarta lo que no tenga la forma de un ítem.
export function leerCarrito(almacen = almacenPorDefecto()) {
  const items = leerTodo(almacen).items;
  return Array.isArray(items) ? items.filter(esItemValido) : [];
}

export function guardarCarrito(items, almacen = almacenPorDefecto()) {
  escribir({ items }, almacen);
}

// Vaciar (al enviar o al vencer) se lleva también la nota (Spec 33).
export function vaciarCarrito(almacen = almacenPorDefecto()) {
  escribir({ items: [], nota: "" }, almacen);
}

// La nota de «Revisar y enviar», para que vuelva igual desde las políticas
// (Spec 33). Una reserva guardada antes de la spec no la tiene: "".
export function leerNota(almacen = almacenPorDefecto()) {
  const nota = leerTodo(almacen).nota;
  return typeof nota === "string" ? nota : "";
}

export function guardarNota(nota, almacen = almacenPorDefecto()) {
  escribir({ nota }, almacen);
}

// Actividad sin cambios (abrir una pantalla de la reserva): reinicia el plazo.
export function tocarReserva(almacen = almacenPorDefecto()) {
  escribir({}, almacen);
}

const UNA_HORA = 60 * 60 * 1000;

// Vacía el carrito si pasó más de 1 h desde la última actividad (S5).
// Devuelve true si lo vació. A la hora exacta todavía no vence.
export function vencerSiHaceFalta(ahora, almacen = almacenPorDefecto()) {
  const { actualizadoEn } = leerTodo(almacen);
  const ultima =
    typeof actualizadoEn === "string" ? Date.parse(actualizadoEn) : NaN;
  if (Number.isNaN(ultima) || leerCarrito(almacen).length === 0) return false;
  if (Number(ahora) - ultima <= UNA_HORA) return false;
  vaciarCarrito(almacen);
  return true;
}

// Al abrir «Tus fechas», el catálogo o «Revisar y enviar»: primero el
// vencimiento, después la actividad. Devuelve true si el carrito venció.
export function abrirPantallaReserva(
  ahora = Date.now(),
  almacen = almacenPorDefecto(),
) {
  const vencio = vencerSiHaceFalta(ahora, almacen);
  tocarReserva(almacen);
  return vencio;
}

// Quita todo lo guardado (fechas y carrito) al cerrar la sesión (Spec 18).
export function borrarReserva(almacen = almacenPorDefecto()) {
  try {
    almacen?.removeItem(CLAVE);
  } catch {
    // Sin localStorage disponible: no hay nada que borrar.
  }
}
