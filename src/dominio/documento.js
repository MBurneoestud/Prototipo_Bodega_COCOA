// El PDF y el Excel de una reserva aprobada para seguridad (Spec 37; HU-5.3;
// RN-36, S64, DD-34). Funciones puras, solo en español (S64): reciben la
// reserva en el formato de la bandeja más `eventos` (con `por`, el nombre de
// quien hizo cada cambio) y devuelven lo que lleva cada documento.

const {
  enEcuador,
  fechaLarga,
  fechaCortaConHora,
} = require("../correos/plantillas");

// Los admins no tienen perfil, así que su nombre puede faltar (como en «Cambios»).
const ALGUIEN = "Alguien de la bodega";

// «jueves 3 de diciembre · 09:00»
const conHora = (iso) => `${fechaLarga(iso)} · ${enEcuador(iso).hora}`;

const porFecha = (a, b) =>
  Date.parse(a.hecho_en) - Date.parse(b.hecho_en) || a.id - b.id;

// Los eventos que generan un PDF: la aprobación (o la creación ya aprobada,
// DD-26) y cada cambio de ítems que vino después.
function eventosDocumento(eventos = []) {
  const orden = [...eventos].sort(porFecha);
  const i = orden.findIndex((e) => !e.cambios && e.estado_nuevo === "aprobada");
  if (i < 0) return [];
  return [orden[i], ...orden.slice(i + 1).filter((e) => e.cambios)];
}

// Cuándo se generó el PDF al que reemplaza el último, o null si es el primero.
function documentoAnterior(eventos) {
  const docs = eventosDocumento(eventos);
  return docs.length >= 2 ? docs[docs.length - 2].hecho_en : null;
}

// «Sony FS5 #2» → ["Sony FS5", "#2"]; «3 × Avenger Steel Baby Stand» → [
// "Avenger Steel Baby Stand", "3"]. Lo demás (una estación) va entero, con 1.
function partir(etiqueta) {
  const unidad = etiqueta.match(/^(.*) #(\d+)$/);
  if (unidad) return [unidad[1], `#${unidad[2]}`];
  const cantidad = etiqueta.match(/^(\d+) × (.*)$/);
  if (cantidad) return [cantidad[2], cantidad[1]];
  return [etiqueta, "1"];
}

// Una fila por ítem; un kit con piezas asignadas, una fila por pieza
// («KIT Sony · Sony PXW-Z90V», «#3»), para que el guardia compare etiquetas.
function filasItems(items) {
  return items.flatMap((it) => {
    if (it.tipo === "kit" && it.piezas?.length) {
      return it.piezas.map((p) => {
        const [item, numeroOCantidad] = partir(p);
        return { item: `${it.etiqueta} · ${item}`, numeroOCantidad };
      });
    }
    // Un kit o un espacio se nombra entero: su nombre puede llevar «#1».
    if (it.tipo === "kit" || it.tipo === "espacio") {
      return [{ item: it.etiqueta, numeroOCantidad: "1" }];
    }
    const [item, numeroOCantidad] = partir(it.etiqueta);
    return [{ item, numeroOCantidad }];
  });
}

function aprobacion(eventos) {
  const [aprobo, ...cambios] = eventosDocumento(eventos);
  return { aprobo, modifico: cambios.at(-1) ?? null };
}

function datosDocumento(reserva, { generadoEn, reemplazaA = null } = {}) {
  const { aprobo, modifico } = aprobacion(reserva.eventos);
  const items = filasItems(reserva.items);
  return {
    encabezado: "Bodega COCOA · USFQ",
    titulo: `Reserva aprobada n.º ${reserva.id}`,
    reemplaza: reemplazaA
      ? `Reemplaza al PDF del ${fechaCortaConHora(reemplazaA)}.`
      : null,
    quien: reserva.profesor
      ? {
          titulo: "Profesor",
          lineas: [reserva.nombre ?? "—", "Reserva hecha por el admin"],
        }
      : {
          titulo: "Estudiante",
          lineas: [
            reserva.estudiante?.nombre ?? "—",
            reserva.estudiante?.correo ?? "—",
          ],
        },
    retiro: conHora(reserva.inicio),
    devolucion: conHora(reserva.fin),
    tituloItems: `Ítems (${items.length})`,
    items,
    // La reserva del admin nace aprobada (DD-26): «al crearla, el …».
    aprobo: aprobo
      ? `${aprobo.por ?? ALGUIEN} · ` +
        (aprobo.estado_anterior == null
          ? `al crearla, el ${conHora(aprobo.hecho_en)}`
          : conHora(aprobo.hecho_en))
      : "—",
    modifico: modifico
      ? `${modifico.por ?? ALGUIEN} · ${conHora(modifico.hecho_en)}`
      : null,
    pie: `Generado el ${conHora(generadoEn)}`,
  };
}

// La fecha como la ve Excel, que no tiene zonas: la hora de Ecuador en UTC.
function fechaExcel(iso) {
  const f = enEcuador(iso);
  const [h, m] = f.hora.split(":").map(Number);
  return new Date(Date.UTC(f.anio, f.mes - 1, f.dia, h, m));
}

// Una fila por ítem (las mismas del PDF), con las columnas en orden.
function filasExcel(reserva) {
  const { aprobo } = aprobacion(reserva.eventos);
  return filasItems(reserva.items).map(({ item, numeroOCantidad }) => ({
    Reserva: reserva.id,
    Estudiante: reserva.profesor
      ? (reserva.nombre ?? "")
      : (reserva.estudiante?.nombre ?? ""),
    Correo: reserva.profesor ? "" : (reserva.estudiante?.correo ?? ""),
    Retiro: fechaExcel(reserva.inicio),
    Devolución: fechaExcel(reserva.fin),
    Ítem: item,
    "Número o cantidad": numeroOCantidad,
    Aprobó: aprobo ? (aprobo.por ?? ALGUIEN) : "",
  }));
}

module.exports = { datosDocumento, filasExcel, documentoAnterior };
