// Textos armados de las incidencias del estudiante (Spec 35, HU-4.7; S62),
// sin React. Los tipos llegan como códigos y se nombran en el idioma de la
// pantalla (RN-42).
import { texto, textoCon } from "../textos/index.js";
import { fechaCortaDia } from "../formato.js";
import { formatoRango, lista } from "../reserva/fechas.js";

const nombreTipo = (tipo) => texto(`incidencias.tipo.${tipo}`);

// «Daño», «Bloqueo · hasta el vie 1 ene», «Entrega tardía · 2 días».
export function tituloIncidencia(i) {
  if (i.tipo === "bloqueo") {
    return textoCon("incidencias.bloqueoHasta", {
      fecha: fechaCortaDia(i.bloqueadoHasta),
    });
  }
  if (i.tipo === "entrega_tardia") {
    return textoCon(
      i.diasRetraso === 1
        ? "incidencias.tardiaUno"
        : "incidencias.tardiaVarios",
      { n: i.diasRetraso },
    );
  }
  return nombreTipo(i.tipo);
}

export const fechaIncidencia = (i) => fechaCortaDia(i.fecha);

// «Reserva del jue 3 dic · 10:00 – 13:00».
export const lineaReserva = (reserva) =>
  textoCon("incidencias.reserva", {
    rango: formatoRango(reserva.inicio, reserva.fin),
  });

// «Registrada por Luis Daniel» o, si se registró sola, cómo y quién: «Se
// registró al marcar «Devuelta» · Santiago». Sin nombre (un admin sin perfil),
// sin él.
export function lineaAutor(i) {
  const nombre = i.registradaPor;
  const automatica = ["bloqueo", "entrega_tardia", "no_retiro"].includes(
    i.tipo,
  );
  if (!automatica) {
    return nombre
      ? textoCon("incidencias.porManual", { nombre })
      : texto("incidencias.porManualSinNombre");
  }
  const como = texto(`incidencias.por.${i.tipo}`);
  return nombre ? `${como} · ${nombre}` : como;
}

// «La anuló la incidencia del jue 10 dic.»
export const lineaAnulada = (i) =>
  textoCon("incidencias.anulo", { fecha: fechaCortaDia(i.anuladaPor.fecha) });

// «Anula el daño del mié 9 dic.»
export const lineaAnula = (i) =>
  textoCon("incidencias.anula", {
    objeto: texto(`incidencias.objeto.${i.anula.tipo}`),
    fecha: fechaCortaDia(i.anula.fecha),
  });

// «Registraste un daño en el historial de Ana Torres.»
export const textoRegistrada = (tipo, nombre) =>
  textoCon("incidencias.registrada", {
    objeto: texto(`incidencias.unObjeto.${tipo}`),
    nombre,
  });

// Los mensajes de la API (en español, src/dominio/incidencias.js) en el idioma
// de la pantalla; uno que no se conoce pasa igual.
const ERRORES = {
  "Elige el tipo.": "incidencia.error.sinTipo",
  "Elige un tipo de la lista.": "incidencia.error.tipo",
  "Elige una fecha.": "incidencia.error.fecha",
  "La fecha no puede ser posterior a hoy.": "incidencia.error.futura",
  "Escribe qué pasó.": "incidencia.error.nota",
  "La nota puede tener hasta 500 caracteres.": "incidencia.error.notaLarga",
  "Elige una de sus reservas.": "incidencia.error.reserva",
  "Solo una incidencia «Otra» anula a otra.": "incidencia.error.anulaSoloOtra",
  "Elige una incidencia de este estudiante que no esté anulada.":
    "incidencia.error.anula",
};
export const errorIncidencia = (mensaje) =>
  ERRORES[mensaje] ? texto(ERRORES[mensaje]) : mensaje;

// Mensajes de un campo vacío: van en «Falta…»; los demás, en «Revisa…».
const VACIOS = new Set([
  "Elige el tipo.",
  "Elige una fecha.",
  "Escribe qué pasó.",
]);
const CAMPOS = ["tipo", "fecha", "reservaId", "anulaId", "nota"];

// «Falta el tipo y la nota. No se registró nada.» (DD-05). `detalles` son los
// de la API, con los mensajes en español.
export function avisoErrores(detalles) {
  const con = CAMPOS.filter((c) => detalles[c]);
  const nombres = (cs) => lista(cs.map((c) => texto(`incidencia.campo.${c}`)));
  const falta = con.filter((c) => VACIOS.has(detalles[c]));
  const revisa = con.filter((c) => !VACIOS.has(detalles[c]));
  const partes = [];
  if (falta.length) {
    partes.push(textoCon("incidencia.falta", { lista: nombres(falta) }));
  }
  if (revisa.length) {
    partes.push(textoCon("incidencia.revisa", { lista: nombres(revisa) }));
  }
  partes.push(texto("incidencia.nadaRegistrado"));
  return partes.join(" ");
}

// «Daño · mié 9 dic»: una opción de «Anula (opcional)».
export const opcionAnula = (i) =>
  `${nombreTipo(i.tipo)} · ${fechaCortaDia(i.fecha)}`;

// Las que todavía se pueden anular: las que nadie anuló (CA-4.7.6).
export const anulables = (incidencias) =>
  incidencias.filter((i) => !i.anuladaPor);
