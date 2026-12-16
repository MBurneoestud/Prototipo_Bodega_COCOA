// Carrito de la reserva (Spec 09; HU-3.3; RN-12, RN-13; DD-09). Funciones puras,
// sin React ni DOM: reciben la lista y devuelven una nueva.
// Un ítem es { tipo, id, nombre } y, según el tipo, `etiqueta` («#2», unidad)
// o `cantidad` (ítem por cantidad). Cada unidad, kit o espacio va una sola vez
// (RN-13); el mismo producto por cantidad suma a su línea.

import { nombreEnIdioma, texto, textoCon } from "../textos/index.js";

const TIPOS = new Set(["unidad", "cantidad", "kit", "espacio"]);

export const claveItem = (item) => `${item.tipo}-${item.id}`;

export function esItemValido(item) {
  return Boolean(
    item &&
    TIPOS.has(item.tipo) &&
    Number.isSafeInteger(item.id) &&
    typeof item.nombre === "string" &&
    // Spec 42: un carrito guardado antes no tiene `nombreEn`.
    (item.nombreEn == null || typeof item.nombreEn === "string") &&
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
// El nombre, en el idioma de la pantalla si tiene `nombreEn` (Spec 42); el
// kit conserva su nombre propio (RN-31).
export function etiqueta(item) {
  const nombre =
    item.tipo === "kit"
      ? item.nombre
      : nombreEnIdioma(item.nombre, item.nombreEn);
  if (item.tipo === "unidad" && Number.isSafeInteger(item.estacion)) {
    return textoCon("catalogo.etiquetaEstacion", {
      espacio: nombre,
      n: item.estacion,
    });
  }
  if (item.tipo === "unidad") return `${nombre} ${item.etiqueta}`;
  if (item.tipo === "cantidad") return `${item.cantidad} × ${nombre}`;
  return nombre;
}

// «6 ítems · mismas fechas» o, con líneas que ya no están libres (Spec 26),
// «6 ítems · 3 no libres»: el total cuenta piezas y «no libres», líneas.
export function textoResumen(items, noLibres = 0) {
  const { piezas } = resumenCarrito(items);
  if (noLibres < 1) {
    return piezas === 1
      ? texto("carrito.resumenUno")
      : textoCon("carrito.resumen", { n: piezas });
  }
  const total =
    piezas === 1
      ? texto("revisar.totalUno")
      : textoCon("revisar.total", { n: piezas });
  const marcadas =
    noLibres === 1
      ? texto("carrito.noLibre")
      : textoCon("carrito.noLibres", { n: noLibres });
  return `${total} · ${marcadas}`;
}

// Spec 26 (CA-3.3.7): cada ítem del carrito contra el catálogo del rango.
// Devuelve [{ clave, motivo }] solo de los que no están libres.
const MOTIVO_ESTADO = {
  "en uso": "enUso",
  mantenimiento: "mant",
  "faltan piezas": "faltanPiezas",
};

function indice(pestanas) {
  const ind = { unidad: {}, cantidad: {}, kit: {}, espacio: {} };
  for (const [pestana, lista] of Object.entries(pestanas ?? {})) {
    for (const x of lista ?? []) {
      // Fuera de su horario especial (Spec 24) no se puede reservar.
      if (x.fueraDeHorario) continue;
      if (pestana === "kits") ind.kit[x.id] = x.estado;
      else if (pestana === "espacios") {
        ind.espacio[x.id] = x.estado;
        for (const s of x.estaciones ?? []) ind.unidad[s.id] = s.estado;
      } else if (x.tipo === "cantidad") ind.cantidad[x.id] = x.libres;
      else for (const u of x.unidades ?? []) ind.unidad[u.id] = u.estado;
    }
  }
  return ind;
}

export function itemsNoLibres(items, pestanas) {
  const ind = indice(pestanas);
  const marcados = [];
  for (const item of items) {
    const valor = ind[item.tipo]?.[item.id];
    let motivo = null;
    if (valor === undefined) motivo = "noEsta";
    else if (item.tipo === "cantidad") {
      if (item.cantidad > valor) motivo = { soloQuedan: Math.max(0, valor) };
    } else motivo = MOTIVO_ESTADO[valor] ?? null;
    if (motivo) marcados.push({ clave: claveItem(item), motivo });
  }
  return marcados;
}

// «Ya no está libre en tus fechas», «Solo quedan 2 libres en tus fechas»…
export function textoMotivo(motivo) {
  if (typeof motivo === "string") return texto(`motivo.${motivo}`);
  const n = motivo.soloQuedan;
  if (n < 1) return texto("motivo.ningunoQueda");
  return n === 1
    ? texto("motivo.soloQueda")
    : textoCon("motivo.soloQuedan", { n });
}

// Mensajes con `n` ítems no libres: «catalogo» (arriba de las pestañas),
// «revisar» (arriba de la lista) y «ayuda» (debajo del botón deshabilitado).
export const textoNoLibres = (donde, n) =>
  n === 1
    ? texto(`noLibres.${donde}Uno`)
    : textoCon(`noLibres.${donde}`, { n });

// «Tus fechas» con `n` ítems (piezas) en el carrito.
export const textoConItems = (n) =>
  n === 1 ? texto("fechas.conItemsUno") : textoCon("fechas.conItems", { n });

// Lo que va en `items` de POST /api/reservas.
export function itemsParaEnviar(items) {
  return items.map((i) =>
    i.tipo === "cantidad"
      ? { tipo: i.tipo, id: i.id, cantidad: i.cantidad }
      : { tipo: i.tipo, id: i.id },
  );
}
