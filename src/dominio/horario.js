// Reglas de horario de una reserva (RN-08 a RN-11, RN-14, RN-15; S36, S37).
// Función pura: no lee la base de datos, el reloj ni el entorno. Todo llega por parámetros.
// Día, fecha y hora se calculan en America/Guayaquil con Intl, nunca con los métodos
// locales de Date, para no depender de la zona del servidor (S36).

const ZONA = "America/Guayaquil";

// Horario general de la bodega (RN-08 a RN-11). Días: lunes = 1 … domingo = 7.
const HORARIO_GENERAL = Object.freeze({
  dias: Object.freeze([1, 2, 3, 4, 5]),
  desde: "08:30",
  hasta: "17:00",
  franjaMin: 30,
});

const MENSAJES = {
  fechaNoValida: "Elige una fecha y hora válidas.",
  franja: "Elige una hora en punto o y media.",
  horario: (desde, hasta) => `La bodega atiende de ${desde} a ${hasta}.`,
  finDeSemana: "La bodega no atiende los fines de semana.",
  feriado: "La bodega no atiende ese día porque es feriado.",
  orden: "La devolución tiene que ser después del retiro.",
  pasado: "Elige un retiro que todavía no haya pasado.",
  finSemestre: (fechaLarga) => `Puedes reservar hasta el ${fechaLarga}.`,
};

const DIAS_LARGOS = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
  "domingo",
];
const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const DIA_SEMANA = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

// ISO 8601 con fecha, hora y zona obligatoria (Z o ±hh:mm).
const ISO_CON_ZONA =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2}))$/;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatoEcuador = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function esFechaReal(anio, mes, dia) {
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    d.getUTCFullYear() === anio &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia
  );
}

// Devuelve { instante, fraccion } o null si el texto no es una fecha ISO válida con zona.
function leerInstante(texto) {
  if (typeof texto !== "string") return null;
  const m = ISO_CON_ZONA.exec(texto);
  if (!m) return null;
  const [anio, mes, dia, hora, minuto] = m.slice(1, 6).map(Number);
  const segundo = m[6] === undefined ? 0 : Number(m[6]);
  const fraccion = m[7] ?? "";
  if (!esFechaReal(anio, mes, dia)) return null;
  if (hora > 23 || minuto > 59 || segundo > 59) return null;

  let desfaseMin = 0;
  if (m[8] !== "Z") {
    const [hh, mm] = [Number(m[10]), Number(m[11])];
    if (hh > 23 || mm > 59) return null;
    desfaseMin = (m[9] === "-" ? -1 : 1) * (hh * 60 + mm);
  }
  const ms = Number((fraccion + "000").slice(0, 3));
  const instante =
    Date.UTC(anio, mes - 1, dia, hora, minuto, segundo, ms) -
    desfaseMin * 60000;
  return { instante, fraccionNoCero: /[1-9]/.test(fraccion) };
}

// Partes del instante en hora de Ecuador.
function partesEcuador(instante) {
  const p = {};
  for (const { type, value } of formatoEcuador.formatToParts(
    new Date(instante),
  )) {
    p[type] = value;
  }
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    diaSemana: DIA_SEMANA[p.weekday],
    minutosDelDia: Number(p.hour) * 60 + Number(p.minute),
    minuto: Number(p.minute),
    segundo: Number(p.second),
  };
}

function aMinutos(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

// «viernes 18 de diciembre» a partir de "2026-12-18" (fecha larga de DESIGN.md).
function fechaLarga(aaaammdd) {
  const [anio, mes, dia] = aaaammdd.split("-").map(Number);
  const diaSemana =
    (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  return `${DIAS_LARGOS[diaSemana]} ${dia} de ${MESES[mes - 1]}`;
}

function validarCampo(campo, texto, horario, feriados, errores) {
  const leido = leerInstante(texto);
  if (!leido) {
    errores.push({ campo, mensaje: MENSAJES.fechaNoValida });
    return null;
  }
  const ec = partesEcuador(leido.instante);

  if (
    ec.minutosDelDia % horario.franjaMin !== 0 ||
    ec.segundo !== 0 ||
    leido.fraccionNoCero
  ) {
    errores.push({ campo, mensaje: MENSAJES.franja });
  }
  if (
    ec.minutosDelDia < aMinutos(horario.desde) ||
    ec.minutosDelDia > aMinutos(horario.hasta)
  ) {
    errores.push({
      campo,
      mensaje: MENSAJES.horario(horario.desde, horario.hasta),
    });
  }
  if (!horario.dias.includes(ec.diaSemana)) {
    errores.push({ campo, mensaje: MENSAJES.finDeSemana });
  }
  if (feriados.includes(ec.fecha)) {
    errores.push({ campo, mensaje: MENSAJES.feriado });
  }
  return { instante: leido.instante, fecha: ec.fecha };
}

/**
 * Valida el horario de una reserva.
 * @param {{ inicio: string, fin: string }} rango ISO 8601 con zona.
 * @param {{ ahora: Date, horario?: object, feriados?: string[], finSemestre?: string }} contexto
 * @returns {{ campo: "inicio" | "fin" | "rango", mensaje: string }[]} vacía si es válido.
 */
function validarRango(rango, contexto = {}) {
  const { inicio, fin } = rango ?? {};
  const horario = contexto.horario ?? HORARIO_GENERAL;
  const feriados = Array.isArray(contexto.feriados) ? contexto.feriados : [];
  const errores = [];

  const ini = validarCampo("inicio", inicio, horario, feriados, errores);
  const fn = validarCampo("fin", fin, horario, feriados, errores);

  if (ini && fn && fn.instante <= ini.instante) {
    errores.push({ campo: "rango", mensaje: MENSAJES.orden });
  }
  const ahora = contexto.ahora;
  if (ini && ahora instanceof Date && ini.instante < ahora.valueOf()) {
    errores.push({ campo: "rango", mensaje: MENSAJES.pasado });
  }
  const finSemestre = contexto.finSemestre;
  if (
    fn &&
    typeof finSemestre === "string" &&
    FECHA.test(finSemestre) &&
    fn.fecha > finSemestre
  ) {
    errores.push({
      campo: "rango",
      mensaje: MENSAJES.finSemestre(fechaLarga(finSemestre)),
    });
  }
  return errores;
}

module.exports = { HORARIO_GENERAL, validarRango, fechaLarga };
