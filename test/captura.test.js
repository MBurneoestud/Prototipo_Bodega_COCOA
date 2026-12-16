const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { revisarDesplazamiento } = require("../scripts/desplazamiento");

// Spec 41, CA-41.5: --sin-desplazamiento de scripts/captura.js. La comparación
// de anchos va separada del navegador para probarla sin Playwright.

describe("revisarDesplazamiento (CA-41.5)", () => {
  test("una página más ancha que la ventana da el error con los dos números", () => {
    assert.equal(
      revisarDesplazamiento(352, 320),
      "Hay desplazamiento horizontal: la página mide 352 px y la ventana 320 px.",
    );
  });

  test("igual o más angosta que la ventana: sin error", () => {
    assert.equal(revisarDesplazamiento(320, 320), null);
    assert.equal(revisarDesplazamiento(300, 320), null);
  });
});
