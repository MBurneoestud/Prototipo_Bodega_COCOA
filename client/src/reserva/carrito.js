// Carrito de la reserva (Spec 09; HU-3.3; RN-12, RN-13; DD-09). Funciones puras,
// sin React ni DOM: reciben la lista y devuelven una nueva.
// Un ítem es { tipo, id, nombre } y, según el tipo, `etiqueta` («#2», unidad)
// o `cantidad` (ítem por cantidad). Cada unidad, kit o espacio va una sola vez
// (RN-13); el mismo producto por cantidad suma a su línea.

import { nombreEnIdioma, textoCon } from "../textos/index.js";

const TIPOS = new Set(["unidad", "cantidad", "kit", "espacio"]);

export const claveItem = (item) => `${item.tipo}-${item.id}`;

export function esItemValido(item) {
  return Boolean(
    item &&
    TIPOS.has(item.tipo) &&
    Number.isSafeInteger(item.id) &&
    typeof item.nombre === "string" &&
    (item.tipo !== "unidad" || typeof item.etiqueta === "string") &&
    (item.tipo !== "cantidad" ||
      (Number.isSafeInteger(item.cantidad) && item.cantidad >= 1)),
  );
}

export const estaEnCarrito = (items, tipo, id) =>
  items.some((i) => i.tipo === tipo && i.id === id);

// `maximo` limita la cantidad de un ítem por cantidad (lo libre en tus fechas).
export function agregarItem(items, nuevo, { maximo } = {}) {
  const clave = claveItem(nuevo);
  const previo = items.find((i) => claveItem(i) === clave);
  if (!previo) {
    const item = { ...nuevo };
    if (item.tipo === "cantidad" && maximo !== undefined) {
      item.cantidad = Math.min(item.cantidad, maximo);
    }
    return [...items, item];
  }
  if (nuevo.tipo !== "cantidad") return items; // RN-13
  const suma = previo.cantidad + nuevo.cantidad;
  const cantidad = maximo === undefined ? suma : Math.min(suma, maximo);
  return items.map((i) => (claveItem(i) === clave ? { ...i, cantidad } : i));
}

export const quitarItem = (items, clave) =>
  items.filter((i) => claveItem(i) !== clave);

// Cada pieza cuenta: una línea de 3 por cantidad cuenta 3 (DESIGN.md).
export function resumenCarrito(items) {
  return {
    lineas: items.length,
    piezas: items.reduce(
      (total, i) => total + (i.tipo === "cantidad" ? i.cantidad : 1),
      0,
    ),
  };
}

// «Oculus quest #2», «3 × Avenger Steel Baby Stand», «Estudio Podcast».
// Una estación (Spec 23, `estacion`: su número): «Laboratorio MS-204 · estación 2».
export function etiqueta(item) {
  if (item.tipo === "unidad" && Number.isSafeInteger(item.estacion)) {
    return textoCon("catalogo.etiquetaEstacion", {
      espacio: nombreEnIdioma(item.nombre, item.nombreEn),
      n: item.estacion,
    });
  }
  if (item.tipo === "unidad") return `${item.nombre} ${item.etiqueta}`;
  if (item.tipo === "cantidad") return `${item.cantidad} × ${item.nombre}`;
  return item.nombre;
}

// Lo que va en `items` de POST /api/reservas.
export function itemsParaEnviar(items) {
  return items.map((i) =>
    i.tipo === "cantidad"
      ? { tipo: i.tipo, id: i.id, cantidad: i.cantidad }
      : { tipo: i.tipo, id: i.id },
  );
}
