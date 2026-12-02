const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  ESTADOS,
  transicionValida,
  seChocan,
  etiquetaItem,
  contarItems,
} = require("../../src/dominio/reservas");

// Hora de Ecuador (UTC−5).
const ec = (fechaHora) => new Date(`${fechaHora}:00-05:00`);

describe("ESTADOS", () => {
  test("son los siete de RN-16, con sus nombres exactos", () => {
    assert.deepEqual([...ESTADOS].sort(), [
      "aprobada",
      "cancelada",
      "devuelta",
      "no retirada",
      "pendiente",
      "rechazada",
      "retirada",
    ]);
  });
});

describe("transicionValida (CA-07.1, RN-16)", () => {
  const validas = [
    ["pendiente", "aprobada"],
    ["pendiente", "rechazada"],
    ["pendiente", "cancelada"],
    ["aprobada", "retirada"],
    ["aprobada", "no retirada"],
    ["aprobada", "cancelada"],
    ["retirada", "devuelta"],
  ];
  for (const [de, a] of validas) {
    test(`${de} → ${a} es válida`, () => {
      assert.equal(transicionValida(de, a), true);
    });
  }

  const invalidas = [
    ["pendiente", "retirada"],
    ["aprobada", "pendiente"],
    ["devuelta", "retirada"],
    ["cancelada", "aprobada"],
    ["pendiente", "pendiente"],
    ["rechazada", "aprobada"],
    ["no retirada", "retirada"],
    ["retirada", "cancelada"],
    ["pendiente", "confirmada"],
    ["inventado", "aprobada"],
    [undefined, "pendiente"],
  ];
  for (const [de, a] of invalidas) {
    test(`${de} → ${a} no es válida`, () => {
      assert.equal(transicionValida(de, a), false);
    });
  }

  test("no se deja engañar por propiedades heredadas", () => {
    assert.equal(transicionValida("constructor", "aprobada"), false);
    assert.equal(transicionValida("pendiente", "toString"), false);
  });
});

describe("seChocan (CA-07.2, RN-18)", () => {
  const aprobada = {
    inicio: ec("2026-12-03T10:00"),
    fin: ec("2026-12-03T13:00"),
  };

  test("un rango que empieza a las 13:00 choca (menos de 30 min)", () => {
    const b = { inicio: ec("2026-12-03T13:00"), fin: ec("2026-12-03T15:00") };
    assert.equal(seChocan(aprobada, b), true);
    assert.equal(seChocan(b, aprobada), true);
  });

  test("un rango que termina a las 10:00 choca", () => {
    const b = { inicio: ec("2026-12-03T08:30"), fin: ec("2026-12-03T10:00") };
    assert.equal(seChocan(aprobada, b), true);
    assert.equal(seChocan(b, aprobada), true);
  });

  test("un rango que empieza a las 13:30 no choca", () => {
    const b = { inicio: ec("2026-12-03T13:30"), fin: ec("2026-12-03T15:00") };
    assert.equal(seChocan(aprobada, b), false);
    assert.equal(seChocan(b, aprobada), false);
  });

  test("un rango que termina a las 09:30 no choca", () => {
    const b = { inicio: ec("2026-12-03T08:30"), fin: ec("2026-12-03T09:30") };
    assert.equal(seChocan(aprobada, b), false);
    assert.equal(seChocan(b, aprobada), false);
  });

  test("un rango contenido en otro choca", () => {
    const b = { inicio: ec("2026-12-03T11:00"), fin: ec("2026-12-03T12:00") };
    assert.equal(seChocan(aprobada, b), true);
  });

  test("rangos en días distintos no chocan", () => {
    const b = { inicio: ec("2026-12-04T10:00"), fin: ec("2026-12-04T13:00") };
    assert.equal(seChocan(aprobada, b), false);
  });
});

describe("etiquetaItem y contarItems (CA-07.3)", () => {
  const items = [
    { tipo: "unidad", nombre: "Oculus quest", numero: 2 },
    { tipo: "cantidad", nombre: "Avenger Steel Baby Stand", cantidad: 3 },
    { tipo: "espacio", nombre: "Estudio Podcast" },
  ];

  test("etiqueta cada ítem como en DESIGN.md", () => {
    assert.deepEqual(items.map(etiquetaItem), [
      "Oculus quest #2",
      "3 × Avenger Steel Baby Stand",
      "Estudio Podcast",
    ]);
  });

  test("el kit se etiqueta con su nombre", () => {
    assert.equal(
      etiquetaItem({ tipo: "kit", nombre: "KIT FS5 FICCIÓN #2" }),
      "KIT FS5 FICCIÓN #2",
    );
  });

  test("cuenta cada pieza: 1 + 3 + 1 = 5", () => {
    assert.equal(contarItems(items), 5);
  });

  test("una lista vacía cuenta 0", () => {
    assert.equal(contarItems([]), 0);
  });

  test("la cantidad solo cuenta en el tipo cantidad", () => {
    assert.equal(contarItems([{ tipo: "kit", nombre: "K", cantidad: 4 }]), 1);
  });
});

// Spec 12: cancelación (RN-22, S10) y orden de «Mis reservas» (CA-3.5.1).
const {
  limiteCancelacion,
  puedeCancelar,
  ordenarMisReservas,
} = require("../../src/dominio/reservas");

describe("limiteCancelacion", () => {
  test("es una hora antes del inicio", () => {
    assert.equal(
      limiteCancelacion(ec("2026-12-03T09:00")).toISOString(),
      "2026-12-03T13:00:00.000Z",
    );
  });

  test("acepta el inicio como texto ISO", () => {
    assert.equal(
      limiteCancelacion("2026-12-03T14:00:00.000Z").toISOString(),
      "2026-12-03T13:00:00.000Z",
    );
  });
});

describe("puedeCancelar", () => {
  const reserva = (estado) => ({ estado, inicio: "2026-12-03T14:00:00Z" });

  test("CA-12.5: con el servidor en UTC, a las 08:00 de Ecuador sí y a las 08:01 no", () => {
    assert.equal(
      puedeCancelar(reserva("aprobada"), new Date("2026-12-03T13:00:00Z")),
      true,
    );
    assert.equal(
      puedeCancelar(reserva("aprobada"), new Date("2026-12-03T13:01:00Z")),
      false,
    );
  });

  test("a las 07:59 se puede, pendiente o aprobada", () => {
    const ahora = new Date("2026-12-03T12:59:00Z");
    assert.equal(puedeCancelar(reserva("pendiente"), ahora), true);
    assert.equal(puedeCancelar(reserva("aprobada"), ahora), true);
  });

  test("los demás estados nunca se cancelan (RN-16)", () => {
    const ahora = new Date("2026-12-01T15:00:00Z");
    for (const estado of [
      "rechazada",
      "retirada",
      "devuelta",
      "no retirada",
      "cancelada",
    ]) {
      assert.equal(puedeCancelar(reserva(estado), ahora), false, estado);
    }
  });
});

describe("ordenarMisReservas (CA-3.5.1)", () => {
  const ahora = new Date("2026-12-01T15:00:00Z"); // mar 1 dic, 10:00
  const r = (id, inicio, fin) => ({
    id,
    inicio: `${inicio}:00-05:00`,
    fin: `${fin}:00-05:00`,
  });

  test("primero las que no han terminado por inicio; después las pasadas, de la más reciente a la más antigua", () => {
    const reservas = [
      r(1, "2026-11-23T10:00", "2026-11-23T12:00"),
      r(2, "2026-12-03T09:00", "2026-12-04T17:00"),
      r(3, "2026-11-26T09:00", "2026-11-26T13:00"),
      r(4, "2026-12-01T14:00", "2026-12-01T17:00"),
      // En curso: empezó y no ha terminado, va con las que no han terminado.
      r(5, "2026-12-01T08:00", "2026-12-01T12:00"),
    ];
    assert.deepEqual(
      ordenarMisReservas(reservas, ahora).map((x) => x.id),
      [5, 4, 2, 3, 1],
    );
  });

  test("una que termina justo ahora todavía no es pasada", () => {
    const reservas = [
      r(1, "2026-11-30T09:00", "2026-11-30T10:00"),
      r(2, "2026-12-01T08:00", "2026-12-01T10:00"),
    ];
    assert.deepEqual(
      ordenarMisReservas(reservas, ahora).map((x) => x.id),
      [2, 1],
    );
  });

  test("no cambia el arreglo original", () => {
    const reservas = [
      r(1, "2026-11-23T10:00", "2026-11-23T12:00"),
      r(2, "2026-12-03T09:00", "2026-12-04T17:00"),
    ];
    ordenarMisReservas(reservas, ahora);
    assert.deepEqual(
      reservas.map((x) => x.id),
      [1, 2],
    );
  });
});
