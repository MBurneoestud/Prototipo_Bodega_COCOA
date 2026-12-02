const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Cambiar de categoría con la página bajada (Spec 17, CA-17.3).

let desplazamientoAlCambiarPestana;
before(async () => {
  const raiz = path.join(__dirname, "..", "..", "client", "src");
  ({ desplazamientoAlCambiarPestana } = await import(
    pathToFileURL(path.join(raiz, "catalogo", "desplazamiento.js")).href
  ));
});

describe("desplazamientoAlCambiarPestana", () => {
  test("CA-17.3: con la lista ya debajo de la cabecera, sube al comienzo de la lista", () => {
    assert.equal(
      desplazamientoAlCambiarPestana({
        scrollY: 1200,
        inicioLista: 300,
        altoCabecera: 160,
      }),
      140,
    );
  });

  test("CA-17.3: sin bajar, la página no se mueve", () => {
    assert.equal(
      desplazamientoAlCambiarPestana({
        scrollY: 0,
        inicioLista: 300,
        altoCabecera: 160,
      }),
      null,
    );
  });

  test("con la lista justo en el borde de la cabecera, no se mueve", () => {
    assert.equal(
      desplazamientoAlCambiarPestana({
        scrollY: 140,
        inicioLista: 300,
        altoCabecera: 160,
      }),
      null,
    );
  });

  test("un scrollY negativo (rebote en iOS) no mueve la página", () => {
    assert.equal(
      desplazamientoAlCambiarPestana({
        scrollY: -40,
        inicioLista: 300,
        altoCabecera: 160,
      }),
      null,
    );
  });

  test("un píxel más allá del borde ya sube", () => {
    assert.equal(
      desplazamientoAlCambiarPestana({
        scrollY: 141,
        inicioLista: 300,
        altoCabecera: 160,
      }),
      140,
    );
  });
});
