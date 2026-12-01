const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Formatos del panel (Spec 04): fecha corta de la barra (DD-10) y semestre.

let fechaCorta;
let textoCon;
before(async () => {
  const raiz = path.join(__dirname, "..", "..", "client", "src");
  ({ fechaCorta } = await import(
    pathToFileURL(path.join(raiz, "formato.js")).href
  ));
  ({ textoCon } = await import(
    pathToFileURL(path.join(raiz, "textos", "index.js")).href
  ));
});

describe("fechaCorta", () => {
  test("DD-10: el 1 dic 2026 en Ecuador es «mar 1 dic»", () => {
    assert.equal(fechaCorta(new Date("2026-12-01T15:00:00Z")), "mar 1 dic");
  });

  test("usa la fecha de Ecuador (UTC-5), no la de UTC", () => {
    // 2 dic 03:00 UTC = 1 dic 22:00 en Ecuador.
    assert.equal(fechaCorta(new Date("2026-12-02T03:00:00Z")), "mar 1 dic");
    // 2 dic 05:30 UTC = 2 dic 00:30 en Ecuador.
    assert.equal(fechaCorta(new Date("2026-12-02T05:30:00Z")), "mié 2 dic");
  });

  test("otros días y meses", () => {
    assert.equal(fechaCorta(new Date("2026-12-06T15:00:00Z")), "dom 6 dic");
    assert.equal(fechaCorta(new Date("2027-01-02T15:00:00Z")), "sáb 2 ene");
  });
});

describe("textoCon", () => {
  test("reemplaza los valores en el texto", () => {
    assert.equal(textoCon("cuentas.semestreTexto", { n: 5 }), "5.º semestre");
    assert.equal(textoCon("cuentas.lista", { n: 3 }), "Estudiantes (3)");
    assert.equal(
      textoCon("cuentas.exito", {
        nombre: "Ana Pérez",
        correo: "ana.perez@estud.usfq.edu.ec",
      }),
      "Creamos la cuenta de Ana Pérez. Le enviamos una invitación a ana.perez@estud.usfq.edu.ec para que cree su clave.",
    );
  });

  test("un valor con llaves o $ no se interpreta", () => {
    assert.equal(
      textoCon("cuentas.lista", { n: "$& {n}" }),
      "Estudiantes ($& {n})",
    );
  });
});
