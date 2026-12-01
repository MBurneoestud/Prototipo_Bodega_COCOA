// Cuándo una respuesta de la API significa que la sesión ya no sirve (Spec 06,
// CA-1.4.5), sin React ni DOM. La API manda `codigo` en los 403 de
// requerirSesion; el 403 de requerirAdmin no lo lleva porque la sesión sigue
// siendo válida (solo no tiene permiso para esa ruta).

const CODIGOS_DE_CUENTA = new Set([
  "cuenta_de_baja",
  "cuenta_bloqueada",
  "dominio_no_permitido",
]);

export function debeCerrarSesion(status, cuerpo) {
  if (status === 401) return true;
  return status === 403 && CODIGOS_DE_CUENTA.has(cuerpo?.codigo);
}
