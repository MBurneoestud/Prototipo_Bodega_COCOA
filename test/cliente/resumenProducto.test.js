const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
// Spec 32 (CA-32.7, RN-42): el resumen de un producto que da la API
// («3 unidades · 1 en mantenimiento») se muestra en el idioma de la pantalla.
// En español queda igual.

const CASOS = [
  "Sin unidades",
  "1 unidad",
  "9 unidades · 1 dañada",
  "3 unidades · 1 en mantenimiento · 2 dañadas · 1 extraviada",
  "4 unidades · 2 extraviadas",
  "Por cantidad · 18",
];

let panel;
before(async () => {
  panel = await import(
    pathToFileURL(
      path.join(__dirname, "..", "..", "client", "src", "catalogo", "panel.js"),
    ).href
  );
});

describe("Spec 32 · textoResumenProducto en español", () => {
  test("cada resumen de la API queda igual", () => {
    for (const resumen of CASOS) {
      assert.equal(panel.textoResumenProducto(resumen), resumen);
    }
  });

  test("un texto que no reconoce, o vacío, queda igual", () => {
    assert.equal(panel.textoResumenProducto("Otra cosa"), "Otra cosa");
    assert.equal(panel.textoResumenProducto(null), null);
  });
});
