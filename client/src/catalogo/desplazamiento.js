// Al cambiar de categoría con la página bajada (Spec 17, CA-17.3): si el
// comienzo de la lista ya pasó por debajo de la cabecera fija, la vista vuelve
// a él, justo debajo de la cabecera. Si no, la página no se mueve.
// `inicioLista` es la posición del comienzo de la lista en la página, no en la
// ventana. Devuelve el scrollY de destino, o null si no hay que moverse.
export function desplazamientoAlCambiarPestana({
  scrollY,
  inicioLista,
  altoCabecera,
}) {
  const destino = inicioLista - altoCabecera;
  return scrollY > destino ? destino : null;
}
