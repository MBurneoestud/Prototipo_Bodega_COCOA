// Correos sin enviar (Spec 27; CA-5.1.3, DD-24). La API manda `que` y `para`
// en español; aquí se arman en el idioma de la pantalla (RN-42) con `tipo`,
// `destino` y el nombre del estudiante, con las mismas reglas que
// src/correos/pendientes.js.
import { texto, textoCon } from "../textos/index.js";
import { formatoMomento } from "./fechas.js";

// La clave del «qué»: el de aprobación a los admins o a seguridad es «Reserva aprobada de…».
function claveQue({ tipo, destino }) {
  if (tipo === "nueva solicitud") return "correos.que.nuevaSolicitud";
  if (tipo === "rechazo") return "correos.que.rechazo";
  if (tipo === "recordatorio") return "correos.que.recordatorio"; // Spec 38
  if (tipo === "retraso") return "correos.que.retraso";
  // Spec 37
  if (tipo === "modificación") {
    return destino === "estudiante"
      ? "correos.que.cambio"
      : "correos.que.modificada";
  }
  if (tipo === "cancelación") return "correos.que.cancelada";
  return destino === "estudiante"
    ? "correos.que.aprobacion"
    : "correos.que.aprobada";
}

export function nombrarCorreo({ tipo, destino, estudianteNombre }) {
  const nombre = estudianteNombre?.trim() || null;
  const quien = nombre ?? texto("correos.unEstudiante");
  const para =
    destino === "admins"
      ? texto("correos.para.admins")
      : destino === "seguridad"
        ? texto("correos.para.seguridad")
        : nombre
          ? textoCon("correos.para.estudiante", { nombre })
          : texto("correos.unEstudiante");
  return {
    que: textoCon(claveQue({ tipo, destino }), { nombre: quien }),
    para,
  };
}

// «2 correos no salieron después de 4 intentos.»
export const textoAvisoCorreos = (n) =>
  textoCon(n === 1 ? "correos.aviso.uno" : "correos.aviso.varios", { n });

// «Se envió el correo de nueva solicitud de Bruno Andrade.»
export function textoReintentoOk(correo) {
  const nombre =
    correo.estudianteNombre?.trim() || texto("correos.unEstudiante");
  return textoCon("correos.enviado", {
    tipo: texto(`${claveQue(correo)}.tipo`),
    nombre,
  });
}

// «4 intentos · último jue 3 dic · 10:40»
export const textoIntentos = ({ intentos, ultimoIntento }) =>
  textoCon("correos.intentos", {
    n: intentos,
    ultimo: formatoMomento(ultimoIntento),
  });
