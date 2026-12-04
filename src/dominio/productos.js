// Productos y unidades del panel (Spec 21; HU-2.2; RN-27, S50, S55).

const MENSAJES = {
  nombre: "Escribe el nombre del producto.",
  descripcion: "Escribe una descripción.",
  categoria: "Elige una categoría.",
  nivel: "Elige un nivel de 1 a 3 o «Sin nivel».",
  unidades: "Indica entre 1 y 50 unidades.",
  estado: "Elige un estado: Disponible, Mantenimiento, Dañado o Extraviado.",
};
const largoMaximo = (n) => `Usa como máximo ${n} caracteres.`;

// RN-27: los que pone el admin. «En uso» lo calcula el sistema; «baja» tiene su ruta.
const ESTADOS_ADMIN = new Set([
  "disponible",
  "mantenimiento",
  "dañado",
  "extraviado",
]);

const texto = (v) => (typeof v === "string" ? v.trim() : "");
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

// Opcional: vacío → null (S50). Devuelve false si pasa del largo.
function opcional(v, max) {
  const t = texto(v);
  if (t.length > max) return false;
  return t || null;
}

/**
 * @param {object} cuerpo
 * @param {{ crear?: boolean }} opciones
 * @returns {{ datos: object } | { detalles: Record<string, string> }}
 */
function validarProducto(cuerpo, { crear = false } = {}) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const detalles = {};

  const nombre = texto(c.nombre);
  if (!nombre || nombre.length > 120) detalles.nombre = MENSAJES.nombre;
  const nombreEn = opcional(c.nombreEn, 120);
  if (nombreEn === false) detalles.nombreEn = largoMaximo(120);

  const descripcion = texto(c.descripcion);
  if (!descripcion || descripcion.length > 2000) {
    detalles.descripcion = MENSAJES.descripcion;
  }
  const descripcionEn = opcional(c.descripcionEn, 2000);
  if (descripcionEn === false) detalles.descripcionEn = largoMaximo(2000);

  if (!entero(c.categoria, 1, Number.MAX_SAFE_INTEGER)) {
    detalles.categoria = MENSAJES.categoria;
  }
  const nivel = c.nivel ?? null;
  if (nivel !== null && !entero(nivel, 1, 3)) detalles.nivel = MENSAJES.nivel;
  if (crear && !entero(c.unidades, 1, 50))
    detalles.unidades = MENSAJES.unidades;

  if (Object.keys(detalles).length > 0) return { detalles };
  const datos = {
    nombre,
    nombreEn,
    descripcion,
    descripcionEn,
    categoria: c.categoria,
    nivel,
  };
  if (crear) datos.unidades = c.unidades;
  return { datos };
}

function validarUnidad(cuerpo) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const detalles = {};
  const serie = opcional(c.serie, 60);
  if (serie === false) detalles.serie = largoMaximo(60);
  if (!ESTADOS_ADMIN.has(c.estado)) detalles.estado = MENSAJES.estado;
  if (Object.keys(detalles).length > 0) return { detalles };
  return { datos: { serie, estado: c.estado } };
}

// En orden: mantenimiento, dañada, extraviada.
const FRASES = [
  ["mantenimiento", () => "en mantenimiento"],
  ["dañado", (n) => (n === 1 ? "dañada" : "dañadas")],
  ["extraviado", (n) => (n === 1 ? "extraviada" : "extraviadas")],
];

// «3 unidades · 1 en mantenimiento»; las bajas no cuentan.
function resumenUnidades(unidades) {
  const vivas = unidades.filter((u) => u.estado !== "baja");
  if (vivas.length === 0) return "Sin unidades";
  const partes = [
    `${vivas.length} ${vivas.length === 1 ? "unidad" : "unidades"}`,
  ];
  for (const [estado, frase] of FRASES) {
    const n = vivas.filter((u) => u.estado === estado).length;
    if (n > 0) partes.push(`${n} ${frase(n)}`);
  }
  return partes.join(" · ");
}

module.exports = { validarProducto, validarUnidad, resumenUnidades, MENSAJES };
