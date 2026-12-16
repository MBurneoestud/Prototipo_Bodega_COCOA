// Bandeja del admin (Specs 10 y 13; HU-4.1, HU-4.3, HU-4.4; RN-18, S18, S35, S36).
// Funciones puras: no leen la base de datos, el reloj ni el entorno.
// Los instantes se comparan con getTime, nunca con los métodos locales de Date (S36).

const { etiquetaItem } = require("./reservas");
const { hoyEnEcuador } = require("./cuentas");
const { partesEcuador, cuando } = require("./solicitud");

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

// Spec 29: quién tiene la reserva con que algo choca u ocupa. La de un
// profesor (su id en `profesores`) se nombra con la nota completa: «Prof.
// López · Cine II»; la de un estudiante, con su primer nombre.
function nombreDeQuien(fila, profesores) {
  if (profesores?.has(fila.reserva_id)) {
    return fila.estudiante_nombre?.trim() || null;
  }
  return primerNombre(fila.estudiante_nombre);
}

// "41" → 41. Solo enteros positivos en decimal; cualquier otra cosa, null (404).
function idValido(texto) {
  if (typeof texto !== "string" || !/^[1-9]\d*$/.test(texto)) return null;
  const id = Number(texto);
  return Number.isSafeInteger(id) ? id : null;
}

// «unidad-182»: la misma clave de `detalles` que la Spec 09.
const claveItem = (item) => `${item.tipo}-${item[COLUMNA_ID[item.tipo]]}`;

// Etiqueta de una unidad (fila con product_id, unit_number y space_id). Una
// estación usa el nombre de su espacio (Spec 23): «Laboratorio MS-204 · estación 2».
function etiquetaUnidad(u, producto, espacio) {
  const p = u && producto.get(u.product_id);
  if (!p) return RESPALDO.unidad;
  return etiquetaItem({
    tipo: "unidad",
    nombre: p.name,
    numero: u.unit_number,
    espacio: u.space_id == null ? null : espacio.get(u.space_id)?.name,
  });
}

// Etiqueta de cada fila de reserva_items, con los nombres del catálogo
// ({ productos, unidades, kits, espacios }, como arreglos de filas).
// Spec 42: con `idioma` «en», productos y espacios usan su `name_en` si lo
// tienen; el kit conserva su nombre propio (RN-31). Sin opción, español:
// Solicitudes y los correos no cambian.
function etiquetasDeItems(
  items,
  { productos, unidades, kits, espacios },
  { idioma = "es" } = {},
) {
  const porId = (filas) => new Map((filas ?? []).map((f) => [f.id, f]));
  const enIdioma = (filas) =>
    idioma === "en"
      ? (filas ?? []).map((f) => ({ ...f, name: f.name_en || f.name }))
      : filas;
  const producto = porId(enIdioma(productos));
  const unidad = porId(unidades);
  const kit = porId(kits);
  const espacio = porId(enIdioma(espacios));

  return items.map((item) => {
    if (item.tipo === "unidad") {
      return etiquetaUnidad(unidad.get(item.asset_id), producto, espacio);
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
    return etiquetaEspacio(espacio.get(item.space_id));
  });
}

// «Laboratorio MS-204 (completo)» si la fila trae conEstaciones (Spec 25).
const etiquetaEspacio = (e) =>
  e
    ? etiquetaItem({
        tipo: "espacio",
        nombre: e.name,
        conEstaciones: e.conEstaciones,
      })
    : RESPALDO.espacio;

// Spec 25 (S1, S2): con qué choca el ítem, además de «la reserva de Ana».
// `nombres`: { kits, espacios, productos } (filas con id y name) y
// `estaciones` ({ reserva_id, space_id, numero }: la estación que la otra
// reserva tiene en ese espacio). Devuelve { con?, falta? }.
function cruceDe(fila, tipo, nombres = {}) {
  const nombre = (filas, id) =>
    (filas ?? []).find((f) => f.id === id)?.name ?? null;
  if (fila.falta_product_id != null) {
    return { falta: nombre(nombres.productos, fila.falta_product_id) };
  }
  if (fila.kit_id != null) {
    return { con: { tipo: "kit", nombre: nombre(nombres.kits, fila.kit_id) } };
  }
  if (fila.space_id == null) return {};
  const espacio = nombre(nombres.espacios, fila.space_id);
  if (tipo === "unidad") return { con: { tipo: "espacio", nombre: espacio } };
  const estacion = (nombres.estaciones ?? []).find(
    (s) => s.reserva_id === fila.reserva_id && s.space_id === fila.space_id,
  );
  return {
    con: { tipo: "estacion", numero: estacion?.numero ?? null, espacio },
  };
}

// Filas de conflictos_reserva / cambiar_estado_reserva ({ item_id, reserva_id,
// estudiante_nombre, kit_id, space_id, falta_product_id }) unidas al ítem que choca.
function unirConflictos(filas, items, etiquetas, nombres) {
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
        estudiante: nombreDeQuien(f, nombres?.profesores),
        ...cruceDe(f, items[i].tipo, nombres),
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
  nombres,
  ahora,
}) {
  const inicio = new Date(fila.inicio);
  // Spec 29 (DD-26): la reserva de un profesor no tiene estudiante y se
  // nombra con su nota.
  // La API siempre lee la columna: null (no undefined) es «sin estudiante».
  const profesor = fila.estudiante_id === null;
  const reserva = {
    id: fila.id,
    estado: fila.estado,
    inicio: inicio.toISOString(),
    fin: new Date(fila.fin).toISOString(),
    nota: fila.nota ?? null,
    vencida: inicio.getTime() < ahora.getTime(),
    atrasada: estaAtrasada(fila, ahora),
    profesor,
    nombre: profesor ? (fila.nota ?? null) : (estudiante?.nombre ?? null),
    estudiante: profesor
      ? null
      : {
          // Spec 36: el nombre enlaza al perfil (/admin/cuentas/:id).
          id: fila.estudiante_id,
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
    reserva.conflictos = unirConflictos(
      conflictos,
      items,
      etiquetas,
      nombres,
    ).map(({ etiqueta, reservaId, estudiante, con, falta }) => ({
      etiqueta,
      reservaId,
      estudiante,
      ...(con && { con }),
      ...(falta !== undefined && { falta }),
    }));
  }
  return reserva;
}

// Spec 25: «el KIT Sony PXW-Z90V #1 de », «el Laboratorio MS-204 completo de »,
// o nada si choca con la misma cosa.
function conQue(con) {
  if (con?.tipo === "kit") return `el ${con.nombre} de `;
  if (con?.tipo === "espacio") return `el ${con.nombre} completo de `;
  if (con?.tipo === "estacion") return `la estación ${con.numero} de `;
  return "";
}

// «Oculus quest #2 choca con la reserva de Ana.» Sin reserva con quien chocar
// (lo pedido por cantidad supera el total), «no hay 30 × … en la bodega».
// Spec 25: un espacio que choca con una estación se nombra «… completo», y a
// un kit sin piezas «le falta un Trípode … libre en esas fechas».
function textoChoque(c, articulo = "", rango = "") {
  if (c.falta !== undefined) {
    return `al ${c.etiqueta} le falta un ${c.falta} libre en esas fechas.`;
  }
  if (!c.estudiante) return `no hay ${c.etiqueta} en la bodega.`;
  const sujeto =
    c.con?.tipo === "estacion" ? `${c.con.espacio} completo` : c.etiqueta;
  return `${articulo}${sujeto} choca con ${conQue(c.con)}la reserva de ${c.estudiante}${rango}.`;
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Solo una unidad «Producto #N» lleva artículo, como en la Spec 09; una
// estación («Laboratorio MS-204 · estación 2», Spec 23) no.
const articuloDe = (c) =>
  c.tipo === "unidad" && /#\d+$/.test(c.etiqueta ?? "") ? "la " : "";

// 409 de aprobar (CA-4.3.3): «No se puede aprobar: la Oculus quest #2 choca con
// la reserva de Ana.»
function mensajeConflicto(conflicto) {
  const articulo = articuloDe(conflicto);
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

// ------------------------------------------------------------ Spec 20
// Modificar los ítems de una reserva (HU-4.2; RN-19, S27, S36, S38).

// Texto de un evento de estado (S27), por estado nuevo.
const TEXTO_ESTADO = {
  aprobada: "La aprobó.",
  rechazada: "La rechazó.",
  retirada: "La marcó como retirada.",
  devuelta: "La marcó como devuelta.",
  "no retirada": "La marcó como no retirada.",
  cancelada: "La canceló.",
};

// Nombres del catálogo ({ productos, unidades, kits, espacios }) en mapas.
function mapasDeNombres({ productos, unidades, kits, espacios } = {}) {
  const porId = (filas) => new Map((filas ?? []).map((f) => [f.id, f]));
  return {
    producto: porId(productos),
    unidad: porId(unidades),
    kit: porId(kits),
    espacio: porId(espacios),
  };
}

// Etiqueta de un ítem { tipo, id, cantidad } (de `cambios` o de una lista
// pedida), con los mapas de mapasDeNombres.
function etiquetaRecurso(item, mapas) {
  if (item.tipo === "unidad") {
    return etiquetaUnidad(
      mapas.unidad.get(item.id),
      mapas.producto,
      mapas.espacio,
    );
  }
  if (item.tipo === "cantidad") {
    const p = mapas.producto.get(item.id);
    return p
      ? etiquetaItem({
          tipo: "cantidad",
          nombre: p.name,
          cantidad: item.cantidad,
        })
      : RESPALDO.cantidad;
  }
  if (item.tipo === "kit") return mapas.kit.get(item.id)?.name ?? RESPALDO.kit;
  return etiquetaEspacio(mapas.espacio.get(item.id));
}

// Frases de una modificación: primero lo que cambió (la cantidad de un
// producto, u otra unidad del mismo producto), después lo quitado y lo agregado.
function frasesModificacion({ quitados, agregados } = {}, mapas) {
  const quitar = [...(quitados ?? [])];
  const agregar = [...(agregados ?? [])];
  const cambios = [];

  for (const q of quitar.filter((i) => i.tipo === "cantidad")) {
    const j = agregar.findIndex((a) => a.tipo === "cantidad" && a.id === q.id);
    if (j === -1) continue;
    const [a] = agregar.splice(j, 1);
    quitar.splice(quitar.indexOf(q), 1);
    const p = mapas.producto.get(q.id);
    cambios.push(
      `Cambió ${p?.name ?? RESPALDO.cantidad} de ${q.cantidad} a ${a.cantidad}.`,
    );
  }

  for (const q of quitar.filter((i) => i.tipo === "unidad")) {
    const uq = mapas.unidad.get(q.id);
    if (!uq) continue;
    const j = agregar.findIndex(
      (a) =>
        a.tipo === "unidad" &&
        mapas.unidad.get(a.id)?.product_id === uq.product_id,
    );
    if (j === -1) continue;
    const ua = mapas.unidad.get(agregar.splice(j, 1)[0].id);
    quitar.splice(quitar.indexOf(q), 1);
    cambios.push(
      `Cambió ${etiquetaRecurso(q, mapas)} por la #${ua.unit_number}.`,
    );
  }

  return [
    ...cambios,
    ...quitar.map((i) => `Quitó ${etiquetaRecurso(i, mapas)}.`),
    ...agregar.map((i) => `Agregó ${etiquetaRecurso(i, mapas)}.`),
  ];
}

// Texto de una línea de «Cambios» (CA-4.2.5). `etiquetas`: los nombres del
// catálogo ({ productos, unidades, kits, espacios }), como en etiquetasDeItems.
function describirEvento(evento, etiquetas) {
  if (evento.cambios) {
    const frases = frasesModificacion(
      evento.cambios,
      mapasDeNombres(etiquetas),
    );
    return frases.length > 0 ? frases.join(" ") : "Modificó la reserva.";
  }
  if (evento.estado_anterior == null) {
    // Spec 29: la reserva que el admin creó ya aprobada.
    return evento.estado_nuevo === "aprobada"
      ? "Creó la reserva ya aprobada."
      : "Envió la solicitud.";
  }
  return TEXTO_ESTADO[evento.estado_nuevo] ?? evento.estado_nuevo;
}

// { por, en } de la última modificación (evento con `cambios`), o null.
// `por` es el nombre que la API ya le puso a cada evento.
function ultimaModificacion(eventos) {
  let ultima = null;
  for (const e of eventos ?? []) {
    if (!e.cambios) continue;
    if (!ultima || Date.parse(e.hecho_en) > Date.parse(ultima.hecho_en)) {
      ultima = e;
    }
  }
  return ultima
    ? { por: ultima.por ?? null, en: new Date(ultima.hecho_en).toISOString() }
    : null;
}

// «jue 3 dic · 11:00 – 15:00»; con las dos fechas si son días distintos (S36).
function rangoEcuador(inicio, fin) {
  const a = partesEcuador(inicio);
  const b = partesEcuador(fin);
  const desde = `${a.corta} · ${a.hora}`;
  return a.fecha === b.fecha
    ? `${desde} – ${b.hora}`
    : `${desde} – ${b.corta} · ${b.hora}`;
}

// Filas `conflicto` de modificar_reserva ({ tipo, id, reserva_id,
// estudiante_nombre, reserva_inicio, reserva_fin }) unidas al ítem pedido
// ({ tipo, id, cantidad }) y a su etiqueta. Las filas sin ítem se descartan.
function unirConflictosModificacion(filas, items, etiquetas, nombres) {
  const indice = new Map(
    items.map((item, i) => [`${item.tipo}-${item.id}`, i]),
  );
  return (filas ?? [])
    .filter((f) => indice.has(`${f.tipo}-${f.id}`))
    .map((f) => ({
      clave: `${f.tipo}-${f.id}`,
      tipo: f.tipo,
      etiqueta: etiquetas[indice.get(`${f.tipo}-${f.id}`)],
      estudiante:
        f.reserva_id == null ? null : nombreDeQuien(f, nombres?.profesores),
      inicio: f.reserva_inicio ?? null,
      fin: f.reserva_fin ?? null,
      ...cruceDe(f, f.tipo, nombres),
    }));
}

const PIDE_OTRO = {
  unidad: "Elige otra unidad.",
  kit: "Elige otro kit.",
  espacio: "Elige otro espacio.",
  cantidad: "Elige una cantidad menor.",
};

// «la Grabadora … #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00).»
function choqueModificacion(c, articulo = "") {
  const rango = c.inicio && c.fin ? ` (${rangoEcuador(c.inicio, c.fin)})` : "";
  return textoChoque(c, articulo, rango);
}

// 409 de PUT /:id/items (CA-4.2.2). Solo una unidad lleva artículo.
function mensajeModificacion(c) {
  const choque = choqueModificacion(c, articuloDe(c));
  return c.estudiante || c.falta !== undefined
    ? `No se guardaron los cambios: ${choque} ${PIDE_OTRO[c.tipo]}`
    : `No se guardaron los cambios: ${choque}`;
}

// `detalles` del 409: una entrada por ítem; si choca con varias, la primera.
function detallesModificacion(conflictos) {
  const detalles = {};
  for (const c of conflictos) {
    if (!(c.clave in detalles)) {
      detalles[c.clave] = mayuscula(choqueModificacion(c));
    }
  }
  return detalles;
}

// Spec 29 (CA-29.3): 409 de crear la reserva del admin cuando la base ve un
// choque, con el texto de POST /api/reservas: «La Sony FS5 #2 ya no está
// libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.».
// `c`: una fila de unirConflictosModificacion.
function mensajeCreacion(c) {
  const otro = PIDE_OTRO[c.tipo].replace(/\.$/, "");
  if (c.falta !== undefined) {
    return `Al ${c.etiqueta} le falta un ${c.falta} libre en esas fechas. ${otro} o cambia las fechas.`;
  }
  const sujeto = articuloDe(c) ? `La ${c.etiqueta}` : c.etiqueta;
  const rango = c.inicio && c.fin ? cuando(c.inicio, c.fin) : "en esas fechas";
  return `${sujeto} ya no está libre ${rango}. ${otro} o cambia las fechas.`;
}

// `detalles` del 409: una entrada por ítem; si choca con varias, la primera.
function detallesCreacion(conflictos) {
  const detalles = {};
  for (const c of conflictos) detalles[c.clave] ??= mensajeCreacion(c);
  return detalles;
}

// La fila de ocupación que empieza antes, de las que cumplen `cumple`.
function primeraOcupacion(ocupacion, cumple) {
  let primera = null;
  for (const f of ocupacion ?? []) {
    if (!cumple(f)) continue;
    if (
      !primera ||
      Date.parse(f.reserva_inicio) < Date.parse(primera.reserva_inicio)
    ) {
      primera = f;
    }
  }
  return primera;
}

// { quien, rango } de la reserva que ocupa algo, para el selector del admin.
function quienOcupa(fila, profesores) {
  if (!fila) return {};
  const anotacion = { quien: nombreDeQuien(fila, profesores) };
  if (fila.reserva_inicio && fila.reserva_fin) {
    anotacion.rango = {
      inicio: new Date(fila.reserva_inicio).toISOString(),
      fin: new Date(fila.reserva_fin).toISOString(),
    };
  }
  return anotacion;
}

// Pestañas del catálogo (armarCatalogo) con `quien` y `rango` en cada unidad,
// kit o espacio «en uso» (Spec 20): de quién es la reserva que lo ocupa y su
// rango. Si lo ocupan varias, la que empieza antes. No modifica la entrada.
// `profesores`: ids de las reservas de profesores (Spec 29).
function anotarOcupacion(pestanas, ocupacion, profesores) {
  const anotar = (entrada, cumple) =>
    entrada.estado === "en uso"
      ? {
          ...entrada,
          ...quienOcupa(primeraOcupacion(ocupacion, cumple), profesores),
        }
      : entrada;
  const resultado = {};
  for (const [pestana, lista] of Object.entries(pestanas)) {
    resultado[pestana] = lista.map((entrada) => {
      if (pestana === "kits") {
        return anotar(
          entrada,
          (f) => f.tipo === "kit" && f.kit_id === entrada.id,
        );
      }
      if (pestana === "espacios") {
        return anotar(
          entrada,
          (f) => f.tipo === "espacio" && f.space_id === entrada.id,
        );
      }
      if (entrada.tipo !== "unidad") return entrada;
      return {
        ...entrada,
        unidades: entrada.unidades.map((u) =>
          anotar(u, (f) => f.tipo === "unidad" && f.asset_id === u.id),
        ),
      };
    });
  }
  return resultado;
}

// «KIT Sony PXW-Z90V #1» → { base: «KIT Sony PXW-Z90V», numero: 1 }.
function partesKit(nombre) {
  const m = /^(.*?)\s*#(\d+)$/.exec(nombre ?? "");
  return m
    ? { base: m[1], numero: Number(m[2]) }
    : { base: nombre ?? null, numero: null };
}

// Ítems de una reserva (filas de reserva_items) para «Editar la reserva»:
// { tipo, id, cantidad, etiqueta, productoId, grupo, numero }. `grupo` junta
// las unidades de un producto, o los kits con el mismo nombre base.
function itemsParaEditar(items, nombres) {
  const mapas = mapasDeNombres(nombres);
  const etiquetas = etiquetasDeItems(items, nombres ?? {});
  return items.map((item, i) => {
    const id = item[COLUMNA_ID[item.tipo]];
    const base = {
      tipo: item.tipo,
      id,
      cantidad: item.cantidad,
      etiqueta: etiquetas[i],
      productoId: null,
      grupo: null,
      numero: null,
    };
    if (item.tipo === "unidad") {
      const u = mapas.unidad.get(id);
      const p = u && mapas.producto.get(u.product_id);
      if (p)
        return {
          ...base,
          productoId: p.id,
          grupo: p.name,
          numero: u.unit_number,
        };
    }
    if (item.tipo === "cantidad") {
      const p = mapas.producto.get(id);
      if (p) return { ...base, productoId: p.id, grupo: p.name };
    }
    if (item.tipo === "kit") {
      const k = mapas.kit.get(id);
      if (k) {
        const { base: grupo, numero } = partesKit(k.name);
        return { ...base, grupo, numero };
      }
    }
    return base;
  });
}

module.exports = {
  etiquetaUnidad,
  estaAtrasada,
  anotarOcupacion,
  itemsParaEditar,
  RESPALDO,
  describirEvento,
  ultimaModificacion,
  rangoEcuador,
  etiquetaRecurso,
  mapasDeNombres,
  unirConflictosModificacion,
  mensajeModificacion,
  detallesModificacion,
  mensajeCreacion,
  detallesCreacion,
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
