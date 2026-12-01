// Reglas de una reserva (RN-13, RN-16, RN-18; DESIGN.md, «Datos y textos»).
// Funciones puras: no leen la base de datos, el reloj ni el entorno.
// Los rangos se comparan por instante (getTime), nunca con los métodos locales
// de Date, para no depender de la zona del servidor (S36).
// La tabla de transiciones y la regla de choque son las mismas que usan
// cambiar_estado_reserva y ocupacion en supabase/migrations/005_reservas.sql.

// RN-16: los siete estados con sus nombres exactos.
const ESTADOS = Object.freeze([
  "pendiente",
  "aprobada",
  "rechazada",
  "retirada",
  "devuelta",
  "no retirada",
  "cancelada",
]);

const TRANSICIONES = new Map([
  ["pendiente", new Set(["aprobada", "rechazada", "cancelada"])],
  ["aprobada", new Set(["retirada", "no retirada", "cancelada"])],
  ["retirada", new Set(["devuelta"])],
]);

// RN-18: unos 30 min de separación entre dos reservas de lo mismo.
const SEPARACION_MS = 30 * 60 * 1000;

function transicionValida(de, a) {
  const destinos = TRANSICIONES.get(de);
  return destinos !== undefined && destinos.has(a);
}

// Dos rangos { inicio, fin } (Date) chocan si están a menos de 30 min.
// Igual que en ocupacion: a.inicio < b.fin + 30 min y a.fin + 30 min > b.inicio.
function seChocan(a, b) {
  const aInicio = a.inicio.getTime();
  const aFin = a.fin.getTime();
  const bInicio = b.inicio.getTime();
  const bFin = b.fin.getTime();
  return aInicio < bFin + SEPARACION_MS && aFin + SEPARACION_MS > bInicio;
}

// «Oculus quest #2», «3 × Avenger Steel Baby Stand», «Estudio Podcast».
function etiquetaItem(item) {
  if (item.tipo === "unidad") return `${item.nombre} #${item.numero}`;
  if (item.tipo === "cantidad") return `${item.cantidad} × ${item.nombre}`;
  return item.nombre;
}

// Cada pieza cuenta: una línea de 3 por cantidad cuenta 3.
function contarItems(items) {
  return items.reduce(
    (total, item) => total + (item.tipo === "cantidad" ? item.cantidad : 1),
    0,
  );
}

module.exports = {
  ESTADOS,
  transicionValida,
  seChocan,
  etiquetaItem,
  contarItems,
};
