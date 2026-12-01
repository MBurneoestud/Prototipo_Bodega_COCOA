// Formatos de fecha para la interfaz, en hora de Ecuador (S36).
// Se calcula con Intl y Date.UTC, nunca con los métodos locales de Date.
import { texto, textoCon } from "./textos/index.js";

const partesEcuador = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guayaquil",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

// «mar 1 dic» (DESIGN.md, «Datos y textos»; DD-10).
export function fechaCorta(ahora) {
  const p = {};
  for (const { type, value } of partesEcuador.formatToParts(ahora)) {
    p[type] = Number(value);
  }
  const diaSemana = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return textoCon("fecha.corta", {
    dia: texto("fecha.dias")[diaSemana],
    numero: p.day,
    mes: texto("fecha.meses")[p.month - 1],
  });
}

// "AAAA-MM-DD" de hoy en Ecuador: el `min` del campo de fecha (Spec 06).
export function hoyEnEcuador(ahora) {
  const p = {};
  for (const { type, value } of partesEcuador.formatToParts(ahora)) {
    p[type] = value.padStart(2, "0");
  }
  return `${p.year}-${p.month}-${p.day}`;
}

// Partes de un día "AAAA-MM-DD" (un día del calendario, sin hora ni zona).
function partesDia(aaaammdd, sumarDias = 0) {
  const [anio, mes, dia] = aaaammdd.split("-").map(Number);
  const instante = new Date(Date.UTC(anio, mes - 1, dia + sumarDias));
  return {
    diaSemana: instante.getUTCDay(),
    numero: instante.getUTCDate(),
    mes: instante.getUTCMonth(),
  };
}

// «vie 18 dic»: etiqueta «Bloqueada hasta el vie 18 dic» (Spec 06).
export function fechaCortaDia(aaaammdd) {
  const p = partesDia(aaaammdd);
  return textoCon("fecha.corta", {
    dia: texto("fecha.dias")[p.diaSemana],
    numero: p.numero,
    mes: texto("fecha.meses")[p.mes],
  });
}

// «viernes 18 de diciembre»: fecha larga de los mensajes (DESIGN.md).
export function fechaLargaDia(aaaammdd) {
  const p = partesDia(aaaammdd);
  return textoCon("fecha.larga", {
    dia: texto("fecha.diasLargos")[p.diaSemana],
    numero: p.numero,
    mes: texto("fecha.mesesLargos")[p.mes],
  });
}

// «sábado 19»: el día después de "AAAA-MM-DD", desde el que se vuelve a entrar.
export function diaSiguiente(aaaammdd) {
  const p = partesDia(aaaammdd, 1);
  return textoCon("fecha.diaYNumero", {
    dia: texto("fecha.diasLargos")[p.diaSemana],
    numero: p.numero,
  });
}
