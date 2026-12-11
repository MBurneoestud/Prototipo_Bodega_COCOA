// Spec 24 · armarCatalogo y revisarItems con el horario de cada ítem
// (CA-24.6, CA-24.7; CA-2.6.4, CA-2.6.6; DD-21).
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { armarCatalogo, soloEspacios } = require("../../src/dominio/catalogo");
const { revisarItems } = require("../../src/dominio/solicitud");

const GENERAL = { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" };
const ec = (fechaHora) => `${fechaHora}-05:00`;
const JUEVES_MANANA = {
  inicio: ec("2026-12-03T09:00:00"),
  fin: ec("2026-12-03T13:00:00"),
};
const JUEVES_TARDE = {
  inicio: ec("2026-12-03T14:00:00"),
  fin: ec("2026-12-03T17:00:00"),
};
const SABADO = {
  inicio: ec("2026-12-05T09:00:00"),
  fin: ec("2026-12-05T13:00:00"),
};

const ESPECIALES = [
  // Sala de sonido: lun a vie · 14:00 – 17:00.
  {
    product_id: null,
    space_id: 5,
    dias: [1, 2, 3, 4, 5],
    desde: "14:00",
    hasta: "17:00",
  },
  // Estudio Podcast: lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00.
  {
    product_id: null,
    space_id: 2,
    dias: [1, 2, 3, 4, 5],
    desde: "08:30",
    hasta: "17:00",
  },
  { product_id: null, space_id: 2, dias: [6], desde: "09:00", hasta: "13:00" },
];

const espacio = (id, name) => ({
  id,
  name,
  description: null,
  status: "disponible",
  solo_profesores_admin: false,
});

const datos = () => ({
  productos: [
    { id: 30, name: "Tascam DR-40", grupo: "audio", tipo: "unidad" },
    {
      id: 40,
      name: "Cable XLR",
      grupo: "audio",
      tipo: "cantidad",
      cantidad_total: 5,
    },
  ],
  unidades: [
    {
      id: 302,
      product_id: 30,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    },
  ],
  kits: [{ id: 1, name: "KIT Sony", items: [] }],
  espacios: [espacio(2, "Estudio Podcast"), espacio(5, "Sala de sonido")],
  ocupacion: [],
  horario: GENERAL,
  especiales: ESPECIALES,
  feriados: [],
});

describe("armarCatalogo con horarios", () => {
  test("CA-24.6: la sala fuera de su horario sale con horario y fueraDeHorario", () => {
    const p = armarCatalogo({ ...datos(), rango: JUEVES_MANANA });
    const sala = p.espacios.find((e) => e.id === 5);
    assert.deepEqual(sala.horario, [
      { dias: [1, 2, 3, 4, 5], desde: "14:00", hasta: "17:00" },
    ]);
    assert.equal(sala.fueraDeHorario, true);
    // El Podcast abre y un equipo sin horario especial usa el general.
    assert.equal(p.espacios.find((e) => e.id === 2).fueraDeHorario, undefined);
    assert.equal(p.audio.length, 2);
    assert.equal(p.audio[0].horario, undefined);
    assert.equal(soloEspacios(p), false);
  });

  test("CA-24.6: de 14:00 a 17:00 la sala se puede elegir", () => {
    const p = armarCatalogo({ ...datos(), rango: JUEVES_TARDE });
    assert.equal(p.espacios.find((e) => e.id === 5).fueraDeHorario, undefined);
  });

  test("CA-24.7: el sábado solo va la pestaña Espacios con el Podcast", () => {
    const p = armarCatalogo({ ...datos(), rango: SABADO });
    assert.deepEqual(Object.keys(p), ["espacios"]);
    assert.deepEqual(
      p.espacios.map((e) => [e.nombre, e.fueraDeHorario]),
      [
        ["Estudio Podcast", undefined],
        ["Sala de sonido", true],
      ],
    );
    assert.equal(soloEspacios(p), true);
  });

  test("un producto con tramo el sábado aparece y no es solo espacios", () => {
    const d = datos();
    d.especiales = [
      ...ESPECIALES,
      {
        product_id: 30,
        space_id: null,
        dias: [6],
        desde: "09:00",
        hasta: "13:00",
      },
    ];
    const p = armarCatalogo({ ...d, rango: SABADO });
    assert.deepEqual(Object.keys(p).sort(), ["audio", "espacios"]);
    assert.equal(p.audio[0].nombre, "Tascam DR-40");
    assert.equal(soloEspacios(p), false);
  });

  test("sin rango no filtra por horario (panel)", () => {
    const p = armarCatalogo({ ...datos() });
    assert.equal(p.kits.length, 1);
    assert.equal(p.espacios.find((e) => e.id === 5).fueraDeHorario, undefined);
  });
});

describe("revisarItems con horarios", () => {
  const items = [
    { tipo: "espacio", id: 5, cantidad: 1 },
    { tipo: "unidad", id: 302, cantidad: 1 },
  ];

  test("CA-24.6: la sala fuera de su horario da 400 con su horario", () => {
    const r = revisarItems({ items, ...datos(), rango: JUEVES_MANANA });
    assert.deepEqual(r.invalidos, {
      "espacio-5":
        "Sala de sonido se retira y devuelve lun a vie · 14:00 – 17:00. Cambia las fechas o quítala de la reserva.",
    });
  });

  test("CA-2.6.4: con el general, un equipo un sábado no se retira", () => {
    const r = revisarItems({ items, ...datos(), rango: SABADO });
    assert.equal(
      r.invalidos["unidad-302"],
      "Tascam DR-40 #2 no se retira ni se devuelve en esas fechas.",
    );
  });

  test("de 14:00 a 17:00 todo vale", () => {
    const r = revisarItems({ items, ...datos(), rango: JUEVES_TARDE });
    assert.deepEqual(r.invalidos, {});
  });

  test("sin rango no revisa el horario", () => {
    const r = revisarItems({ items, ...datos() });
    assert.deepEqual(r.invalidos, {});
  });
});
