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

// Texto con valores: «Estudiantes ({n})» + { n: 3 } → «Estudiantes (3)».
export function textoCon(clave, valores) {
  return texto(clave).replace(/\{(\w+)\}/g, (marca, nombre) =>
    Object.hasOwn(valores, nombre) ? String(valores[nombre]) : marca,
  );
}
