// Solicitud de reserva del estudiante (Spec 09; HU-3.4, CA-2.4.3; RN-12, RN-13,
// RN-25; S5). Funciones puras: no leen la base de datos, el reloj ni el entorno.
//   · validarSolicitud: forma del cuerpo de POST /api/reservas (400).
//   · revisarItems: cada ítem contra el catálogo del estudiante (400) y contra
//     la ocupación del rango (409).
// Las horas se escriben en hora de Ecuador con Intl, nunca con los métodos
// locales de Date (S36).

const {
  validarRango,
  abreEn,
  textoHorario,
  HORARIO_GENERAL,
} = require("./horario");
const { etiquetaItem } = require("./reservas");
const { rolPorCorreo } = require("./cuentas");
const {
  contenidoConLibres,
  piezaQueFalta,
  resumirOcupacion,
} = require("./catalogo");

// «Laboratorio MS-204» → «el laboratorio»; «Sala de sonido» → «la sala».
// shortcut: el género sale de la última letra de la primera palabra; si hay
// espacios con nombres que no siguen esa regla, guardar el artículo en `spaces`.
function nombreCorto(espacio) {
  const palabra = espacio.split(/\s+/)[0].toLowerCase();
  return `${palabra.endsWith("a") ? "la" : "el"} ${palabra}`;
}

const MENSAJES = {
  sinItems: "Agrega al menos un ítem a tu reserva.",
  demasiados: "Puedes pedir hasta 50 ítems en una reserva.",
  item: "Revisa los ítems de tu reserva.",
  repetido: "Cada unidad, kit o espacio va una sola vez en tu reserva.",
  cantidad: "Elige una cantidad de 1 o más.",
  notaLarga: "La nota puede tener hasta 500 caracteres.",
  notaTexto: "Escribe la nota como texto.",
  clave: "Vuelve a abrir «Revisar y enviar» e inténtalo otra vez.",
  noExiste: "Ese ítem ya no está en el catálogo. Quítalo de tu reserva.",
  soloProfesores: "Ese espacio no se puede reservar desde tu cuenta.",
};

// Spec 42: los mismos mensajes en el idioma de la petición; sin idioma, español.
const MENSAJES_IDIOMA = {
  es: MENSAJES,
  en: {
    sinItems: "Add at least one item to your booking.",
    demasiados: "You can request up to 50 items in a booking.",
    item: "Check the items in your booking.",
    repetido: "Each unit, kit or space goes only once in your booking.",
    cantidad: "Choose a quantity of 1 or more.",
    notaLarga: "The note can have up to 500 characters.",
    notaTexto: "Write the note as text.",
    clave: "Open “Review and send” again and try again.",
    noExiste:
      "That item is no longer in the catalog. Remove it from your booking.",
    soloProfesores: "That space can’t be booked from your account.",
  },
};
const mensajesEn = (idioma) => MENSAJES_IDIOMA[idioma] ?? MENSAJES;

const TIPOS = new Set(["unidad", "cantidad", "kit", "espacio"]);
const MAX_ITEMS = 50;
const MAX_NOTA = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const esIdValido = (v) => Number.isSafeInteger(v) && v > 0;
const claveItem = (item) => `${item.tipo}-${item.id}`;

function validarItems(items, idioma) {
  const m = mensajesEn(idioma);
  if (!Array.isArray(items) || items.length === 0) {
    return { error: m.sinItems };
  }
  if (items.length > MAX_ITEMS) return { error: m.demasiados };

  const vistos = new Set();
  const limpios = [];
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      !TIPOS.has(item.tipo) ||
      !esIdValido(item.id)
    ) {
      return { error: m.item };
    }
    let cantidad = 1;
    if (item.tipo === "cantidad") {
      if (!Number.isSafeInteger(item.cantidad) || item.cantidad < 1) {
        return { error: m.cantidad };
      }
      cantidad = item.cantidad;
    } else if (item.cantidad !== undefined && item.cantidad !== 1) {
      return { error: m.item };
    }
    // RN-13: la misma unidad, producto, kit o espacio, una sola vez.
    if (vistos.has(claveItem(item))) return { error: m.repetido };
    vistos.add(claveItem(item));
    limpios.push({ tipo: item.tipo, id: item.id, cantidad });
  }
  return { items: limpios };
}

function validarNota(nota, idioma) {
  const m = mensajesEn(idioma);
  if (nota === undefined || nota === null) return { nota: null };
  if (typeof nota !== "string") return { error: m.notaTexto };
  const limpia = nota.trim();
  if (limpia === "") return { nota: null };
  // Caracteres, no unidades de UTF-16: igual que char_length en la base.
  if ([...limpia].length > MAX_NOTA) return { error: m.notaLarga };
  return { nota: limpia };
}

/**
 * @param {object} cuerpo cuerpo de POST /api/reservas
 * @param {{ ahora: Date, feriados: string[], finSemestre: string }} contexto
 * @returns {{ detalles: Record<string, string>, datos: object | null }}
 */
function validarSolicitud(cuerpo, contexto) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const detalles = {};

  for (const { campo, mensaje } of validarRango(
    { inicio: c.inicio, fin: c.fin },
    contexto,
  )) {
    detalles[campo] ??= mensaje;
  }
  const idioma = contexto?.idioma;
  const items = validarItems(c.items, idioma);
  if (items.error) detalles.items = items.error;
  const nota = validarNota(c.nota, idioma);
  if (nota.error) detalles.nota = nota.error;
  if (typeof c.clave !== "string" || !UUID.test(c.clave)) {
    detalles.clave = mensajesEn(idioma).clave;
  }

  if (Object.keys(detalles).length > 0) return { detalles, datos: null };
  return {
    detalles,
    datos: {
      inicio: new Date(c.inicio).toISOString(),
      fin: new Date(c.fin).toISOString(),
      nota: nota.nota,
      clave: c.clave.toLowerCase(),
      items: items.items,
    },
  };
}

// ---------------------------------------------------------------- reserva del admin

// Spec 29 (HU-4.5; RN-49, S20, DD-14, DD-26).
const MENSAJES_ADMIN = {
  para: "Elige para quién es la reserva.",
  notaProfesor: "Escribe el profesor y la clase.",
  correo:
    "Ese correo no es de un estudiante. Usa uno que termina en @estud.usfq.edu.ec.",
  sinCuenta: "No hay ninguna cuenta con ese correo.",
};

/**
 * Cuerpo de POST /api/admin/reservas: lo de validarSolicitud (mismo horario,
 * CA-4.5.2) más `para` y, con un profesor, la nota obligatoria (CA-4.5.4).
 * @returns {{ detalles: Record<string, string>, datos: object | null }}
 */
function validarReservaAdmin(cuerpo, contexto) {
  const c = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const { detalles, datos } = validarSolicitud(c, contexto);
  const estudianteId =
    typeof c.estudianteId === "string" && UUID.test(c.estudianteId)
      ? c.estudianteId.toLowerCase()
      : null;
  const para =
    c.para === "profesor" || (c.para === "estudiante" && estudianteId !== null)
      ? c.para
      : null;
  if (!para) detalles.para = MENSAJES_ADMIN.para;
  // validarNota deja en null una nota vacía o en blanco.
  if (para === "profesor" && validarNota(c.nota).nota === null) {
    detalles.nota = MENSAJES_ADMIN.notaProfesor;
  }
  if (Object.keys(detalles).length > 0) return { detalles, datos: null };
  return {
    detalles,
    datos: {
      ...datos,
      para,
      estudianteId: para === "estudiante" ? estudianteId : null,
    },
  };
}

/**
 * ¿Se le puede hacer una reserva a esta cuenta? (S20, CA-4.5.6)
 * @param {object | null} perfil fila de `perfiles` (null si no hay)
 * @param {string} correo el correo escrito, ya normalizado
 * @param {string} hoy "AAAA-MM-DD" de hoy en Ecuador (S36)
 * @returns {{ ok: true } | { ok: false, motivo: string, mensaje: string }}
 */
function revisarDestinatario(perfil, correo, hoy) {
  const no = (motivo, mensaje) => ({ ok: false, motivo, mensaje });
  if (rolPorCorreo(correo) !== "estudiante") {
    return no("correo", MENSAJES_ADMIN.correo);
  }
  if (!perfil) return no("sin_cuenta", MENSAJES_ADMIN.sinCuenta);
  if (perfil.dado_de_baja_en) {
    return no(
      "baja",
      `La cuenta de ${perfil.nombre} está dada de baja. No se le puede hacer una reserva.`,
    );
  }
  // El bloqueo incluye su último día (CA-1.4.1).
  if (perfil.bloqueado_hasta && hoy <= perfil.bloqueado_hasta) {
    const fecha = partesEcuador(`${perfil.bloqueado_hasta}T12:00:00-05:00`);
    return no(
      "bloqueada",
      `La cuenta de ${perfil.nombre} está bloqueada hasta el ${fecha.corta}. No se le puede hacer una reserva.`,
    );
  }
  return { ok: true };
}

// ---------------------------------------------------------------- disponibilidad

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
const formatoEcuador = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guayaquil",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Spec 42: la fecha corta en inglés, «Thu Dec 3».
const DIAS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MESES_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function partesEcuador(iso, idioma = "es") {
  const p = {};
  for (const { type, value } of formatoEcuador.formatToParts(new Date(iso))) {
    p[type] = value;
  }
  const [a, m, d] = [Number(p.year), Number(p.month), Number(p.day)];
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    hora: `${p.hour}:${p.minute}`,
    corta:
      idioma === "en"
        ? `${DIAS_EN[diaSemana]} ${MESES_EN[m - 1]} ${d}`
        : `${DIAS[diaSemana]} ${d} ${MESES[m - 1]}`,
  };
}

// «de 10:00 a 13:00» o «del jue 3 dic · 10:00 al vie 4 dic · 13:00»;
// en inglés, «from 10:00 to 13:00» o «from Thu Dec 3 · 10:00 to Fri Dec 4 · 13:00».
function cuando(inicio, fin, idioma = "es") {
  const a = partesEcuador(inicio, idioma);
  const b = partesEcuador(fin, idioma);
  if (idioma === "en") {
    return a.fecha === b.fecha
      ? `from ${a.hora} to ${b.hora}`
      : `from ${a.corta} · ${a.hora} to ${b.corta} · ${b.hora}`;
  }
  return a.fecha === b.fecha
    ? `de ${a.hora} a ${b.hora}`
    : `del ${a.corta} · ${a.hora} al ${b.corta} · ${b.hora}`;
}

// Mensajes de revisarItems (Spec 42). `cuando` ya viene en el idioma.
const AVISOS = {
  es: {
    horarioEspecial: (nombre, horario) =>
      `${nombre} se retira y devuelve ${horario}. Cambia las fechas o quítala de la reserva.`,
    fueraDeHorario: (nombre) =>
      `${nombre} no se retira ni se devuelve en esas fechas.`,
    // «La Oculus quest #2…»; una estación va sin artículo.
    sujetoUnidad: (etiqueta, esEstacion) =>
      esEstacion ? etiqueta : `La ${etiqueta}`,
    unidadMantenimiento: (sujeto) =>
      `${sujeto} está en mantenimiento. Elige otra unidad.`,
    unidadOcupada: (sujeto, cuando) =>
      `${sujeto} ya no está libre ${cuando}. Elige otra unidad o cambia las fechas.`,
    estacionConEspacio: (sujeto, cuando, espacio) =>
      `${sujeto} ya no está libre ${cuando}: ${nombreCorto(espacio)} está reservado completo. Elige otra estación o cambia las fechas.`,
    quedan: (libres, nombre) =>
      `Solo quedan ${libres} ${nombre} libres en tus fechas.`,
    noQuedan: (nombre) => `Ya no quedan ${nombre} libres en tus fechas.`,
    kitOcupado: (kit, cuando) =>
      `${kit} ya no está libre ${cuando}. Elige otro kit o cambia las fechas.`,
    kitSinPieza: (kit, pieza) =>
      `Al ${kit} le falta un ${pieza} libre en tus fechas. Elige otro kit o cambia las fechas.`,
    espacioMantenimiento: (espacio) =>
      `${espacio} está en mantenimiento. Elige otro espacio.`,
    espacioOcupado: (espacio, cuando) =>
      `${espacio} ya no está libre ${cuando}. Elige otro espacio o cambia las fechas.`,
    espacioConEstacion: (espacio, cuando) =>
      `${espacio} completo ya no está libre ${cuando}: una de sus estaciones está reservada. Elige una estación libre o cambia las fechas.`,
  },
  en: {
    horarioEspecial: (nombre, horario) =>
      `${nombre} can only be picked up and returned ${horario}. Change the dates or remove it from the booking.`,
    fueraDeHorario: (nombre) =>
      `${nombre} can’t be picked up or returned on those dates.`,
    sujetoUnidad: (etiqueta, esEstacion) =>
      esEstacion ? etiqueta : `The ${etiqueta}`,
    unidadMantenimiento: (sujeto) =>
      `${sujeto} is under maintenance. Choose another unit.`,
    unidadOcupada: (sujeto, cuando) =>
      `${sujeto} is no longer free ${cuando}. Choose another unit or change the dates.`,
    estacionConEspacio: (sujeto, cuando, espacio) =>
      `${sujeto} is no longer free ${cuando}: ${espacio} is booked as a whole space. Choose another station or change the dates.`,
    quedan: (libres, nombre) =>
      `Only ${libres} ${nombre} left free on your dates.`,
    noQuedan: (nombre) => `There are no ${nombre} left free on your dates.`,
    kitOcupado: (kit, cuando) =>
      `${kit} is no longer free ${cuando}. Choose another kit or change the dates.`,
    kitSinPieza: (kit, pieza) =>
      `${kit} is missing a free ${pieza} on your dates. Choose another kit or change the dates.`,
    espacioMantenimiento: (espacio) =>
      `${espacio} is under maintenance. Choose another space.`,
    espacioOcupado: (espacio, cuando) =>
      `${espacio} is no longer free ${cuando}. Choose another space or change the dates.`,
    espacioConEstacion: (espacio, cuando) =>
      `${espacio} (whole space) is no longer free ${cuando}: one of its stations is booked. Choose a free station or change the dates.`,
  },
};

// La reserva que ocupa el ítem y empieza antes.
const primera = (filas) =>
  [...filas].sort(
    (x, y) => Date.parse(x.reserva_inicio) - Date.parse(y.reserva_inicio),
  )[0];

/**
 * @param {{ items: object[], productos: object[], unidades: object[], kits: object[], espacios: object[], ocupacion: object[] }} datos
 * @returns {{ invalidos: Record<string, string>, conflictos: Record<string, string>, etiquetas: string[] }}
 *   invalidos → 400; conflictos → 409; etiquetas en el orden de `items`.
 */
function revisarItems({
  items,
  productos,
  unidades,
  kits,
  espacios,
  ocupacion,
  horario = HORARIO_GENERAL,
  especiales,
  feriados = [],
  rango,
  // Spec 29 (CA-4.5.3): el admin incluye los espacios «Solo profesores y admin».
  permitirSoloProfesores = false,
  // Spec 42: idioma de los mensajes. Las etiquetas siguen en español: van a
  // la reserva, a los correos y al panel.
  idioma = "es",
}) {
  const en = idioma === "en";
  const m = mensajesEn(idioma);
  const t = en ? AVISOS.en : AVISOS.es;
  // Nombre del catálogo para el mensaje: en inglés, el `name_en` si lo tiene (S50).
  const nombre = (fila) => (en && fila.name_en ? fila.name_en : fila.name);
  const rangoDe = (r) => cuando(r.reserva_inicio, r.reserva_fin, idioma);
  // Spec 24 (CA-2.6.4): cada ítem con su horario especial o con el general.
  // Sin `rango` no se revisa el horario.
  const tramosDe = (campo, id) =>
    (especiales ?? []).filter((tr) => tr[campo] === id);
  const fueraDeHorario = (tramos, nombreItem) => {
    if (!rango) return null;
    const usa = tramos.length > 0 ? tramos : [horario];
    if (
      abreEn(usa, rango.inicio, feriados) &&
      abreEn(usa, rango.fin, feriados)
    ) {
      return null;
    }
    return tramos.length > 0
      ? t.horarioEspecial(nombreItem, textoHorario(tramos, idioma))
      : t.fueraDeHorario(nombreItem);
  };
  const productoPorId = new Map((productos ?? []).map((p) => [p.id, p]));
  const unidadPorId = new Map((unidades ?? []).map((u) => [u.id, u]));
  const kitPorId = new Map((kits ?? []).map((k) => [k.id, k]));
  const espacioPorId = new Map((espacios ?? []).map((e) => [e.id, e]));
  const filas = ocupacion ?? [];
  const ocupado = resumirOcupacion(filas);
  // Espacio de una unidad de la ocupación, si es una estación (S2).
  const espacioDe = (f) => unidadPorId.get(f.asset_id)?.space_id ?? null;

  const invalidos = {};
  const conflictos = {};
  const etiquetas = [];
  // Spec 42: las mismas etiquetas con los nombres en el idioma de la petición,
  // para la respuesta al estudiante. Las marcas «(completo)» y «· estación N»
  // las traduce el cliente (Spec 25).
  const etiquetasIdioma = [];

  for (const item of items) {
    const clave = claveItem(item);
    let etiqueta = null;
    let etiquetaIdioma = null;

    if (item.tipo === "unidad") {
      const u = unidadPorId.get(item.id);
      const p = u && productoPorId.get(u.product_id);
      // Una estación (Spec 23) sigue las reglas de su espacio (RN-32).
      const e = u?.space_id == null ? null : espacioPorId.get(u.space_id);
      if (!u || !p || (u.space_id != null && (!e || e.status === "baja"))) {
        invalidos[clave] = m.noExiste;
      } else if (e?.solo_profesores_admin && !permitirSoloProfesores) {
        invalidos[clave] = m.soloProfesores;
      } else {
        etiqueta = etiquetaItem({
          tipo: "unidad",
          nombre: p.name,
          numero: u.unit_number,
          espacio: e?.name,
        });
        etiquetaIdioma = etiquetaItem({
          tipo: "unidad",
          nombre: nombre(p),
          numero: u.unit_number,
          espacio: e && nombre(e),
        });
        // La etiqueta del mensaje, en el idioma de la petición.
        const enMensaje = !en
          ? etiqueta
          : e
            ? `${nombre(e)} · station ${u.unit_number}`
            : `${nombre(p)} #${u.unit_number}`;
        const sujeto = t.sujetoUnidad(enMensaje, Boolean(e));
        const ocupada = filas.filter(
          (f) => f.tipo === "unidad" && f.asset_id === item.id,
        );
        // S2: una estación con su espacio reservado completo.
        const espacioOcupado = e
          ? filas.filter((f) => f.tipo === "espacio" && f.space_id === e.id)
          : [];
        // Una estación sigue el horario de su espacio.
        const fuera = fueraDeHorario(
          e ? tramosDe("space_id", e.id) : tramosDe("product_id", p.id),
          enMensaje,
        );
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (u.status === "mantenimiento") {
          conflictos[clave] = t.unidadMantenimiento(sujeto);
        } else if (ocupada.length > 0) {
          conflictos[clave] = t.unidadOcupada(
            sujeto,
            rangoDe(primera(ocupada)),
          );
        } else if (espacioOcupado.length > 0) {
          conflictos[clave] = t.estacionConEspacio(
            sujeto,
            rangoDe(primera(espacioOcupado)),
            en ? nombre(e) : e.name,
          );
        }
      }
    } else if (item.tipo === "cantidad") {
      const p = productoPorId.get(item.id);
      if (!p || p.tipo !== "cantidad") {
        invalidos[clave] = m.noExiste;
      } else {
        etiqueta = etiquetaItem({
          tipo: "cantidad",
          nombre: p.name,
          cantidad: item.cantidad,
        });
        etiquetaIdioma = etiquetaItem({
          tipo: "cantidad",
          nombre: nombre(p),
          cantidad: item.cantidad,
        });
        const ocupado = filas
          .filter((f) => f.tipo === "cantidad" && f.product_id === item.id)
          .reduce((suma, f) => suma + Number(f.cantidad ?? 0), 0);
        const libres = Math.max(0, Number(p.cantidad_total ?? 0) - ocupado);
        const fuera = fueraDeHorario(tramosDe("product_id", p.id), nombre(p));
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (item.cantidad > libres) {
          conflictos[clave] =
            libres > 0 ? t.quedan(libres, nombre(p)) : t.noQuedan(nombre(p));
        }
      }
    } else if (item.tipo === "kit") {
      const k = kitPorId.get(item.id);
      if (!k) {
        invalidos[clave] = m.noExiste;
      } else {
        // El nombre del kit es propio: no se traduce (RN-31).
        etiqueta = k.name;
        etiquetaIdioma = k.name;
        const mismoKit = filas.filter(
          (f) => f.tipo === "kit" && f.kit_id === item.id,
        );
        // S1: a cada componente le tienen que alcanzar las unidades libres.
        const falta = piezaQueFalta(
          contenidoConLibres(k.items, { productos, unidades, ocupado }),
        );
        const fuera = fueraDeHorario([], k.name);
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (mismoKit.length > 0) {
          conflictos[clave] = t.kitOcupado(k.name, rangoDe(primera(mismoKit)));
        } else if (falta) {
          conflictos[clave] = t.kitSinPieza(
            k.name,
            en && falta.productoEn ? falta.productoEn : falta.producto,
          );
        }
      }
    } else {
      const e = espacioPorId.get(item.id);
      if (!e || e.status === "baja") {
        invalidos[clave] = m.noExiste;
      } else if (e.solo_profesores_admin && !permitirSoloProfesores) {
        invalidos[clave] = m.soloProfesores; // CA-2.4.3
      } else {
        // v_unidades_estudiante no trae las de baja (CA-25.8).
        const conEstaciones = (unidades ?? []).some((u) => u.space_id === e.id);
        etiqueta = etiquetaItem({
          tipo: "espacio",
          nombre: e.name,
          conEstaciones,
        });
        etiquetaIdioma = etiquetaItem({
          tipo: "espacio",
          nombre: nombre(e),
          conEstaciones,
        });
        const mismoEspacio = filas.filter(
          (f) => f.tipo === "espacio" && f.space_id === item.id,
        );
        // S2: alguna de sus estaciones reservada.
        const estacionOcupada = filas.filter(
          (f) => f.tipo === "unidad" && espacioDe(f) === e.id,
        );
        const fuera = fueraDeHorario(tramosDe("space_id", e.id), nombre(e));
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (e.status === "mantenimiento") {
          conflictos[clave] = t.espacioMantenimiento(nombre(e));
        } else if (mismoEspacio.length > 0) {
          conflictos[clave] = t.espacioOcupado(
            nombre(e),
            rangoDe(primera(mismoEspacio)),
          );
        } else if (estacionOcupada.length > 0) {
          conflictos[clave] = t.espacioConEstacion(
            nombre(e),
            rangoDe(primera(estacionOcupada)),
          );
        }
      }
    }
    etiquetas.push(etiqueta);
    etiquetasIdioma.push(etiquetaIdioma);
  }
  return { invalidos, conflictos, etiquetas, etiquetasIdioma };
}
module.exports = {
  validarSolicitud,
  validarReservaAdmin,
  revisarDestinatario,
  MENSAJES_ADMIN,
  cuando,
  validarItems,
  revisarItems,
  partesEcuador,
  MENSAJES,
  MENSAJES_IDIOMA,
  AVISOS,
};
