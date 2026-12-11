const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 25: si el navegador bloquea el almacenamiento, leer localStorage lanza
// SecurityError. Los textos igual cargan, en español. Corre en su propio proceso.
globalThis.localStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
};

test("con el almacenamiento bloqueado, los textos cargan en español", async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "textos",
    "index.js",
  );
  const { texto } = await import(pathToFileURL(archivo).href);
  assert.equal(texto("barra.salir"), "Salir");
});
