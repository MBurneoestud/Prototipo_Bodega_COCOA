// Carrera y nivel del estudiante en el panel (Spec 28; HU-1.6, RN-47, DD-25).
// La API guarda y devuelve códigos; aquí se nombran en el idioma de la
// pantalla (RN-42). Lista completa de S56 (Spec 44), en el orden del cliente:
// es el orden de la lista desplegable.
import { texto, textoCon } from "../textos/index.js";

export const CARRERAS = [
  "publicidad",
  "periodismo",
  "diseno_comunicacional",
  "diseno_medios_interactivos",
  "comunicacion",
  "cine",
  "diseno_modas",
  "artes_visuales",
  "animacion_digital",
];
export const NIVELES = [1, 2, 3];

// «Cine · nivel 2», «Periodismo»…, o null sin carrera.
export function textoCarrera({ carrera, nivel } = {}) {
  if (!CARRERAS.includes(carrera)) return null;
  const nombre = texto(`carrera.${carrera}`);
  return carrera === "cine"
    ? textoCon("cuentas.carreraConNivel", { carrera: nombre, nivel })
    : nombre;
}

// «Creamos la cuenta de Ana Torres (Cine · nivel 2). Le enviamos…»
export const textoExitoAlta = (cuenta) =>
  textoCon("cuentas.exito", {
    nombre: cuenta.nombre,
    carrera: textoCarrera(cuenta) ?? texto("cuentas.sinCarrera"),
    correo: cuenta.correo,
  });

// Los mensajes de carrera y nivel de la API (en español) en el idioma de la
// pantalla; uno que no se conoce pasa igual.
const ERRORES = {
  "Elige la carrera.": "cuentas.error.carreraVacia",
  "Elige una carrera de la lista.": "cuentas.error.carreraFuera",
  "Elige el nivel: 1, 2 o 3.": "cuentas.error.nivel",
  "Solo Cine tiene nivel.": "cuentas.error.soloCine",
};
export const errorCarrera = (mensaje) =>
  ERRORES[mensaje] ? texto(ERRORES[mensaje]) : mensaje;

// Teclado del grupo de nivel (radiogroup): las flechas dan la vuelta;
// Inicio y Fin van al primero y al último. Otra tecla: null.
export function moverNivel(actual, tecla) {
  const i = NIVELES.indexOf(actual);
  const n = NIVELES.length;
  if (tecla === "Home") return NIVELES[0];
  if (tecla === "End") return NIVELES[n - 1];
  if (tecla === "ArrowRight" || tecla === "ArrowDown") {
    return NIVELES[(i + 1) % n];
  }
  if (tecla === "ArrowLeft" || tecla === "ArrowUp") {
    return NIVELES[i === -1 ? n - 1 : (i - 1 + n) % n];
  }
  return null;
}
