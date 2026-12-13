// Incidencias del estudiante (Spec 35; HU-4.7; S62). Funciones puras: la
// validación del formulario y los días de una entrega tardía, con la misma
// regla que el trigger de 019_incidencias.sql.

const { esFechaReal } = require("./cuentas");

const TIPOS_MANUALES = ["dano", "extravio", "multa", "otra"];
const LARGO_NOTA = 500;
const ENTERO = /^[1-9]\d*$/;
const DIA_MS = 24 * 60 * 60 * 1000;

const MENSAJES = {
  sinTipo: "Elige el tipo.",
  tipo: "Elige un tipo de la lista.",
  fecha: "Elige una fecha.",
  futura: "La fecha no puede ser posterior a hoy.",
  nota: "Escribe qué pasó.",
  notaLarga: `La nota puede tener hasta ${LARGO_NOTA} caracteres.`,
  reserva: "Elige una de sus reservas.",
  anulaSoloOtra: "Solo una incidencia «Otra» anula a otra.",
  anula: "Elige una incidencia de este estudiante que no esté anulada.",
};

// null si viene vacío; el número si es un entero positivo; NaN si no.
function leerId(valor) {
  if (valor === undefined || valor === null || valor === "") return null;
  return ENTERO.test(String(valor)) ? Number(valor) : NaN;
}

// Valida el cuerpo de POST /:id/incidencias (CA-4.7.3). `hoy` es la fecha de
// Ecuador en "AAAA-MM-DD". Devuelve todos los problemas a la vez.
function validarIncidencia(cuerpo, hoy) {
  const { tipo, fecha, reservaId, anulaId, nota } = cuerpo ?? {};
  const detalles = {};

  if (tipo === undefined || tipo === null || tipo === "") {
    detalles.tipo = MENSAJES.sinTipo;
  } else if (!TIPOS_MANUALES.includes(tipo)) {
    detalles.tipo = MENSAJES.tipo;
  }

  if (!esFechaReal(fecha)) detalles.fecha = MENSAJES.fecha;
  else if (fecha > hoy) detalles.fecha = MENSAJES.futura;

  const limpia = typeof nota === "string" ? nota.trim() : "";
  if (limpia === "") detalles.nota = MENSAJES.nota;
  else if (limpia.length > LARGO_NOTA) detalles.nota = MENSAJES.notaLarga;

  const reserva = leerId(reservaId);
  if (Number.isNaN(reserva)) detalles.reservaId = MENSAJES.reserva;

  const anula = leerId(anulaId);
  if (anula !== null && tipo !== "otra" && !detalles.tipo) {
    detalles.anulaId = MENSAJES.anulaSoloOtra;
  } else if (Number.isNaN(anula)) {
    detalles.anulaId = MENSAJES.anula;
  }

  return {
    datos: { tipo, fecha, reservaId: reserva, anulaId: anula, nota: limpia },
    detalles,
  };
}

// Días de retraso de una devolución: hasta 24 h tarde es 1 día; a tiempo, 0
// (CA-4.7.4).
function diasDeRetraso(fin, devueltaEn) {
  const tarde = new Date(devueltaEn) - new Date(fin);
  return tarde > 0 ? Math.ceil(tarde / DIA_MS) : 0;
}

module.exports = {
  TIPOS_MANUALES,
  MENSAJES_INCIDENCIA: MENSAJES,
  validarIncidencia,
  diasDeRetraso,
};
