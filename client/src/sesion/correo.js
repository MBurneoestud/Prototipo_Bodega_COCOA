// Validación del correo institucional en el cliente, sin React ni DOM.
// La usan la entrada (Spec 03) y pedir el enlace de recuperación (Spec 05).
// El servidor vuelve a validarlo (src/dominio/cuentas.js).

import { texto } from "../textos/index.js";

// Mismos dominios que src/dominio/cuentas.js (S54).
const DOMINIO_USFQ = /^[^@\s]+@(estud\.)?usfq\.edu\.ec$/;

// "  Ana.Perez@ESTUD.usfq.edu.ec " → "ana.perez@estud.usfq.edu.ec" (CA-1.1.7).
export function normalizarCorreo(valor) {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

// Error de campo de un correo ya normalizado, o null si es válido (RN-02).
export function errorDeCorreo(correo) {
  if (!correo) return texto("entrar.error.correoVacio");
  if (!DOMINIO_USFQ.test(correo)) return texto("entrar.error.dominio");
  return null;
}
