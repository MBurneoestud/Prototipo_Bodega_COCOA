const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  primerNombre,
  etiquetasDeItems,
  armarReserva,
  mensajeConflicto,
  detallesConflicto,
  idValido,
  contarBandeja,
  canceladasVisibles,
} = require("../../src/dominio/bandeja");

// Bandeja del admin (Specs 10 y 13): funciones puras.

const CATALOGO = {
  productos: [
    { id: 18, name: "Oculus quest" },
    { id: 5, name: "Avenger Steel Baby Stand" },
  ],
  unidades: [{ id: 182, product_id: 18, unit_number: 2 }],
  kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
  espacios: [{ id: 2, name: "Estudio Podcast" }],
};

const ITEMS = [
  { id: 1, tipo: "unidad", asset_id: 182, cantidad: 1 },
  { id: 2, tipo: "cantidad", product_id: 5, cantidad: 3 },
  { id: 3, tipo: "kit", kit_id: 4, cantidad: 1 },
  { id: 4, tipo: "espacio", space_id: 2, cantidad: 1 },
];

describe("primerNombre", () => {
  test("toma la primera palabra del nombre", () => {
    assert.equal(primerNombre("Ana Pérez"), "Ana");
    assert.equal(primerNombre("  Bruno   Andrade "), "Bruno");
    assert.equal(primerNombre("Carla"), "Carla");
  });

  test("sin nombre, devuelve null", () => {
    assert.equal(primerNombre(null), null);
    assert.equal(primerNombre("   "), null);
  });
});

describe("etiquetasDeItems", () => {
  test("escribe cada ítem como en DESIGN.md", () => {
    assert.deepEqual(etiquetasDeItems(ITEMS, CATALOGO), [
      "Oculus quest #2",
      "3 × Avenger Steel Baby Stand",
      "KIT Sony PXW-Z90V #1",
      "Estudio Podcast",
    ]);
  });

  test("un ítem que ya no está en el catálogo usa la etiqueta de respaldo", () => {
    const vacio = { productos: [], unidades: [], kits: [], espacios: [] };
    assert.deepEqual(etiquetasDeItems(ITEMS, vacio), [
      "Unidad",
      "Ítem por cantidad",
      "Kit",
      "Espacio",
    ]);
  });
});

describe("armarReserva", () => {
  const fila = {
    id: 41,
    estudiante_id: "id-bruno",
    estado: "pendiente",
    inicio: "2026-12-03T14:00:00+00:00",
    fin: "2026-12-03T18:00:00+00:00",
    nota: "Para el corto de Cine II",
  };
  const estudiante = {
    id: "id-bruno",
    nombre: "Bruno Andrade",
    correo: "bruno.andrade@estud.usfq.edu.ec",
    semestre: 4,
  };

  test("CA-10.1: formato de la API con estudiante, ítems y fechas en ISO", () => {
    const reserva = armarReserva({
      fila,
      estudiante,
      items: ITEMS.slice(0, 2),
      etiquetas: ["Oculus quest #2", "3 × Avenger Steel Baby Stand"],
      conflictos: [],
      ahora: new Date("2026-12-01T15:00:00Z"),
    });
    assert.deepEqual(reserva, {
      id: 41,
      estado: "pendiente",
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-03T18:00:00.000Z",
      nota: "Para el corto de Cine II",
      vencida: false,
      atrasada: false,
      profesor: false,
      nombre: "Bruno Andrade",
      estudiante,
      items: [
        { tipo: "unidad", etiqueta: "Oculus quest #2", cantidad: 1 },
        {
          tipo: "cantidad",
          etiqueta: "3 × Avenger Steel Baby Stand",
          cantidad: 3,
        },
      ],
      conflictos: [],
    });
  });

  test("CA-10.2: cada choque trae la etiqueta del ítem y el primer nombre", () => {
    const reserva = armarReserva({
      fila,
      estudiante,
      items: ITEMS.slice(0, 1),
      etiquetas: ["Oculus quest #2"],
      conflictos: [
        { item_id: 1, reserva_id: 7, estudiante_nombre: "Ana Pérez" },
      ],
      ahora: new Date("2026-12-01T15:00:00Z"),
    });
    assert.deepEqual(reserva.conflictos, [
      { etiqueta: "Oculus quest #2", reservaId: 7, estudiante: "Ana" },
    ]);
  });

  test("CA-10.3: vencida si el inicio ya pasó; a la hora exacta, todavía no", () => {
    const base = { fila, estudiante, items: [], etiquetas: [], conflictos: [] };
    assert.equal(
      armarReserva({ ...base, ahora: new Date("2026-12-03T14:01:00Z") })
        .vencida,
      true,
    );
    assert.equal(
      armarReserva({ ...base, ahora: new Date("2026-12-03T14:00:00Z") })
        .vencida,
      false,
    );
  });

  test("sin perfil, el estudiante viene con nulos y sin nota, nota null", () => {
    const reserva = armarReserva({
      fila: { ...fila, nota: undefined },
      estudiante: null,
      items: [],
      etiquetas: [],
      conflictos: [],
      ahora: new Date("2026-12-01T15:00:00Z"),
    });
    assert.deepEqual(reserva.estudiante, {
      id: "id-bruno",
      nombre: null,
      correo: null,
      semestre: null,
    });
    assert.equal(reserva.nota, null);
  });

  test("Spec 13: atrasada solo si está retirada y su fin ya pasó", () => {
    const base = { estudiante, items: [], etiquetas: [] };
    const despues = new Date("2026-12-03T18:01:00Z");
    const enPunto = new Date("2026-12-03T18:00:00Z");
    const con = (estado, ahora) =>
      armarReserva({ ...base, fila: { ...fila, estado }, ahora }).atrasada;
    assert.equal(con("retirada", despues), true);
    assert.equal(con("retirada", enPunto), false);
    assert.equal(con("aprobada", despues), false);
    assert.equal(con("devuelta", despues), false);
  });

  test("Spec 13: sin conflictos (aprobadas y retiradas), no trae el campo", () => {
    const reserva = armarReserva({
      fila: { ...fila, estado: "aprobada" },
      estudiante,
      items: [],
      etiquetas: [],
      ahora: new Date("2026-12-01T15:00:00Z"),
    });
    assert.equal("conflictos" in reserva, false);
  });
});

describe("contarBandeja (Spec 13, CA-13.4)", () => {
  const AHORA = new Date("2026-12-01T15:00:00Z"); // mar 1 dic, 10:00 en Ecuador
  const fila = (estado, inicio, fin) => ({ estado, inicio, fin });

  test("cuenta pendientes, aprobadas de hoy, retiradas y atrasadas", () => {
    assert.deepEqual(
      contarBandeja(
        [
          fila("pendiente", "2026-12-03T14:00:00Z", "2026-12-03T18:00:00Z"),
          fila("aprobada", "2026-12-01T19:00:00Z", "2026-12-01T22:00:00Z"),
          fila("aprobada", "2026-12-03T15:00:00Z", "2026-12-03T17:30:00Z"),
          fila("retirada", "2026-11-30T14:00:00Z", "2026-11-30T18:00:00Z"),
          fila("retirada", "2026-12-01T13:30:00Z", "2026-12-01T22:00:00Z"),
          fila("devuelta", "2026-12-01T13:00:00Z", "2026-12-01T14:00:00Z"),
        ],
        AHORA,
      ),
      { pendientes: 1, hoy: 1, retiradas: 2, atrasadas: 1 },
    );
  });

  test("S36: «hoy» es el día en Ecuador (23:30 cuenta; 00:00 del día siguiente, no)", () => {
    assert.deepEqual(
      contarBandeja(
        [
          fila("aprobada", "2026-12-02T04:30:00Z", "2026-12-02T14:00:00Z"),
          fila("aprobada", "2026-12-02T05:00:00Z", "2026-12-02T14:00:00Z"),
          fila("aprobada", "2026-12-01T04:59:00Z", "2026-12-01T14:00:00Z"),
        ],
        AHORA,
      ).hoy,
      1,
    );
  });

  test("sin filas, todo en cero", () => {
    assert.deepEqual(contarBandeja([], AHORA), {
      pendientes: 0,
      hoy: 0,
      retiradas: 0,
      atrasadas: 0,
    });
  });
});

describe("mensajeConflicto", () => {
  test("CA-10.5: una unidad lleva «la»", () => {
    assert.equal(
      mensajeConflicto({
        tipo: "unidad",
        etiqueta: "Oculus quest #2",
        estudiante: "Ana",
      }),
      "No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.",
    );
  });

  test("un kit, un espacio o un ítem por cantidad van sin artículo", () => {
    assert.equal(
      mensajeConflicto({
        tipo: "kit",
        etiqueta: "KIT Sony PXW-Z90V #1",
        estudiante: "Ana",
      }),
      "No se puede aprobar: KIT Sony PXW-Z90V #1 choca con la reserva de Ana.",
    );
  });

  test("sin reserva con quien chocar (cantidad mayor que el total)", () => {
    assert.equal(
      mensajeConflicto({
        tipo: "cantidad",
        etiqueta: "30 × Avenger Steel Baby Stand",
        estudiante: null,
      }),
      "No se puede aprobar: no hay 30 × Avenger Steel Baby Stand en la bodega.",
    );
  });
});

describe("detallesConflicto", () => {
  test("una entrada «<tipo>-<id>» por ítem que choca, la primera gana", () => {
    assert.deepEqual(
      detallesConflicto([
        {
          clave: "unidad-182",
          tipo: "unidad",
          etiqueta: "Oculus quest #2",
          estudiante: "Ana",
        },
        {
          clave: "unidad-182",
          tipo: "unidad",
          etiqueta: "Oculus quest #2",
          estudiante: "Diego",
        },
        {
          clave: "espacio-2",
          tipo: "espacio",
          etiqueta: "Estudio Podcast",
          estudiante: "Carla",
        },
      ]),
      {
        "unidad-182": "Oculus quest #2 choca con la reserva de Ana.",
        "espacio-2": "Estudio Podcast choca con la reserva de Carla.",
      },
    );
  });
});

describe("idValido", () => {
  test("solo enteros positivos escritos en decimal", () => {
    assert.equal(idValido("41"), 41);
    for (const malo of [
      "abc",
      "0",
      "-1",
      "1.5",
      "01",
      "1e3",
      "",
      "99999999999999999999",
    ]) {
      assert.equal(idValido(malo), null, malo);
    }
  });
});

// Spec 19 (HU-4.9): aprobadas que el estudiante canceló, hasta su inicio (S58).
describe("canceladasVisibles", () => {
  const ec = (fechaHora) => `${fechaHora}:00-05:00`;
  const fila = (id, inicio) => ({
    id,
    estudiante_id: "id-ana",
    estado: "cancelada",
    inicio: ec(inicio),
    fin: ec(`${inicio.slice(0, 10)}T13:00`),
    nota: null,
  });
  const evento = (reservaId, anterior, nuevo, hechoEn) => ({
    reserva_id: reservaId,
    estado_anterior: anterior,
    estado_nuevo: nuevo,
    hecho_en: ec(hechoEn),
  });
  const FILAS = [
    fila(1, "2026-12-03T10:00"),
    fila(2, "2026-12-03T08:30"),
    fila(3, "2026-12-04T09:00"),
    fila(4, "2026-12-01T09:00"),
  ];
  const EVENTOS = [
    evento(1, null, "pendiente", "2026-12-01T09:00"),
    evento(1, "pendiente", "aprobada", "2026-12-01T10:00"),
    evento(1, "aprobada", "cancelada", "2026-12-02T16:40"),
    evento(2, "aprobada", "cancelada", "2026-12-02T15:10"),
    evento(3, "pendiente", "cancelada", "2026-12-02T12:00"),
    evento(4, "aprobada", "cancelada", "2026-11-30T12:00"),
  ];
  const A_LAS_17 = new Date(ec("2026-12-02T17:00"));

  test("CA-19.1: solo las aprobadas canceladas que todavía no empiezan, por inicio", () => {
    const visibles = canceladasVisibles(FILAS, EVENTOS, A_LAS_17);
    assert.deepEqual(
      visibles.map((v) => [v.id, v.canceladaEn]),
      [
        [2, new Date(ec("2026-12-02T15:10")).toISOString()],
        [1, new Date(ec("2026-12-02T16:40")).toISOString()],
      ],
    );
    assert.equal(visibles[1].inicio, FILAS[0].inicio);
  });

  test("CA-19.1: a la hora exacta de inicio ya no sale (S58)", () => {
    const ahora = new Date(ec("2026-12-03T10:00"));
    assert.deepEqual(canceladasVisibles(FILAS, EVENTOS, ahora), []);
  });

  test("una cancelada sin el evento de cancelación no se devuelve", () => {
    const sinEvento = fila(9, "2026-12-05T10:00");
    assert.deepEqual(canceladasVisibles([sinEvento], EVENTOS, A_LAS_17), []);
    assert.deepEqual(canceladasVisibles(FILAS, [], A_LAS_17), []);
  });

  test("solo filas en estado cancelada", () => {
    const otra = { ...FILAS[0], estado: "aprobada" };
    assert.deepEqual(canceladasVisibles([otra], EVENTOS, A_LAS_17), []);
  });
});

describe("contarBandeja (Spec 19)", () => {
  test("CA-19.3: una cancelada del día no cuenta en hoy ni en pendientes", () => {
    const ahora = new Date("2026-12-02T15:00:00Z"); // 10:00 en Ecuador
    const filas = [
      {
        estado: "aprobada",
        inicio: "2026-12-02T19:00:00Z",
        fin: "2026-12-02T21:00:00Z",
      },
      {
        estado: "cancelada",
        inicio: "2026-12-02T20:00:00Z",
        fin: "2026-12-02T22:00:00Z",
      },
      {
        estado: "pendiente",
        inicio: "2026-12-04T15:00:00Z",
        fin: "2026-12-04T17:00:00Z",
      },
    ];
    assert.deepEqual(contarBandeja(filas, ahora), {
      pendientes: 1,
      hoy: 1,
      retiradas: 0,
      atrasadas: 0,
    });
  });
});

// ------------------------------------------------------------ Spec 20
const {
  describirEvento,
  ultimaModificacion,
  rangoEcuador,
  unirConflictosModificacion,
  mensajeModificacion,
  detallesModificacion,
} = require("../../src/dominio/bandeja");

const NOMBRES = {
  productos: [
    { id: 30, name: "Grabadora portátil Tascam DR-05" },
    { id: 31, name: "Tascam DR-40" },
    { id: 5, name: "Avenger Steel Baby Stand" },
  ],
  unidades: [
    { id: 301, product_id: 30, unit_number: 1 },
    { id: 302, product_id: 30, unit_number: 2 },
    { id: 314, product_id: 31, unit_number: 4 },
  ],
  kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
  espacios: [{ id: 2, name: "Estudio Podcast" }],
};

const evento = (anterior, nuevo, cambios = null) => ({
  estado_anterior: anterior,
  estado_nuevo: nuevo,
  cambios,
});

describe("describirEvento (Spec 20, CA-20.7)", () => {
  test("eventos de estado", () => {
    const casos = [
      [evento(null, "pendiente"), "Envió la solicitud."],
      [evento("pendiente", "aprobada"), "La aprobó."],
      [evento("pendiente", "rechazada"), "La rechazó."],
      [evento("aprobada", "retirada"), "La marcó como retirada."],
      [evento("retirada", "devuelta"), "La marcó como devuelta."],
      [evento("aprobada", "no retirada"), "La marcó como no retirada."],
      [evento("pendiente", "cancelada"), "La canceló."],
    ];
    for (const [e, texto] of casos) {
      assert.equal(describirEvento(e, NOMBRES), texto);
    }
  });

  test("cambiar una unidad por otra del mismo producto", () => {
    const e = evento("pendiente", "pendiente", {
      quitados: [{ tipo: "unidad", id: 301, cantidad: 1 }],
      agregados: [{ tipo: "unidad", id: 302, cantidad: 1 }],
    });
    assert.equal(
      describirEvento(e, NOMBRES),
      "Cambió Grabadora portátil Tascam DR-05 #1 por la #2.",
    );
  });

  test("agregar, quitar y cambiar la cantidad", () => {
    const e = evento("aprobada", "aprobada", {
      quitados: [
        { tipo: "kit", id: 4, cantidad: 1 },
        { tipo: "cantidad", id: 5, cantidad: 3 },
      ],
      agregados: [
        { tipo: "unidad", id: 314, cantidad: 1 },
        { tipo: "cantidad", id: 5, cantidad: 2 },
      ],
    });
    assert.equal(
      describirEvento(e, NOMBRES),
      "Cambió Avenger Steel Baby Stand de 3 a 2. Quitó KIT Sony PXW-Z90V #1. " +
        "Agregó Tascam DR-40 #4.",
    );
  });

  test("unidades de productos distintos no se emparejan", () => {
    const e = evento("pendiente", "pendiente", {
      quitados: [{ tipo: "unidad", id: 301, cantidad: 1 }],
      agregados: [{ tipo: "unidad", id: 314, cantidad: 1 }],
    });
    assert.equal(
      describirEvento(e, NOMBRES),
      "Quitó Grabadora portátil Tascam DR-05 #1. Agregó Tascam DR-40 #4.",
    );
  });

  test("un ítem que ya no está en el catálogo usa la etiqueta de respaldo", () => {
    const e = evento("pendiente", "pendiente", {
      quitados: [{ tipo: "espacio", id: 99, cantidad: 1 }],
      agregados: [{ tipo: "espacio", id: 2, cantidad: 1 }],
    });
    assert.equal(
      describirEvento(e, NOMBRES),
      "Quitó Espacio. Agregó Estudio Podcast.",
    );
  });
});

describe("ultimaModificacion (Spec 20, CA-20.7)", () => {
  const cambios = { quitados: [], agregados: [] };
  test("devuelve la modificación más reciente", () => {
    const eventos = [
      {
        ...evento(null, "pendiente"),
        por: "Bruno",
        hecho_en: "2026-12-02T19:00:00Z",
      },
      {
        ...evento("pendiente", "pendiente", cambios),
        por: "Santiago",
        hecho_en: "2026-12-02T20:20:00Z",
      },
      {
        ...evento("pendiente", "pendiente", cambios),
        por: "Lucía",
        hecho_en: "2026-12-02T19:30:00Z",
      },
      {
        ...evento("pendiente", "aprobada"),
        por: "Lucía",
        hecho_en: "2026-12-02T21:00:00Z",
      },
    ];
    assert.deepEqual(ultimaModificacion(eventos), {
      por: "Santiago",
      en: "2026-12-02T20:20:00.000Z",
    });
  });

  test("sin modificaciones, null", () => {
    assert.equal(ultimaModificacion([evento(null, "pendiente")]), null);
    assert.equal(ultimaModificacion([]), null);
    assert.equal(ultimaModificacion(undefined), null);
  });
});

describe("rangoEcuador (Spec 20, S36)", () => {
  test("mismo día: la fecha una vez, en hora de Ecuador", () => {
    assert.equal(
      rangoEcuador("2026-12-03T16:00:00Z", "2026-12-03T20:00:00Z"),
      "jue 3 dic · 11:00 – 15:00",
    );
  });
  test("varios días", () => {
    assert.equal(
      rangoEcuador("2026-12-03T16:00:00Z", "2026-12-04T18:00:00Z"),
      "jue 3 dic · 11:00 – vie 4 dic · 13:00",
    );
  });
});

describe("mensaje del 409 de modificar (Spec 20, CA-20.2)", () => {
  const items = [
    { tipo: "unidad", id: 302, cantidad: 1 },
    { tipo: "cantidad", id: 5, cantidad: 30 },
  ];
  const etiquetas = [
    "Grabadora portátil Tascam DR-05 #2",
    "30 × Avenger Steel Baby Stand",
  ];
  const filas = [
    {
      tipo: "unidad",
      id: 302,
      reserva_id: 7,
      estudiante_nombre: "Diego Andrade",
      reserva_inicio: "2026-12-03T16:00:00Z",
      reserva_fin: "2026-12-03T20:00:00Z",
    },
    { tipo: "cantidad", id: 5, reserva_id: null, estudiante_nombre: null },
    { tipo: "unidad", id: 999, reserva_id: 8, estudiante_nombre: "Ana" },
  ];

  test("une las filas a los ítems pedidos y arma el mensaje con el rango", () => {
    const conflictos = unirConflictosModificacion(filas, items, etiquetas);
    assert.equal(conflictos.length, 2);
    assert.equal(
      mensajeModificacion(conflictos[0]),
      "No se guardaron los cambios: la Grabadora portátil Tascam DR-05 #2 choca " +
        "con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.",
    );
    assert.equal(
      mensajeModificacion(conflictos[1]),
      "No se guardaron los cambios: no hay 30 × Avenger Steel Baby Stand en la bodega.",
    );
    assert.deepEqual(detallesModificacion(conflictos), {
      "unidad-302":
        "Grabadora portátil Tascam DR-05 #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00).",
      "cantidad-5": "No hay 30 × Avenger Steel Baby Stand en la bodega.",
    });
  });

  test("kits, espacios y cantidades piden otra cosa", () => {
    const base = {
      estudiante: "Ana",
      inicio: "2026-12-03T16:00:00Z",
      fin: "2026-12-03T20:00:00Z",
    };
    assert.match(
      mensajeModificacion({ ...base, tipo: "kit", etiqueta: "KIT A" }),
      /: KIT A choca .*\. Elige otro kit\.$/,
    );
    assert.match(
      mensajeModificacion({ ...base, tipo: "espacio", etiqueta: "Estudio" }),
      /Elige otro espacio\.$/,
    );
    assert.match(
      mensajeModificacion({ ...base, tipo: "cantidad", etiqueta: "3 × X" }),
      /: 3 × X choca .*\. Elige una cantidad menor\.$/,
    );
  });
});

const {
  anotarOcupacion,
  itemsParaEditar,
} = require("../../src/dominio/bandeja");

describe("anotarOcupacion (Spec 20)", () => {
  test("agrega quien y el rango de la primera reserva a lo que está en uso", () => {
    const pestanas = {
      audio: [
        {
          id: 30,
          tipo: "unidad",
          unidades: [
            { id: 301, etiqueta: "#1", estado: "en uso" },
            { id: 302, etiqueta: "#2", estado: "disponible" },
          ],
        },
        { id: 5, tipo: "cantidad", libres: 3 },
      ],
      kits: [{ id: 4, estado: "en uso" }],
      espacios: [{ id: 2, estado: "mantenimiento" }],
    };
    const ocupacion = [
      {
        tipo: "unidad",
        asset_id: 301,
        estudiante_nombre: "Carla Mena",
        reserva_inicio: "2026-12-03T15:00:00Z",
        reserva_fin: "2026-12-03T17:00:00Z",
      },
      {
        tipo: "unidad",
        asset_id: 301,
        estudiante_nombre: "Ana Pérez",
        reserva_inicio: "2026-12-03T13:30:00Z",
        reserva_fin: "2026-12-03T14:30:00Z",
      },
      {
        tipo: "kit",
        kit_id: 4,
        estudiante_nombre: "Diego",
        reserva_inicio: "2026-12-03T13:30:00Z",
        reserva_fin: "2026-12-03T14:30:00Z",
      },
    ];
    const r = anotarOcupacion(pestanas, ocupacion);
    assert.deepEqual(r.audio[0].unidades[0], {
      id: 301,
      etiqueta: "#1",
      estado: "en uso",
      quien: "Ana",
      rango: {
        inicio: "2026-12-03T13:30:00.000Z",
        fin: "2026-12-03T14:30:00.000Z",
      },
    });
    assert.deepEqual(r.audio[0].unidades[1], {
      id: 302,
      etiqueta: "#2",
      estado: "disponible",
    });
    assert.equal(r.kits[0].quien, "Diego");
    assert.equal(r.espacios[0].quien, undefined);
    // No modifica la entrada.
    assert.equal(pestanas.audio[0].unidades[0].quien, undefined);
  });
});

describe("itemsParaEditar (Spec 20)", () => {
  test("cada ítem con su id, etiqueta y con qué agruparlo", () => {
    const items = [
      { tipo: "unidad", asset_id: 302, cantidad: 1 },
      { tipo: "kit", kit_id: 4, cantidad: 1 },
      { tipo: "cantidad", product_id: 5, cantidad: 2 },
      { tipo: "espacio", space_id: 2, cantidad: 1 },
      { tipo: "unidad", asset_id: 999, cantidad: 1 },
    ];
    assert.deepEqual(itemsParaEditar(items, NOMBRES), [
      {
        tipo: "unidad",
        id: 302,
        cantidad: 1,
        etiqueta: "Grabadora portátil Tascam DR-05 #2",
        productoId: 30,
        grupo: "Grabadora portátil Tascam DR-05",
        numero: 2,
      },
      {
        tipo: "kit",
        id: 4,
        cantidad: 1,
        etiqueta: "KIT Sony PXW-Z90V #1",
        productoId: null,
        grupo: "KIT Sony PXW-Z90V",
        numero: 1,
      },
      {
        tipo: "cantidad",
        id: 5,
        cantidad: 2,
        etiqueta: "2 × Avenger Steel Baby Stand",
        productoId: 5,
        grupo: "Avenger Steel Baby Stand",
        numero: null,
      },
      {
        tipo: "espacio",
        id: 2,
        cantidad: 1,
        etiqueta: "Estudio Podcast",
        productoId: null,
        grupo: null,
        numero: null,
      },
      {
        tipo: "unidad",
        id: 999,
        cantidad: 1,
        etiqueta: "Unidad",
        productoId: null,
        grupo: null,
        numero: null,
      },
    ]);
  });
});

// ---------------------------------------------------------------- Spec 29
const {
  mensajeCreacion,
  detallesCreacion,
  unirConflictos: unir,
} = require("../../src/dominio/bandeja");

describe("reserva de un profesor (Spec 29, DD-26)", () => {
  const filaProfesor = {
    id: 500,
    estudiante_id: null,
    estado: "aprobada",
    inicio: "2026-12-03T15:00:00+00:00",
    fin: "2026-12-03T18:00:00+00:00",
    nota: "Prof. López · Cine II",
  };

  test("armarReserva: profesor, sin estudiante y con la nota como nombre", () => {
    const r = armarReserva({
      fila: filaProfesor,
      estudiante: undefined,
      items: [],
      etiquetas: [],
      ahora: new Date("2026-12-01T15:00:00Z"),
    });
    assert.equal(r.profesor, true);
    assert.equal(r.estudiante, null);
    assert.equal(r.nombre, "Prof. López · Cine II");
  });

  test("describirEvento: null → aprobada es «Creó la reserva ya aprobada.»", () => {
    assert.equal(
      describirEvento({ estado_anterior: null, estado_nuevo: "aprobada" }, {}),
      "Creó la reserva ya aprobada.",
    );
    assert.equal(
      describirEvento({ estado_anterior: null, estado_nuevo: "pendiente" }, {}),
      "Envió la solicitud.",
    );
  });

  test("un choque con la reserva de un profesor la nombra con la nota completa", () => {
    const [c] = unir(
      [
        {
          item_id: 1,
          reserva_id: 500,
          estudiante_nombre: "Prof. López · Cine II",
        },
      ],
      ITEMS.slice(0, 1),
      ["Oculus quest #2"],
      { profesores: new Set([500]) },
    );
    assert.equal(c.estudiante, "Prof. López · Cine II");
    assert.equal(
      mensajeConflicto(c),
      "No se puede aprobar: la Oculus quest #2 choca con la reserva de Prof. López · Cine II.",
    );
    // Sin la marca, como antes: el primer nombre.
    const [e] = unir(
      [{ item_id: 1, reserva_id: 7, estudiante_nombre: "Ana Pérez" }],
      ITEMS.slice(0, 1),
      ["Oculus quest #2"],
      {},
    );
    assert.equal(e.estudiante, "Ana");
  });

  test("anotarOcupacion nombra al profesor con la nota", () => {
    const pestanas = {
      espacios: [{ id: 1, nombre: "Estudio de TV", estado: "en uso" }],
    };
    const ocupacion = [
      {
        tipo: "espacio",
        space_id: 1,
        reserva_id: 500,
        estudiante_nombre: "Prof. López · Cine II",
        reserva_inicio: "2026-12-03T15:00:00+00:00",
        reserva_fin: "2026-12-03T18:00:00+00:00",
      },
    ];
    assert.equal(
      anotarOcupacion(pestanas, ocupacion, new Set([500])).espacios[0].quien,
      "Prof. López · Cine II",
    );
  });

  test("mensajeCreacion: como POST /api/reservas, con lo que se pide elegir", () => {
    const base = {
      clave: "unidad-302",
      tipo: "unidad",
      etiqueta: "Sony FS5 #2",
      inicio: "2026-12-03T15:00:00+00:00",
      fin: "2026-12-03T18:00:00+00:00",
    };
    assert.equal(
      mensajeCreacion(base),
      "La Sony FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
    );
    assert.equal(
      mensajeCreacion({
        ...base,
        clave: "espacio-1",
        tipo: "espacio",
        etiqueta: "Estudio de TV",
      }),
      "Estudio de TV ya no está libre de 10:00 a 13:00. Elige otro espacio o cambia las fechas.",
    );
    assert.equal(
      mensajeCreacion({
        clave: "kit-4",
        tipo: "kit",
        etiqueta: "KIT Sony PXW-Z90V #1",
        falta: "Trípode Manfrotto",
      }),
      "Al KIT Sony PXW-Z90V #1 le falta un Trípode Manfrotto libre en esas fechas. Elige otro kit o cambia las fechas.",
    );
    assert.equal(
      mensajeCreacion({
        clave: "cantidad-5",
        tipo: "cantidad",
        etiqueta: "30 × Avenger Steel Baby Stand",
      }),
      "30 × Avenger Steel Baby Stand ya no está libre en esas fechas. Elige una cantidad menor o cambia las fechas.",
    );
    assert.deepEqual(detallesCreacion([base, { ...base, inicio: null }]), {
      "unidad-302":
        "La Sony FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
    });
  });
});
