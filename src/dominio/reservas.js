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
// Una estación (unidad con `espacio`, Spec 23): «Laboratorio MS-204 · estación 2».
// Un espacio con estaciones (Spec 25): «Laboratorio MS-204 (completo)».
function etiquetaItem(item) {
  if (item.tipo === "unidad" && item.espacio) {
    return `${item.espacio} · estación ${item.numero}`;
  }
  if (item.tipo === "unidad") return `${item.nombre} #${item.numero}`;
  if (item.tipo === "cantidad") return `${item.cantidad} × ${item.nombre}`;
  if (item.tipo === "espacio" && item.conEstaciones) {
    return `${item.nombre} (completo)`;
  }
  return item.nombre;
}

// Cada pieza cuenta: una línea de 3 por cantidad cuenta 3.
function contarItems(items) {
  return items.reduce(
    (total, item) => total + (item.tipo === "cantidad" ? item.cantidad : 1),
    0,
  );
}

// RN-22: el estudiante cancela como máximo 1 h antes del inicio.
const ANTICIPACION_CANCELAR_MS = 60 * 60 * 1000;

// Último instante en que se puede cancelar: `inicio` (Date o ISO) menos 1 h.
function limiteCancelacion(inicio) {
  return new Date(new Date(inicio).getTime() - ANTICIPACION_CANCELAR_MS);
}

// RN-16, RN-22, S10: solo una pendiente o aprobada, y hasta el límite incluido
// (CA-3.6.2: a las 08:00 en punto sí; a las 08:01, no).
function puedeCancelar(reserva, ahora) {
  return (
    transicionValida(reserva.estado, "cancelada") &&
    ahora.getTime() <= limiteCancelacion(reserva.inicio).getTime()
  );
}

// «Mis reservas» (CA-3.5.1): primero las que no han terminado (fin igual o
// posterior a `ahora`) por inicio ascendente; después las pasadas, por inicio
// descendente. Devuelve un arreglo nuevo.
function ordenarMisReservas(reservas, ahora) {
  const t = (iso) => new Date(iso).getTime();
  const actuales = reservas.filter((r) => t(r.fin) >= ahora.getTime());
  const pasadas = reservas.filter((r) => t(r.fin) < ahora.getTime());
  actuales.sort((a, b) => t(a.inicio) - t(b.inicio));
  pasadas.sort((a, b) => t(b.inicio) - t(a.inicio));
  return [...actuales, ...pasadas];
}

module.exports = {
  ESTADOS,
  transicionValida,
  seChocan,
  etiquetaItem,
  contarItems,
  limiteCancelacion,
  puedeCancelar,
  ordenarMisReservas,
};
