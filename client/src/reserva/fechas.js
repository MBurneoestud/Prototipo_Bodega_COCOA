// Fechas y franjas de «Tus fechas» y del bloque de fechas del catálogo (Spec 08).
// Funciones puras, sin React ni DOM. Todo en hora de Ecuador (S36): se calcula
// con Intl y Date.UTC, nunca con los métodos locales de Date. Ecuador continental
// no cambia de hora, así que su desfase es siempre −05:00.
import { texto, textoCon } from "../textos/index.js";

const ZONA = "America/Guayaquil";
const DESFASE = "-05:00";

const formatoEcuador = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function partesEcuador(instante) {
  const p = {};
  for (const { type, value } of formatoEcuador.formatToParts(instante)) {
    p[type] = value;
  }
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    hora: `${p.hour}:${p.minute}`,
  };
}

// Día "AAAA-MM-DD" más n días, como día del calendario.
function sumarDias(aaaammdd, n) {
  const [a, m, d] = aaaammdd.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

// Día de la semana de "AAAA-MM-DD": lunes = 1 … domingo = 7 (como HORARIO_GENERAL).
function diaSemana(aaaammdd) {
  const [a, m, d] = aaaammdd.split("-").map(Number);
  return ((new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

// «jue 3 dic» (DESIGN.md, «Datos y textos»).
export function etiquetaDia(aaaammdd) {
  const [a, m, d] = aaaammdd.split("-").map(Number);
  return textoCon("fecha.corta", {
    dia: texto("fecha.dias")[new Date(Date.UTC(a, m - 1, d)).getUTCDay()],
    numero: d,
    mes: texto("fecha.meses")[m - 1],
  });
}

// Tramos especiales ([{ tipo, dias, desde, hasta }], Spec 24) que abren ese día.
const tramosDelDia = (especiales, fecha) =>
  (especiales ?? []).filter((t) => t.dias.includes(diaSemana(fecha)));

// Los próximos `cuantos` días desde hoy en Ecuador. Los días que la bodega no
// abre (fines de semana) y los feriados vienen `cerrado` (RN-10, CA-3.1.4).
// Un día que el general cierra se abre si lo abre un tramo especial; si solo
// lo abren espacios, viene con `soloEspacios` («solo esp.», DD-21). Un feriado
// cierra también los horarios especiales.
export function proximosDias(
  ahora,
  feriados,
  horario,
  cuantos = 14,
  especiales = [],
) {
  const hoy = partesEcuador(ahora).fecha;
  const cerrados = new Set(feriados ?? []);
  return Array.from({ length: cuantos }, (_, i) => {
    const fecha = sumarDias(hoy, i);
    const dia = { fecha, etiqueta: etiquetaDia(fecha), cerrado: false };
    if (cerrados.has(fecha)) return { ...dia, cerrado: true };
    if (horario.dias.includes(diaSemana(fecha))) return dia;
    const tramos = tramosDelDia(especiales, fecha);
    if (tramos.length === 0) return { ...dia, cerrado: true };
    return tramos.some((t) => t.tipo === "producto")
      ? dia
      : { ...dia, soloEspacios: true };
  });
}

const aMinutos = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const aHora = (minutos) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

const FRANJA_MIN = 30; // RN-09

function franjasDeTramo(tramo) {
  const lista = [];
  for (
    let m = aMinutos(tramo.desde);
    m <= aMinutos(tramo.hasta);
    m += tramo.franjaMin ?? FRANJA_MIN
  ) {
    lista.push(aHora(m));
  }
  return lista;
}

// Franjas de 30 min de `desde` a `hasta`, en 24 h (RN-09, CA-3.1.2). Con
// `fecha`, las del general (si abre ese día) más las de los tramos especiales
// de ese día, sin repetir y en orden (Spec 24).
export function franjas(horario, especiales = [], fecha = null) {
  if (!fecha) return franjasDeTramo(horario);
  const tramos = tramosDelDia(especiales, fecha);
  if (horario.dias.includes(diaSemana(fecha))) tramos.unshift(horario);
  return [...new Set(tramos.flatMap(franjasDeTramo))].sort();
}

// Nombre corto de un día de la semana, lunes = 1 … domingo = 7.
export const nombreDia = (d) => texto("fecha.dias")[d % 7];

// «lun, mié y vie»: comas y la conjunción del idioma.
export function lista(partes) {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")}${texto("horario.y")}${partes.at(-1)}`;
}

// [1,2,3,4,5,7] → «lun a vie y dom»: tres o más días seguidos van como rango.
export function textoDias(dias) {
  const ordenados = [...new Set(dias)].sort((a, b) => a - b);
  const partes = [];
  for (let i = 0; i < ordenados.length;) {
    let j = i;
    while (j + 1 < ordenados.length && ordenados[j + 1] === ordenados[j] + 1)
      j++;
    if (j - i >= 2) {
      partes.push(
        textoCon("horario.diasRango", {
          a: nombreDia(ordenados[i]),
          b: nombreDia(ordenados[j]),
        }),
      );
    } else {
      for (let k = i; k <= j; k++) partes.push(nombreDia(ordenados[k]));
    }
    i = j + 1;
  }
  return lista(partes);
}

// Un tramo: «lun a vie · 08:30 – 17:00» (Spec 24).
export const textoTramo = (t) =>
  `${textoDias(t.dias)} · ${t.desde} – ${t.hasta}`;

// «lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00» (como textoHorario de la API).
export function textoHorario(tramos) {
  const ordenados = [...(tramos ?? [])].sort(
    (a, b) => Math.min(...a.dias) - Math.min(...b.dias),
  );
  return lista(ordenados.map(textoTramo));
}

// "2026-12-03" + "09:00" → "2026-12-03T09:00:00-05:00".
export function aIso(fecha, hora) {
  return `${fecha}T${hora}:00${DESFASE}`;
}

// ¿Esa franja ya pasó? Solo puede pasar hoy (CA-3.1.6: sin anticipación mínima).
export function franjaPasada(fecha, hora, ahora) {
  return Date.parse(aIso(fecha, hora)) < ahora.valueOf();
}

// Día y hora de Ecuador de un ISO 8601, o null si no es una fecha.
export function partesIso(iso) {
  const instante = Date.parse(iso);
  if (Number.isNaN(instante)) return null;
  return partesEcuador(new Date(instante));
}

// «mié 2 dic · 16:40»: un instante en hora de Ecuador (Spec 19), o "" si no es
// una fecha.
export function formatoMomento(iso) {
  const p = partesIso(iso);
  return p ? `${etiquetaDia(p.fecha)} · ${p.hora}` : "";
}

// «jue 3 dic · 09:00 – vie 4 dic · 17:00»; si es el mismo día, la fecha una vez:
// «jue 3 dic · 10:00 – 13:00» (DESIGN.md, «Datos y textos»).
export function formatoRango(inicio, fin) {
  const a = partesIso(inicio);
  const b = partesIso(fin);
  if (!a || !b) return "";
  const desde = `${etiquetaDia(a.fecha)} · ${a.hora}`;
  return a.fecha === b.fecha
    ? `${desde} – ${b.hora}`
    : `${desde} – ${etiquetaDia(b.fecha)} · ${b.hora}`;
}
