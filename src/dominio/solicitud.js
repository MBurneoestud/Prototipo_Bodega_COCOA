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

const TIPOS = new Set(["unidad", "cantidad", "kit", "espacio"]);
const MAX_ITEMS = 50;
const MAX_NOTA = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const esIdValido = (v) => Number.isSafeInteger(v) && v > 0;
const claveItem = (item) => `${item.tipo}-${item.id}`;

function validarItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: MENSAJES.sinItems };
  }
  if (items.length > MAX_ITEMS) return { error: MENSAJES.demasiados };

  const vistos = new Set();
  const limpios = [];
  for (const item of items) {
    if (
      !item ||
      typeof item !== "object" ||
      !TIPOS.has(item.tipo) ||
      !esIdValido(item.id)
    ) {
      return { error: MENSAJES.item };
    }
    let cantidad = 1;
    if (item.tipo === "cantidad") {
      if (!Number.isSafeInteger(item.cantidad) || item.cantidad < 1) {
        return { error: MENSAJES.cantidad };
      }
      cantidad = item.cantidad;
    } else if (item.cantidad !== undefined && item.cantidad !== 1) {
      return { error: MENSAJES.item };
    }
    // RN-13: la misma unidad, producto, kit o espacio, una sola vez.
    if (vistos.has(claveItem(item))) return { error: MENSAJES.repetido };
    vistos.add(claveItem(item));
    limpios.push({ tipo: item.tipo, id: item.id, cantidad });
  }
  return { items: limpios };
}

function validarNota(nota) {
  if (nota === undefined || nota === null) return { nota: null };
  if (typeof nota !== "string") return { error: MENSAJES.notaTexto };
  const limpia = nota.trim();
  if (limpia === "") return { nota: null };
  // Caracteres, no unidades de UTF-16: igual que char_length en la base.
  if ([...limpia].length > MAX_NOTA) return { error: MENSAJES.notaLarga };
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
  const items = validarItems(c.items);
  if (items.error) detalles.items = items.error;
  const nota = validarNota(c.nota);
  if (nota.error) detalles.nota = nota.error;
  if (typeof c.clave !== "string" || !UUID.test(c.clave)) {
    detalles.clave = MENSAJES.clave;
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

function partesEcuador(iso) {
  const p = {};
  for (const { type, value } of formatoEcuador.formatToParts(new Date(iso))) {
    p[type] = value;
  }
  const [a, m, d] = [Number(p.year), Number(p.month), Number(p.day)];
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    hora: `${p.hour}:${p.minute}`,
    corta: `${DIAS[diaSemana]} ${d} ${MESES[m - 1]}`,
  };
}

// «de 10:00 a 13:00» o «del jue 3 dic · 10:00 al vie 4 dic · 13:00».
function cuando(inicio, fin) {
  const a = partesEcuador(inicio);
  const b = partesEcuador(fin);
  return a.fecha === b.fecha
    ? `de ${a.hora} a ${b.hora}`
    : `del ${a.corta} · ${a.hora} al ${b.corta} · ${b.hora}`;
}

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
}) {
  // Spec 24 (CA-2.6.4): cada ítem con su horario especial o con el general.
  // Sin `rango` no se revisa el horario.
  const tramosDe = (campo, id) =>
    (especiales ?? []).filter((t) => t[campo] === id);
  const fueraDeHorario = (tramos, nombre) => {
    if (!rango) return null;
    const usa = tramos.length > 0 ? tramos : [horario];
    if (
      abreEn(usa, rango.inicio, feriados) &&
      abreEn(usa, rango.fin, feriados)
    ) {
      return null;
    }
    return tramos.length > 0
      ? `${nombre} se retira y devuelve ${textoHorario(tramos)}. Cambia las fechas o quítala de la reserva.`
      : `${nombre} no se retira ni se devuelve en esas fechas.`;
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

  for (const item of items) {
    const clave = claveItem(item);
    let etiqueta = null;

    if (item.tipo === "unidad") {
      const u = unidadPorId.get(item.id);
      const p = u && productoPorId.get(u.product_id);
      // Una estación (Spec 23) sigue las reglas de su espacio (RN-32).
      const e = u?.space_id == null ? null : espacioPorId.get(u.space_id);
      if (!u || !p || (u.space_id != null && (!e || e.status === "baja"))) {
        invalidos[clave] = MENSAJES.noExiste;
      } else if (e?.solo_profesores_admin && !permitirSoloProfesores) {
        invalidos[clave] = MENSAJES.soloProfesores;
      } else {
        etiqueta = etiquetaItem({
          tipo: "unidad",
          nombre: p.name,
          numero: u.unit_number,
          espacio: e?.name,
        });
        // «La Oculus quest #2…»; una estación va sin artículo.
        const sujeto = e ? etiqueta : `La ${etiqueta}`;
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
          etiqueta,
        );
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (u.status === "mantenimiento") {
          conflictos[clave] =
            `${sujeto} está en mantenimiento. Elige otra unidad.`;
        } else if (ocupada.length > 0) {
          const r = primera(ocupada);
          conflictos[clave] =
            `${sujeto} ya no está libre ${cuando(r.reserva_inicio, r.reserva_fin)}. ` +
            "Elige otra unidad o cambia las fechas.";
        } else if (espacioOcupado.length > 0) {
          const r = primera(espacioOcupado);
          conflictos[clave] =
            `${sujeto} ya no está libre ${cuando(r.reserva_inicio, r.reserva_fin)}: ` +
            `${nombreCorto(e.name)} está reservado completo. Elige otra estación o cambia las fechas.`;
        }
      }
    } else if (item.tipo === "cantidad") {
      const p = productoPorId.get(item.id);
      if (!p || p.tipo !== "cantidad") {
        invalidos[clave] = MENSAJES.noExiste;
      } else {
        etiqueta = etiquetaItem({
          tipo: "cantidad",
          nombre: p.name,
          cantidad: item.cantidad,
        });
        const ocupado = filas
          .filter((f) => f.tipo === "cantidad" && f.product_id === item.id)
          .reduce((suma, f) => suma + Number(f.cantidad ?? 0), 0);
        const libres = Math.max(0, Number(p.cantidad_total ?? 0) - ocupado);
        const fuera = fueraDeHorario(tramosDe("product_id", p.id), p.name);
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (item.cantidad > libres) {
          conflictos[clave] =
            libres > 0
              ? `Solo quedan ${libres} ${p.name} libres en tus fechas.`
              : `Ya no quedan ${p.name} libres en tus fechas.`;
        }
      }
    } else if (item.tipo === "kit") {
      const k = kitPorId.get(item.id);
      if (!k) {
        invalidos[clave] = MENSAJES.noExiste;
      } else {
        etiqueta = k.name;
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
          const r = primera(mismoKit);
          conflictos[clave] =
            `${k.name} ya no está libre ${cuando(r.reserva_inicio, r.reserva_fin)}. ` +
            "Elige otro kit o cambia las fechas.";
        } else if (falta) {
          conflictos[clave] =
            `Al ${k.name} le falta un ${falta.producto} libre en tus fechas. ` +
            "Elige otro kit o cambia las fechas.";
        }
      }
    } else {
      const e = espacioPorId.get(item.id);
      if (!e || e.status === "baja") {
        invalidos[clave] = MENSAJES.noExiste;
      } else if (e.solo_profesores_admin && !permitirSoloProfesores) {
        invalidos[clave] = MENSAJES.soloProfesores; // CA-2.4.3
      } else {
        // v_unidades_estudiante no trae las de baja (CA-25.8).
        const conEstaciones = (unidades ?? []).some((u) => u.space_id === e.id);
        etiqueta = etiquetaItem({
          tipo: "espacio",
          nombre: e.name,
          conEstaciones,
        });
        const mismoEspacio = filas.filter(
          (f) => f.tipo === "espacio" && f.space_id === item.id,
        );
        // S2: alguna de sus estaciones reservada.
        const estacionOcupada = filas.filter(
          (f) => f.tipo === "unidad" && espacioDe(f) === e.id,
        );
        const fuera = fueraDeHorario(tramosDe("space_id", e.id), e.name);
        if (fuera) {
          invalidos[clave] = fuera;
        } else if (e.status === "mantenimiento") {
          conflictos[clave] =
            `${e.name} está en mantenimiento. Elige otro espacio.`;
        } else if (mismoEspacio.length > 0) {
          const r = primera(mismoEspacio);
          conflictos[clave] =
            `${e.name} ya no está libre ${cuando(r.reserva_inicio, r.reserva_fin)}. ` +
            "Elige otro espacio o cambia las fechas.";
        } else if (estacionOcupada.length > 0) {
          const r = primera(estacionOcupada);
          conflictos[clave] =
            `${e.name} completo ya no está libre ${cuando(r.reserva_inicio, r.reserva_fin)}: ` +
            "una de sus estaciones está reservada. Elige una estación libre o cambia las fechas.";
        }
      }
    }
    etiquetas.push(etiqueta);
  }
  return { invalidos, conflictos, etiquetas };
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
};
