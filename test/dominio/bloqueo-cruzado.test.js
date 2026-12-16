const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { armarCatalogo } = require("../../src/dominio/catalogo");
const { revisarItems } = require("../../src/dominio/solicitud");
const { etiquetaItem } = require("../../src/dominio/reservas");
const {
  armarReserva,
  etiquetasDeItems,
  mensajeConflicto,
  mensajeModificacion,
  unirConflictos,
  unirConflictosModificacion,
} = require("../../src/dominio/bandeja");

// Spec 25 (CA-25.1 a CA-25.8, CA-25.10): bloqueo cruzado entre kits, unidades,
// espacios y estaciones (CA-3.2.5, CA-3.2.6; S1, S2; DD-22).

const LAB = 4;
const EST = 90; // producto de las estaciones del laboratorio
const SONY = 24;
const TRIPODE = 28;
const AVENGER = 5;

const unidad = (id, product_id, unit_number, extra = {}) => ({
  id,
  product_id,
  unit_number,
  etiqueta: `#${unit_number}`,
  status: "disponible",
  space_id: null,
  ...extra,
});

const producto = (id, name, extra = {}) => ({
  id,
  name,
  description: null,
  grupo: "camaras",
  tipo: "unidad",
  cantidad_total: 0,
  image_url: null,
  image_url_2: null,
  ...extra,
});

// Rango del 3 dic, 09:00 – 13:00 en Ecuador.
const INICIO = "2026-12-03T14:00:00Z";
const FIN = "2026-12-03T18:00:00Z";
const ocupa = (fila) => ({
  reserva_inicio: INICIO,
  reserva_fin: FIN,
  estudiante_nombre: "Ana Pérez",
  reserva_id: 7,
  kit_id: null,
  space_id: null,
  ...fila,
});

const datos = () => ({
  productos: [
    producto(SONY, "Sony PXW-Z90V"),
    producto(TRIPODE, "Trípode Manfrotto MVH500A"),
    producto(AVENGER, "Avenger Steel Baby Stand", {
      grupo: "luces",
      tipo: "cantidad",
      cantidad_total: 4,
    }),
    producto(EST, "Estación · Laboratorio MS-204", { grupo: "otros" }),
  ],
  unidades: [
    unidad(70, SONY, 1),
    unidad(71, SONY, 2, { status: "mantenimiento" }),
    unidad(91, TRIPODE, 1),
    unidad(92, TRIPODE, 2),
    unidad(901, EST, 1, { space_id: LAB }),
    unidad(902, EST, 2, { space_id: LAB }),
    unidad(903, EST, 3, { space_id: LAB, status: "mantenimiento" }),
  ],
  kits: [
    {
      id: 1,
      name: "KIT Sony PXW-Z90V #1",
      description: null,
      image_url: null,
      items: [
        { product_id: SONY, product: "Sony PXW-Z90V", quantity: 1 },
        {
          product_id: TRIPODE,
          product: "Trípode Manfrotto MVH500A",
          quantity: 1,
        },
      ],
    },
    {
      id: 5,
      name: "KIT luces",
      description: null,
      image_url: null,
      items: [
        {
          product_id: AVENGER,
          product: "Avenger Steel Baby Stand",
          quantity: 3,
        },
      ],
    },
    {
      id: 6,
      name: "KIT fijo",
      description: null,
      image_url: null,
      items: [
        {
          product_id: TRIPODE,
          product: "Trípode Manfrotto MVH500A",
          asset_id: 92,
          quantity: 1,
        },
      ],
    },
  ],
  espacios: [
    {
      id: LAB,
      name: "Laboratorio MS-204",
      name_en: null,
      description: null,
      status: "disponible",
      solo_profesores_admin: false,
      image_url: null,
    },
    {
      id: 2,
      name: "Estudio Podcast",
      name_en: null,
      description: null,
      status: "disponible",
      solo_profesores_admin: false,
      image_url: null,
    },
  ],
  ocupacion: [],
});

const kit = (pestanas, id) => pestanas.kits.find((k) => k.id === id);
const lab = (pestanas) => pestanas.espacios.find((e) => e.id === LAB);

describe("armarCatalogo: kits con piezas (CA-25.1, CA-25.3)", () => {
  test("cada línea de «Incluye» trae sus libres; con todo libre, «disponible»", () => {
    const k = kit(armarCatalogo(datos()), 1);
    assert.deepEqual(k.contenido, [
      { producto: "Sony PXW-Z90V", productoEn: null, cantidad: 1, libres: 1 },
      {
        producto: "Trípode Manfrotto MVH500A",
        productoEn: null,
        cantidad: 1,
        libres: 2,
      },
    ]);
    assert.equal(k.estado, "disponible");
  });

  test("sin trípodes libres, el kit sale «faltan piezas» y el trípode con 0", () => {
    const d = datos();
    d.ocupacion = [
      ocupa({ tipo: "unidad", asset_id: 91 }),
      ocupa({ tipo: "unidad", asset_id: 92 }),
    ];
    const k = kit(armarCatalogo(d), 1);
    assert.equal(k.estado, "faltan piezas");
    assert.equal(k.contenido[1].libres, 0);
  });

  test("una unidad que es pieza de un kit aprobado sale «en uso»", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 70, kit_id: 1 })];
    const sony = armarCatalogo(d).camaras.find((p) => p.id === SONY);
    assert.equal(sony.unidades[0].estado, "en uso");
    // La #2 está en mantenimiento: al kit 1 ya no le queda una Sony.
    assert.equal(kit(armarCatalogo(d), 1).estado, "faltan piezas");
  });

  test("«en uso» (el mismo kit en otra reserva) tiene prioridad sobre «faltan piezas»", () => {
    const d = datos();
    d.ocupacion = [
      ocupa({ tipo: "kit", kit_id: 1 }),
      ocupa({ tipo: "unidad", asset_id: 70, kit_id: 1 }),
    ];
    assert.equal(kit(armarCatalogo(d), 1).estado, "en uso");
  });

  test("por cantidad: libres = total − ocupado, también por piezas de otros kits", () => {
    const d = datos();
    d.ocupacion = [
      ocupa({ tipo: "cantidad", product_id: AVENGER, cantidad: 2, kit_id: 9 }),
    ];
    const k = kit(armarCatalogo(d), 5);
    assert.deepEqual(k.contenido, [
      {
        producto: "Avenger Steel Baby Stand",
        productoEn: null,
        cantidad: 3,
        libres: 2,
      },
    ]);
    assert.equal(k.estado, "faltan piezas");
  });

  test("con unidad fija, libres es 1 o 0 según esa unidad", () => {
    const d = datos();
    assert.equal(kit(armarCatalogo(d), 6).contenido[0].libres, 1);
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 92 })];
    const k = kit(armarCatalogo(d), 6);
    assert.equal(k.contenido[0].libres, 0);
    assert.equal(k.estado, "faltan piezas");
  });
});

describe("armarCatalogo: espacio y estaciones (CA-25.5, CA-25.6)", () => {
  test("una estación ocupada pone el espacio «en uso»; las demás siguen libres", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 902 })];
    const l = lab(armarCatalogo(d));
    assert.equal(l.estado, "en uso");
    assert.deepEqual(
      l.estaciones.map((e) => e.estado),
      ["disponible", "en uso", "mantenimiento"],
    );
  });

  test("el espacio completo ocupado pone sus estaciones «en uso», salvo mantenimiento", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "espacio", space_id: LAB })];
    const l = lab(armarCatalogo(d));
    assert.equal(l.estado, "en uso");
    assert.deepEqual(
      l.estaciones.map((e) => e.estado),
      ["en uso", "en uso", "mantenimiento"],
    );
  });

  test("un espacio sin estaciones no cambia", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 902 })];
    const podcast = armarCatalogo(d).espacios.find((e) => e.id === 2);
    assert.equal(podcast.estado, "disponible");
  });
});

describe("revisarItems: 409 cruzados (CA-25.1, CA-25.5, CA-25.6)", () => {
  const revisar = (d, items) => revisarItems({ ...d, items });

  test("una estación con su espacio reservado completo", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "espacio", space_id: LAB })];
    const r = revisar(d, [{ tipo: "unidad", id: 902, cantidad: 1 }]);
    assert.equal(
      r.conflictos["unidad-902"],
      "Laboratorio MS-204 · estación 2 ya no está libre de 09:00 a 13:00: el laboratorio está reservado completo. Elige otra estación o cambia las fechas.",
    );
  });

  test("el espacio completo con una de sus estaciones reservada", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 902 })];
    const r = revisar(d, [{ tipo: "espacio", id: LAB, cantidad: 1 }]);
    assert.equal(
      r.conflictos["espacio-4"],
      "Laboratorio MS-204 completo ya no está libre de 09:00 a 13:00: una de sus estaciones está reservada. Elige una estación libre o cambia las fechas.",
    );
    assert.deepEqual(r.etiquetas, ["Laboratorio MS-204 (completo)"]);
  });

  test("un kit al que le falta una pieza", () => {
    const d = datos();
    d.ocupacion = [
      ocupa({ tipo: "unidad", asset_id: 91 }),
      ocupa({ tipo: "unidad", asset_id: 92 }),
    ];
    const r = revisar(d, [{ tipo: "kit", id: 1, cantidad: 1 }]);
    assert.equal(
      r.conflictos["kit-1"],
      "Al KIT Sony PXW-Z90V #1 le falta un Trípode Manfrotto MVH500A libre en tus fechas. Elige otro kit o cambia las fechas.",
    );
  });

  test("una unidad dentro de un kit aprobado da el 409 de siempre", () => {
    const d = datos();
    d.ocupacion = [ocupa({ tipo: "unidad", asset_id: 70, kit_id: 1 })];
    const r = revisar(d, [{ tipo: "unidad", id: 70, cantidad: 1 }]);
    assert.match(
      r.conflictos["unidad-70"],
      /^La Sony PXW-Z90V #1 ya no está libre de 09:00 a 13:00\./,
    );
  });

  test("sin choques, nada", () => {
    const r = revisar(datos(), [
      { tipo: "kit", id: 1, cantidad: 1 },
      { tipo: "espacio", id: LAB, cantidad: 1 },
      { tipo: "unidad", id: 901, cantidad: 1 },
    ]);
    assert.deepEqual(r.conflictos, {});
  });
});

describe("etiquetas del espacio completo (CA-25.8)", () => {
  test("etiquetaItem: con estaciones, «(completo)»; sin ellas, su nombre", () => {
    assert.equal(
      etiquetaItem({
        tipo: "espacio",
        nombre: "Laboratorio MS-204",
        conEstaciones: true,
      }),
      "Laboratorio MS-204 (completo)",
    );
    assert.equal(
      etiquetaItem({ tipo: "espacio", nombre: "Estudio Podcast" }),
      "Estudio Podcast",
    );
  });

  test("etiquetasDeItems usa el aviso conEstaciones de la fila del espacio", () => {
    assert.deepEqual(
      etiquetasDeItems(
        [
          { tipo: "espacio", space_id: LAB },
          { tipo: "espacio", space_id: 2 },
        ],
        {
          espacios: [
            { id: LAB, name: "Laboratorio MS-204", conEstaciones: true },
            { id: 2, name: "Estudio Podcast", conEstaciones: false },
          ],
        },
      ),
      ["Laboratorio MS-204 (completo)", "Estudio Podcast"],
    );
  });
});

describe("choques de la bandeja (CA-25.2, CA-25.3, CA-25.5, CA-25.6)", () => {
  const nombres = {
    kits: [
      { id: 1, name: "KIT Sony PXW-Z90V #1" },
      { id: 2, name: "KIT Sony PXW-Z90V #2" },
    ],
    espacios: [{ id: LAB, name: "Laboratorio MS-204" }],
    productos: [{ id: TRIPODE, name: "Trípode Manfrotto MVH500A" }],
    estaciones: [{ reserva_id: 9, space_id: LAB, numero: 2 }],
  };

  test("unidad en un kit, estación con espacio, espacio con estación y kit sin piezas", () => {
    const items = [
      { id: 1, tipo: "unidad", asset_id: 72 },
      { id: 2, tipo: "unidad", asset_id: 902 },
      { id: 3, tipo: "espacio", space_id: LAB },
      { id: 4, tipo: "kit", kit_id: 2 },
    ];
    const etiquetas = [
      "Sony PXW-Z90V #3",
      "Laboratorio MS-204 · estación 2",
      "Laboratorio MS-204 (completo)",
      "KIT Sony PXW-Z90V #2",
    ];
    const filas = [
      { item_id: 1, reserva_id: 7, estudiante_nombre: "Ana Pérez", kit_id: 1 },
      {
        item_id: 2,
        reserva_id: 8,
        estudiante_nombre: "Carla Ruiz",
        space_id: LAB,
      },
      {
        item_id: 3,
        reserva_id: 9,
        estudiante_nombre: "Diego Paz",
        space_id: LAB,
      },
      {
        item_id: 4,
        reserva_id: null,
        estudiante_nombre: null,
        falta_product_id: TRIPODE,
      },
    ];
    const conflictos = unirConflictos(filas, items, etiquetas, nombres);
    assert.deepEqual(
      conflictos.map(({ con, falta }) => ({ con, falta })),
      [
        {
          con: { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1" },
          falta: undefined,
        },
        {
          con: { tipo: "espacio", nombre: "Laboratorio MS-204" },
          falta: undefined,
        },
        {
          con: { tipo: "estacion", numero: 2, espacio: "Laboratorio MS-204" },
          falta: undefined,
        },
        { con: undefined, falta: "Trípode Manfrotto MVH500A" },
      ],
    );
    assert.deepEqual(
      conflictos.map((c) => mensajeConflicto(c)),
      [
        "No se puede aprobar: la Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana.",
        "No se puede aprobar: Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla.",
        "No se puede aprobar: Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego.",
        "No se puede aprobar: al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas.",
      ],
    );
  });

  test("armarReserva lleva con y falta solo cuando los hay; los de siempre no cambian", () => {
    const reserva = armarReserva({
      fila: { id: 3, estado: "pendiente", inicio: INICIO, fin: FIN },
      estudiante: null,
      items: [
        { id: 1, tipo: "unidad", asset_id: 72, cantidad: 1 },
        { id: 2, tipo: "unidad", asset_id: 70, cantidad: 1 },
      ],
      etiquetas: ["Sony PXW-Z90V #3", "Sony PXW-Z90V #1"],
      conflictos: [
        { item_id: 1, reserva_id: 7, estudiante_nombre: "Ana", kit_id: 1 },
        { item_id: 2, reserva_id: 8, estudiante_nombre: "Bruno" },
      ],
      nombres,
      ahora: new Date("2026-12-01T00:00:00Z"),
    });
    assert.deepEqual(reserva.conflictos, [
      {
        etiqueta: "Sony PXW-Z90V #3",
        reservaId: 7,
        estudiante: "Ana",
        con: { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1" },
      },
      { etiqueta: "Sony PXW-Z90V #1", reservaId: 8, estudiante: "Bruno" },
    ]);
  });

  test("al editar: 409 con el kit que falta y con el espacio de la estación", () => {
    const items = [
      { tipo: "kit", id: 2, cantidad: 1 },
      { tipo: "unidad", id: 902, cantidad: 1 },
    ];
    const etiquetas = [
      "KIT Sony PXW-Z90V #2",
      "Laboratorio MS-204 · estación 2",
    ];
    const [falta, estacion] = unirConflictosModificacion(
      [
        { tipo: "kit", id: 2, reserva_id: null, falta_product_id: TRIPODE },
        {
          tipo: "unidad",
          id: 902,
          reserva_id: 8,
          estudiante_nombre: "Carla Ruiz",
          space_id: LAB,
          reserva_inicio: INICIO,
          reserva_fin: FIN,
        },
      ],
      items,
      etiquetas,
      nombres,
    );
    assert.equal(
      mensajeModificacion(falta),
      "No se guardaron los cambios: al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas. Elige otro kit.",
    );
    assert.equal(
      mensajeModificacion(estacion),
      "No se guardaron los cambios: Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla (jue 3 dic · 09:00 – 13:00). Elige otra unidad.",
    );
  });
});
