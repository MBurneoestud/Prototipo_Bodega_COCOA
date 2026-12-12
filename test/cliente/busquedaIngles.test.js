const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 31, CA-31.6 (RN-42): con «cocoa.idioma» = «en», los textos del buscador
// salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /buscar|catálogo|nombre|equipo|espacio|borrar|resultado|para|hay|fechas|revisa|escribiste|todo/i;

let textos;
before(async () => {
  textos = await importar("textos", "index.js");
});

describe("Spec 31 · buscador en inglés", () => {
  test("el idioma exportado es «en»", () => {
    assert.equal(textos.idioma, "en");
  });

  test("ningún texto del buscador queda en español", () => {
    for (const clave of [
      "busqueda.etiqueta",
      "busqueda.ejemplo",
      "busqueda.borrar",
      "busqueda.resultados",
      "busqueda.unResultado",
      "busqueda.sinResultados",
      "busqueda.ayudaVacia",
      "busqueda.verTodo",
    ]) {
      assert.doesNotMatch(textos.texto(clave), ESPANOL, clave);
    }
    assert.equal(
      textos.textoCon("busqueda.resultados", { n: 2, texto: "tascam" }),
      '2 results for "tascam"',
    );
    assert.equal(
      textos.textoCon("busqueda.sinResultados", { texto: "dron" }),
      'No equipment called "dron" in your dates.',
    );
  });
});
