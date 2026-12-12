const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 30 (HU-4.6): textos del perfil del estudiante, en español. La versión
// en inglés está en perfilIngles.test.js.

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let perfil;
before(async () => {
  perfil = await importar("cuentas", "perfil.js");
});

describe("Spec 30 · perfil en español", () => {
  test("resumenItems: el primero y cuántos más", () => {
    assert.equal(perfil.resumenItems([]), "");
    assert.equal(perfil.resumenItems(["Sony FS5 #2"]), "Sony FS5 #2");
    assert.equal(
      perfil.resumenItems(["Sony FS5 #2", "Estudio de fotografía"]),
      "Sony FS5 #2 y 1 ítem más",
    );
    assert.equal(
      perfil.resumenItems(["Sony FS5 #2", "a", "b"]),
      "Sony FS5 #2 y 2 ítems más",
    );
  });

  test("resumenItems nombra la estación en el idioma de la pantalla", () => {
    assert.equal(
      perfil.resumenItems(["Laboratorio MS-204 · estación 2"]),
      "Laboratorio MS-204 · estación 2",
    );
  });

  test("textoActualizado y textoAhora, en hora de Ecuador", () => {
    // 10 ago 2026, 02:00 UTC = dom 9 ago 21:00 en Ecuador.
    assert.equal(
      perfil.textoActualizado("2026-08-10T02:00:00Z"),
      "Actualizado el dom 9 ago",
    );
    assert.equal(
      perfil.textoAhora({
        semestre: 3,
        semestreActualizadoEn: "2026-08-10T14:00:00Z",
      }),
      "Ahora: 3.º semestre · actualizado el lun 10 ago",
    );
  });

  test("textoGuardado", () => {
    assert.equal(
      perfil.textoGuardado("Ana Torres", 4),
      "Guardaste el semestre de Ana Torres: 4.º semestre.",
    );
  });
});
