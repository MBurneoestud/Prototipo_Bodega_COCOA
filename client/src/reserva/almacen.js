// Lo que el estudiante va armando para su reserva, guardado en el teléfono
// (localStorage, clave «cocoa.reserva»): `{ rango, items, actualizadoEn }`.
// La Spec 08 guarda el rango y la Spec 09 el carrito, en el mismo objeto: cada
// función cambia lo suyo y conserva lo demás. El carrito no vence ni se borra al
// cambiar las fechas (recorte del 2 dic).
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

export function vaciarCarrito(almacen = almacenPorDefecto()) {
  escribir({ items: [] }, almacen);
}

// Quita todo lo guardado (fechas y carrito) al cerrar la sesión (Spec 18).
export function borrarReserva(almacen = almacenPorDefecto()) {
  try {
    almacen?.removeItem(CLAVE);
  } catch {
    // Sin localStorage disponible: no hay nada que borrar.
  }
}
