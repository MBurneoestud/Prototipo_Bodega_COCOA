// Bandeja del admin (Specs 10 y 13; HU-4.1, HU-4.3, HU-4.4; RN-18, S18, S35, S36).
// Funciones puras: no leen la base de datos, el reloj ni el entorno.
// Los instantes se comparan con getTime, nunca con los métodos locales de Date (S36).

const { etiquetaItem } = require("./reservas");
const { hoyEnEcuador } = require("./cuentas");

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

// Spec 13 (CA-4.4.5): una retirada cuyo fin ya pasó. A la hora exacta, todavía no.
const estaAtrasada = (fila, ahora) =>
  fila.estado === "retirada" && new Date(fila.fin).getTime() < ahora.getTime();

// Contadores del panel (CA-4.1.1, CA-13.4) a partir de filas { estado, inicio,
// fin }. «Hoy»: aprobadas cuyo inicio cae hoy en Ecuador (S36).
function contarBandeja(filas, ahora) {
  const hoy = hoyEnEcuador(ahora);
  const contadores = { pendientes: 0, hoy: 0, retiradas: 0, atrasadas: 0 };
  for (const fila of filas) {
    if (fila.estado === "pendiente") contadores.pendientes += 1;
    if (
      fila.estado === "aprobada" &&
      hoy !== null &&
      hoyEnEcuador(new Date(fila.inicio)) === hoy
    ) {
      contadores.hoy += 1;
    }
    if (fila.estado === "retirada") {
      contadores.retiradas += 1;
      if (estaAtrasada(fila, ahora)) contadores.atrasadas += 1;
    }
  }
  return contadores;
}

// Spec 19 (HU-4.9, S58): de las filas `cancelada`, solo las que eran aprobadas
// (CA-4.9.4) y cuyo inicio todavía no llega (CA-4.9.3; a la hora exacta, ya no).
// Cada fila sale con `canceladaEn` (el `hecho_en` del evento → cancelada, en
// ISO), la que empieza antes primero. Sin ese evento, la fila no sale.
function canceladasVisibles(filas, eventos, ahora) {
  const cancelacion = new Map();
  for (const e of eventos ?? []) {
    if (e.estado_nuevo !== "cancelada") continue;
    const previo = cancelacion.get(e.reserva_id);
    const t = new Date(e.hecho_en).getTime();
    if (!previo || t > new Date(previo.hecho_en).getTime()) {
      cancelacion.set(e.reserva_id, e);
    }
  }
  return filas
    .filter((fila) => {
      const e = cancelacion.get(fila.id);
      return (
        fila.estado === "cancelada" &&
        e?.estado_anterior === "aprobada" &&
        new Date(fila.inicio).getTime() > ahora.getTime()
      );
    })
    .map((fila) => ({
      ...fila,
      canceladaEn: new Date(cancelacion.get(fila.id).hecho_en).toISOString(),
    }))
    .sort(
      (a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime(),
    );
}

// Reserva en el formato de la API (Spec 10). `vencida`: el inicio ya pasó (S18).
// `atrasada`: retirada con el fin pasado (Spec 13). Sin `conflictos` (las
// aprobadas y retiradas de la Spec 13), la reserva no trae ese campo.
function armarReserva({
  fila,
  estudiante,
  items,
  etiquetas,
  conflictos,
  ahora,
}) {
  const inicio = new Date(fila.inicio);
  const reserva = {
    id: fila.id,
    estado: fila.estado,
    inicio: inicio.toISOString(),
    fin: new Date(fila.fin).toISOString(),
    nota: fila.nota ?? null,
    vencida: inicio.getTime() < ahora.getTime(),
    atrasada: estaAtrasada(fila, ahora),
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
  };
  if (conflictos !== undefined) {
    reserva.conflictos = unirConflictos(conflictos, items, etiquetas).map(
      (c) => ({
        etiqueta: c.etiqueta,
        reservaId: c.reservaId,
        estudiante: c.estudiante,
      }),
    );
  }
  return reserva;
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
  contarBandeja,
  canceladasVisibles,
  mensajeConflicto,
  detallesConflicto,
};
