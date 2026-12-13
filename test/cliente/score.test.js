const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { calcularScore } = require("../../src/dominio/score");

// Spec 36, CA-36.5 (DD-33): los textos del score en el perfil y en la bandeja,
// en los dos idiomas (RN-42).

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let id = 1;
const inc = (tipo, fecha, extra = {}) => ({
  id: id++,
  tipo,
  fecha,
  anulaId: null,
  anuladaPor: null,
  ...extra,
});
// Las cinco de Ana en los wireframes: 80.
const ANA = calcularScore([
  inc("otra", "2026-12-10", { anulaId: 4 }),
  inc("dano", "2026-12-09", { anuladaPor: { id: 1 } }),
  inc("bloqueo", "2026-12-04"),
  inc("entrega_tardia", "2026-12-04"),
  inc("no_retiro", "2026-11-20"),
]);
const VARIOS = calcularScore([
  inc("dano", "2026-10-01"),
  inc("dano", "2026-10-02"),
  inc("extravio", "2026-10-03"),
  inc("multa", "2026-10-04"),
  inc("bloqueo", "2026-11-20"),
  inc("entrega_tardia", "2026-11-01", { anuladaPor: { id: 1 } }),
  inc("multa", "2026-11-02", { anuladaPor: { id: 1 } }),
  inc("otra", "2026-11-03"),
  inc("otra", "2026-11-04"),
]);

let textosScore;
let textoSemestre;
before(async () => {
  ({ textosScore } = await importar("reserva", "score.js"));
  ({ textoSemestre } = await importar("reserva", "bandeja.js"));
});

describe("textosScore (CA-36.5)", () => {
  test("Ana, como en el wireframe del perfil", () => {
    assert.deepEqual(textosScore(ANA, "es"), {
      titulo: "Semestre y score",
      score: "Score 80 / 100",
      restan: "1 entrega tardía (−10) · 1 no retiro (−10)",
      noRestan:
        "No restan: 1 bloqueo por la entrega tardía · 1 daño anulado · 1 «Otra»",
    });
    assert.deepEqual(textosScore(ANA, "en"), {
      titulo: "Semester and score",
      score: "Score 80 / 100",
      restan: "1 late return (−10) · 1 no pick-up (−10)",
      noRestan:
        'Not counted: 1 block from the late return · 1 voided damage · 1 "Other"',
    });
  });

  test("sin incidencias: «Score 100 / 100» y «Sin incidencias.»", () => {
    const vacio = calcularScore([]);
    assert.deepEqual(textosScore(vacio, "es"), {
      titulo: "Semestre y score",
      score: "Score 100 / 100",
      restan: null,
      noRestan: "Sin incidencias.",
    });
    assert.equal(textosScore(vacio, "en").noRestan, "No incidents.");
  });

  test("plurales y puntos por grupo; el 0 muestra todo lo que resta", () => {
    const es = textosScore(VARIOS, "es");
    assert.equal(es.score, "Score 0 / 100");
    assert.equal(
      es.restan,
      "2 daños (−50) · 1 extravío (−25) · 1 multa (−25) · 1 bloqueo (−25)",
    );
    assert.equal(
      es.noRestan,
      "No restan: 1 entrega tardía anulada · 1 multa anulada · 2 «Otra»",
    );
    const en = textosScore(VARIOS, "en");
    assert.equal(
      en.restan,
      "2 damages (−50) · 1 loss (−25) · 1 fine (−25) · 1 block (−25)",
    );
    assert.equal(
      en.noRestan,
      'Not counted: 1 voided late return · 1 voided fine · 2 "Other"',
    );
  });

  test("sin restas pero con anuladas: solo la línea gris", () => {
    const r = textosScore(
      calcularScore([inc("dano", "2026-12-01", { anuladaPor: { id: 2 } })]),
      "es",
    );
    assert.equal(r.restan, null);
    assert.equal(r.noRestan, "No restan: 1 daño anulado");
  });
});

describe("conservarScore: tras aprobar o marcar retirada (CA-36.6)", () => {
  test("la reserva que devuelve la acción conserva el score de la tarjeta", async () => {
    const { conservarScore } = await importar("reserva", "bandeja.js");
    const anterior = {
      id: 41,
      estudiante: { id: "a", semestre: 3, score: 80 },
    };
    const nueva = {
      id: 41,
      estado: "aprobada",
      estudiante: { id: "a", semestre: 3 },
    };
    const r = conservarScore(nueva, anterior);
    assert.equal(r.estudiante.score, 80);
    assert.equal(r.estado, "aprobada");
    assert.equal(textoSemestre(r), "3.º semestre · score 80");
    // No toca la de un profesor ni la que ya trae su score.
    const profesor = { profesor: true, estudiante: null };
    assert.equal(conservarScore(profesor, profesor), profesor);
    const conScore = { estudiante: { id: "a", semestre: 3, score: 55 } };
    assert.equal(conservarScore(conScore, anterior).estudiante.score, 55);
  });
});

describe("textoSemestre con score (CA-36.6)", () => {
  test("«3.º semestre · score 80»; el profesor sigue sin score", () => {
    assert.equal(
      textoSemestre({ estudiante: { id: "a", semestre: 3, score: 80 } }),
      "3.º semestre · score 80",
    );
    assert.equal(
      textoSemestre({ estudiante: { id: "b", semestre: 4, score: 0 } }),
      "4.º semestre · score 0",
    );
    // Sin score (otra ruta que no lo trae), solo el semestre.
    assert.equal(
      textoSemestre({ estudiante: { semestre: 4 } }),
      "4.º semestre",
    );
    assert.equal(
      textoSemestre({ profesor: true, estudiante: null }),
      "Reserva de profesor",
    );
  });
});
