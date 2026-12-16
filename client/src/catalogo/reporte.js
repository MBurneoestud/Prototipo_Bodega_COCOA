// «Reporte de uso» (Spec 40; HU-5.6; S67, DD-35): fechas y textos de la
// pantalla, sin React.
import { nombreEnIdioma, texto, textoCon } from "../textos/index.js";

export const MAXIMO_EN_PANTALLA = 10;

// El mismo día, 6 meses antes; si ese mes es más corto, su último día.
export function seisMesesAntes(aaaammdd) {
  const [anio, mes, dia] = aaaammdd.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, mes - 6, 0)).getUTCDate();
  const d = new Date(Date.UTC(anio, mes - 7, Math.min(dia, ultimo)));
  return d.toISOString().slice(0, 10);
}

function partes(aaaammdd) {
  const [anio, mes, dia] = aaaammdd.split("-").map(Number);
  return { anio, mes: texto("fecha.meses")[mes - 1], dia };
}

// «Del 10 jun al 10 dic 2026»; con dos años, el año va en las dos fechas.
export function textoRango(desde, hasta) {
  const a = partes(desde);
  const b = partes(hasta);
  return textoCon(a.anio === b.anio ? "reporte.rango" : "reporte.rangoAnios", {
    diaDesde: a.dia,
    mesDesde: a.mes,
    anioDesde: a.anio,
    diaHasta: b.dia,
    mesHasta: b.mes,
    anioHasta: b.anio,
  });
}

// Los que se ven: los 10 primeros con reservas.
export const primeros = (items) =>
  items.filter((f) => f.reservas > 0).slice(0, MAXIMO_EN_PANTALLA);

// «Los 10 más rentados», «Los 4 más rentados», «El más rentado».
export const textoTitulo = (n) =>
  n === 1 ? texto("reporte.tituloUno") : textoCon("reporte.titulo", { n });

export const textoReservas = (n) =>
  textoCon(n === 1 ? "reporte.reserva" : "reporte.reservas", { n });

export const nombreItem = (f) => nombreEnIdioma(f.nombre, f.nombreEn);

// Debajo del nombre: la categoría, o «Kit» / «Espacio» si no es un producto.
export function categoriaItem(f) {
  if (f.tipo !== "producto") return texto(`reporte.tipo.${f.tipo}`);
  return nombreEnIdioma(f.categoria, f.categoriaEn) ?? "";
}

// En la tabla: la categoría, o «—».
export const celdaCategoria = (f) =>
  (f.tipo === "producto" && nombreEnIdioma(f.categoria, f.categoriaEn)) || "—";

export const textoTipo = (f) => texto(`reporte.tipo.${f.tipo}`);

// Los mensajes de fechas de la API (en español) en el idioma de la pantalla
// (RN-42); uno que no se conoce pasa igual.
const ERRORES = {
  "Elige una fecha.": "reporte.error.vacia",
  "La fecha «Desde» tiene que ser anterior a «Hasta».": "reporte.error.orden",
};
export const errorFecha = (mensaje) =>
  ERRORES[mensaje] ? texto(ERRORES[mensaje]) : mensaje;

// El nombre del archivo que manda la API en Content-Disposition.
export function nombreArchivo(cabecera, { desde, hasta }) {
  const m = /filename="([^"]+)"/.exec(cabecera ?? "");
  return m ? m[1] : `reporte-de-uso-${desde}-a-${hasta}.xlsx`;
}
