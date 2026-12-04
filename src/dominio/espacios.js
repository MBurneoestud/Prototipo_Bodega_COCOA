// Espacios del panel (Spec 23; HU-2.4; RN-32, RN-33, S50).

const MENSAJES = {
  nombre: "Escribe el nombre del espacio.",
  solo: "Indica si el espacio es solo para profesores y admin.",
  repetido: "Ya hay un espacio con ese nombre.",
};
const largoMaximo = (n) => `Usa como máximo ${n} caracteres.`;

const texto = (v) => (typeof v === "string" ? v.trim() : "");

// Texto opcional: vacío → null (S50); demasiado largo → false.
function opcional(v, max) {
  const t = texto(v);
  if (t.length > max) return false;
  return t || null;
}

/**
 * @returns {{ datos: object } | { detalles: Record<string, string> }}
 */
function validarEspacio(cuerpo) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const detalles = {};

  const nombre = texto(c.nombre);
  if (!nombre || nombre.length > 120) detalles.nombre = MENSAJES.nombre;
  const nombreEn = opcional(c.nombreEn, 120);
  if (nombreEn === false) detalles.nombreEn = largoMaximo(120);
  const descripcion = opcional(c.descripcion, 2000);
  if (descripcion === false) detalles.descripcion = largoMaximo(2000);
  const descripcionEn = opcional(c.descripcionEn, 2000);
  if (descripcionEn === false) detalles.descripcionEn = largoMaximo(2000);
  // Falso si no viene; null u otro tipo es un error.
  const soloProfesoresAdmin =
    c.soloProfesoresAdmin === undefined ? false : c.soloProfesoresAdmin;
  if (typeof soloProfesoresAdmin !== "boolean") {
    detalles.soloProfesoresAdmin = MENSAJES.solo;
  }

  if (Object.keys(detalles).length > 0) return { detalles };
  return {
    datos: {
      nombre,
      nombreEn,
      descripcion,
      descripcionEn,
      soloProfesoresAdmin,
    },
  };
}

// «Sin estaciones», «1 estación», «3 estaciones».
function resumenEstaciones(n) {
  if (n === 0) return "Sin estaciones";
  return `${n} ${n === 1 ? "estación" : "estaciones"}`;
}

module.exports = { validarEspacio, resumenEstaciones, MENSAJES };
