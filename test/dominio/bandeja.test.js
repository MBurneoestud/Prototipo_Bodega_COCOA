const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  primerNombre,
  etiquetasDeItems,
  armarReserva,
  mensajeConflicto,
  detallesConflicto,
  idValido,
} = require("../../src/dominio/bandeja");

// Bandeja del admin (Spec 10): funciones puras.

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
    estado: "pendiente",
    inicio: "2026-12-03T14:00:00+00:00",
    fin: "2026-12-03T18:00:00+00:00",
    nota: "Para el corto de Cine II",
  };
  const estudiante = {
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
      nombre: null,
      correo: null,
      semestre: null,
    });
    assert.equal(reserva.nota, null);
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
