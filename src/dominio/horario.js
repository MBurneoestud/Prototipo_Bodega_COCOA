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

// En el idioma de la petición (Spec 42); sin idioma, español.
const MENSAJES = {
  es: {
    fechaNoValida: "Elige una fecha y hora válidas.",
    franja: "Elige una hora en punto o y media.",
    horario: (desde, hasta) => `La bodega atiende de ${desde} a ${hasta}.`,
    finDeSemana: "La bodega no atiende los fines de semana.",
    feriado: "La bodega no atiende ese día porque es feriado.",
    orden: "La devolución tiene que ser después del retiro.",
    pasado: "Elige un retiro que todavía no haya pasado.",
    finSemestre: (fechaLarga) => `Puedes reservar hasta el ${fechaLarga}.`,
  },
  en: {
    fechaNoValida: "Choose a valid date and time.",
    franja: "Choose a time on the hour or half hour.",
    horario: (desde, hasta) =>
      `The equipment room is open from ${desde} to ${hasta}.`,
    finDeSemana: "The equipment room is closed on weekends.",
    feriado: "The equipment room is closed that day for a holiday.",
    orden: "The return has to be after the pick-up.",
    pasado: "Choose a pick-up that hasn’t passed yet.",
    finSemestre: (fechaLarga) => `You can book until ${fechaLarga}.`,
  },
};

const DIAS_LARGOS = {
  es: [
    "lunes",
    "martes",
    "miércoles",
    "jueves",
    "viernes",
    "sábado",
    "domingo",
  ],
  en: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ],
};
const MESES = {
  es: [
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
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};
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

// «viernes 18 de diciembre» a partir de "2026-12-18" (fecha larga de DESIGN.md);
// en inglés, «Friday, December 18» (Spec 42).
function fechaLarga(aaaammdd, idioma = "es") {
  const [anio, mes, dia] = aaaammdd.split("-").map(Number);
  const diaSemana =
    (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  if (idioma === "en") {
    return `${DIAS_LARGOS.en[diaSemana]}, ${MESES.en[mes - 1]} ${dia}`;
  }
  return `${DIAS_LARGOS.es[diaSemana]} ${dia} de ${MESES.es[mes - 1]}`;
}

// ---------------------------------------------------------------- tramos (Spec 24)

const HORA = /^([01][0-9]|2[0-3]):(00|30)$/;
const FORMATO_HORA = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const MAX_TRAMOS = 7;
const DIAS_CORTOS = {
  es: ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};
const MENSAJES_TRAMO = {
  dias: "Marca al menos un día.",
  hora: "Usa una hora en punto o y media: 08:30.",
  orden: "Pon un fin después del inicio.",
  repetido: (dia, n) =>
    `El ${DIAS_CORTOS.es[dia - 1]} ya está en el tramo ${n}.`,
  sinTramos: "Agrega al menos un tramo.",
  demasiados: `Puedes tener hasta ${MAX_TRAMOS} tramos.`,
};

/**
 * Valida un tramo { dias, desde, hasta } del horario general o de uno especial.
 * @returns {{ datos: { dias: number[], desde: string, hasta: string } } | { detalles: Record<string, string> }}
 */
function validarTramo(tramo) {
  const { dias, desde, hasta } =
    tramo && typeof tramo === "object" ? tramo : {};
  const detalles = {};
  const diasOk =
    Array.isArray(dias) &&
    dias.length > 0 &&
    dias.every((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  if (!diasOk) detalles.dias = MENSAJES_TRAMO.dias;
  const desdeOk = typeof desde === "string" && HORA.test(desde);
  const hastaOk = typeof hasta === "string" && HORA.test(hasta);
  if (!desdeOk) detalles.desde = MENSAJES_TRAMO.hora;
  if (!hastaOk) detalles.hasta = MENSAJES_TRAMO.hora;
  // CA-24.5: «09:15 – 09:00» marca también el fin, aunque el inicio no sea una franja.
  else if (FORMATO_HORA.test(desde ?? "") && hasta <= desde) {
    detalles.hasta = MENSAJES_TRAMO.orden;
  }

  if (Object.keys(detalles).length > 0) return { detalles };
  return {
    datos: { dias: [...new Set(dias)].sort((a, b) => a - b), desde, hasta },
  };
}

/**
 * Valida los tramos de un horario especial (DD-21): de 1 a 7, y un día en un solo tramo.
 * @returns {{ datos: object[] } | { detalles: Record<string, string> }} detalles con claves `tramo<N>.<campo>`.
 */
function validarHorarioEspecial(tramos) {
  if (!Array.isArray(tramos) || tramos.length === 0) {
    return { detalles: { tramos: MENSAJES_TRAMO.sinTramos } };
  }
  if (tramos.length > MAX_TRAMOS) {
    return { detalles: { tramos: MENSAJES_TRAMO.demasiados } };
  }
  const detalles = {};
  const datos = [];
  const tramoDelDia = new Map();
  tramos.forEach((tramo, i) => {
    const n = i + 1;
    const r = validarTramo(tramo);
    for (const [campo, mensaje] of Object.entries(r.detalles ?? {})) {
      detalles[`tramo${n}.${campo}`] = mensaje;
    }
    // Días repetidos: se revisan aunque las horas tengan error.
    const dias = r.detalles?.dias
      ? []
      : [...new Set(tramo.dias)].sort((a, b) => a - b);
    for (const d of dias) {
      if (tramoDelDia.has(d)) {
        detalles[`tramo${n}.dias`] ??= MENSAJES_TRAMO.repetido(
          d,
          tramoDelDia.get(d),
        );
      } else tramoDelDia.set(d, n);
    }
    if (r.datos) datos.push(r.datos);
  });
  if (Object.keys(detalles).length > 0) return { detalles };
  return { datos };
}

// Algún tramo abre ese instante (partes de Ecuador), sin mirar feriados.
const abreTramos = (tramos, ec) =>
  (tramos ?? []).some(
    (t) =>
      t.dias.includes(ec.diaSemana) &&
      ec.minutosDelDia >= aMinutos(t.desde) &&
      ec.minutosDelDia <= aMinutos(t.hasta),
  );

/**
 * Verdadero si, en hora de Ecuador (S36), la fecha no es feriado y algún tramo la abre,
 * con `desde` y `hasta` incluidos. Un feriado cierra también los horarios especiales (DD-21).
 * @param {object[]} tramos [{ dias, desde, hasta }]
 * @param {Date | number | string} instante
 * @param {string[]} feriados "AAAA-MM-DD"
 */
function abreEn(tramos, instante, feriados = []) {
  const ms = new Date(instante).valueOf();
  if (Number.isNaN(ms)) return false;
  const ec = partesEcuador(ms);
  if ((feriados ?? []).includes(ec.fecha)) return false;
  return abreTramos(tramos, ec);
}

// Spec 39 (CA-5.5.1, CA-5.5.5, S66): el resumen diario sale de 07:30 a 17:20,
// en hora de Ecuador, los días del horario general que no son feriado. Los
// horarios especiales no cuentan.
const RESUMEN_DESDE = "07:30";
const RESUMEN_HASTA = "17:20";

function tocaResumen(ahora, { dias, feriados } = {}) {
  const ms = new Date(ahora).valueOf();
  if (Number.isNaN(ms)) return false;
  return abreEn(
    [{ dias: dias ?? [], desde: RESUMEN_DESDE, hasta: RESUMEN_HASTA }],
    ms,
    feriados,
  );
}

// «lun, mié y vie» / «Mon, Wed and Fri».
function lista(partes, idioma) {
  if (partes.length <= 1) return partes.join("");
  const y = idioma === "en" ? " and " : " y ";
  return `${partes.slice(0, -1).join(", ")}${y}${partes.at(-1)}`;
}

// [1,2,3,4,5,7] → «lun a vie y dom»: tres o más días seguidos van como rango.
function textoDias(dias, idioma) {
  const nombres = DIAS_CORTOS[idioma] ?? DIAS_CORTOS.es;
  const ordenados = [...new Set(dias)].sort((a, b) => a - b);
  const partes = [];
  for (let i = 0; i < ordenados.length;) {
    let j = i;
    while (j + 1 < ordenados.length && ordenados[j + 1] === ordenados[j] + 1)
      j++;
    if (j - i >= 2) {
      const a = nombres[ordenados[i] - 1];
      const b = nombres[ordenados[j] - 1];
      partes.push(idioma === "en" ? `${a}–${b}` : `${a} a ${b}`);
    } else {
      for (let k = i; k <= j; k++) partes.push(nombres[ordenados[k] - 1]);
    }
    i = j + 1;
  }
  return lista(partes, idioma);
}

/**
 * «lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00» (en: «Mon–Fri · 08:30 – 17:00 and Sat · 09:00 – 13:00»).
 * @param {object[]} tramos [{ dias, desde, hasta }]
 * @param {"es" | "en"} idioma
 */
function textoHorario(tramos, idioma = "es") {
  const ordenados = [...(tramos ?? [])].sort(
    (a, b) => Math.min(...a.dias) - Math.min(...b.dias),
  );
  return lista(
    ordenados.map(
      (t) => `${textoDias(t.dias, idioma)} · ${t.desde} – ${t.hasta}`,
    ),
    idioma,
  );
}

function validarCampo(
  campo,
  texto,
  { horario, especiales, feriados, mensajes },
  errores,
) {
  const leido = leerInstante(texto);
  if (!leido) {
    errores.push({ campo, mensaje: mensajes.fechaNoValida });
    return null;
  }
  const ec = partesEcuador(leido.instante);
  // Un tramo especial abre lo que el general cierra (Spec 24); el feriado no.
  const abreEspecial = abreTramos(especiales, ec);

  if (
    ec.minutosDelDia % (horario.franjaMin ?? 30) !== 0 ||
    ec.segundo !== 0 ||
    leido.fraccionNoCero
  ) {
    errores.push({ campo, mensaje: mensajes.franja });
  }
  if (
    !abreEspecial &&
    (ec.minutosDelDia < aMinutos(horario.desde) ||
      ec.minutosDelDia > aMinutos(horario.hasta))
  ) {
    errores.push({
      campo,
      mensaje: mensajes.horario(horario.desde, horario.hasta),
    });
  }
  if (!abreEspecial && !horario.dias.includes(ec.diaSemana)) {
    errores.push({ campo, mensaje: mensajes.finDeSemana });
  }
  if (feriados.includes(ec.fecha)) {
    errores.push({ campo, mensaje: mensajes.feriado });
  }
  return { instante: leido.instante, fecha: ec.fecha };
}

/**
 * Valida el horario de una reserva.
 * @param {{ inicio: string, fin: string }} rango ISO 8601 con zona.
 * @param {{ ahora: Date, horario?: object, especiales?: object[], feriados?: string[], finSemestre?: string, idioma?: "es" | "en" }} contexto
 *   `horario` es el general (de la base de datos); `especiales`, los tramos que abren lo que el general cierra.
 *   `idioma` (Spec 42): el de los mensajes; sin él, español.
 * @returns {{ campo: "inicio" | "fin" | "rango", mensaje: string }[]} vacía si es válido.
 */
function validarRango(rango, contexto = {}) {
  const { inicio, fin } = rango ?? {};
  const idioma = contexto.idioma === "en" ? "en" : "es";
  const reglas = {
    horario: contexto.horario ?? HORARIO_GENERAL,
    especiales: Array.isArray(contexto.especiales) ? contexto.especiales : [],
    feriados: Array.isArray(contexto.feriados) ? contexto.feriados : [],
    mensajes: MENSAJES[idioma],
  };
  const errores = [];

  const ini = validarCampo("inicio", inicio, reglas, errores);
  const fn = validarCampo("fin", fin, reglas, errores);

  if (ini && fn && fn.instante <= ini.instante) {
    errores.push({ campo: "rango", mensaje: reglas.mensajes.orden });
  }
  const ahora = contexto.ahora;
  if (ini && ahora instanceof Date && ini.instante < ahora.valueOf()) {
    errores.push({ campo: "rango", mensaje: reglas.mensajes.pasado });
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
      mensaje: reglas.mensajes.finSemestre(fechaLarga(finSemestre, idioma)),
    });
  }
  return errores;
}

module.exports = {
  HORARIO_GENERAL,
  validarRango,
  fechaLarga,
  validarTramo,
  validarHorarioEspecial,
  abreEn,
  textoHorario,
  tocaResumen,
  RESUMEN_HASTA,
  MENSAJES,
};
