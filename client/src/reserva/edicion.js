// Lógica de «Editar la reserva» y «Agregar un ítem» del panel (Spec 20;
// HU-4.2, RN-19, S38, DD-17), sin React ni DOM.
// La reserva es la de GET /api/admin/reservas/:id y el catálogo, el de
// GET /api/admin/reservas/:id/catalogo (formato de GET /api/catalogo, con
// `quien` y `rango` en lo que está en uso).
// El borrador es una copia de los ítems que se cambia en memoria y solo se
// envía completo con «Guardar cambios» (PUT /api/admin/reservas/:id/items).
import { texto, textoCon } from "../textos/index.js";
import { formatoMomento, formatoRango } from "./fechas.js";

// «Bruno Andrade» → «Bruno».
function primerNombre(nombre) {
  if (typeof nombre !== "string") return null;
  const [primero] = nombre.trim().split(/\s+/);
  return primero || null;
}

// Spec 29: la de un profesor, con su nota completa.
const nombreDe = (reserva) =>
  (reserva?.profesor ? reserva.nombre : null) ??
  primerNombre(reserva?.estudiante?.nombre) ??
  texto("solicitudes.estudianteSinNombre");

// «#4» → 4; «KIT Sony PXW-Z90V #2» → 2.
function numeroDe(etiqueta) {
  const m = /#(\d+)\s*$/.exec(etiqueta ?? "");
  return m ? Number(m[1]) : null;
}

// «KIT Sony PXW-Z90V #2» → «KIT Sony PXW-Z90V».
const baseDe = (nombre) => (nombre ?? "").replace(/\s*#\d+\s*$/, "");

const etiquetaCantidad = (grupo, cantidad) =>
  textoCon("catalogo.lineaKit", { cantidad, producto: grupo });

const claveDe = (tipo, id) => `${tipo}-${id}`;

// ------------------------------------------------------------ borrador

export function crearBorrador(reserva) {
  return {
    reservaId: reserva.id,
    items: reserva.items.map((item) => ({ ...item, nuevo: false })),
  };
}

const conItem = (borrador, indice, cambio) => ({
  ...borrador,
  items: borrador.items.map((item, i) =>
    i === indice ? { ...item, ...cambio(item) } : item,
  ),
});

// Otra unidad del mismo producto, u otro kit con el mismo nombre base.
// `opcion`: { id, etiqueta: «#2», nombre (solo kits) }.
export function cambiarUnidad(borrador, indice, opcion) {
  return conItem(borrador, indice, (item) => {
    const numero = numeroDe(opcion.etiqueta);
    const etiqueta =
      item.tipo === "kit"
        ? (opcion.nombre ?? item.etiqueta)
        : `${item.grupo} #${numero}`;
    // Spec 25: las piezas son del kit que estaba; otro kit recibe las suyas al guardar.
    const piezas = opcion.id === item.id ? item.piezas : undefined;
    return { id: opcion.id, numero, etiqueta, piezas };
  });
}

export function cambiarCantidad(borrador, indice, cantidad) {
  return conItem(borrador, indice, (item) => {
    const n = Math.max(1, cantidad);
    return { cantidad: n, etiqueta: etiquetaCantidad(item.grupo, n) };
  });
}

// CA-4.2.3: la reserva no se queda sin ítems.
export const sePuedeQuitar = (borrador) => borrador.items.length > 1;

export function quitarItem(borrador, indice) {
  if (!sePuedeQuitar(borrador)) return borrador;
  return { ...borrador, items: borrador.items.filter((_, i) => i !== indice) };
}

export const estaEnBorrador = (borrador, tipo, id) =>
  borrador.items.some((i) => claveDe(i.tipo, i.id) === claveDe(tipo, id));

// Un ítem agregado lleva «Nuevo» hasta que se guarda.
export function agregarAlBorrador(borrador, item) {
  if (estaEnBorrador(borrador, item.tipo, item.id)) return borrador;
  return { ...borrador, items: [...borrador.items, { ...item, nuevo: true }] };
}

// Cuerpo de PUT /api/admin/reservas/:id/items: la lista completa.
export const paraGuardar = (borrador) =>
  borrador.items.map(({ tipo, id, cantidad }) => ({ tipo, id, cantidad }));

// ------------------------------------------------------------ selector

const productos = (catalogo) =>
  ["camaras", "audio", "luces", "otros"].flatMap(
    (p) => catalogo?.pestanas?.[p] ?? [],
  );

// Nota debajo de una talla: quién la tiene, o «mant.».
function notaDe(entrada) {
  if (entrada.estado === "en uso")
    return entrada.quien ?? texto("catalogo.enUso");
  if (entrada.estado === "mantenimiento") return texto("catalogo.mant");
  return null;
}

// Las tallas de una unidad o de un kit: { id, etiqueta, nombre, estado,
// quien, rango, elegida, deshabilitada, nota }. La elegida nunca se
// deshabilita, aunque choque (se marca el choque debajo). Sin catálogo,
// solo la elegida.
export function opcionesDe(catalogo, item) {
  let entradas = [];
  if (item.tipo === "unidad") {
    const producto = productos(catalogo).find((p) => p.id === item.productoId);
    entradas = (producto?.unidades ?? []).map((u) => ({ ...u, nombre: null }));
  } else if (item.tipo === "kit") {
    entradas = (catalogo?.pestanas?.kits ?? [])
      .filter((k) => baseDe(k.nombre) === item.grupo)
      .map((k) => ({ ...k, etiqueta: `#${numeroDe(k.nombre)}` }))
      .sort((a, b) => numeroDe(a.etiqueta) - numeroDe(b.etiqueta));
  }
  if (!entradas.some((o) => o.id === item.id)) {
    entradas = [
      { id: item.id, etiqueta: `#${item.numero}`, estado: "disponible" },
      ...entradas,
    ];
  }
  return entradas.map((o) => {
    const elegida = o.id === item.id;
    return {
      ...o,
      elegida,
      deshabilitada: !elegida && o.estado !== "disponible",
      nota: notaDe(o),
    };
  });
}

// «#1 choca con la reserva de Ana (jue 3 dic · 13:00 – 16:00).», o null si la
// elegida está libre.
export function textoChoqueElegida(catalogo, item) {
  const elegida = opcionesDe(catalogo, item).find((o) => o.elegida);
  if (elegida?.estado !== "en uso" || !elegida.quien) return null;
  return textoCon("editar.choque", {
    etiqueta: elegida.etiqueta,
    nombre: elegida.quien,
    rango: elegida.rango
      ? ` (${formatoRango(elegida.rango.inicio, elegida.rango.fin)})`
      : "",
  });
}

// «+» llega hasta lo libre en el rango (que ya no cuenta esta reserva). Sin
// catálogo, no se sube de lo que ya tiene.
export function maximoCantidad(catalogo, item) {
  const producto = productos(catalogo).find((p) => p.id === item.id);
  return producto ? Math.max(producto.libres, 1) : item.cantidad;
}

// ------------------------------------------------------------ agregar

export function itemDeUnidad(producto, unidad) {
  const numero = numeroDe(unidad.etiqueta);
  return {
    tipo: "unidad",
    id: unidad.id,
    cantidad: 1,
    etiqueta: `${producto.nombre} #${numero}`,
    productoId: producto.id,
    grupo: producto.nombre,
    numero,
  };
}

export function itemDeCantidad(producto, cantidad) {
  return {
    tipo: "cantidad",
    id: producto.id,
    cantidad,
    etiqueta: etiquetaCantidad(producto.nombre, cantidad),
    productoId: producto.id,
    grupo: producto.nombre,
    numero: null,
  };
}

// Un kit o un espacio.
export function itemEntero(tipo, entrada) {
  return {
    tipo,
    id: entrada.id,
    cantidad: 1,
    etiqueta: entrada.nombre,
    productoId: null,
    grupo: tipo === "kit" ? baseDe(entrada.nombre) : null,
    numero: tipo === "kit" ? numeroDe(entrada.nombre) : null,
  };
}

// Debajo de cada unidad en «Agregar un ítem»: «esta» si ya está en la reserva,
// quién la tiene, o «mant.».
export function notaAlAgregar(borrador, unidad) {
  if (estaEnBorrador(borrador, "unidad", unidad.id))
    return texto("editar.esta");
  return notaDe(unidad);
}

export const sePuedeAgregar = (borrador, unidad) =>
  unidad.estado === "disponible" &&
  !estaEnBorrador(borrador, "unidad", unidad.id);

// ------------------------------------------------------------ textos

export const tituloEditar = (reserva) =>
  textoCon(
    reserva.editable === false ? "editar.tituloNoEditable" : "editar.titulo",
    { nombre: nombreDe(reserva) },
  );

export const volverAEditar = (reserva) =>
  textoCon("agregar.volver", { nombre: nombreDe(reserva) });

export const mensajeGuardada = (reserva) =>
  textoCon("editar.exito", { nombre: nombreDe(reserva) });

export const textoUltimoItem = (estado) =>
  texto(
    estado === "pendiente" ? "editar.ultimoItem" : "editar.ultimoItemAprobada",
  );

export const textoEstado = (estado) => texto(`editar.estado.${estado}`);

export const textoNoEditable = (estado) =>
  textoCon("editar.noEditable", { estado: textoEstado(estado) });

// «mié 2 dic · 11:40 · Luis Daniel»
export const textoCambio = (cambio) =>
  textoCon("editar.cambio", {
    fecha: formatoMomento(cambio.en),
    por: cambio.por ?? texto("editar.alguien"),
  });

// «Modificada por Santiago · mié 2 dic · 15:20», o null.
export const textoModificada = (modificada) =>
  modificada
    ? textoCon("solicitudes.modificada", {
        nombre: modificada.por ?? texto("editar.alguien"),
        fecha: formatoMomento(modificada.en),
      })
    : null;

export const textoLibre = (reserva) =>
  textoCon("agregar.libre", {
    rango: formatoRango(reserva.inicio, reserva.fin),
  });
