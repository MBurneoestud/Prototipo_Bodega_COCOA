// Reporte de uso (Spec 40; HU-5.6; RN-41, S41, S67): cuántas reservas
// retiradas o devueltas tuvo cada producto, kit y espacio entre dos fechas.
const { hoyEnEcuador } = require("./cuentas");

const MENSAJES = {
  vacia: "Elige una fecha.",
  orden: "La fecha «Desde» tiene que ser anterior a «Hasta».",
};

const ESTADOS_QUE_CUENTAN = ["retirada", "devuelta"];

// AAAA-MM-DD de un día que existe.
function fechaValida(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === v;
}

/**
 * @returns {{ datos: { desde: string, hasta: string } } | { detalles: Record<string, string> }}
 */
function validarFechasReporte({ desde, hasta } = {}) {
  const detalles = {};
  if (!fechaValida(desde)) detalles.desde = MENSAJES.vacia;
  if (!fechaValida(hasta)) detalles.hasta = MENSAJES.vacia;
  if (!detalles.desde && !detalles.hasta && desde > hasta) {
    detalles.desde = MENSAJES.orden;
  }
  if (Object.keys(detalles).length > 0) return { detalles };
  return { datos: { desde, hasta } };
}

/**
 * catalogo: { productos: [{id, name, name_en, category_id, space_id}],
 *   unidades: [{id, product_id}], kits: [{id, name, name_en}],
 *   espacios: [{id, name, name_en, status}], categorias: [{id, name, name_en}] }
 * @returns {{ puesto, tipo, id, nombre, nombreEn, categoria, categoriaEn, reservas }[]}
 */
function armarReporte({ reservas, items, catalogo, desde, hasta }) {
  const categorias = new Map(catalogo.categorias.map((c) => [c.id, c]));
  const productoDeUnidad = new Map(
    catalogo.unidades.map((u) => [u.id, u.product_id]),
  );
  const productos = new Map(catalogo.productos.map((p) => [p.id, p]));

  const filas = new Map();
  const agregar = (tipo, id, nombre, nombreEn, categoria = null) =>
    filas.set(`${tipo}:${id}`, {
      tipo,
      id,
      nombre,
      nombreEn: nombreEn || null,
      categoria: categoria?.name ?? null,
      categoriaEn: categoria?.name_en || null,
      reservas: 0,
    });
  for (const p of catalogo.productos) {
    // Los productos de estaciones van en su espacio.
    if (p.space_id == null) {
      agregar(
        "producto",
        p.id,
        p.name,
        p.name_en,
        categorias.get(p.category_id),
      );
    }
  }
  for (const k of catalogo.kits) agregar("kit", k.id, k.name, k.name_en);
  for (const e of catalogo.espacios) {
    if (e.status !== "baja") agregar("espacio", e.id, e.name, e.name_en);
  }

  const cuentan = new Set(
    reservas
      .filter((r) => ESTADOS_QUE_CUENTAN.includes(r.estado))
      .filter((r) => {
        const dia = hoyEnEcuador(new Date(r.inicio));
        return dia !== null && dia >= desde && dia <= hasta;
      })
      .map((r) => r.id),
  );

  // Una reserva suma 1 por ítem, aunque lleve varias unidades del mismo.
  const vistos = new Set();
  for (const it of items) {
    if (!cuentan.has(it.reserva_id)) continue;
    let clave = null;
    if (it.tipo === "kit") clave = `kit:${it.kit_id}`;
    else if (it.tipo === "espacio") clave = `espacio:${it.space_id}`;
    else {
      const idProducto = productoDeUnidad.get(it.asset_id) ?? it.product_id;
      const p = productos.get(idProducto);
      if (p)
        clave =
          p.space_id != null ? `espacio:${p.space_id}` : `producto:${p.id}`;
    }
    const fila = clave && filas.get(clave);
    if (!fila || vistos.has(`${it.reserva_id}|${clave}`)) continue;
    vistos.add(`${it.reserva_id}|${clave}`);
    fila.reservas += 1;
  }

  return [...filas.values()]
    .sort(
      (a, b) =>
        b.reservas - a.reservas || a.nombre.localeCompare(b.nombre, "es"),
    )
    .map((f, i) => ({ puesto: i + 1, ...f }));
}

module.exports = {
  validarFechasReporte,
  armarReporte,
  MENSAJES,
  ESTADOS_QUE_CUENTAN,
};
