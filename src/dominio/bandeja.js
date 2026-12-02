// Bandeja del admin (Spec 10; HU-4.1, HU-4.3; RN-18, S18, S35).
// Funciones puras: no leen la base de datos, el reloj ni el entorno.
// Los instantes se comparan con getTime, nunca con los métodos locales de Date (S36).

const { etiquetaItem } = require("./reservas");

// Etiqueta de respaldo si el ítem ya no está en el catálogo (Spec 09).
const RESPALDO = {
  unidad: "Unidad",
  cantidad: "Ítem por cantidad",
  kit: "Kit",
  espacio: "Espacio",
};

// Columna de reserva_items que guarda el id del recurso, por tipo.
const COLUMNA_ID = {
  unidad: "asset_id",
  cantidad: "product_id",
  kit: "kit_id",
  espacio: "space_id",
};

// «Ana Pérez» → «Ana»: el botón «Aprobar la de Ana» y el texto del choque.
function primerNombre(nombre) {
  if (typeof nombre !== "string") return null;
  const [primero] = nombre.trim().split(/\s+/);
  return primero || null;
}

// "41" → 41. Solo enteros positivos en decimal; cualquier otra cosa, null (404).
function idValido(texto) {
  if (typeof texto !== "string" || !/^[1-9]\d*$/.test(texto)) return null;
  const id = Number(texto);
  return Number.isSafeInteger(id) ? id : null;
}

// «unidad-182»: la misma clave de `detalles` que la Spec 09.
const claveItem = (item) => `${item.tipo}-${item[COLUMNA_ID[item.tipo]]}`;

// Etiqueta de cada fila de reserva_items, con los nombres del catálogo
// ({ productos, unidades, kits, espacios }, como arreglos de filas).
function etiquetasDeItems(items, { productos, unidades, kits, espacios }) {
  const porId = (filas) => new Map((filas ?? []).map((f) => [f.id, f]));
  const producto = porId(productos);
  const unidad = porId(unidades);
  const kit = porId(kits);
  const espacio = porId(espacios);

  return items.map((item) => {
    if (item.tipo === "unidad") {
      const u = unidad.get(item.asset_id);
      const p = u && producto.get(u.product_id);
      return p
        ? etiquetaItem({
            tipo: "unidad",
            nombre: p.name,
            numero: u.unit_number,
          })
        : RESPALDO.unidad;
    }
    if (item.tipo === "cantidad") {
      const p = producto.get(item.product_id);
      return p
        ? etiquetaItem({
            tipo: "cantidad",
            nombre: p.name,
            cantidad: item.cantidad,
          })
        : RESPALDO.cantidad;
    }
    if (item.tipo === "kit") return kit.get(item.kit_id)?.name ?? RESPALDO.kit;
    return espacio.get(item.space_id)?.name ?? RESPALDO.espacio;
  });
}

// Filas de conflictos_reserva / cambiar_estado_reserva ({ item_id, reserva_id,
// estudiante_nombre }) unidas al ítem que choca.
function unirConflictos(filas, items, etiquetas) {
  const indice = new Map(items.map((item, i) => [item.id, i]));
  return (filas ?? [])
    .filter((f) => indice.has(f.item_id))
    .map((f) => {
      const i = indice.get(f.item_id);
      return {
        clave: claveItem(items[i]),
        tipo: items[i].tipo,
        etiqueta: etiquetas[i],
        reservaId: f.reserva_id ?? null,
        estudiante: primerNombre(f.estudiante_nombre),
      };
    });
}

// Reserva en el formato de la API (Spec 10). `vencida`: el inicio ya pasó (S18).
function armarReserva({
  fila,
  estudiante,
  items,
  etiquetas,
  conflictos,
  ahora,
}) {
  const inicio = new Date(fila.inicio);
  return {
    id: fila.id,
    estado: fila.estado,
    inicio: inicio.toISOString(),
    fin: new Date(fila.fin).toISOString(),
    nota: fila.nota ?? null,
    vencida: inicio.getTime() < ahora.getTime(),
    estudiante: {
      nombre: estudiante?.nombre ?? null,
      correo: estudiante?.correo ?? null,
      semestre: estudiante?.semestre ?? null,
    },
    items: items.map((item, i) => ({
      tipo: item.tipo,
      etiqueta: etiquetas[i],
      cantidad: item.cantidad,
    })),
    conflictos: unirConflictos(conflictos, items, etiquetas).map((c) => ({
      etiqueta: c.etiqueta,
      reservaId: c.reservaId,
      estudiante: c.estudiante,
    })),
  };
}

// «Oculus quest #2 choca con la reserva de Ana.» Sin reserva con quien chocar
// (lo pedido por cantidad supera el total), «no hay 30 × … en la bodega».
function textoChoque({ etiqueta, estudiante }, articulo = "") {
  return estudiante
    ? `${articulo}${etiqueta} choca con la reserva de ${estudiante}.`
    : `no hay ${etiqueta} en la bodega.`;
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// 409 de aprobar (CA-4.3.3): «No se puede aprobar: la Oculus quest #2 choca con
// la reserva de Ana.» Solo una unidad lleva artículo, como en la Spec 09.
function mensajeConflicto(conflicto) {
  const articulo = conflicto.tipo === "unidad" ? "la " : "";
  return `No se puede aprobar: ${textoChoque(conflicto, articulo)}`;
}

// `detalles` del 409: una entrada por ítem que choca; si choca con varias
// reservas, se nombra la primera.
function detallesConflicto(conflictos) {
  const detalles = {};
  for (const c of conflictos) {
    if (!(c.clave in detalles)) detalles[c.clave] = mayuscula(textoChoque(c));
  }
  return detalles;
}

module.exports = {
  COLUMNA_ID,
  primerNombre,
  idValido,
  etiquetasDeItems,
  unirConflictos,
  armarReserva,
  mensajeConflicto,
  detallesConflicto,
};
