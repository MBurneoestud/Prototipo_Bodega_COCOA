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
