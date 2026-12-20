const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 43, CA-43.6 (RN-42, CA-4.11.6): con «cocoa.idioma» = «en», las
// preguntas de confirmación salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let textos;
let es;
let en;
let claves;
before(async () => {
  textos = await importar("textos", "index.js");
  es = (await importar("textos", "es.js")).default;
  en = (await importar("textos", "en.js")).default;
  claves = Object.keys(es).filter((k) => k.startsWith("confirmar."));
});

describe("Spec 43 · confirmaciones en inglés", () => {
  test("cada clave nueva existe en inglés y no es igual al español", () => {
    assert.ok(claves.length >= 20);
    for (const clave of claves) {
      assert.ok(en[clave], clave);
      // «No» se escribe igual en los dos idiomas.
      if (clave !== "confirmar.no")
        assert.notEqual(en[clave], es[clave], clave);
    }
  });

  test("los del wireframe: «Decline Ana’s request?», «Yes, decline», «No»", () => {
    assert.equal(textos.idioma, "en");
    assert.equal(
      textos.textoCon("confirmar.rechazar", { nombre: "Ana" }),
      "Decline Ana’s request?",
    );
    assert.equal(textos.texto("confirmar.rechazarSi"), "Yes, decline");
    assert.equal(textos.texto("confirmar.no"), "No");
    assert.equal(textos.texto("confirmar.seguir"), "Keep editing");
  });

  test("«No» es una clave común: misReservas.no ya no existe", () => {
    assert.equal(es["misReservas.no"], undefined);
    assert.equal(en["misReservas.no"], undefined);
  });
});
