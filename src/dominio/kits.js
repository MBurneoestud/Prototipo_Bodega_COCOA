// Kits del panel (Spec 22; HU-2.3; RN-31, S1, S50).
const { contenidoDe } = require("./catalogo");

const MENSAJES = {
  nombre: "Escribe el nombre del kit.",
  componentes: "Agrega al menos un componente.",
  cantidad: "Cada componente lleva entre 1 y 50 piezas.",
};
const RESUMEN = {
  ambos: "Falta el nombre y al menos un componente. El kit no se creó.",
  nombre: "Falta el nombre.",
  componentes: "Falta al menos un componente.",
  otro: "Revisa los campos marcados.",
};
const largoMaximo = (n) => `Usa como máximo ${n} caracteres.`;

const texto = (v) => (typeof v === "string" ? v.trim() : "");
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function opcional(v, max) {
  const t = texto(v);
  if (t.length > max) return false;
  return t || null;
}

// Un producto repetido se suma en una sola línea, en el orden en que llegó.
function sumarComponentes(lista) {
  const mapa = new Map();
  for (const c of lista) {
    if (!c || !entero(c.productoId, 1, Number.MAX_SAFE_INTEGER)) return null;
    if (!entero(c.cantidad, 1, 50)) return null;
    mapa.set(c.productoId, (mapa.get(c.productoId) ?? 0) + c.cantidad);
  }
  const suma = [...mapa].map(([productoId, cantidad]) => ({
    productoId,
    cantidad,
  }));
  return suma.every((c) => c.cantidad <= 50) ? suma : null;
}

/**
 * @returns {{ datos: object } | { error: string, detalles: Record<string, string> }}
 */
function validarKit(cuerpo) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const detalles = {};

  const nombre = texto(c.nombre);
  if (!nombre || nombre.length > 120) detalles.nombre = MENSAJES.nombre;
  const descripcion = opcional(c.descripcion, 2000);
  if (descripcion === false) detalles.descripcion = largoMaximo(2000);
  const descripcionEn = opcional(c.descripcionEn, 2000);
  if (descripcionEn === false) detalles.descripcionEn = largoMaximo(2000);

  let componentes = null;
  if (!Array.isArray(c.componentes) || c.componentes.length === 0) {
    detalles.componentes = MENSAJES.componentes;
  } else {
    componentes = sumarComponentes(c.componentes);
    if (!componentes) detalles.componentes = MENSAJES.cantidad;
  }

  if (Object.keys(detalles).length > 0) {
    const faltaNombre = detalles.nombre !== undefined;
    const faltaComp = detalles.componentes === MENSAJES.componentes;
    const error =
      faltaNombre && faltaComp
        ? RESUMEN.ambos
        : faltaNombre
          ? RESUMEN.nombre
          : faltaComp
            ? RESUMEN.componentes
            : RESUMEN.otro;
    return { error, detalles };
  }
  return { datos: { nombre, descripcion, descripcionEn, componentes } };
}

// «2 productos · 2 piezas». `contenido` son las filas de kit_items (o de v_kits).
function resumenKit(contenido) {
  const lineas = contenidoDe(contenido);
  const piezas = lineas.reduce((s, l) => s + l.cantidad, 0);
  const p = lineas.length;
  return `${p} ${p === 1 ? "producto" : "productos"} · ${piezas} ${piezas === 1 ? "pieza" : "piezas"}`;
}

module.exports = { validarKit, resumenKit, MENSAJES, RESUMEN };
