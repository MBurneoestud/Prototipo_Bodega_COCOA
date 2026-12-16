import es from "./es.js";
import en from "./en.js";

// Ningún componente escribe textos de interfaz directamente: los pide aquí.
// El español es el idioma por defecto (RN-42). «en» en localStorage
// («cocoa.idioma») muestra el inglés; lo guarda el enlace de idioma de la
// barra (Spec 42, S68). No se mira el idioma del navegador (CA-1.8.1).
const textos = { es, en };
const CLAVE = "cocoa.idioma";
const almacenPorDefecto = () => globalThis.localStorage;

// `almacen` se inyecta para los tests.
export function leerIdioma(almacen = almacenPorDefecto()) {
  try {
    return almacen?.getItem(CLAVE) === "en" ? "en" : "es";
  } catch {
    return "es"; // almacenamiento bloqueado (SecurityError): la app igual arranca
  }
}

// Guarda «es» o «en»; quien llama recarga la página (CA-1.8.2).
export function cambiarIdioma(nuevo, almacen = almacenPorDefecto()) {
  try {
    almacen?.setItem(CLAVE, nuevo === "en" ? "en" : "es");
  } catch {
    // Bloqueado (CA-42.9): la página sigue en el idioma de ahora.
  }
}

// Exportado para la búsqueda del catálogo (Spec 31), que compara en este idioma.
export const idioma = leerIdioma();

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

// Lo mismo para las descripciones del catálogo (Spec 42, CA-1.8.7).
export const descripcionEnIdioma = (descripcion, descripcionEn) =>
  idioma === "en" && descripcionEn ? descripcionEn : descripcion;

// Texto con valores: «Estudiantes ({n})» + { n: 3 } → «Estudiantes (3)».
export function textoCon(clave, valores) {
  return texto(clave).replace(/\{(\w+)\}/g, (marca, nombre) =>
    Object.hasOwn(valores, nombre) ? String(valores[nombre]) : marca,
  );
}
