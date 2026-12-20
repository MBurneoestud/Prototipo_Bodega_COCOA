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

function mensajeBloqueo(bloqueadoHasta, idioma = "es") {
  if (idioma === "en") {
    return `Your account is blocked until ${fechaLarga(bloqueadoHasta, "en")}. If you think this is a mistake, talk to the equipment room.`;
  }
  return `Tu cuenta está bloqueada hasta el ${fechaLarga(bloqueadoHasta)}. Si crees que es un error, habla con la bodega.`;
}

const MENSAJES_BLOQUEO = {
  vacio: "Elige hasta qué fecha queda bloqueada.",
  pasada: "Elige una fecha que todavía no haya pasado.",
};

// true si "AAAA-MM-DD" es un día que existe (descarta 2026-02-30, 2026-13-01…).
function esFechaReal(texto) {
  if (typeof texto !== "string" || !FECHA.test(texto)) return false;
  const [anio, mes, dia] = texto.split("-").map(Number);
  const instante = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    instante.getUTCFullYear() === anio &&
    instante.getUTCMonth() === mes - 1 &&
    instante.getUTCDate() === dia
  );
}

// Fecha de fin de un bloqueo (HU-1.4, CA-1.4.2). Devuelve el mensaje del
// problema, o null si la fecha sirve. Hoy (en Ecuador) es válido.
function validarBloqueo(hasta, ahora) {
  if (!esFechaReal(hasta)) return MENSAJES_BLOQUEO.vacio;
  const hoy = hoyEnEcuador(ahora);
  if (!hoy || hasta < hoy) return MENSAJES_BLOQUEO.pasada;
  return null;
}

// "baja", "bloqueada" o "activa" a partir de una fila de `perfiles` (CA-1.4.1).
function estadoCuenta(perfil, ahora) {
  if (perfil?.dado_de_baja_en != null) return "baja";
  if (bloqueoVigente(perfil?.bloqueado_hasta, ahora)) return "bloqueada";
  return "activa";
}

const MENSAJES_ALTA = {
  correoVacio: "Escribe el correo institucional.",
  dominio:
    "El estudiante necesita un correo que termine en @estud.usfq.edu.ec.",
  nombre: "Escribe el nombre.",
  semestreVacio: "Escribe el semestre.",
  semestre: "Escribe el semestre como un número entero, por ejemplo 5.",
  // Spec 28 (RN-47).
  carreraVacia: "Elige la carrera.",
  carreraFuera: "Elige una carrera de la lista.",
  nivel: "Elige el nivel: 1, 2 o 3.",
  soloCine: "Solo Cine tiene nivel.",
};

// Carreras como códigos (Spec 28; S56, lista completa del 16 dic 2026 desde la
// Spec 44). El nombre en cada idioma lo pone quien la muestra. Cambiarla pide
// también una migración (el check, 026_carreras).
const NOMBRES_CARRERA = {
  publicidad: "Publicidad",
  periodismo: "Periodismo",
  diseno_comunicacional: "Diseño Gráfico: Diseño Comunicacional",
  diseno_medios_interactivos: "Diseño de Medios Interactivos",
  comunicacion: "Comunicación",
  cine: "Cine",
  diseno_modas: "Artes Visuales: Diseño de Modas",
  artes_visuales: "Artes Visuales",
  animacion_digital: "Animación Digital",
};
const CARRERAS = Object.keys(NOMBRES_CARRERA);

// Carrera y nivel (RN-47): Cine exige un nivel entero de 1 a 3 y las demás no
// lo aceptan. Devuelve { carrera, nivel, detalles }.
function leerCarrera(carrera, nivel) {
  const detalles = {};
  const vacia =
    carrera === undefined ||
    carrera === null ||
    (typeof carrera === "string" && carrera.trim() === "");
  if (vacia)
    return {
      carrera: null,
      nivel: null,
      detalles: { carrera: MENSAJES_ALTA.carreraVacia },
    };
  if (!CARRERAS.includes(carrera)) {
    return {
      carrera: null,
      nivel: null,
      detalles: { carrera: MENSAJES_ALTA.carreraFuera },
    };
  }
  if (carrera === "cine") {
    if (![1, 2, 3].includes(nivel)) detalles.nivel = MENSAJES_ALTA.nivel;
    return { carrera, nivel: detalles.nivel ? null : nivel, detalles };
  }
  if (nivel !== undefined && nivel !== null)
    detalles.nivel = MENSAJES_ALTA.soloCine;
  return { carrera, nivel: null, detalles };
}

// «Cine · nivel 2», «Periodismo»… o null sin carrera (Spec 28, lista de Cuentas).
function textoCarrera(academico) {
  const nombre = NOMBRES_CARRERA[academico?.carrera];
  if (!nombre) return null;
  return academico.carrera === "cine"
    ? `${nombre} · nivel ${academico.nivel}`
    : nombre;
}

// Solo dígitos, sin signo ni decimales ni notación científica.
const ENTERO = /^\d+$/;

// Semestre como entero de 1 en adelante, sin máximo (CA-1.2.4).
// Devuelve { valor } o { error }.
function leerSemestre(semestre) {
  if (semestre === undefined || semestre === null) {
    return { error: MENSAJES_ALTA.semestreVacio };
  }
  let texto;
  if (typeof semestre === "number") texto = String(semestre);
  else if (typeof semestre === "string") texto = semestre.trim();
  else return { error: MENSAJES_ALTA.semestre };
  if (texto === "") return { error: MENSAJES_ALTA.semestreVacio };
  if (!ENTERO.test(texto)) return { error: MENSAJES_ALTA.semestre };
  const valor = Number(texto);
  if (!Number.isSafeInteger(valor) || valor < 1) {
    return { error: MENSAJES_ALTA.semestre };
  }
  return { valor };
}

// Alta de una cuenta de estudiante (HU-1.2; RN-02, RN-03; Spec 28: carrera y nivel, RN-47).
// Devuelve { datos, detalles }: `detalles` tiene un mensaje por campo con problema,
// todos a la vez; si está vacío, `datos` está listo para guardar.
function validarAlta(cuerpo) {
  const { correo, nombre, semestre, carrera, nivel } = cuerpo ?? {};
  const detalles = {};

  const correoNormalizado = normalizarCorreo(correo);
  if (!correoNormalizado) detalles.correo = MENSAJES_ALTA.correoVacio;
  else if (rolPorCorreo(correoNormalizado) !== "estudiante") {
    detalles.correo = MENSAJES_ALTA.dominio;
  }

  const nombreLimpio = typeof nombre === "string" ? nombre.trim() : "";
  if (!nombreLimpio) detalles.nombre = MENSAJES_ALTA.nombre;

  const leido = leerSemestre(semestre);
  if (leido.error) detalles.semestre = leido.error;

  const academico = leerCarrera(carrera, nivel);
  Object.assign(detalles, academico.detalles);

  return {
    datos: {
      correo: correoNormalizado,
      nombre: nombreLimpio,
      semestre: leido.valor ?? null,
      carrera: academico.carrera,
      nivel: academico.nivel,
    },
    detalles,
  };
}

module.exports = {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
  validarAlta,
  validarBloqueo,
  estadoCuenta,
  // El perfil corrige el semestre con la misma validación (Spec 30).
  leerSemestre,
  CARRERAS,
  textoCarrera,
  // La bandeja del admin cuenta las reservas de hoy (Spec 13).
  hoyEnEcuador,
  // La fecha de una incidencia (Spec 35).
  esFechaReal,
};
