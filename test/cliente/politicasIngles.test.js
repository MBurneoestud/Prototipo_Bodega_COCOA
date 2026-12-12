const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 33, CA-33.6 (RN-42): con «cocoa.idioma» = «en», la página de políticas
// y su enlace salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /política|bodega|reserva|horario|feriado|retir|devol|cancelar|cargando|volver|semana|después|puedes/i;

let textos;
let politicas;
before(async () => {
  textos = await importar("textos", "index.js");
  politicas = await importar("reserva", "politicas.js");
});

describe("Spec 33 · políticas en inglés", () => {
  test("el idioma exportado es «en»", () => {
    assert.equal(textos.idioma, "en");
  });

  test("ningún texto de la página ni del enlace queda en español", () => {
    for (const clave of [
      "politicas.ver",
      "politicas.titulo",
      "politicas.entrada",
      "politicas.volverArriba",
      "politicas.volver",
      "politicas.cargando",
    ]) {
      assert.doesNotMatch(textos.texto(clave), ESPANOL, clave);
    }
    for (const horario of [
      { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
      null,
    ]) {
      for (const { titulo, texto } of politicas.textosPoliticas({
        horario,
        feriados: ["2026-12-25", "2027-01-01"],
        hoy: "2026-12-10",
      })) {
        assert.doesNotMatch(titulo, ESPANOL, titulo);
        assert.doesNotMatch(texto, ESPANOL, texto);
      }
    }
  });

  test("los títulos de la spec y los feriados en inglés", () => {
    const apartados = politicas.textosPoliticas({
      horario: { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
      feriados: ["2026-12-25", "2027-01-01"],
      hoy: "2026-12-10",
    });
    assert.deepEqual(
      apartados.map((a) => a.titulo),
      [
        "Pick-up and return hours",
        "Weekends and holidays",
        "Cancelling your booking",
        "If you don't pick up",
        "Late returns",
      ],
    );
    assert.equal(
      textos.texto("politicas.ver"),
      "See the equipment room policies",
    );
    assert.equal(textos.texto("politicas.titulo"), "Equipment room policies");
    assert.equal(
      textos.texto("politicas.entrada"),
      "What you agree to when you send a request.",
    );
    assert.equal(
      textos.texto("politicas.volverArriba"),
      "← Back to your booking",
    );
    assert.equal(textos.texto("politicas.volver"), "Back to your booking");
  });
});
