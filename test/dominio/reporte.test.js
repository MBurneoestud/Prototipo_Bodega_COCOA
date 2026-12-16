process.env.TZ = "UTC"; // CA-40.1: el día sale de la hora de Ecuador, no del servidor.

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarFechasReporte,
  armarReporte,
  MENSAJES,
} = require("../../src/dominio/reporte");

// Spec 40 (HU-5.6; RN-41, S41, S67).

const CATALOGO = {
  categorias: [
    { id: 1, name: "Cámaras", name_en: "Cameras" },
    { id: 2, name: "Trípodes", name_en: "Tripods" },
  ],
  productos: [
    {
      id: 10,
      name: "Sony PXW-Z90V",
      name_en: null,
      category_id: 1,
      space_id: null,
    },
    {
      id: 11,
      name: "Trípode Manfrotto",
      name_en: "Manfrotto tripod",
      category_id: 2,
      space_id: null,
    },
    {
      id: 12,
      name: "Estación · Laboratorio MS-204",
      name_en: null,
      category_id: null,
      space_id: 3,
    },
  ],
  unidades: [
    { id: 100, product_id: 10 },
    { id: 101, product_id: 10 },
    { id: 120, product_id: 12 },
  ],
  kits: [{ id: 20, name: "KIT Sony PXW-Z90V #1", name_en: null }],
  espacios: [
    {
      id: 3,
      name: "Laboratorio MS-204",
      name_en: "MS-204 Lab",
      status: "disponible",
    },
    { id: 4, name: "Estudio Podcast", name_en: null, status: "disponible" },
    { id: 5, name: "Sala vieja", name_en: null, status: "baja" },
  ],
};

const reserva = (id, estado, inicio = "2026-12-01T15:00:00Z") => ({
  id,
  estado,
  inicio,
});

describe("validarFechasReporte (CA-40.3)", () => {
  test("dos fechas en orden, o el mismo día, valen", () => {
    assert.deepEqual(
      validarFechasReporte({ desde: "2026-06-10", hasta: "2026-12-10" }),
      {
        datos: { desde: "2026-06-10", hasta: "2026-12-10" },
      },
    );
    assert.ok(
      validarFechasReporte({ desde: "2026-12-10", hasta: "2026-12-10" }).datos,
    );
  });

  test("vacía o que no existe: «Elige una fecha.» en ese campo", () => {
    assert.deepEqual(validarFechasReporte({ desde: "", hasta: "2026-12-10" }), {
      detalles: { desde: MENSAJES.vacia },
    });
    assert.deepEqual(
      validarFechasReporte({ desde: "2026-06-10", hasta: "2026-02-30" }),
      {
        detalles: { hasta: "Elige una fecha." },
      },
    );
    assert.deepEqual(validarFechasReporte({}), {
      detalles: { desde: "Elige una fecha.", hasta: "Elige una fecha." },
    });
  });

  test("«Desde» después de «Hasta»: el mensaje va en «Desde»", () => {
    assert.deepEqual(
      validarFechasReporte({ desde: "2026-12-15", hasta: "2026-12-10" }),
      {
        detalles: {
          desde: "La fecha «Desde» tiene que ser anterior a «Hasta».",
        },
      },
    );
  });
});

describe("armarReporte (CA-40.1)", () => {
  const reservas = [
    reserva(1, "retirada"),
    reserva(2, "devuelta"),
    reserva(3, "aprobada"),
    reserva(4, "cancelada"),
    reserva(5, "no_retirada"),
    // 23:30 del 10 dic en Ecuador: cuenta hasta el 10 dic.
    reserva(6, "devuelta", "2026-12-11T04:30:00Z"),
    // 00:30 del 11 dic en Ecuador: queda fuera.
    reserva(7, "devuelta", "2026-12-11T05:30:00Z"),
    // 23:00 del 9 jun en Ecuador: antes del 10 jun.
    reserva(8, "devuelta", "2026-06-10T04:00:00Z"),
  ];
  const items = [
    // La 1 lleva dos unidades de la Sony: suma 1.
    { reserva_id: 1, tipo: "unidad", asset_id: 100 },
    { reserva_id: 1, tipo: "unidad", asset_id: 101 },
    { reserva_id: 1, tipo: "kit", kit_id: 20 },
    { reserva_id: 2, tipo: "unidad", asset_id: 120 }, // estación → su espacio
    { reserva_id: 2, tipo: "cantidad", product_id: 11, cantidad: 3 },
    { reserva_id: 3, tipo: "unidad", asset_id: 100 },
    { reserva_id: 4, tipo: "unidad", asset_id: 100 },
    { reserva_id: 5, tipo: "kit", kit_id: 20 },
    { reserva_id: 6, tipo: "unidad", asset_id: 101 },
    { reserva_id: 7, tipo: "unidad", asset_id: 100 },
    { reserva_id: 8, tipo: "espacio", space_id: 4 },
  ];
  const reporte = armarReporte({
    reservas,
    items,
    catalogo: CATALOGO,
    desde: "2026-06-10",
    hasta: "2026-12-10",
  });
  const de = (nombre) => reporte.find((f) => f.nombre === nombre);

  test("solo retiradas y devueltas; dos unidades suman 1; la de las 23:30 cuenta", () => {
    assert.equal(de("Sony PXW-Z90V").reservas, 2); // reservas 1 y 6
    assert.equal(de("KIT Sony PXW-Z90V #1").reservas, 1);
    assert.equal(de("Trípode Manfrotto").reservas, 1);
    assert.equal(de("Estudio Podcast").reservas, 0);
  });

  test("la estación suma a su espacio y el producto de estaciones no va solo", () => {
    assert.equal(de("Laboratorio MS-204").reservas, 1);
    assert.equal(de("Estación · Laboratorio MS-204"), undefined);
  });

  test("están todos menos los espacios de baja, con su tipo y categoría", () => {
    assert.deepEqual(reporte, [
      {
        puesto: 1,
        tipo: "producto",
        id: 10,
        nombre: "Sony PXW-Z90V",
        nombreEn: null,
        categoria: "Cámaras",
        categoriaEn: "Cameras",
        reservas: 2,
      },
      {
        puesto: 2,
        tipo: "kit",
        id: 20,
        nombre: "KIT Sony PXW-Z90V #1",
        nombreEn: null,
        categoria: null,
        categoriaEn: null,
        reservas: 1,
      },
      {
        puesto: 3,
        tipo: "espacio",
        id: 3,
        nombre: "Laboratorio MS-204",
        nombreEn: "MS-204 Lab",
        categoria: null,
        categoriaEn: null,
        reservas: 1,
      },
      {
        puesto: 4,
        tipo: "producto",
        id: 11,
        nombre: "Trípode Manfrotto",
        nombreEn: "Manfrotto tripod",
        categoria: "Trípodes",
        categoriaEn: "Tripods",
        reservas: 1,
      },
      {
        puesto: 5,
        tipo: "espacio",
        id: 4,
        nombre: "Estudio Podcast",
        nombreEn: null,
        categoria: null,
        categoriaEn: null,
        reservas: 0,
      },
    ]);
  });
});

describe("armarReporte: orden (CA-40.2)", () => {
  test("empates por nombre con su propio puesto; los de 0 al final", () => {
    // Los del wireframe, desordenados, y dos con 0.
    const [nombres, veces] = [
      ["Insta360 X3", 5],
      ["Sony PXW-Z90V", 14],
      ["Zoom H6", 0],
      ["Trípode Manfrotto", 12],
      ["Avenger Steel Baby Stand", 5],
      ["Sony Lavalier", 11],
      ["Tascam DR-05", 9],
      ["Ábaco", 0],
      ["KIT Sony", 8],
      ["Estudio Podcast", 7],
      ["Oculus quest", 6],
      ["Tascam DR-40", 4],
    ].reduce(
      ([n, v], [nombre, veces]) => [
        [...n, nombre],
        [...v, veces],
      ],
      [[], []],
    );
    const catalogo = {
      ...CATALOGO,
      categorias: [],
      kits: [],
      espacios: [],
      unidades: [],
      productos: nombres.map((name, i) => ({
        id: i + 1,
        name,
        space_id: null,
      })),
    };
    const reservas = [];
    const items = [];
    let id = 0;
    veces.forEach((n, i) => {
      for (let k = 0; k < n; k += 1) {
        id += 1;
        reservas.push(reserva(id, "devuelta"));
        items.push({ reserva_id: id, tipo: "cantidad", product_id: i + 1 });
      }
    });
    const r = armarReporte({
      reservas,
      items,
      catalogo,
      desde: "2026-06-10",
      hasta: "2026-12-10",
    });
    assert.deepEqual(
      r.map((f) => `${f.puesto}. ${f.nombre} ${f.reservas}`),
      [
        "1. Sony PXW-Z90V 14",
        "2. Trípode Manfrotto 12",
        "3. Sony Lavalier 11",
        "4. Tascam DR-05 9",
        "5. KIT Sony 8",
        "6. Estudio Podcast 7",
        "7. Oculus quest 6",
        "8. Avenger Steel Baby Stand 5",
        "9. Insta360 X3 5",
        "10. Tascam DR-40 4",
        "11. Ábaco 0",
        "12. Zoom H6 0",
      ],
    );
  });
});
