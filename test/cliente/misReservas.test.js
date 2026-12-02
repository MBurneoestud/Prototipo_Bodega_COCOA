const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Lógica de la pantalla «Mis reservas» (Spec 12), sin React ni DOM.

let mias;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "reserva",
    "misReservas.js",
  );
  mias = await import(pathToFileURL(archivo).href);
});

const ec = (fechaHora) => new Date(`${fechaHora}:00-05:00`);
const AHORA = ec("2026-12-01T10:00"); // mar 1 dic, 10:00 en Ecuador

const reserva = (datos) => ({
  id: 41,
  estado: "pendiente",
  inicio: "2026-12-03T14:00:00.000Z", // jue 3 dic, 09:00
  fin: "2026-12-04T22:00:00.000Z",
  nota: null,
  items: [],
  cancelable: true,
  cancelarHasta: "2026-12-03T13:00:00.000Z", // jue 3 dic, 08:00
  ...datos,
});

describe("textoEstado (DESIGN.md, «Estados de una reserva»)", () => {
  test("los siete estados con sus textos exactos", () => {
    assert.deepEqual(
      [
        "pendiente",
        "aprobada",
        "rechazada",
        "retirada",
        "devuelta",
        "no retirada",
        "cancelada",
      ].map(mias.textoEstado),
      [
        "Pendiente de aprobación",
        "Aprobada",
        "Rechazada",
        "Retirada",
        "Devuelta",
        "No retirada",
        "Cancelada",
      ],
    );
  });

  test("ninguno dice «confirmada»", () => {
    for (const estado of ["pendiente", "aprobada"]) {
      assert.ok(!/confirmad/i.test(mias.textoEstado(estado)));
    }
  });

  test("la clase de la píldora no lleva espacios", () => {
    assert.equal(
      mias.claseEstado("no retirada"),
      "estado-reserva estado-reserva--no-retirada",
    );
  });
});

describe("textoLimite (CA-3.6.4)", () => {
  test("si el límite cae hoy, solo la hora", () => {
    const r = reserva({
      inicio: "2026-12-01T19:00:00.000Z", // mar 1 dic, 14:00
      cancelarHasta: "2026-12-01T18:00:00.000Z", // 13:00
    });
    assert.equal(
      mias.textoLimite(r, AHORA),
      "Puedes cancelar hasta las 13:00, una hora antes de que empiece tu reserva.",
    );
  });

  test("si cae otro día, con el día", () => {
    assert.equal(
      mias.textoLimite(reserva(), AHORA),
      "Puedes cancelar hasta el jue 3 dic a las 08:00, una hora antes de que empiece tu reserva.",
    );
  });

  test("el día se calcula en Ecuador: 23:30 del mar 1 dic sigue siendo hoy", () => {
    const r = reserva({ cancelarHasta: "2026-12-02T04:30:00.000Z" });
    assert.equal(
      mias.textoLimite(r, AHORA),
      "Puedes cancelar hasta las 23:30, una hora antes de que empiece tu reserva.",
    );
  });
});

describe("yaNoCancelable (CA-3.6.3)", () => {
  test("una pendiente o aprobada que pasó su límite", () => {
    assert.equal(mias.yaNoCancelable(reserva({ cancelable: false })), true);
    assert.equal(
      mias.yaNoCancelable(reserva({ estado: "aprobada", cancelable: false })),
      true,
    );
  });

  test("ni una cancelable ni los demás estados", () => {
    assert.equal(mias.yaNoCancelable(reserva()), false);
    for (const estado of ["rechazada", "devuelta", "cancelada", "retirada"]) {
      assert.equal(
        mias.yaNoCancelable(reserva({ estado, cancelable: false })),
        false,
      );
    }
  });
});

test("mensajeCancelada: «Cancelaste tu reserva del jueves 3 de diciembre.»", () => {
  assert.equal(
    mias.mensajeCancelada(reserva()),
    "Cancelaste tu reserva del jueves 3 de diciembre.",
  );
});

describe("separarAnteriores", () => {
  test("separa las que ya terminaron y conserva el orden de la API", () => {
    const reservas = [
      reserva({ id: 1, fin: "2026-12-01T22:00:00.000Z" }),
      reserva({ id: 2 }),
      reserva({ id: 3, fin: "2026-11-26T18:00:00.000Z" }),
      reserva({ id: 4, fin: "2026-11-23T17:00:00.000Z" }),
    ];
    const { actuales, anteriores } = mias.separarAnteriores(reservas, AHORA);
    assert.deepEqual(
      actuales.map((r) => r.id),
      [1, 2],
    );
    assert.deepEqual(
      anteriores.map((r) => r.id),
      [3, 4],
    );
  });
});

test("reemplazarReserva deja la cancelada en su lugar", () => {
  const lista = [reserva({ id: 1 }), reserva({ id: 2 }), reserva({ id: 3 })];
  const nueva = reserva({ id: 2, estado: "cancelada", cancelable: false });
  const resultado = mias.reemplazarReserva(lista, nueva);
  assert.deepEqual(
    resultado.map((r) => [r.id, r.estado]),
    [
      [1, "pendiente"],
      [2, "cancelada"],
      [3, "pendiente"],
    ],
  );
  assert.equal(lista[1].estado, "pendiente");
});
