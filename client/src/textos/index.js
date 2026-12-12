import es from "./es.js";
import en from "./en.js";

// Ningún componente escribe textos de interfaz directamente: los pide aquí.
// El español es el idioma por defecto (RN-42). Spec 25 (CA-25.11): «en» en
// localStorage («cocoa.idioma») muestra el inglés, para capturas y tests.
// shortcut: sin selector visible, hasta la spec del selector de idioma (DT-12).
const textos = { es, en };
function leerIdioma() {
  try {
    return globalThis.localStorage?.getItem("cocoa.idioma") === "en"
      ? "en"
      : "es";
  } catch {
    return "es"; // almacenamiento bloqueado (SecurityError): la app igual arranca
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

// Texto con valores: «Estudiantes ({n})» + { n: 3 } → «Estudiantes (3)».
export function textoCon(clave, valores) {
  return texto(clave).replace(/\{(\w+)\}/g, (marca, nombre) =>
    Object.hasOwn(valores, nombre) ? String(valores[nombre]) : marca,
  );
}
