// Catálogo disponible en un rango (HU-2.1, HU-3.2; RN-17, RN-18, RN-28, RN-29,
// RN-34; S3, S17, S51; DD-08, DD-09).
// Función pura: recibe las filas de las vistas del estudiante, de `spaces` y de
// `ocupacion(inicio, fin)` y arma las seis pestañas en el formato de la API.
// Solo copia los campos públicos: nunca costo, serie, AIN ni notas (S51).
// `ocupacion` ya trae solo reservas aprobadas o retiradas que chocan con el
// rango, con los 30 min de separación (Spec 07): una pendiente nunca llega.

const { HORARIO_GENERAL, abreEn } = require("./horario");

const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];
const GRUPOS = new Set(["camaras", "audio", "luces", "otros"]);
const UNIDAD_VISIBLE = new Set(["disponible", "mantenimiento"]); // RN-28
const ESPACIO_VISIBLE = new Set(["disponible", "mantenimiento"]); // sin «baja»

const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");

// RN-34: como máximo dos fotos, sin null.
const fotosDe = (fila) => [fila.image_url, fila.image_url_2].filter(Boolean);

function resumirOcupacion(ocupacion) {
  const unidades = new Set();
  const kits = new Set();
  const espacios = new Set();
  const cantidades = new Map();
  for (const fila of ocupacion ?? []) {
    if (fila.tipo === "unidad") unidades.add(fila.asset_id);
    else if (fila.tipo === "kit") kits.add(fila.kit_id);
    else if (fila.tipo === "espacio") espacios.add(fila.space_id);
    else if (fila.tipo === "cantidad") {
      const previo = cantidades.get(fila.product_id) ?? 0;
      cantidades.set(fila.product_id, previo + Number(fila.cantidad ?? 0));
    }
  }
  return { unidades, kits, espacios, cantidades };
}

// Unidades visibles agrupadas por `clave` (producto, o espacio para las
// estaciones, Spec 23), ordenadas por número. `ocupada(u)` dice si está en uso.
function agruparUnidades(unidades, ocupada, clave, etiqueta) {
  const mapa = new Map();
  for (const u of unidades ?? []) {
    if (!UNIDAD_VISIBLE.has(u.status)) continue;
    // El estado propio manda: una unidad en mantenimiento se ve «mant.» (RN-29).
    const estado =
      u.status === "mantenimiento"
        ? "mantenimiento"
        : ocupada(u)
          ? "en uso"
          : "disponible";
    const lista = mapa.get(clave(u)) ?? [];
    lista.push({
      id: u.id,
      numero: u.unit_number,
      etiqueta: etiqueta(u),
      estado,
    });
    mapa.set(clave(u), lista);
  }
  for (const lista of mapa.values()) lista.sort((a, b) => a.numero - b.numero);
  return mapa;
}

// Un kit trae una línea por componente; las del mismo producto se suman.
function contenidoDe(items) {
  const lineas = new Map();
  for (const item of items ?? []) {
    const clave = item.product_id ?? item.product;
    const linea = lineas.get(clave);
    if (linea) linea.cantidad += Number(item.quantity ?? 1);
    else
      lineas.set(clave, {
        producto: item.product,
        cantidad: Number(item.quantity ?? 1),
      });
  }
  return [...lineas.values()];
}

// Spec 25 (DD-22): `contenido` del kit con los `libres` de cada producto en el
// rango: las unidades visibles `disponible` y no ocupadas, o la cantidad libre.
// Con unidad fija (kit_items.asset_id), cuenta solo esa unidad.
function contenidoConLibres(items, { productos, unidades, ocupado }) {
  const producto = new Map((productos ?? []).map((p) => [p.id, p]));
  const unidad = new Map((unidades ?? []).map((u) => [u.id, u]));
  const libre = (u) =>
    u?.status === "disponible" && !ocupado.unidades.has(u.id);
  const libresDe = (id) => {
    const p = producto.get(id);
    if (p?.tipo === "cantidad") {
      const total = Number(p.cantidad_total ?? 0);
      return Math.max(0, total - (ocupado.cantidades.get(id) ?? 0));
    }
    return (unidades ?? []).filter((u) => u.product_id === id && libre(u))
      .length;
  };
  const lineas = contenidoDe(items);
  const porProducto = new Map();
  for (const item of items ?? []) {
    const clave = item.product_id ?? item.product;
    const lista = porProducto.get(clave) ?? [];
    lista.push(item);
    porProducto.set(clave, lista);
  }
  return [...porProducto.entries()].map(([clave, lista], i) => {
    const fijas = lista.every((it) => it.asset_id != null);
    const libres = fijas
      ? lista.filter((it) => libre(unidad.get(it.asset_id))).length
      : libresDe(clave);
    // Spec 42: el nombre en inglés del producto, para el kit en inglés (S50).
    return { ...lineas[i], productoEn: lista[0].product_en ?? null, libres };
  });
}

// La primera línea del contenido a la que no le alcanzan los libres, o null.
const piezaQueFalta = (contenido) =>
  contenido.find((l) => l.libres < l.cantidad) ?? null;

// Tramos de horario especial por producto y por espacio (Spec 24).
function tramosPorItem(especiales) {
  const productos = new Map();
  const espacios = new Map();
  for (const t of especiales ?? []) {
    const [mapa, id] =
      t.product_id != null ? [productos, t.product_id] : [espacios, t.space_id];
    const lista = mapa.get(id) ?? [];
    lista.push({ dias: t.dias, desde: t.desde, hasta: t.hasta });
    mapa.set(id, lista);
  }
  return { productos, espacios };
}

/**
 * Horario de un ítem en el rango (Spec 24; DD-21). Sin `rango`, no filtra.
 * @returns {null | { horario?: object[], fueraDeHorario?: true }} null: el ítem no aparece.
 */
function horarioDeItem(tramos, { horario, feriados, rango }) {
  if (!rango) return {};
  const abre = (t) =>
    abreEn(t, rango.inicio, feriados) && abreEn(t, rango.fin, feriados);
  if (tramos?.length) {
    return abre(tramos)
      ? { horario: tramos }
      : { horario: tramos, fueraDeHorario: true };
  }
  return abre([horario]) ? {} : null;
}

/**
 * @param {{ productos: object[], unidades: object[], kits: object[], espacios: object[], ocupacion: object[],
 *           horario?: object, especiales?: object[], feriados?: string[], rango?: { inicio: string, fin: string } }} datos
 *   `especiales`: filas de horarios_especiales (product_id o space_id, dias, desde, hasta).
 * @returns {{ camaras: object[], audio: object[], luces: object[], otros: object[], kits: object[], espacios: object[] }}
 *   Si el horario general no abre el rango, solo van las pestañas con algo.
 */
function armarCatalogo({
  productos,
  unidades,
  kits,
  espacios,
  ocupacion,
  horario = HORARIO_GENERAL,
  especiales,
  feriados = [],
  rango,
  // Spec 29 (CA-4.5.3): en el catálogo del admin van los espacios «Solo
  // profesores y admin», con soloProfesores: true.
  permitirSoloProfesores = false,
}) {
  const pestanas = Object.fromEntries(PESTANAS.map((p) => [p, []]));
  const tramos = tramosPorItem(especiales);
  const contexto = { horario, feriados, rango };
  const ocupado = resumirOcupacion(ocupacion);
  // Una unidad con space_id es una estación (RN-33): va en su espacio, y el
  // producto de las estaciones queda sin unidades (CA-2.1.4).
  const sueltas = (unidades ?? []).filter((u) => u.space_id == null);
  const estaciones = (unidades ?? []).filter((u) => u.space_id != null);
  const unidadesDe = agruparUnidades(
    sueltas,
    (u) => ocupado.unidades.has(u.id),
    (u) => u.product_id,
    (u) => u.etiqueta,
  );
  // S2: el espacio completo ocupado ocupa sus estaciones.
  const estacionesDe = agruparUnidades(
    estaciones,
    (u) => ocupado.unidades.has(u.id) || ocupado.espacios.has(u.space_id),
    (u) => u.space_id,
    (u) => `Est. ${u.unit_number}`,
  );

  for (const p of productos ?? []) {
    const grupo = GRUPOS.has(p.grupo) ? p.grupo : "otros";
    const deHorario = horarioDeItem(tramos.productos.get(p.id), contexto);
    if (!deHorario) continue;
    const comun = {
      id: p.id,
      nombre: p.name,
      nombreEn: p.name_en ?? null,
      descripcion: p.description ?? null,
      descripcionEn: p.description_en ?? null,
      fotos: fotosDe(p),
      ...deHorario,
    };
    if (p.tipo === "cantidad") {
      const total = Number(p.cantidad_total ?? 0);
      const libres = Math.max(0, total - (ocupado.cantidades.get(p.id) ?? 0));
      pestanas[grupo].push({ ...comun, tipo: "cantidad", libres });
    } else {
      const lista = unidadesDe.get(p.id) ?? [];
      if (lista.length === 0) continue; // CA-2.1.4
      pestanas[grupo].push({
        ...comun,
        tipo: "unidad",
        unidades: lista.map(({ id, etiqueta, estado }) => ({
          id,
          etiqueta,
          estado,
        })),
      });
    }
  }

  // Los kits usan el horario general (fuera de alcance de la Spec 24).
  const kitsAbren = horarioDeItem(null, contexto) !== null;
  for (const k of kitsAbren ? (kits ?? []) : []) {
    const contenido = contenidoConLibres(k.items, {
      productos,
      unidades,
      ocupado,
    });
    pestanas.kits.push({
      id: k.id,
      nombre: k.name,
      descripcion: k.description ?? null,
      descripcionEn: k.description_en ?? null,
      foto: k.image_url ?? null,
      contenido,
      // «en uso» (el mismo kit en otra reserva) manda sobre «faltan piezas» (S1).
      estado: ocupado.kits.has(k.id)
        ? "en uso"
        : piezaQueFalta(contenido)
          ? "faltan piezas"
          : "disponible",
    });
  }

  for (const e of espacios ?? []) {
    if (e.solo_profesores_admin && !permitirSoloProfesores) continue;
    if (!ESPACIO_VISIBLE.has(e.status)) continue;
    const deHorario = horarioDeItem(tramos.espacios.get(e.id), contexto);
    if (!deHorario) continue;
    const lista = estacionesDe.get(e.id) ?? [];
    pestanas.espacios.push({
      id: e.id,
      nombre: e.name,
      nombreEn: e.name_en ?? null,
      descripcion: e.description ?? null,
      descripcionEn: e.description_en ?? null,
      foto: e.image_url ?? null,
      estaciones: lista,
      // S2: una estación ocupada ocupa el espacio completo.
      estado:
        e.status === "mantenimiento"
          ? "mantenimiento"
          : ocupado.espacios.has(e.id) ||
              lista.some((s) => s.estado === "en uso")
            ? "en uso"
            : "disponible",
      ...deHorario,
      ...(e.solo_profesores_admin ? { soloProfesores: true } : {}),
    });
  }

  for (const lista of Object.values(pestanas)) lista.sort(porNombre);
  // Un día que el general cierra (p. ej. un sábado de solo espacios): solo
  // van las pestañas con algo (DD-21).
  if (!kitsAbren) {
    for (const p of PESTANAS) if (pestanas[p].length === 0) delete pestanas[p];
  }
  return pestanas;
}

// La respuesta de GET /api/catalogo lleva soloEspacios cuando lo único que
// aparece son espacios porque el general no abre (DD-21).
const soloEspacios = (pestanas) =>
  Object.keys(pestanas).length === 1 && "espacios" in pestanas;

module.exports = {
  armarCatalogo,
  contenidoDe,
  contenidoConLibres,
  piezaQueFalta,
  resumirOcupacion,
  soloEspacios,
  PESTANAS,
};
