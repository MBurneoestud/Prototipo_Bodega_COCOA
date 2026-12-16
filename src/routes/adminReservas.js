const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const {
  datosDe,
  leerCatalogo,
  leerCalendario,
  aDetalles,
  parametro,
  MENSAJE_REVISA,
} = require("./catalogo");
const { armarCatalogo, soloEspacios } = require("../dominio/catalogo");
const { validarRango } = require("../dominio/horario");
const { calcularScore } = require("../dominio/score");
const {
  validarItems,
  revisarItems,
  validarReservaAdmin,
  revisarDestinatario,
  MENSAJES_ADMIN,
} = require("../dominio/solicitud");
const {
  normalizarCorreo,
  rolPorCorreo,
  hoyEnEcuador,
} = require("../dominio/cuentas");
const {
  COLUMNA_ID,
  RESPALDO,
  primerNombre,
  idValido,
  etiquetasDeItems,
  unirConflictos,
  armarReserva,
  contarBandeja,
  canceladasVisibles,
  mensajeConflicto,
  detallesConflicto,
  describirEvento,
  ultimaModificacion,
  anotarOcupacion,
  itemsParaEditar,
  unirConflictosModificacion,
  mensajeModificacion,
  detallesModificacion,
  mensajeCreacion,
  detallesCreacion,
} = require("../dominio/bandeja");
const { avisar } = require("../correos/avisar");
const {
  aprobadaEstudiante,
  aprobadaAdmin,
  modificadaAdmin,
  modificadaEstudiante,
  rechazadaEstudiante,
} = require("../correos/plantillas");
const { adjuntosReserva } = require("../correos/adjuntos");
const { documentoAnterior } = require("../dominio/documento");

// Spec 37 (RN-36, S39): los correos a los admins y a seguridad de una reserva
// aprobada, con el PDF y el Excel. `leida` es lo que da leerReserva; los
// adjuntos se arman al enviar, dentro de `avisar` (CA-37.6).
function aAdminsYSeguridad(
  locals,
  leida,
  plantilla,
  { reemplazaA = null } = {},
) {
  const { correosAdmin, correoSeguridad, reloj } = locals;
  const reserva = leida.reserva;
  const comun = {
    reservaId: reserva.id,
    estudianteNombre: reserva.nombre ?? null,
    ...plantilla({ reserva }),
    adjuntos: () =>
      adjuntosReserva(
        { ...reserva, eventos: leida.eventos },
        { generadoEn: reloj().toISOString(), reemplazaA },
      ),
  };
  return [
    { para: correosAdmin, destino: "admins", ...comun },
    { para: correoSeguridad, destino: "seguridad", ...comun },
  ];
}

// Bandeja del admin: /api/admin/reservas (Spec 10; HU-4.1, HU-4.3. Spec 13; HU-4.4).
//   GET  /?estado=pendiente   pendientes por inicio, con sus choques (S35)
//   GET  /?estado=aprobada    aprobadas por inicio, sin choques (Spec 13)
//   GET  /?estado=retirada    retiradas por fin, con `atrasada` (Spec 13)
//   GET  /?estado=cancelada   aprobadas que el estudiante canceló, hasta su
//                             inicio, con `canceladaEn` (Spec 19, S58)
//   POST /:id/aprobar         cambiar_estado_reserva → aprobada  (S27)
//   POST /:id/rechazar        cambiar_estado_reserva → rechazada (sin motivo, RN-21)
//   POST /:id/retirada        cambiar_estado_reserva → retirada  (Spec 13)
//   POST /:id/devuelta        cambiar_estado_reserva → devuelta  (Spec 13)
//   POST /:id/no-retirada     cambiar_estado_reserva → no retirada (Spec 13)
//   GET  /:id                 la reserva con `editable`, sus ítems y «Cambios» (Spec 20)
//   GET  /:id/catalogo        lo libre en su rango, sin chocar consigo misma (Spec 20)
//   PUT  /:id/items           modificar_reserva con la lista completa (Spec 20; RN-19, S38)
// Las cuatro listas traen los mismos `contadores`, que no cuentan canceladas.
// Toda reserva trae `modificada`: quién y cuándo la modificó por última vez (S27).
// La reserva se aprueba o se rechaza completa (RN-20). La revisión de choques al aprobar y las
// transiciones de RN-16 son atómicas en la base de datos (Spec 07). Nada marca
// una reserva como «no retirada» por su cuenta: solo el admin (RN-23).

const MENSAJES = {
  estado: "Ese estado no está en la bandeja.",
  noExiste: "No encontramos esa reserva.",
  yaNoPendiente: "Esta solicitud ya no está pendiente.",
  sinItems: "La reserva necesita al menos un ítem.",
  itemsForma: "Revisa los ítems de tu reserva.",
  revisa: "Revisa la reserva.",
};

// 409 de una transición que RN-16 no permite, por estado nuevo.
const MENSAJES_TRANSICION = {
  aprobada: MENSAJES.yaNoPendiente,
  rechazada: MENSAJES.yaNoPendiente,
  retirada: "Esta reserva no se puede marcar como retirada.",
  devuelta: "Esta reserva no se puede marcar como devuelta.",
  "no retirada": "Esta reserva no se puede marcar como no retirada.",
};

// Spec 20 (CA-4.2.4, S38): solo se modifican pendientes o aprobadas. El 409
// lleva el texto exacto del estado (DESIGN.md, «Etiqueta de estado»).
const EDITABLES = new Set(["pendiente", "aprobada"]);
const mensajeEstado = (estado) =>
  "Solo se modifican las reservas pendientes o aprobadas. " +
  `Esta está «${estado.charAt(0).toUpperCase()}${estado.slice(1)}».`;

// Listas de la bandeja: orden de cada una y si se consultan sus choques. Las
// retiradas, la que vence antes primero, para que las atrasadas queden arriba.
const LISTAS = {
  pendiente: { orden: "inicio", conChoques: true },
  aprobada: { orden: "inicio", conChoques: false },
  retirada: { orden: "fin", conChoques: false },
};
// Los contadores (CA-4.1.1) solo miran estas tres; nunca las canceladas.
const ESTADOS_CONTADOS = Object.keys(LISTAS);

// Spec 19 (CA-4.9.2): 409 de marcar una reserva que el estudiante canceló.
const MENSAJES_CANCELADA = {
  retirada: (nombre) =>
    `${nombre} canceló esta reserva. Ya no se puede marcar como retirada.`,
  "no retirada": (nombre) =>
    `${nombre} canceló esta reserva. Ya no se puede marcar como no retirada.`,
};

const COLUMNAS_RESERVA = "id, estudiante_id, estado, inicio, fin, nota";
const COLUMNAS_ITEM =
  "id, reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad";
const COLUMNAS_EVENTO =
  "id, reserva_id, estado_anterior, estado_nuevo, hecho_por, hecho_en, cambios";
// Solo lo que muestra la bandeja: nunca bloqueos ni el aviso de privacidad.
const COLUMNAS_ESTUDIANTE = "id, nombre, correo, semestre";

const sinRepetir = (valores) => [...new Set(valores.filter((v) => v != null))];

// Filas de `tabla` con esos ids, o [] sin consultar si no hay ids.
async function porIds(supabase, tabla, columnas, ids, que) {
  if (ids.length === 0) return [];
  return datosDe(
    await supabase.from(tabla).select(columnas).in("id", ids),
    que,
  );
}

// Nombres del catálogo para las etiquetas de los ítems. Las unidades salen de
// v_unidades_estudiante (sin dañadas ni extraviadas: Pendientes de la spec).
async function leerNombres(supabase, items) {
  const ids = (tipo) =>
    sinRepetir(
      items.filter((i) => i.tipo === tipo).map((i) => i[COLUMNA_ID[tipo]]),
    );
  const [unidades, kits] = await Promise.all([
    porIds(
      supabase,
      "v_unidades_estudiante",
      "id, product_id, unit_number, space_id",
      ids("unidad"),
      "las unidades",
    ),
    porIds(supabase, "kits", "id, name", ids("kit"), "los kits"),
  ]);
  // Una estación (Spec 23) se etiqueta con el nombre de su espacio.
  const espacioDe = unidades.map((u) => u.space_id).filter((s) => s != null);
  const idsEspacio = sinRepetir([...ids("espacio"), ...espacioDe]);
  const [productos, espacios, estaciones] = await Promise.all([
    porIds(
      supabase,
      "products",
      // Spec 42: name_en para «Mis reservas» en inglés.
      "id, name, name_en",
      sinRepetir([...ids("cantidad"), ...unidades.map((u) => u.product_id)]),
      "los productos",
    ),
    porIds(supabase, "spaces", "id, name, name_en", idsEspacio, "los espacios"),
    // Spec 25 (CA-25.8): un espacio con estaciones se nombra «(completo)».
    // shortcut: cuenta las estaciones visibles para el estudiante, no todas
    // las que no están de baja; si se quiere exacto, leer `assets`.
    ids("espacio").length === 0
      ? []
      : supabase
          .from("v_unidades_estudiante")
          .select("space_id")
          .in("space_id", ids("espacio"))
          .then((r) => datosDe(r, "las estaciones")),
  ]);
  const conEstaciones = new Set(estaciones.map((s) => s.space_id));
  return {
    productos,
    unidades,
    kits,
    espacios: espacios.map((e) => ({
      ...e,
      conEstaciones: conEstaciones.has(e.id),
    })),
  };
}

// Spec 25 (DD-22): etiquetas de las piezas de cada ítem `kit` (item_id →
// [«Sony PXW-Z90V #3», «3 × Avenger Steel Baby Stand»]), por nombre y número.
// Lee `assets`: una pieza puede haberse dañado después de aprobar.
async function leerPiezas(supabase, itemsKit) {
  if (itemsKit.length === 0) return new Map();
  const piezas = datosDe(
    await supabase
      .from("reserva_kit_piezas")
      .select("reserva_item_id, asset_id, product_id, cantidad")
      .in(
        "reserva_item_id",
        itemsKit.map((i) => i.id),
      ),
    "las piezas de los kits",
  );
  const unidades = await porIds(
    supabase,
    "assets",
    "id, product_id, unit_number",
    sinRepetir(piezas.map((p) => p.asset_id)),
    "las unidades de los kits",
  );
  const unidad = new Map(unidades.map((u) => [u.id, u]));
  const productos = await porIds(
    supabase,
    "products",
    "id, name",
    sinRepetir([
      ...piezas.map((p) => p.product_id),
      ...unidades.map((u) => u.product_id),
    ]),
    "los productos de los kits",
  );
  const nombre = new Map(productos.map((p) => [p.id, p.name]));
  const porItem = new Map(itemsKit.map((i) => [i.id, []]));
  for (const p of piezas) {
    const u = unidad.get(p.asset_id);
    const orden = u
      ? [nombre.get(u.product_id) ?? RESPALDO.unidad, u.unit_number]
      : [nombre.get(p.product_id) ?? RESPALDO.cantidad, 0];
    const etiqueta = u
      ? `${orden[0]} #${u.unit_number}`
      : `${p.cantidad} × ${orden[0]}`;
    porItem.get(p.reserva_item_id)?.push({ orden, etiqueta });
  }
  const resultado = new Map();
  for (const [id, lista] of porItem) {
    lista.sort(
      (a, b) =>
        a.orden[0].localeCompare(b.orden[0], "es") || a.orden[1] - b.orden[1],
    );
    resultado.set(
      id,
      lista.map((p) => p.etiqueta),
    );
  }
  return resultado;
}

// Las reservas cuyos kits ya tienen piezas (DD-16, DD-22).
const CON_PIEZAS = new Set(["aprobada", "retirada", "cancelada"]);

// Spec 29: ids de las reservas de profesores (sin estudiante) entre las de
// `filas` (de ocupacion o de los choques), para nombrarlas con su nota.
async function leerProfesores(supabase, filas) {
  const ids = sinRepetir(filas.map((f) => f.reserva_id));
  if (ids.length === 0) return new Set();
  const sinEstudiante = datosDe(
    await supabase
      .from("reservas")
      .select("id")
      .in("id", ids)
      .is("estudiante_id", null),
    "las reservas de profesores",
  );
  return new Set(sinEstudiante.map((r) => r.id));
}

// Spec 25 (S1, S2): nombres para los choques cruzados: el kit, el espacio o la
// estación con que chocan, y el producto que le falta a un kit. Spec 29:
// también qué reservas son de profesores.
async function leerCruces(supabase, filas) {
  const de = (campo) => sinRepetir(filas.map((f) => f[campo]));
  const otras = sinRepetir(
    filas.filter((f) => f.space_id != null).map((f) => f.reserva_id),
  );
  const [kits, espacios, productos, estaciones, profesores] = await Promise.all(
    [
      porIds(supabase, "kits", "id, name", de("kit_id"), "los kits"),
      porIds(supabase, "spaces", "id, name", de("space_id"), "los espacios"),
      porIds(
        supabase,
        "products",
        "id, name",
        de("falta_product_id"),
        "los productos",
      ),
      leerEstaciones(supabase, otras),
      leerProfesores(supabase, filas),
    ],
  );
  return { kits, espacios, productos, estaciones, profesores };
}

// { reserva_id, space_id, numero } de las estaciones de esas reservas.
async function leerEstaciones(supabase, reservas) {
  if (reservas.length === 0) return [];
  const items = datosDe(
    await supabase
      .from("reserva_items")
      .select("reserva_id, asset_id")
      .in("reserva_id", reservas)
      .eq("tipo", "unidad"),
    "las estaciones de las otras reservas",
  );
  const unidades = await porIds(
    supabase,
    "assets",
    "id, unit_number, space_id",
    sinRepetir(items.map((i) => i.asset_id)),
    "las estaciones",
  );
  const unidad = new Map(unidades.map((u) => [u.id, u]));
  return items
    .map((i) => ({ reserva_id: i.reserva_id, a: unidad.get(i.asset_id) }))
    .filter(({ a }) => a?.space_id != null)
    .map(({ reserva_id, a }) => ({
      reserva_id,
      space_id: a.space_id,
      numero: a.unit_number,
    }));
}

// Reservas (filas de `reservas`) completas: estudiante, ítems con su etiqueta,
// `modificada` (Spec 20) y, si `conChoques`, los choques de cada una con
// conflictos_reserva (si no, la reserva sale sin el campo `conflictos`). Cada
// una sale también con sus eventos, con `por`: el nombre del perfil de quien lo hizo.
async function completar(supabase, filas, { ahora, conChoques }) {
  if (filas.length === 0) return [];
  const ids = filas.map((f) => f.id);
  const [items, eventos] = await Promise.all([
    supabase
      .from("reserva_items")
      .select(COLUMNAS_ITEM)
      .in("reserva_id", ids)
      .order("id")
      .then((r) => datosDe(r, "los ítems de las reservas")),
    supabase
      .from("reserva_eventos")
      .select(COLUMNAS_EVENTO)
      .in("reserva_id", ids)
      .then((r) => datosDe(r, "los cambios de las reservas")),
  ]);
  // Una sola lectura de perfiles: estudiantes y quienes hicieron cada cambio.
  const [perfiles, nombres, choques] = await Promise.all([
    porIds(
      supabase,
      "perfiles",
      COLUMNAS_ESTUDIANTE,
      sinRepetir([
        ...filas.map((f) => f.estudiante_id),
        ...eventos.map((e) => e.hecho_por),
      ]),
      "los estudiantes",
    ),
    leerNombres(supabase, items),
    Promise.all(
      filas.map(async (f) =>
        conChoques
          ? datosDe(
              await supabase.rpc("conflictos_reserva", { p_reserva_id: f.id }),
              "los choques de la reserva",
            )
          : undefined,
      ),
    ),
  ]);
  const perfilPorId = new Map(perfiles.map((e) => [e.id, e]));
  const conPiezas = new Set(
    filas.filter((f) => CON_PIEZAS.has(f.estado)).map((f) => f.id),
  );
  const [piezas, cruces] = await Promise.all([
    leerPiezas(
      supabase,
      items.filter((it) => it.tipo === "kit" && conPiezas.has(it.reserva_id)),
    ),
    leerCruces(supabase, choques.flat().filter(Boolean)),
  ]);

  return filas.map((fila, i) => {
    const suyos = items.filter((it) => it.reserva_id === fila.id);
    const etiquetas = etiquetasDeItems(suyos, nombres);
    const e = perfilPorId.get(fila.estudiante_id);
    const suyosEventos = eventos
      .filter((ev) => ev.reserva_id === fila.id)
      .map((ev) => ({
        ...ev,
        por: perfilPorId.get(ev.hecho_por)?.nombre ?? null,
      }));
    const reserva = armarReserva({
      fila,
      estudiante: e && {
        nombre: e.nombre,
        correo: e.correo,
        semestre: e.semestre,
      },
      items: suyos,
      etiquetas,
      conflictos: choques[i],
      nombres: cruces,
      ahora,
    });
    suyos.forEach((it, j) => {
      if (piezas.has(it.id)) reserva.items[j].piezas = piezas.get(it.id);
    });
    reserva.modificada = ultimaModificacion(suyosEventos);
    return { reserva, items: suyos, etiquetas, eventos: suyosEventos, piezas };
  });
}

// Spec 36 (CA-4.8.6, DD-33): el score de cada estudiante de la bandeja, con
// una sola lectura de incidencias. Las reservas de profesor no llevan score.
async function conScore(supabase, reservas) {
  const ids = sinRepetir(
    reservas.filter((r) => r.estudiante?.id).map((r) => r.estudiante.id),
  );
  if (ids.length === 0) return reservas;
  const filas = datosDe(
    await supabase
      .from("incidencias")
      .select("id, perfil_id, tipo, fecha, anula_id")
      .in("perfil_id", ids),
    "las incidencias de los estudiantes",
  );
  const anuladas = new Set(filas.map((f) => f.anula_id).filter(Boolean));
  const score = new Map(
    ids.map((id) => [
      id,
      calcularScore(
        filas
          .filter((f) => f.perfil_id === id)
          .map((f) => ({
            id: f.id,
            tipo: f.tipo,
            fecha: f.fecha,
            anulaId: f.anula_id,
            anuladaPor: anuladas.has(f.id) ? {} : null,
          })),
      ).score,
    ]),
  );
  for (const r of reservas) {
    if (r.estudiante?.id) r.estudiante.score = score.get(r.estudiante.id);
  }
  return reservas;
}

async function leerFila(supabase, id) {
  return datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("id", id)
      .maybeSingle(),
    "la reserva",
  );
}

async function leerReserva(supabase, id, ahora) {
  const fila = await leerFila(supabase, id);
  if (!fila) return null;
  const [completa] = await completar(supabase, [fila], {
    ahora,
    conChoques: false,
  });
  return completa;
}

// Spec 20: la reserva en el formato de la bandeja, más `editable`, los ítems
// para editarlos y `cambios` (del más nuevo al más viejo), o null si no existe.
// Una pendiente trae sus choques, como en la bandeja.
async function leerDetalle(supabase, id, ahora) {
  const fila = await leerFila(supabase, id);
  if (!fila) return null;
  const [c] = await completar(supabase, [fila], {
    ahora,
    conChoques: fila.estado === "pendiente",
  });
  // Los nombres de lo que se quitó también hacen falta para «Cambios».
  const cambiados = c.eventos
    .flatMap((e) => [
      ...(e.cambios?.quitados ?? []),
      ...(e.cambios?.agregados ?? []),
    ])
    .filter((x) => x && COLUMNA_ID[x.tipo])
    .map((x) => ({ tipo: x.tipo, [COLUMNA_ID[x.tipo]]: x.id }));
  const nombres = await leerNombres(supabase, [...c.items, ...cambiados]);
  const cambios = [...c.eventos]
    .sort(
      (a, b) => Date.parse(b.hecho_en) - Date.parse(a.hecho_en) || b.id - a.id,
    )
    .map((e) => ({
      en: new Date(e.hecho_en).toISOString(),
      por: e.por,
      texto: describirEvento(e, nombres),
    }));
  return {
    ...c.reserva,
    editable: EDITABLES.has(fila.estado),
    items: itemsParaEditar(c.items, nombres).map((it, j) =>
      c.piezas.has(c.items[j].id)
        ? { ...it, piezas: c.piezas.get(c.items[j].id) }
        : it,
    ),
    cambios,
  };
}

// «Ana canceló esta reserva…» (Spec 19), o null si no se puede leer la
// reserva o el nombre del estudiante: entonces queda el mensaje de la Spec 13.
async function mensajeCancelada(supabase, id, nuevo, ahora) {
  try {
    const leida = await leerReserva(supabase, id, ahora);
    const nombre = primerNombre(leida?.reserva.estudiante.nombre);
    return nombre ? MENSAJES_CANCELADA[nuevo](nombre) : null;
  } catch {
    return null;
  }
}

// GET /?estado=cancelada: las canceladas que todavía no empiezan y sus
// eventos; canceladasVisibles deja solo las que eran aprobadas (CA-4.9.4).
// El filtro `inicio > ahora` de la consulta solo reduce filas: la regla
// (S58) la aplica canceladasVisibles.
async function leerCanceladas(supabase, ahora) {
  const filas = datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("estado", "cancelada")
      .gt("inicio", ahora.toISOString())
      .order("inicio"),
    "las reservas canceladas",
  );
  if (filas.length === 0) return [];
  const eventos = datosDe(
    await supabase
      .from("reserva_eventos")
      .select("reserva_id, estado_anterior, estado_nuevo, hecho_en")
      .in(
        "reserva_id",
        filas.map((f) => f.id),
      )
      .eq("estado_nuevo", "cancelada"),
    "los eventos de las reservas canceladas",
  );
  const visibles = canceladasVisibles(filas, eventos, ahora);
  const completas = await completar(supabase, visibles, {
    ahora,
    conChoques: false,
  });
  return completas.map((c, i) => ({
    ...c.reserva,
    canceladaEn: visibles[i].canceladaEn,
  }));
}

// POST /:id/aprobar, /rechazar, /retirada, /devuelta y /no-retirada.
function cambiarEstado(nuevo) {
  return async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const id = idValido(req.params.id);
    if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);

    const resultado = datosDe(
      await supabase.rpc("cambiar_estado_reserva", {
        p_reserva_id: id,
        p_nuevo: nuevo,
        p_por: req.usuario.id,
      }),
      "el cambio de estado",
    );

    if (!resultado?.ok) {
      if (resultado?.motivo === "no_existe") {
        throw new ErrorApi(404, MENSAJES.noExiste);
      }
      if (resultado?.motivo === "conflicto") {
        const [leida, cruces] = await Promise.all([
          leerReserva(supabase, id, reloj()),
          leerCruces(supabase, resultado.conflictos ?? []),
        ]);
        const conflictos = leida
          ? unirConflictos(
              resultado.conflictos,
              leida.items,
              leida.etiquetas,
              cruces,
            )
          : [];
        if (conflictos.length === 0) {
          throw new Error("cambiar_estado_reserva: conflicto sin ítems");
        }
        throw new ErrorApi(
          409,
          mensajeConflicto(conflictos[0]),
          detallesConflicto(conflictos),
        );
      }
      if (resultado?.motivo === "transicion") {
        const mensaje =
          resultado.estado === "cancelada" && nuevo in MENSAJES_CANCELADA
            ? await mensajeCancelada(supabase, id, nuevo, reloj())
            : null;
        throw new ErrorApi(409, mensaje ?? MENSAJES_TRANSICION[nuevo]);
      }
      throw new Error(
        `cambiar_estado_reserva respondió algo inesperado: ${resultado?.motivo}`,
      );
    }

    const leida = await leerReserva(supabase, id, reloj());
    if (!leida) throw new ErrorApi(404, MENSAJES.noExiste);
    res.json({ reserva: leida.reserva });

    // Retiro, devolución y no retiro no mandan correos (Spec 13).
    if (nuevo !== "aprobada" && nuevo !== "rechazada") return;

    // Correos en segundo plano, solo tras un `ok` (Spec 11; RN-36, RN-21).
    const reserva = leida.reserva;
    const tipo = nuevo === "aprobada" ? "aprobación" : "rechazo";
    avisar(req.app.locals, tipo, () => {
      const alEstudiante = reserva.estudiante.correo;
      // Spec 27: para guardarlo en la cola si falla.
      const datos = (destino) => ({
        destino,
        reservaId: reserva.id,
        estudianteNombre: reserva.estudiante.nombre ?? null,
      });
      if (nuevo === "rechazada") {
        return [
          {
            para: alEstudiante,
            ...datos("estudiante"),
            ...rechazadaEstudiante({ reserva }),
          },
        ];
      }
      // Spec 37 (CA-37.1): el del estudiante sigue sin adjuntos.
      return [
        {
          para: alEstudiante,
          ...datos("estudiante"),
          ...aprobadaEstudiante({ reserva }),
        },
        ...aAdminsYSeguridad(req.app.locals, leida, aprobadaAdmin),
      ];
    });
  };
}

// Primer mensaje de un objeto `detalles`, solo con las claves de `claves`.
function soloClaves(detalles, claves) {
  return Object.fromEntries(
    Object.entries(detalles).filter(([clave]) => claves.has(clave)),
  );
}

// PUT /:id/items (Spec 20; HU-4.2, RN-19, S35, S38). Valida la lista como la
// del estudiante (validarItems y revisarItems: forma, catálogo, sin repetidos,
// hasta 50). Lo que ya estaba en la reserva no se vuelve a revisar contra el
// catálogo: solo lo que se agrega (incluido el mantenimiento, 409). Los choques
// con otras reservas los revisa modificar_reserva, en la misma transacción.
// No cambia el estado, las fechas ni la nota, y no manda correos (S39 queda
// pendiente).
async function modificarItems(req, res) {
  const { supabase, reloj } = req.app.locals;
  const id = idValido(req.params.id);
  if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);

  const lista = req.body?.items;
  if (!Array.isArray(lista)) throw new ErrorApi(400, MENSAJES.itemsForma);
  if (lista.length === 0) throw new ErrorApi(400, MENSAJES.sinItems);
  const { items, error } = validarItems(lista);
  if (error) throw new ErrorApi(400, error);

  const [catalogo, actuales] = await Promise.all([
    leerCatalogo(supabase),
    supabase
      .from("reserva_items")
      .select(COLUMNAS_ITEM)
      .eq("reserva_id", id)
      .then((r) => datosDe(r, "los ítems de la reserva")),
  ]);
  const yaEstaban = new Set(
    actuales.map((it) => `${it.tipo}-${it[COLUMNA_ID[it.tipo]]}`),
  );
  const nuevos = new Set(
    items.map((it) => `${it.tipo}-${it.id}`).filter((c) => !yaEstaban.has(c)),
  );
  const revision = revisarItems({ items, ...catalogo, ocupacion: [] });
  const invalidos = soloClaves(revision.invalidos, nuevos);
  if (Object.keys(invalidos).length > 0) {
    throw new ErrorApi(400, Object.values(invalidos)[0], invalidos);
  }
  // Sin ocupación, revisarItems solo marca lo que está en mantenimiento.
  const enMantenimiento = soloClaves(revision.conflictos, nuevos);
  if (Object.keys(enMantenimiento).length > 0) {
    throw new ErrorApi(409, Object.values(enMantenimiento)[0], enMantenimiento);
  }

  const resultado = datosDe(
    await supabase.rpc("modificar_reserva", {
      p_reserva_id: id,
      p_items: items,
      p_por: req.usuario.id,
    }),
    "el cambio de la reserva",
  );

  if (!resultado?.ok) {
    if (resultado?.motivo === "no_existe") {
      throw new ErrorApi(404, MENSAJES.noExiste);
    }
    if (resultado?.motivo === "sin_items") {
      throw new ErrorApi(400, MENSAJES.sinItems);
    }
    if (resultado?.motivo === "estado") {
      throw new ErrorApi(409, mensajeEstado(String(resultado.estado)));
    }
    if (resultado?.motivo === "conflicto") {
      const etiquetas = items.map(
        (it, i) => revision.etiquetas[i] ?? RESPALDO[it.tipo],
      );
      const conflictos = unirConflictosModificacion(
        resultado.conflictos,
        items,
        etiquetas,
        await leerCruces(supabase, resultado.conflictos ?? []),
      );
      if (conflictos.length === 0) {
        throw new Error("modificar_reserva: conflicto sin ítems");
      }
      throw new ErrorApi(
        409,
        mensajeModificacion(conflictos[0]),
        detallesModificacion(conflictos),
      );
    }
    throw new Error(
      `modificar_reserva respondió algo inesperado: ${resultado?.motivo}`,
    );
  }

  const reserva = await leerDetalle(supabase, id, reloj());
  if (!reserva) throw new ErrorApi(404, MENSAJES.noExiste);
  res.json({ reserva });

  // Spec 37 (CA-37.4, S39): solo una aprobada que cambió avisa; una
  // pendiente, o guardar sin cambios (`sin_cambios`, migración 014), no.
  if (resultado.sin_cambios || reserva.estado !== "aprobada") return;
  avisar(req.app.locals, "modificación", async () => {
    const leida = await leerReserva(supabase, id, reloj());
    if (leida?.reserva.estado !== "aprobada") return [];
    const r = leida.reserva;
    return [
      ...(r.estudiante
        ? [
            {
              para: r.estudiante.correo,
              destino: "estudiante",
              reservaId: r.id,
              estudianteNombre: r.estudiante.nombre ?? null,
              ...modificadaEstudiante({ reserva: r }),
            },
          ]
        : []),
      ...aAdminsYSeguridad(req.app.locals, leida, modificadaAdmin, {
        reemplazaA: documentoAnterior(leida.eventos),
      }),
    ];
  });
}

// ------------------------------------------------------------ Spec 29
// Reserva hecha por el admin para un profesor o un estudiante (HU-4.5; RN-49,
// S20, S35, DD-05, DD-14, DD-26):
//   GET  /nueva/destinatario?correo=…   la cuenta, o 422 con el motivo en `codigo`
//   GET  /nueva/catalogo?inicio=…&fin=… lo libre, con los «Solo profesores y admin»
//   POST /                              crear_reserva_admin: ya aprobada

const COLUMNAS_DESTINATARIO =
  "id, nombre, correo, semestre, bloqueado_hasta, dado_de_baja_en";

const aDestinatario = (p) => ({
  id: p.id,
  nombre: p.nombre,
  correo: p.correo,
  semestre: p.semestre,
});

// 422 si no se le puede hacer una reserva a esa cuenta (S20).
function exigirDestinatario(perfil, correo, ahora) {
  const r = revisarDestinatario(perfil, correo, hoyEnEcuador(ahora));
  if (!r.ok) throw new ErrorApi(422, r.mensaje, undefined, r.motivo);
}

// 422 si la cuenta con ese id no existe o no puede recibir una reserva.
async function exigirCuenta(supabase, id, ahora) {
  const perfil = datosDe(
    await supabase
      .from("perfiles")
      .select(COLUMNAS_DESTINATARIO)
      .eq("id", id)
      .maybeSingle(),
    "la cuenta",
  );
  if (!perfil) {
    throw new ErrorApi(422, MENSAJES_ADMIN.sinCuenta, undefined, "sin_cuenta");
  }
  exigirDestinatario(perfil, perfil.correo, ahora);
}

async function destinatario(req, res) {
  const { supabase, reloj } = req.app.locals;
  const correo = normalizarCorreo(parametro(req.query.correo));
  const perfil =
    rolPorCorreo(correo) === "estudiante"
      ? datosDe(
          await supabase
            .from("perfiles")
            .select(COLUMNAS_DESTINATARIO)
            .eq("correo", correo)
            .maybeSingle(),
          "la cuenta",
        )
      : null;
  exigirDestinatario(perfil, correo, reloj());
  res.json(aDestinatario(perfil));
}

// Como GET /api/catalogo (rango validado igual), con los espacios «Solo
// profesores y admin» y la ocupación anotada como en GET /:id/catalogo.
async function catalogoNueva(req, res) {
  const { supabase, reloj } = req.app.locals;
  const inicio = parametro(req.query.inicio);
  const fin = parametro(req.query.fin);
  const calendario = await leerCalendario(supabase, {
    permitirSoloProfesores: true,
  });
  const errores = validarRango(
    { inicio, fin },
    { ahora: reloj(), ...calendario },
  );
  if (errores.length > 0) {
    throw new ErrorApi(400, MENSAJE_REVISA, aDetalles(errores));
  }
  const rango = {
    inicio: new Date(inicio).toISOString(),
    fin: new Date(fin).toISOString(),
  };
  const [catalogo, respuesta] = await Promise.all([
    leerCatalogo(supabase),
    supabase.rpc("ocupacion", { p_inicio: rango.inicio, p_fin: rango.fin }),
  ]);
  const ocupacion = datosDe(respuesta, "la ocupación");
  const pestanas = anotarOcupacion(
    armarCatalogo({
      ...catalogo,
      ocupacion,
      horario: calendario.horario,
      especiales: calendario.especiales,
      feriados: calendario.feriados,
      rango,
      permitirSoloProfesores: true,
    }),
    ocupacion,
    await leerProfesores(supabase, ocupacion),
  );
  res.json({
    rango,
    pestanas,
    ...(soloEspacios(pestanas) && { soloEspacios: true }),
  });
}

// La reserva que este admin ya creó con esa clave (envío doble, DD-05).
async function buscarPorClaveAdmin(supabase, adminId, clave, ahora) {
  const fila = datosDe(
    await supabase
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .eq("creada_por", adminId)
      .eq("clave_envio", clave)
      .maybeSingle(),
    "la reserva",
  );
  if (!fila) return null;
  const [c] = await completar(supabase, [fila], { ahora, conChoques: false });
  return c.reserva;
}

async function crearReservaAdmin(req, res) {
  const { supabase, reloj } = req.app.locals;
  const ahora = reloj();
  const calendario = await leerCalendario(supabase, {
    permitirSoloProfesores: true,
  });
  const { detalles, datos } = validarReservaAdmin(req.body, {
    ahora,
    ...calendario,
  });
  if (!datos) throw new ErrorApi(400, MENSAJES.revisa, detalles);

  if (datos.estudianteId) {
    await exigirCuenta(supabase, datos.estudianteId, ahora);
  }

  const previa = await buscarPorClaveAdmin(
    supabase,
    req.usuario.id,
    datos.clave,
    ahora,
  );
  if (previa) return res.status(200).json({ reserva: previa });

  const [catalogo, ocupacion] = await Promise.all([
    leerCatalogo(supabase),
    supabase.rpc("ocupacion", { p_inicio: datos.inicio, p_fin: datos.fin }),
  ]);
  const revision = revisarItems({
    items: datos.items,
    ...catalogo,
    ocupacion: datosDe(ocupacion, "la ocupación"),
    horario: calendario.horario,
    especiales: calendario.especiales,
    feriados: calendario.feriados,
    rango: { inicio: datos.inicio, fin: datos.fin },
    permitirSoloProfesores: true,
  });
  const invalidos = Object.values(revision.invalidos);
  if (invalidos.length > 0) {
    throw new ErrorApi(400, invalidos[0], revision.invalidos);
  }
  const conflictos = Object.values(revision.conflictos);
  if (conflictos.length > 0) {
    throw new ErrorApi(409, conflictos[0], revision.conflictos);
  }

  const resultado = datosDe(
    await supabase.rpc("crear_reserva_admin", {
      p_admin: req.usuario.id,
      p_estudiante: datos.estudianteId,
      p_inicio: datos.inicio,
      p_fin: datos.fin,
      p_nota: datos.nota,
      p_items: datos.items,
      p_clave: datos.clave,
    }),
    "la reserva nueva",
  );

  if (!resultado?.ok) {
    if (resultado?.motivo === "conflicto") {
      const etiquetas = datos.items.map(
        (it, i) => revision.etiquetas[i] ?? RESPALDO[it.tipo],
      );
      const choques = unirConflictosModificacion(
        resultado.conflictos,
        datos.items,
        etiquetas,
        await leerCruces(supabase, resultado.conflictos ?? []),
      );
      if (choques.length === 0) {
        throw new Error("crear_reserva_admin: conflicto sin ítems");
      }
      throw new ErrorApi(
        409,
        mensajeCreacion(choques[0]),
        detallesCreacion(choques),
      );
    }
    // La cuenta cambió entre la revisión y la creación.
    if (resultado?.motivo === "cuenta") {
      await exigirCuenta(supabase, datos.estudianteId, ahora);
      throw new Error("crear_reserva_admin: cuenta sin motivo");
    }
    if (resultado?.motivo === "nota") {
      throw new ErrorApi(400, MENSAJES.revisa, {
        nota: MENSAJES_ADMIN.notaProfesor,
      });
    }
    throw new Error(
      `crear_reserva_admin respondió algo inesperado: ${resultado?.motivo}`,
    );
  }

  const leida = await leerReserva(supabase, resultado.id, ahora);
  if (!leida) throw new Error("crear_reserva_admin: la reserva no se lee");
  const reserva = leida.reserva;
  if (resultado.repetida) return res.status(200).json({ reserva });
  res.status(201).json({ reserva });

  // Nace aprobada: seguridad y los admins reciben el PDF y el Excel (Spec 37,
  // RN-36), y el estudiante, si la hay, su aprobación (CA-29.7).
  avisar(req.app.locals, "aprobación", () => [
    ...(reserva.profesor
      ? []
      : [
          {
            para: reserva.estudiante.correo,
            destino: "estudiante",
            reservaId: reserva.id,
            estudianteNombre: reserva.estudiante.nombre ?? null,
            ...aprobadaEstudiante({ reserva }),
          },
        ]),
    ...aAdminsYSeguridad(req.app.locals, leida, aprobadaAdmin),
  ]);
}

function rutasAdminReservas() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);

  // Antes de /:id (Spec 29).
  router.get("/nueva/destinatario", destinatario);
  router.get("/nueva/catalogo", catalogoNueva);
  router.post("/", crearReservaAdmin);

  router.get("/", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const estado = req.query.estado;
    const lista =
      typeof estado === "string" && Object.hasOwn(LISTAS, estado)
        ? LISTAS[estado]
        : null;
    if (!lista && estado !== "cancelada") {
      throw new ErrorApi(400, MENSAJES.estado);
    }

    const ahora = reloj();
    const leerLista = async () => {
      if (!lista) return leerCanceladas(supabase, ahora);
      const filas = datosDe(
        await supabase
          .from("reservas")
          .select(COLUMNAS_RESERVA)
          .eq("estado", estado)
          .order(lista.orden),
        "las reservas de la bandeja",
      );
      const completas = await completar(supabase, filas, {
        ahora,
        conChoques: lista.conChoques,
      });
      return completas.map((c) => c.reserva);
    };
    const [reservas, paraContar, sinEnviar] = await Promise.all([
      leerLista().then((rs) => conScore(supabase, rs)),
      // Solo lo que hace falta para los contadores.
      supabase
        .from("reservas")
        .select("id, estado, inicio, fin")
        .in("estado", ESTADOS_CONTADOS)
        .then((r) => datosDe(r, "los contadores de la bandeja")),
      // Spec 27 (DD-24): los correos que agotaron los reintentos automáticos.
      supabase
        .from("correos_pendientes")
        .select("id")
        .is("siguiente_intento", null)
        .then((r) => datosDe(r, "los correos sin enviar")),
    ]);
    res.json({
      contadores: contarBandeja(paraContar, ahora),
      correosSinEnviar: sinEnviar.length,
      reservas,
    });
  });

  router.get("/:id", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const id = idValido(req.params.id);
    if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);
    const reserva = await leerDetalle(supabase, id, reloj());
    if (!reserva) throw new ErrorApi(404, MENSAJES.noExiste);
    res.json({ reserva });
  });

  // Lo libre en el rango de la reserva, con ocupacion(inicio, fin, id) para que
  // no choque consigo misma. No valida que el rango sea futuro: ya existe.
  router.get("/:id/catalogo", async (req, res) => {
    const { supabase } = req.app.locals;
    const id = idValido(req.params.id);
    if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);
    const fila = await leerFila(supabase, id);
    if (!fila) throw new ErrorApi(404, MENSAJES.noExiste);

    const rango = {
      inicio: new Date(fila.inicio).toISOString(),
      fin: new Date(fila.fin).toISOString(),
    };
    const [catalogo, respuesta] = await Promise.all([
      leerCatalogo(supabase),
      supabase.rpc("ocupacion", {
        p_inicio: rango.inicio,
        p_fin: rango.fin,
        p_excluir: id,
      }),
    ]);
    const ocupacion = datosDe(respuesta, "la ocupación");
    const pestanas = anotarOcupacion(
      armarCatalogo({ ...catalogo, ocupacion }),
      ocupacion,
      await leerProfesores(supabase, ocupacion),
    );
    res.json({ rango, pestanas });
  });

  router.put("/:id/items", modificarItems);

  router.post("/:id/aprobar", cambiarEstado("aprobada"));
  router.post("/:id/rechazar", cambiarEstado("rechazada"));
  router.post("/:id/retirada", cambiarEstado("retirada"));
  router.post("/:id/devuelta", cambiarEstado("devuelta"));
  router.post("/:id/no-retirada", cambiarEstado("no retirada"));

  return router;
}

// `leerNombres` también lo usa «Mis reservas» (Spec 12) para las etiquetas.
module.exports = { rutasAdminReservas, leerNombres, leerReserva, completar };
