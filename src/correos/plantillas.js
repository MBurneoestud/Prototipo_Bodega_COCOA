// Plantillas de los correos de la reserva (Spec 11; HU-5.1, HU-5.2, HU-5.3).
// Funciones puras: reciben la reserva en el formato de la API (fechas ISO en
// UTC) y devuelven { asunto, texto }. Fechas y horas en hora de Ecuador (S36,
// CA-5.2.4) con Intl; los nombres de días y meses salen de las tablas de abajo,
// para no depender de los datos de idioma del servidor. Horas en 24 h.
// Solo en español hasta el alcance 32 (PRD §7, «Recorte del primer avance»).

const ZONA = "America/Guayaquil";

const DIAS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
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
const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const formatoEcuador = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Partes de la fecha en Ecuador: { anio, mes (1-12), dia, diaSemana (0-6), hora }.
function enEcuador(iso) {
  const partes = Object.fromEntries(
    formatoEcuador
      .formatToParts(new Date(iso))
      .map(({ type, value }) => [type, value]),
  );
  const anio = Number(partes.year);
  const mes = Number(partes.month);
  const dia = Number(partes.day);
  // El día de la semana de esa fecha de calendario (no depende de la zona).
  const diaSemana = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
  return { anio, mes, dia, diaSemana, hora: `${partes.hour}:${partes.minute}` };
}

// «jueves 3 de diciembre»
function fechaLarga(iso) {
  const f = enEcuador(iso);
  return `${DIAS[f.diaSemana]} ${f.dia} de ${MESES[f.mes - 1]}`;
}

// «jue 3 dic · 09:00»
function fechaCortaConHora(iso) {
  const f = enEcuador(iso);
  return `${DIAS_CORTOS[f.diaSemana]} ${f.dia} ${MESES_CORTOS[f.mes - 1]} · ${f.hora}`;
}

const hora = (iso) => enEcuador(iso).hora;

// «jue 3 dic · 09:00 – vie 4 dic · 17:00»
const rango = ({ inicio, fin }) =>
  `${fechaCortaConHora(inicio)} – ${fechaCortaConHora(fin)}`;

const lineasItems = (items) => items.map((it) => `- ${it.etiqueta}`).join("\n");

const nombreDe = (reserva) => reserva.estudiante?.nombre ?? "un estudiante";

function datosEstudiante(estudiante = {}) {
  return [
    `Estudiante: ${estudiante.nombre ?? "—"}`,
    `Correo: ${estudiante.correo ?? "—"}`,
    `Semestre: ${estudiante.semestre ?? "—"}`,
  ].join("\n");
}

// «Oculus quest #2», «Oculus quest #2 y 1 ítem más», «… y 2 ítems más».
function loReservado(items) {
  const [primero, ...resto] = items;
  if (resto.length === 0) return primero.etiqueta;
  const mas = resto.length === 1 ? "1 ítem más" : `${resto.length} ítems más`;
  return `${primero.etiqueta} y ${mas}`;
}

// Al admin, por cada solicitud nueva (CA-5.1.1).
function nuevaSolicitud({ reserva, urlCliente }) {
  const nota = reserva.nota?.trim() ? reserva.nota.trim() : "Sin nota";
  return {
    asunto: `Nueva solicitud de ${nombreDe(reserva)} · ${rango(reserva)}`,
    texto: [
      "Hay una solicitud de reserva nueva, pendiente de aprobación.",
      "",
      datosEstudiante(reserva.estudiante),
      "",
      `Fechas: ${rango(reserva)}`,
      "",
      "Ítems:",
      lineasItems(reserva.items),
      "",
      `Nota: ${nota}`,
      "",
      `Revísala en el panel: ${urlCliente}/admin/solicitudes`,
    ].join("\n"),
  };
}

// Al estudiante, al aprobar (CA-5.2.1, DD-06: sin artículo antes del ítem).
function aprobadaEstudiante({ reserva }) {
  return {
    asunto: "Tu reserva está aprobada",
    texto: [
      `Tu reserva de ${loReservado(reserva.items)} está aprobada. ` +
        `Retírala el ${fechaLarga(reserva.inicio)} desde las ${hora(reserva.inicio)}.`,
      "",
      lineasItems(reserva.items),
      "",
      `Devuélvela el ${fechaLarga(reserva.fin)} hasta las ${hora(reserva.fin)}.`,
    ].join("\n"),
  };
}

// Quién: el estudiante o, en la reserva de un profesor, su nota (DD-26).
const datosDeQuien = (reserva) =>
  reserva.profesor
    ? `Profesor: ${reserva.nombre ?? "—"}\nReserva hecha por el admin`
    : datosEstudiante(reserva.estudiante);

// Lo que llevan los correos a los admins y a seguridad (Spec 37).
const cuerpoAdmin = (primera, reserva, cierre) =>
  [
    primera,
    "",
    datosDeQuien(reserva),
    "",
    `Fechas: ${rango(reserva)}`,
    "",
    "Ítems:",
    lineasItems(reserva.items),
    ...(cierre ? ["", cierre] : []),
  ].join("\n");

// Al admin y a seguridad, al aprobar (RN-36), con el PDF y el Excel (Spec 37).
function aprobadaAdmin({ reserva }) {
  return {
    asunto: `Reserva aprobada · ${quien(reserva)} · ${rango(reserva)}`,
    texto: cuerpoAdmin(
      "Se aprobó esta reserva.",
      reserva,
      "Van adjuntos el PDF y el Excel de la reserva.",
    ),
  };
}

// Spec 37 (CA-5.3.4, S39): al admin y a seguridad, al cambiar los ítems de
// una reserva aprobada, con el PDF y el Excel nuevos.
function modificadaAdmin({ reserva }) {
  return {
    asunto: `Reserva modificada · ${quien(reserva)} · ${rango(reserva)}`,
    texto: cuerpoAdmin(
      "Se modificó esta reserva aprobada.",
      reserva,
      "El PDF y el Excel adjuntos reemplazan a los anteriores.",
    ),
  };
}

// Spec 37 (CA-5.3.4): al estudiante, la reserva actualizada.
function modificadaEstudiante({ reserva }) {
  return {
    asunto: "Tu reserva cambió",
    texto: [
      `La bodega cambió los ítems de tu reserva. Retírala el ` +
        `${fechaLarga(reserva.inicio)} desde las ${hora(reserva.inicio)}.`,
      "",
      lineasItems(reserva.items),
      "",
      `Devuélvela el ${fechaLarga(reserva.fin)} hasta las ${hora(reserva.fin)}.`,
    ].join("\n"),
  };
}

// Spec 37 (CA-5.3.5, S39): al admin y a seguridad, cuando el estudiante
// cancela una reserva aprobada. Sin adjuntos.
function canceladaAdmin({ reserva }) {
  return {
    asunto: `Reserva cancelada · ${quien(reserva)} · ${rango(reserva)}`,
    texto: cuerpoAdmin(
      "Se canceló esta reserva aprobada. Ya no hay que entregarla.",
      reserva,
    ),
  };
}

// Al estudiante, al rechazar. Sin motivo (RN-21).
function rechazadaEstudiante({ reserva }) {
  return {
    asunto: "Tu solicitud no fue aprobada",
    texto:
      `Tu solicitud de reserva del ${fechaLarga(reserva.inicio)} desde las ` +
      `${hora(reserva.inicio)} no fue aprobada. Si tienes dudas, habla con la bodega.`,
  };
}

// «hoy» si `iso` cae el mismo día que `ahora` en Ecuador; si no, «el jueves 3
// de diciembre» (Spec 38: un aviso cerca de la medianoche).
function cuando(iso, ahora) {
  const a = enEcuador(iso);
  const b = enEcuador(ahora);
  const mismoDia = a.anio === b.anio && a.mes === b.mes && a.dia === b.dia;
  return mismoDia ? "hoy" : `el ${fechaLarga(iso)}`;
}

// Al estudiante, unos 10 min antes del inicio (Spec 38; CA-5.4.1, RN-37).
function recordatorioEstudiante({ reserva, ahora }) {
  return {
    asunto: `Tu reserva empieza a las ${hora(reserva.inicio)}`,
    texto:
      `Tu reserva de ${loReservado(reserva.items)} empieza ` +
      `${cuando(reserva.inicio, ahora)} a las ${hora(reserva.inicio)}. ` +
      "Retírala en la bodega.",
  };
}

// Al estudiante, 30 min o más después del vencimiento (Spec 38; CA-5.4.4, RN-38).
function retrasoEstudiante({ reserva, ahora }) {
  return {
    asunto: `Tu reserva venció a las ${hora(reserva.fin)}`,
    texto:
      `Tu reserva de ${loReservado(reserva.items)} venció ` +
      `${cuando(reserva.fin, ahora)} a las ${hora(reserva.fin)}. ` +
      "Devuélvela en la bodega lo antes posible.",
  };
}

// ---------------------------------------------------------------- Spec 39

// «jue 3 dic»
function fechaCorta(iso) {
  const f = enEcuador(iso);
  return `${DIAS_CORTOS[f.diaSemana]} ${f.dia} ${MESES_CORTOS[f.mes - 1]}`;
}

// Como `rango`, pero el mismo día va una sola vez: «vie 4 dic · 09:00 – 13:00».
const rangoCorto = (reserva) =>
  fechaCorta(reserva.inicio) === fechaCorta(reserva.fin)
    ? `${fechaCortaConHora(reserva.inicio)} – ${hora(reserva.fin)}`
    : rango(reserva);

// El nombre de la bandeja: el del estudiante o, de un profesor, su nota (Spec 29).
const quien = (reserva) => reserva.nombre ?? nombreDe(reserva);

function seccion(titulo, lineas, cierre) {
  if (!lineas?.length) return null;
  return [
    `${titulo} (${lineas.length})`,
    ...lineas.map((l) => `- ${l}`),
    ...(cierre ? [cierre] : []),
  ].join("\n");
}

// A los admins, una vez al día que la bodega abre (CA-5.5.1 a CA-5.5.4, S66).
// Las reservas vienen en el formato de la bandeja; `mantenimiento`, como
// etiquetas («Sony PXW-Z90V #3», «Estudio Podcast»).
function resumenDiario({
  hoy,
  pendientes = [],
  retiros = [],
  devoluciones = [],
  atrasadas = [],
  mantenimiento = [],
  urlCliente,
}) {
  const secciones = [
    seccion(
      "Por aprobar",
      pendientes.map(
        (r) => `${quien(r)} · ${rangoCorto(r)} · ${loReservado(r.items)}`,
      ),
    ),
    seccion(
      "Retiros de hoy",
      retiros.map(
        (r) => `${hora(r.inicio)} · ${quien(r)} · ${loReservado(r.items)}`,
      ),
    ),
    seccion(
      "Devoluciones de hoy",
      devoluciones.map(
        (r) => `${hora(r.fin)} · ${quien(r)} · ${loReservado(r.items)}`,
      ),
    ),
    seccion(
      "Atrasadas",
      atrasadas.map(
        (r) =>
          `${quien(r)} · venció el ${fechaCortaConHora(r.fin)} · ${loReservado(r.items)}`,
      ),
    ),
    seccion(
      "En mantenimiento",
      mantenimiento,
      "Siguen en mantenimiento hasta que los marques como disponibles.",
    ),
  ].filter(Boolean);
  return {
    asunto: `Resumen de la bodega · ${fechaCorta(hoy)}`,
    texto: [
      ...(secciones.length
        ? secciones
        : ["Hoy no hay reservas ni unidades en mantenimiento."]),
      `Revisa las solicitudes en el panel: ${urlCliente}/admin/solicitudes`,
    ].join("\n\n"),
  };
}

module.exports = {
  // Spec 37: los formatos de fecha del PDF y del Excel.
  enEcuador,
  fechaLarga,
  fechaCortaConHora,
  resumenDiario,
  nuevaSolicitud,
  aprobadaEstudiante,
  aprobadaAdmin,
  modificadaAdmin,
  modificadaEstudiante,
  canceladaAdmin,
  rechazadaEstudiante,
  recordatorioEstudiante,
  retrasoEstudiante,
};
