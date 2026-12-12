const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
// Spec 32 (CA-32.7, RN-42): en inglés, el resumen de un producto no queda en
// español. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

let panel;
before(async () => {
  panel = await import(
    pathToFileURL(
      path.join(__dirname, "..", "..", "client", "src", "catalogo", "panel.js"),
    ).href
  );
});

describe("Spec 32 · textoResumenProducto en inglés", () => {
  test("traduce cada forma del resumen", () => {
    const casos = [
      ["Sin unidades", "No units"],
      ["1 unidad", "1 unit"],
      ["9 unidades · 1 dañada", "9 units · 1 damaged"],
      [
        "3 unidades · 1 en mantenimiento · 2 dañadas · 1 extraviada",
        "3 units · 1 under maintenance · 2 damaged · 1 lost",
      ],
      ["4 unidades · 2 extraviadas", "4 units · 2 lost"],
      ["Por cantidad · 18", "By quantity · 18"],
    ];
    for (const [resumen, esperado] of casos) {
      assert.equal(panel.textoResumenProducto(resumen), esperado);
    }
  });
});
