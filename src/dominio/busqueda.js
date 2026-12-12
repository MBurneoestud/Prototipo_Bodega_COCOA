// Búsqueda del panel (Spec 32; HU-4.10, S60, DD-29).

// «  Cámara » → «camara». Misma regla que client/src/catalogo/busqueda.js
// (Spec 31): uno es CommonJS y el otro ESM; un test comprueba que den lo mismo.
const normalizarBusqueda = (texto) =>
  String(texto ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// «#3», «# 3», «#03» → 3; cualquier otro texto → null.
function numeroDeUnidad(texto) {
  const m = /^#\s*(\d{1,9})$/.exec(String(texto ?? "").trim());
  return m ? Number(m[1]) : null;
}

const coincide = (nombre, texto) =>
  nombre != null &&
  normalizarBusqueda(nombre).includes(normalizarBusqueda(texto));

module.exports = { normalizarBusqueda, numeroDeUnidad, coincide };
