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

// Los próximos `cuantos` días desde hoy en Ecuador. Los días que la bodega no
// abre (fines de semana) y los feriados vienen `cerrado` (RN-10, CA-3.1.4).
export function proximosDias(ahora, feriados, horario, cuantos = 14) {
  const hoy = partesEcuador(ahora).fecha;
  const cerrados = new Set(feriados ?? []);
  return Array.from({ length: cuantos }, (_, i) => {
    const fecha = sumarDias(hoy, i);
    return {
      fecha,
      etiqueta: etiquetaDia(fecha),
      cerrado: !horario.dias.includes(diaSemana(fecha)) || cerrados.has(fecha),
    };
  });
}

const aMinutos = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const aHora = (minutos) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

// Franjas de 30 min de `desde` a `hasta`, en 24 h (RN-09, CA-3.1.2).
export function franjas(horario) {
  const lista = [];
  for (
    let m = aMinutos(horario.desde);
    m <= aMinutos(horario.hasta);
    m += horario.franjaMin
  ) {
    lista.push(aHora(m));
  }
  return lista;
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
