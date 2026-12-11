const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { armarCatalogo } = require("../../src/dominio/catalogo");
const { etiquetaItem } = require("../../src/dominio/reservas");
const { etiquetasDeItems } = require("../../src/dominio/bandeja");
const { revisarItems } = require("../../src/dominio/solicitud");

// Spec 23 (CA-23.5, CA-23.6, CA-23.10): estaciones de un espacio (RN-33).
// Las estaciones son unidades con space_id de un producto propio del espacio.

const LAB = 4;
const PRODUCTO_EST = 90;

const datos = () => ({
  productos: [
    {
      id: PRODUCTO_EST,
      name: "Estación · Laboratorio MS-204",
      description: null,
      grupo: "otros",
      tipo: "unidad",
      cantidad_total: 0,
      image_url: null,
      image_url_2: null,
    },
    {
      id: 18,
      name: "Oculus quest",
      description: null,
      grupo: "otros",
      tipo: "unidad",
      cantidad_total: 0,
      image_url: null,
      image_url_2: null,
    },
  ],
  unidades: [
    {
      id: 903,
      product_id: PRODUCTO_EST,
      unit_number: 3,
      etiqueta: "#3",
      status: "mantenimiento",
      space_id: LAB,
    },
    {
      id: 901,
      product_id: PRODUCTO_EST,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
      space_id: LAB,
    },
    {
      id: 902,
      product_id: PRODUCTO_EST,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
      space_id: LAB,
    },
    {
      id: 101,
      product_id: 18,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
      space_id: null,
    },
  ],
  kits: [],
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
      id: 1,
      name: "Estudio de TV",
      name_en: "TV Studio",
      description: null,
      status: "disponible",
      solo_profesores_admin: false,
      image_url: "https://f/espacios/1/a.jpg",
    },
    {
      id: 2,
      name: "Sala de sonido",
      name_en: null,
      description: null,
      status: "disponible",
      solo_profesores_admin: true,
      image_url: null,
    },
  ],
  ocupacion: [{ tipo: "unidad", asset_id: 902 }],
});

describe("armarCatalogo con estaciones", () => {
  test("las estaciones van en su espacio, ordenadas y con su estado", () => {
    const { espacios } = armarCatalogo(datos());
    const lab = espacios.find((e) => e.id === LAB);
    assert.deepEqual(lab.estaciones, [
      { id: 901, numero: 1, etiqueta: "Est. 1", estado: "disponible" },
      { id: 902, numero: 2, etiqueta: "Est. 2", estado: "en uso" },
      { id: 903, numero: 3, etiqueta: "Est. 3", estado: "mantenimiento" },
    ]);
  });

  test("el producto de las estaciones no aparece en ninguna pestaña de equipos", () => {
    const pestanas = armarCatalogo(datos());
    for (const p of ["camaras", "audio", "luces", "otros", "kits"]) {
      assert.ok(!pestanas[p].some((x) => x.id === PRODUCTO_EST), p);
    }
    assert.deepEqual(
      pestanas.otros.map((p) => p.id),
      [18],
    );
  });

  test("un espacio sin estaciones trae [], su foto y su nombre en inglés", () => {
    const tv = armarCatalogo(datos()).espacios.find((e) => e.id === 1);
    assert.deepEqual(tv.estaciones, []);
    assert.equal(tv.foto, "https://f/espacios/1/a.jpg");
    assert.equal(tv.nombreEn, "TV Studio");
  });

  test("un espacio solo para profesores no aparece, con sus estaciones (CA-2.4.2)", () => {
    const d = datos();
    d.espacios[0].solo_profesores_admin = true;
    const { espacios } = armarCatalogo(d);
    assert.deepEqual(
      espacios.map((e) => e.id),
      [1],
    );
  });
});

describe("etiquetas de una estación", () => {
  test("etiquetaItem con espacio", () => {
    assert.equal(
      etiquetaItem({
        tipo: "unidad",
        nombre: "Estación · Laboratorio MS-204",
        numero: 2,
        espacio: "Laboratorio MS-204",
      }),
      "Laboratorio MS-204 · estación 2",
    );
  });

  test("etiquetasDeItems usa el nombre del espacio (bandeja, Mis reservas, correos)", () => {
    const etiquetas = etiquetasDeItems(
      [
        { tipo: "unidad", asset_id: 902 },
        { tipo: "unidad", asset_id: 101 },
      ],
      {
        productos: [
          { id: PRODUCTO_EST, name: "Estación · Laboratorio MS-204" },
          { id: 18, name: "Oculus quest" },
        ],
        unidades: [
          { id: 902, product_id: PRODUCTO_EST, unit_number: 2, space_id: LAB },
          { id: 101, product_id: 18, unit_number: 1, space_id: null },
        ],
        kits: [],
        espacios: [{ id: LAB, name: "Laboratorio MS-204" }],
      },
    );
    assert.deepEqual(etiquetas, [
      "Laboratorio MS-204 · estación 2",
      "Oculus quest #1",
    ]);
  });

  test("la solicitud etiqueta la estación y sus choques no llevan «La»", () => {
    const d = datos();
    d.ocupacion = [
      {
        tipo: "unidad",
        asset_id: 902,
        reserva_inicio: "2026-12-10T15:00:00Z",
        reserva_fin: "2026-12-10T18:00:00Z",
      },
    ];
    const r = revisarItems({
      ...d,
      items: [
        { tipo: "unidad", id: 901, cantidad: 1 },
        { tipo: "unidad", id: 902, cantidad: 1 },
        { tipo: "unidad", id: 903, cantidad: 1 },
        { tipo: "espacio", id: LAB, cantidad: 1 },
      ],
    });
    assert.deepEqual(r.etiquetas, [
      "Laboratorio MS-204 · estación 1",
      "Laboratorio MS-204 · estación 2",
      "Laboratorio MS-204 · estación 3",
      "Laboratorio MS-204 (completo)", // Spec 25 (CA-25.8)
    ]);
    assert.deepEqual(r.invalidos, {});
    assert.equal(
      r.conflictos["unidad-902"],
      "Laboratorio MS-204 · estación 2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
    );
    assert.equal(
      r.conflictos["unidad-903"],
      "Laboratorio MS-204 · estación 3 está en mantenimiento. Elige otra unidad.",
    );
    // Spec 25 (S2): el espacio completo choca con su estación ocupada.
    assert.match(
      r.conflictos["espacio-4"],
      /una de sus estaciones está reservada/,
    );
  });

  test("una estación de un espacio solo para profesores no se puede pedir", () => {
    const d = datos();
    d.espacios[0].solo_profesores_admin = true;
    const r = revisarItems({
      ...d,
      items: [{ tipo: "unidad", id: 901, cantidad: 1 }],
    });
    assert.equal(
      r.invalidos["unidad-901"],
      "Ese espacio no se puede reservar desde tu cuenta.",
    );
  });

  test("al aprobar, el choque de una estación no lleva «la»; el de una unidad, sí", () => {
    const { mensajeConflicto } = require("../../src/dominio/bandeja");
    assert.equal(
      mensajeConflicto({
        tipo: "unidad",
        etiqueta: "Laboratorio MS-204 · estación 2",
        estudiante: "Ana",
      }),
      "No se puede aprobar: Laboratorio MS-204 · estación 2 choca con la reserva de Ana.",
    );
    assert.equal(
      mensajeConflicto({
        tipo: "unidad",
        etiqueta: "Oculus quest #2",
        estudiante: "Ana",
      }),
      "No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.",
    );
  });
});
