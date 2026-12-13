const test = require("node:test");
const assert = require("node:assert/strict");
const {
  TIPOS_MANUALES,
  validarIncidencia,
  diasDeRetraso,
} = require("../../src/dominio/incidencias");

const HOY = "2026-12-10";
const VALIDA = {
  tipo: "dano",
  fecha: "2026-12-09",
  reservaId: 41,
  nota: "  Devolvió el trípode Manfrotto con el plato roto. ",
};

test("CA-35.1: los tipos manuales son daño, extravío, multa y otra", () => {
  assert.deepEqual(TIPOS_MANUALES, ["dano", "extravio", "multa", "otra"]);
});

test("CA-35.1: una incidencia válida devuelve los datos limpios", () => {
  const { datos, detalles } = validarIncidencia(VALIDA, HOY);
  assert.deepEqual(detalles, {});
  assert.deepEqual(datos, {
    tipo: "dano",
    fecha: "2026-12-09",
    reservaId: 41,
    anulaId: null,
    nota: "Devolvió el trípode Manfrotto con el plato roto.",
  });
});

test("CA-35.1: hoy vale, la reserva es opcional y acepta un id en texto", () => {
  assert.deepEqual(
    validarIncidencia({ ...VALIDA, fecha: HOY, reservaId: "" }, HOY).detalles,
    {},
  );
  assert.equal(
    validarIncidencia({ ...VALIDA, reservaId: null }, HOY).datos.reservaId,
    null,
  );
  assert.equal(
    validarIncidencia({ ...VALIDA, reservaId: "41" }, HOY).datos.reservaId,
    41,
  );
});

test("CA-35.1: sin tipo, fecha futura y nota de espacios dan todos los mensajes a la vez", () => {
  const { detalles } = validarIncidencia(
    { tipo: "", fecha: "2026-12-11", nota: "   " },
    HOY,
  );
  assert.deepEqual(detalles, {
    tipo: "Elige el tipo.",
    fecha: "La fecha no puede ser posterior a hoy.",
    nota: "Escribe qué pasó.",
  });
});

test("CA-35.1: un tipo automático, una nota de 501 caracteres y una fecha inválida", () => {
  const { detalles } = validarIncidencia(
    { tipo: "bloqueo", fecha: "2026-02-30", nota: "x".repeat(501) },
    HOY,
  );
  assert.deepEqual(detalles, {
    tipo: "Elige un tipo de la lista.",
    fecha: "Elige una fecha.",
    nota: "La nota puede tener hasta 500 caracteres.",
  });
  assert.deepEqual(
    validarIncidencia({ ...VALIDA, nota: "x".repeat(500) }, HOY).detalles,
    {},
  );
});

test("CA-35.1: una reserva que no es un entero", () => {
  for (const reservaId of ["abc", 1.5, -3, "4a"]) {
    assert.equal(
      validarIncidencia({ ...VALIDA, reservaId }, HOY).detalles.reservaId,
      "Elige una de sus reservas.",
    );
  }
});

test("CA-35.9: solo una «Otra» anula a otra", () => {
  assert.equal(
    validarIncidencia({ ...VALIDA, anulaId: 7 }, HOY).detalles.anulaId,
    "Solo una incidencia «Otra» anula a otra.",
  );
  const otra = validarIncidencia(
    { ...VALIDA, tipo: "otra", anulaId: "7" },
    HOY,
  );
  assert.deepEqual(otra.detalles, {});
  assert.equal(otra.datos.anulaId, 7);
  assert.equal(
    validarIncidencia({ ...VALIDA, tipo: "otra", anulaId: "x" }, HOY).detalles
      .anulaId,
    "Elige una incidencia de este estudiante que no esté anulada.",
  );
});

test("CA-35.1: sin cuerpo no lanza", () => {
  assert.equal(
    validarIncidencia(undefined, HOY).detalles.tipo,
    "Elige el tipo.",
  );
});

test("CA-35.1: diasDeRetraso: hasta 24 h es 1 día; 24 h y 1 min, 2", () => {
  const fin = new Date("2026-12-02T22:00:00Z");
  const despues = (min) => new Date(fin.getTime() + min * 60000);
  assert.equal(diasDeRetraso(fin, despues(60)), 1);
  assert.equal(diasDeRetraso(fin, despues(24 * 60)), 1);
  assert.equal(diasDeRetraso(fin, despues(24 * 60 + 1)), 2);
  assert.equal(diasDeRetraso(fin, despues(30 * 60)), 2);
  assert.equal(diasDeRetraso(fin, despues(48 * 60)), 2);
  assert.equal(diasDeRetraso(fin, fin), 0);
  assert.equal(diasDeRetraso(fin, despues(-5)), 0);
});
