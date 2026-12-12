// Búsqueda en el catálogo del estudiante (Spec 31; HU-3.8; S59, DD-28), sin
// React. Filtra lo que GET /api/catalogo ya trajo para las fechas: así respeta
// los mismos estados y exclusiones que las pestañas (RN-28, S51).

// DD-08: el orden de las pestañas, y de los resultados.
export const PESTANAS = [
  "camaras",
  "audio",
  "luces",
  "otros",
  "kits",
  "espacios",
];

// «  Cámara » → «camara»: sin espacios en los extremos, minúsculas y sin
// tildes ni diéresis.
export const normalizarBusqueda = (texto) =>
  String(texto ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// [{ pestana, item }] cuyo nombre (en `idioma`: el inglés si lo tiene, S50)
// contiene el texto. Solo el nombre: ni descripción, ni marca, ni contenido.
export function buscarEnCatalogo(pestanas, texto, idioma) {
  const buscado = normalizarBusqueda(texto);
  if (!buscado) return [];
  return PESTANAS.flatMap((pestana) =>
    (pestanas?.[pestana] ?? [])
      .filter((item) => {
        const nombre =
          idioma === "en" && item.nombreEn ? item.nombreEn : item.nombre;
        return normalizarBusqueda(nombre).includes(buscado);
      })
      .map((item) => ({ pestana, item })),
  );
}

// Spec 32 (HU-4.10, S60, DD-29): el nombre contiene el texto, normalizados.
const coincide = (nombre, buscado) =>
  nombre != null && normalizarBusqueda(nombre).includes(buscado);

// Reservas de la bandeja cuyo nombre (el del estudiante o, en la de un
// profesor, su nota, DD-26) o ítem coincide, también las unidades asignadas
// dentro de un kit (DD-22). La nota de un estudiante no cuenta. Vacío → la
// misma lista.
export function filtrarReservas(reservas, texto) {
  const buscado = normalizarBusqueda(texto);
  if (!buscado) return reservas;
  return reservas.filter(
    (r) =>
      coincide(r.nombre, buscado) ||
      (r.items ?? []).some(
        (i) =>
          coincide(i.etiqueta, buscado) ||
          (i.piezas ?? []).some((p) => coincide(p, buscado)),
      ),
  );
}

// Cuentas cuyo nombre o correo coincide. Vacío → la misma lista.
export function filtrarCuentas(cuentas, texto) {
  const buscado = normalizarBusqueda(texto);
  if (!buscado) return cuentas;
  return cuentas.filter(
    (c) => coincide(c.nombre, buscado) || coincide(c.correo, buscado),
  );
}
