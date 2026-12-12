// Textos armados del perfil del estudiante (Spec 30, HU-4.6), sin React.
import { texto, textoCon } from "../textos/index.js";
import { fechaCorta } from "../formato.js";
import { etiquetaItem } from "../reserva/bandeja.js";

const semestre = (n) => textoCon("cuentas.semestreTexto", { n });

// «Sony FS5 #2 y 1 ítem más»: el primer ítem y cuántos más tiene la reserva.
export function resumenItems(etiquetas) {
  if (etiquetas.length === 0) return "";
  const primero = etiquetaItem(etiquetas[0]);
  const resto = etiquetas.length - 1;
  if (resto === 0) return primero;
  return textoCon(resto === 1 ? "perfil.unoMas" : "perfil.variosMas", {
    primero,
    n: resto,
  });
}

// «Actualizado el lun 10 ago» (S23).
export const textoActualizado = (iso) =>
  textoCon("perfil.actualizado", { fecha: fechaCorta(new Date(iso)) });

// «Ahora: 3.º semestre · actualizado el lun 10 ago», debajo del campo.
export const textoAhora = (cuenta) =>
  textoCon("perfil.ahora", {
    semestre: semestre(cuenta.semestre),
    fecha: fechaCorta(new Date(cuenta.semestreActualizadoEn)),
  });

// Los mensajes de semestre de la API (en español, Spec 04) en el idioma de la
// pantalla; uno que no se conoce pasa igual.
const ERRORES = {
  "Escribe el semestre.": "perfil.error.vacio",
  "Escribe el semestre como un número entero, por ejemplo 5.":
    "perfil.error.entero",
};
export const errorSemestre = (mensaje) =>
  ERRORES[mensaje] ? texto(ERRORES[mensaje]) : mensaje;

// «Guardaste el semestre de Ana Torres: 4.º semestre.»
export const textoGuardado = (nombre, n) =>
  textoCon("perfil.guardado", { nombre, semestre: semestre(n) });
