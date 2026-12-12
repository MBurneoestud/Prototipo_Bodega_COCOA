const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 28, CA-28.9 (RN-42): con «cocoa.idioma» = «en», la carrera, el éxito y
// los errores de carrera y nivel salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /carrera|nivel|elige|solo|cine\b|periodismo|comunicación|otra|cuenta|creamos|falta|conocimiento|empieza/i;

let carrera, textos;
before(async () => {
  carrera = await importar("cuentas", "carrera.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 28 · carrera en inglés", () => {
  test("textoCarrera en inglés", () => {
    assert.equal(
      carrera.textoCarrera({ carrera: "cine", nivel: 2 }),
      "Film · level 2",
    );
    assert.equal(carrera.textoCarrera({ carrera: "periodismo" }), "Journalism");
    assert.equal(
      carrera.textoCarrera({ carrera: "comunicacion" }),
      "Communication",
    );
    assert.equal(carrera.textoCarrera({ carrera: "otra" }), "Other");
  });

  test("el éxito, en inglés", () => {
    assert.equal(
      carrera.textoExitoAlta({
        nombre: "Ana Torres",
        correo: "ana.torres@estud.usfq.edu.ec",
        carrera: "cine",
        nivel: 2,
      }),
      "We created Ana Torres's account (Film · level 2). We sent an invitation to ana.torres@estud.usfq.edu.ec to set their password.",
    );
  });

  test("los errores de carrera y nivel de la API se traducen", () => {
    assert.equal(
      carrera.errorCarrera("Elige la carrera."),
      "Choose the major.",
    );
    assert.equal(
      carrera.errorCarrera("Elige una carrera de la lista."),
      "Choose a major from the list.",
    );
    assert.equal(
      carrera.errorCarrera("Elige el nivel: 1, 2 o 3."),
      "Choose the level: 1, 2 or 3.",
    );
    assert.equal(
      carrera.errorCarrera("Solo Cine tiene nivel."),
      "Only Film has a level.",
    );
  });

  test("los textos nuevos de Cuentas no tienen español", () => {
    for (const clave of [
      "cuentas.carrera",
      "cuentas.carreraElige",
      "cuentas.nivel",
      "cuentas.nivelAyuda",
      "cuentas.nivelOpcion",
      "cuentas.faltaNivel",
      "cuentas.sinCarrera",
      "cuentas.columnaCarrera",
      "carrera.cine",
      "carrera.periodismo",
      "carrera.comunicacion",
      "carrera.otra",
    ]) {
      const valor = textos.texto(clave).replace(/\{\w+\}/g, "");
      assert.ok(!ESPANOL.test(valor), `${clave}: «${valor}»`);
    }
  });
});
