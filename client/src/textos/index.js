import es from "./es.js";
import en from "./en.js";

// Ningún componente escribe textos de interfaz directamente: los pide aquí.
// El español es el idioma por defecto (RN-42); el selector de idioma llega con su spec.
const textos = { es, en };
const idioma = "es";

export function texto(clave) {
  const valor = textos[idioma][clave] ?? textos.es[clave];
  if (valor === undefined) {
    throw new Error(`Falta el texto «${clave}»`);
  }
  return valor;
}

// Nombre del catálogo en el idioma de la pantalla: en inglés, el `nombreEn`
// si lo tiene; si no, el español (S50).
export const nombreEnIdioma = (nombre, nombreEn) =>
  idioma === "en" && nombreEn ? nombreEn : nombre;

// Texto con valores: «Estudiantes ({n})» + { n: 3 } → «Estudiantes (3)».
export function textoCon(clave, valores) {
  return texto(clave).replace(/\{(\w+)\}/g, (marca, nombre) =>
    Object.hasOwn(valores, nombre) ? String(valores[nombre]) : marca,
  );
}
