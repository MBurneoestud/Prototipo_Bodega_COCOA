const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarSolicitud,
  revisarItems,
  MENSAJES,
} = require("../../src/dominio/solicitud");

// Validación de POST /api/reservas (Spec 09): forma del cuerpo y disponibilidad.

const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const CONTEXTO = {
  ahora: new Date("2026-12-01T15:00:00Z"),
  feriados: ["2026-12-25"],
  finSemestre: "2026-12-18",
};
const CLAVE = "3f0c9a52-6d1e-4c7a-9b8e-2a1d4e5f6a7b";
const cuerpo = (cambios = {}) => ({
  inicio: ec("2026-12-03T09:00"),
  fin: ec("2026-12-04T17:00"),
  nota: "Para el corto de Cine II",
  clave: CLAVE,
  items: [
    { tipo: "unidad", id: 182 },
    { tipo: "kit", id: 4 },
    { tipo: "espacio", id: 2 },
  ],
  ...cambios,
});

describe("validarSolicitud", () => {
  test("un cuerpo correcto no tiene detalles y normaliza los datos", () => {
    const { detalles, datos } = validarSolicitud(cuerpo(), CONTEXTO);
    assert.deepEqual(detalles, {});
    assert.deepEqual(datos, {
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-04T22:00:00.000Z",
      nota: "Para el corto de Cine II",
      clave: CLAVE,
      items: [
        { tipo: "unidad", id: 182, cantidad: 1 },
        { tipo: "kit", id: 4, cantidad: 1 },
        { tipo: "espacio", id: 2, cantidad: 1 },
      ],
    });
  });

  test("sin nota, o con una nota vacía, la nota es null (RN-25)", () => {
    assert.equal(
      validarSolicitud(cuerpo({ nota: undefined }), CONTEXTO).datos.nota,
      null,
    );
    assert.equal(
      validarSolicitud(cuerpo({ nota: "   " }), CONTEXTO).datos.nota,
      null,
    );
    assert.equal(
      validarSolicitud(cuerpo({ nota: null }), CONTEXTO).datos.nota,
      null,
    );
  });

  test("el rango pasa por validarRango (inicio, fin, rango)", () => {
    const { detalles } = validarSolicitud(
      cuerpo({ inicio: ec("2026-12-03T09:15"), fin: ec("2026-12-21T17:00") }),
      CONTEXTO,
    );
    assert.equal(detalles.inicio, "Elige una hora en punto o y media.");
    assert.equal(
      detalles.rango,
      "Puedes reservar hasta el viernes 18 de diciembre.",
    );
  });

  test("items vacío, ausente o con más de 50 (CA-09.4)", () => {
    assert.equal(
      validarSolicitud(cuerpo({ items: [] }), CONTEXTO).detalles.items,
      MENSAJES.sinItems,
    );
    assert.equal(
      validarSolicitud(cuerpo({ items: "x" }), CONTEXTO).detalles.items,
      MENSAJES.sinItems,
    );
    const muchos = Array.from({ length: 51 }, (_, i) => ({
      tipo: "unidad",
      id: i + 1,
    }));
    assert.equal(
      validarSolicitud(cuerpo({ items: muchos }), CONTEXTO).detalles.items,
      MENSAJES.demasiados,
    );
  });

  test("la misma unidad dos veces (RN-13, CA-09.4)", () => {
    const { detalles } = validarSolicitud(
      cuerpo({
        items: [
          { tipo: "unidad", id: 182 },
          { tipo: "unidad", id: 182 },
        ],
      }),
      CONTEXTO,
    );
    assert.equal(detalles.items, MENSAJES.repetido);
  });

  test("cantidad 0, decimal o ausente en el tipo cantidad (CA-09.4)", () => {
    for (const cantidad of [0, 2.5, "3", undefined, -1]) {
      const { detalles } = validarSolicitud(
        cuerpo({ items: [{ tipo: "cantidad", id: 5, cantidad }] }),
        CONTEXTO,
      );
      assert.equal(detalles.items, MENSAJES.cantidad, String(cantidad));
    }
    const { detalles, datos } = validarSolicitud(
      cuerpo({ items: [{ tipo: "cantidad", id: 5, cantidad: 3 }] }),
      CONTEXTO,
    );
    assert.deepEqual(detalles, {});
    assert.deepEqual(datos.items, [{ tipo: "cantidad", id: 5, cantidad: 3 }]);
  });

  test("tipo o id no válidos, o cantidad distinta de 1 fuera del tipo cantidad", () => {
    for (const item of [
      { tipo: "producto", id: 1 },
      { tipo: "unidad", id: "182" },
      { tipo: "unidad", id: 0 },
      { tipo: "unidad", id: 1.5 },
      { tipo: "kit", id: 4, cantidad: 2 },
      null,
    ]) {
      const { detalles } = validarSolicitud(
        cuerpo({ items: [item] }),
        CONTEXTO,
      );
      assert.equal(detalles.items, MENSAJES.item, JSON.stringify(item));
    }
  });

  test("una nota de 501 caracteres o que no es texto (CA-09.4)", () => {
    assert.equal(
      validarSolicitud(cuerpo({ nota: "a".repeat(501) }), CONTEXTO).detalles
        .nota,
      MENSAJES.notaLarga,
    );
    assert.deepEqual(
      validarSolicitud(cuerpo({ nota: "a".repeat(500) }), CONTEXTO).detalles,
      {},
    );
    // 500 emojis son 500 caracteres, aunque en JavaScript midan 1000.
    assert.deepEqual(
      validarSolicitud(cuerpo({ nota: "🎬".repeat(500) }), CONTEXTO).detalles,
      {},
    );
    assert.equal(
      validarSolicitud(cuerpo({ nota: 7 }), CONTEXTO).detalles.nota,
      MENSAJES.notaTexto,
    );
  });

  test("la clave tiene que ser un uuid", () => {
    for (const clave of [undefined, "abc", 12]) {
      assert.equal(
        validarSolicitud(cuerpo({ clave }), CONTEXTO).detalles.clave,
        MENSAJES.clave,
      );
    }
  });

  test("un cuerpo que no es un objeto no lanza", () => {
    const { detalles } = validarSolicitud(null, CONTEXTO);
    assert.ok(detalles.inicio && detalles.items && detalles.clave);
  });
});

// Filas como las devuelven las vistas, `spaces` y `ocupacion`.
const CATALOGO = () => ({
  productos: [
    { id: 18, name: "Oculus quest", tipo: "unidad", cantidad_total: 0 },
    {
      id: 5,
      name: "Avenger Steel Baby Stand",
      tipo: "cantidad",
      cantidad_total: 18,
    },
  ],
  unidades: [
    {
      id: 181,
      product_id: 18,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
    },
    {
      id: 182,
      product_id: 18,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    },
    {
      id: 183,
      product_id: 18,
      unit_number: 3,
      etiqueta: "#3",
      status: "mantenimiento",
    },
  ],
  kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
  espacios: [
    {
      id: 1,
      name: "Estudio de TV",
      status: "disponible",
      solo_profesores_admin: true,
    },
    {
      id: 2,
      name: "Estudio Podcast",
      status: "disponible",
      solo_profesores_admin: false,
    },
    { id: 3, name: "H104", status: "baja", solo_profesores_admin: false },
    {
      id: 4,
      name: "Sala de sonido",
      status: "mantenimiento",
      solo_profesores_admin: false,
    },
  ],
  ocupacion: [],
});
const ocupa = (fila) => ({
  tipo: "unidad",
  asset_id: null,
  product_id: null,
  kit_id: null,
  space_id: null,
  cantidad: 1,
  reserva_id: 90,
  reserva_inicio: "2026-12-03T15:00:00+00:00",
  reserva_fin: "2026-12-03T18:00:00+00:00",
  estudiante_nombre: "Ana",
  ...fila,
});
const ITEMS = [
  { tipo: "unidad", id: 182, cantidad: 1 },
  { tipo: "kit", id: 4, cantidad: 1 },
  { tipo: "espacio", id: 2, cantidad: 1 },
];

describe("revisarItems", () => {
  test("tres ítems libres: sin errores y con sus etiquetas", () => {
    const r = revisarItems({ items: ITEMS, ...CATALOGO() });
    assert.deepEqual(r.invalidos, {});
    assert.deepEqual(r.conflictos, {});
    assert.deepEqual(r.etiquetas, [
      "Oculus quest #2",
      "KIT Sony PXW-Z90V #1",
      "Estudio Podcast",
    ]);
  });

  test("unidad ocupada el mismo día: «de 10:00 a 13:00» (CA-09.2)", () => {
    const datos = CATALOGO();
    datos.ocupacion = [ocupa({ asset_id: 182 })];
    const r = revisarItems({ items: ITEMS, ...datos });
    assert.deepEqual(r.conflictos, {
      "unidad-182":
        "La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
    });
  });

  test("unidad ocupada en días distintos: «del jue 3 dic · 10:00 al vie 4 dic · 13:00»", () => {
    const datos = CATALOGO();
    datos.ocupacion = [
      ocupa({ asset_id: 182, reserva_fin: "2026-12-04T18:00:00+00:00" }),
    ];
    const r = revisarItems({ items: ITEMS, ...datos });
    assert.equal(
      r.conflictos["unidad-182"],
      "La Oculus quest #2 ya no está libre del jue 3 dic · 10:00 al vie 4 dic · 13:00. Elige otra unidad o cambia las fechas.",
    );
  });

  test("con dos reservas que la ocupan, nombra la que empieza antes", () => {
    const datos = CATALOGO();
    datos.ocupacion = [
      ocupa({
        asset_id: 182,
        reserva_inicio: "2026-12-04T15:00:00+00:00",
        reserva_fin: "2026-12-04T16:00:00+00:00",
      }),
      ocupa({ asset_id: 182 }),
    ];
    assert.match(
      revisarItems({ items: ITEMS, ...datos }).conflictos["unidad-182"],
      /de 10:00 a 13:00/,
    );
  });

  test("unidad en mantenimiento (CA-09.6)", () => {
    const r = revisarItems({
      items: [{ tipo: "unidad", id: 183, cantidad: 1 }],
      ...CATALOGO(),
    });
    assert.deepEqual(r.conflictos, {
      "unidad-183":
        "La Oculus quest #3 está en mantenimiento. Elige otra unidad.",
    });
  });

  test("14 Avenger con 13 libres; y sin ninguno libre (CA-09.6)", () => {
    const datos = CATALOGO();
    datos.ocupacion = [ocupa({ tipo: "cantidad", product_id: 5, cantidad: 5 })];
    const pedir = (cantidad) =>
      revisarItems({
        items: [{ tipo: "cantidad", id: 5, cantidad }],
        ...datos,
      });
    assert.deepEqual(pedir(14).conflictos, {
      "cantidad-5":
        "Solo quedan 13 Avenger Steel Baby Stand libres en tus fechas.",
    });
    assert.deepEqual(pedir(13).conflictos, {});
    assert.deepEqual(pedir(13).etiquetas, ["13 × Avenger Steel Baby Stand"]);
    datos.ocupacion = [
      ocupa({ tipo: "cantidad", product_id: 5, cantidad: 18 }),
    ];
    assert.deepEqual(pedir(1).conflictos, {
      "cantidad-5":
        "Ya no quedan Avenger Steel Baby Stand libres en tus fechas.",
    });
  });

  test("kit y espacio ocupados, y espacio en mantenimiento, sin artículo", () => {
    const datos = CATALOGO();
    datos.ocupacion = [
      ocupa({ tipo: "kit", kit_id: 4 }),
      ocupa({ tipo: "espacio", space_id: 2 }),
    ];
    const r = revisarItems({
      items: [...ITEMS.slice(1), { tipo: "espacio", id: 4, cantidad: 1 }],
      ...datos,
    });
    assert.deepEqual(r.conflictos, {
      "kit-4":
        "KIT Sony PXW-Z90V #1 ya no está libre de 10:00 a 13:00. Elige otro kit o cambia las fechas.",
      "espacio-2":
        "Estudio Podcast ya no está libre de 10:00 a 13:00. Elige otro espacio o cambia las fechas.",
      "espacio-4": "Sala de sonido está en mantenimiento. Elige otro espacio.",
    });
  });

  test("espacio solo para profesores y admin (CA-09.5, CA-2.4.3)", () => {
    const r = revisarItems({
      items: [{ tipo: "espacio", id: 1, cantidad: 1 }],
      ...CATALOGO(),
    });
    assert.deepEqual(r.invalidos, { "espacio-1": MENSAJES.soloProfesores });
    assert.equal(
      MENSAJES.soloProfesores,
      "Ese espacio no se puede reservar desde tu cuenta.",
    );
  });

  test("ítems que no existen: unidad fuera de la vista, producto por unidad pedido por cantidad, kit, espacio de baja", () => {
    const r = revisarItems({
      items: [
        { tipo: "unidad", id: 999, cantidad: 1 },
        { tipo: "cantidad", id: 18, cantidad: 1 },
        { tipo: "kit", id: 77, cantidad: 1 },
        { tipo: "espacio", id: 3, cantidad: 1 },
      ],
      ...CATALOGO(),
    });
    assert.deepEqual(r.invalidos, {
      "unidad-999": MENSAJES.noExiste,
      "cantidad-18": MENSAJES.noExiste,
      "kit-77": MENSAJES.noExiste,
      "espacio-3": MENSAJES.noExiste,
    });
  });
});

// ---------------------------------------------------------------- Spec 29
const {
  validarReservaAdmin,
  revisarDestinatario,
  MENSAJES_ADMIN,
} = require("../../src/dominio/solicitud");

const ANA = "0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3";

describe("validarReservaAdmin (Spec 29, CA-29.5 y CA-29.8)", () => {
  test("para un profesor con nota: los datos de validarSolicitud con para", () => {
    const { detalles, datos } = validarReservaAdmin(
      cuerpo({ para: "profesor", nota: "  Prof. López · Cine II  " }),
      CONTEXTO,
    );
    assert.deepEqual(detalles, {});
    assert.equal(datos.para, "profesor");
    assert.equal(datos.estudianteId, null);
    assert.equal(datos.nota, "Prof. López · Cine II");
    assert.equal(datos.inicio, "2026-12-03T14:00:00.000Z");
  });

  test("para un estudiante: con su id, y la nota opcional", () => {
    const { detalles, datos } = validarReservaAdmin(
      cuerpo({ para: "estudiante", estudianteId: ANA.toUpperCase(), nota: "" }),
      CONTEXTO,
    );
    assert.deepEqual(detalles, {});
    assert.equal(datos.para, "estudiante");
    assert.equal(datos.estudianteId, ANA);
    assert.equal(datos.nota, null);
  });

  test("la de un profesor sin nota o en blanco: «Escribe el profesor y la clase.»", () => {
    for (const nota of [undefined, null, "", "   "]) {
      const { detalles, datos } = validarReservaAdmin(
        cuerpo({ para: "profesor", nota }),
        CONTEXTO,
      );
      assert.equal(datos, null);
      assert.deepEqual(detalles, { nota: "Escribe el profesor y la clase." });
    }
  });

  test("sin para, con otro valor o un estudiante sin id válido: «Elige para quién es la reserva.»", () => {
    for (const cambios of [
      {},
      { para: "admin" },
      { para: "estudiante" },
      { para: "estudiante", estudianteId: "ana" },
    ]) {
      const { detalles } = validarReservaAdmin(cuerpo(cambios), CONTEXTO);
      assert.deepEqual(detalles, {
        para: "Elige para quién es la reserva.",
      });
    }
    assert.equal(MENSAJES_ADMIN.para, "Elige para quién es la reserva.");
  });

  test("las reglas de horario son las del estudiante (CA-29.2)", () => {
    const domingo = validarReservaAdmin(
      cuerpo({
        para: "profesor",
        inicio: ec("2026-12-06T09:00"),
        fin: ec("2026-12-06T12:00"),
      }),
      CONTEXTO,
    );
    const estudiante = validarSolicitud(
      cuerpo({ inicio: ec("2026-12-06T09:00"), fin: ec("2026-12-06T12:00") }),
      CONTEXTO,
    );
    assert.deepEqual(domingo.detalles, estudiante.detalles);
    assert.ok(Object.keys(domingo.detalles).length > 0);
  });
});

describe("revisarDestinatario (Spec 29, CA-29.6)", () => {
  const perfil = (cambios = {}) => ({
    id: ANA,
    nombre: "Bruno Andrade",
    correo: "bruno.andrade@estud.usfq.edu.ec",
    semestre: 4,
    bloqueado_hasta: null,
    dado_de_baja_en: null,
    ...cambios,
  });
  const HOY = "2026-12-03";

  test("una cuenta activa sirve", () => {
    assert.deepEqual(
      revisarDestinatario(perfil(), "bruno.andrade@estud.usfq.edu.ec", HOY),
      { ok: true },
    );
    // Un bloqueo que ya pasó no cuenta.
    assert.deepEqual(
      revisarDestinatario(
        perfil({ bloqueado_hasta: "2026-12-02" }),
        "bruno.andrade@estud.usfq.edu.ec",
        HOY,
      ),
      { ok: true },
    );
  });

  test("los cuatro mensajes, cada uno con su motivo", () => {
    assert.deepEqual(revisarDestinatario(null, "jlopez@usfq.edu.ec", HOY), {
      ok: false,
      motivo: "correo",
      mensaje:
        "Ese correo no es de un estudiante. Usa uno que termina en @estud.usfq.edu.ec.",
    });
    assert.deepEqual(
      revisarDestinatario(null, "nadie@estud.usfq.edu.ec", HOY),
      {
        ok: false,
        motivo: "sin_cuenta",
        mensaje: "No hay ninguna cuenta con ese correo.",
      },
    );
    assert.deepEqual(
      revisarDestinatario(
        perfil({ bloqueado_hasta: "2026-12-14" }),
        "bruno.andrade@estud.usfq.edu.ec",
        HOY,
      ),
      {
        ok: false,
        motivo: "bloqueada",
        mensaje:
          "La cuenta de Bruno Andrade está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.",
      },
    );
    // El bloqueo incluye su último día.
    assert.equal(
      revisarDestinatario(
        perfil({ bloqueado_hasta: HOY }),
        "bruno.andrade@estud.usfq.edu.ec",
        HOY,
      ).motivo,
      "bloqueada",
    );
    assert.deepEqual(
      revisarDestinatario(
        perfil({
          dado_de_baja_en: "2026-11-30T15:00:00Z",
          bloqueado_hasta: "2026-12-14",
        }),
        "bruno.andrade@estud.usfq.edu.ec",
        HOY,
      ),
      {
        ok: false,
        motivo: "baja",
        mensaje:
          "La cuenta de Bruno Andrade está dada de baja. No se le puede hacer una reserva.",
      },
    );
  });
});

describe("revisarItems con permitirSoloProfesores (Spec 29, CA-29.4)", () => {
  test("el admin incluye el Estudio de TV como cualquier espacio", () => {
    const r = revisarItems({
      items: [{ tipo: "espacio", id: 1, cantidad: 1 }],
      ...CATALOGO(),
      permitirSoloProfesores: true,
    });
    assert.deepEqual(r.invalidos, {});
    assert.deepEqual(r.conflictos, {});
    assert.deepEqual(r.etiquetas, ["Estudio de TV"]);
  });

  test("y sus choques se revisan igual", () => {
    const datos = CATALOGO();
    datos.ocupacion = [ocupa({ tipo: "espacio", space_id: 1 })];
    const r = revisarItems({
      items: [{ tipo: "espacio", id: 1, cantidad: 1 }],
      ...datos,
      permitirSoloProfesores: true,
    });
    assert.deepEqual(r.conflictos, {
      "espacio-1":
        "Estudio de TV ya no está libre de 10:00 a 13:00. Elige otro espacio o cambia las fechas.",
    });
  });
});
