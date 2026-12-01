// Reglas de las cuentas: correo, rol y bloqueo (RN-02, RN-05, RN-06; S4, S36, S54).
// Funciones puras: no leen la base de datos, el reloj ni el entorno.
// La fecha de hoy se calcula en America/Guayaquil con Intl, nunca con los métodos
// locales de Date (S36).

const { fechaLarga } = require("./horario");

const ZONA = "America/Guayaquil";
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Una sola @, usuario no vacío y el dominio exacto (S54).
const ESTUDIANTE = /^[^@\s]+@estud\.usfq\.edu\.ec$/;
const ADMIN = /^[^@\s]+@usfq\.edu\.ec$/;

const formatoFecha = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// "  Ana.Perez@ESTUD.usfq.edu.ec " → "ana.perez@estud.usfq.edu.ec" (CA-1.1.7).
function normalizarCorreo(texto) {
  return typeof texto === "string" ? texto.trim().toLowerCase() : "";
}

// Rol según el dominio de un correo ya normalizado. null = dominio no permitido.
function rolPorCorreo(correo) {
  if (typeof correo !== "string") return null;
  if (ESTUDIANTE.test(correo)) return "estudiante";
  if (ADMIN.test(correo)) return "admin";
  return null;
}

// "AAAA-MM-DD" de hoy en Ecuador, o null si el instante no es válido.
function hoyEnEcuador(ahora) {
  if (!(ahora instanceof Date) || Number.isNaN(ahora.valueOf())) return null;
  const p = {};
  for (const { type, value } of formatoFecha.formatToParts(ahora)) {
    p[type] = value;
  }
  return `${p.year}-${p.month}-${p.day}`;
}

// true si hoy (en Ecuador) es igual o anterior a bloqueadoHasta: el bloqueo
// incluye ese día y desde el siguiente se vuelve a entrar (CA-1.4.1).
function bloqueoVigente(bloqueadoHasta, ahora) {
  if (typeof bloqueadoHasta !== "string" || !FECHA.test(bloqueadoHasta)) {
    return false;
  }
  const hoy = hoyEnEcuador(ahora);
  if (!hoy) return false;
  return hoy <= bloqueadoHasta;
}

function mensajeBloqueo(bloqueadoHasta) {
  return `Tu cuenta está bloqueada hasta el ${fechaLarga(bloqueadoHasta)}. Si crees que es un error, habla con la bodega.`;
}

module.exports = {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
};
