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
        carrera: "Periodismo",
        correo: "ana.perez@estud.usfq.edu.ec",
      }),
      // Con la carrera entre paréntesis desde la Spec 28 (DD-25).
      "Creamos la cuenta de Ana Pérez (Periodismo). Le enviamos una invitación a ana.perez@estud.usfq.edu.ec para que cree su clave.",
    );
  });

  test("un valor con llaves o $ no se interpreta", () => {
    assert.equal(
      textoCon("cuentas.lista", { n: "$& {n}" }),
      "Estudiantes ($& {n})",
    );
  });
});

// Fechas de un día "AAAA-MM-DD" (Spec 06): etiqueta de estado y mensajes de éxito.
describe("fechas de un día (Spec 06)", () => {
  let formato;
  before(async () => {
    const raiz = path.join(__dirname, "..", "..", "client", "src");
    formato = await import(pathToFileURL(path.join(raiz, "formato.js")).href);
  });

  test("hoyEnEcuador da el día de Ecuador como AAAA-MM-DD", () => {
    assert.equal(
      formato.hoyEnEcuador(new Date("2026-12-01T15:00:00Z")),
      "2026-12-01",
    );
    // 2 dic 03:00 UTC = 1 dic 22:00 en Ecuador.
    assert.equal(
      formato.hoyEnEcuador(new Date("2026-12-02T03:00:00Z")),
      "2026-12-01",
    );
  });

  test("fechaCortaDia: «vie 18 dic» para la etiqueta de estado", () => {
    assert.equal(formato.fechaCortaDia("2026-12-18"), "vie 18 dic");
  });

  test("fechaLargaDia: «viernes 18 de diciembre» (DESIGN.md, mensajes)", () => {
    assert.equal(
      formato.fechaLargaDia("2026-12-18"),
      "viernes 18 de diciembre",
    );
    assert.equal(formato.fechaLargaDia("2026-12-01"), "martes 1 de diciembre");
  });

  test("diaSiguiente: «sábado 19», también al cambiar de mes y de año", () => {
    assert.equal(formato.diaSiguiente("2026-12-18"), "sábado 19");
    assert.equal(formato.diaSiguiente("2026-11-30"), "martes 1");
    assert.equal(formato.diaSiguiente("2026-12-31"), "viernes 1");
  });

  test("el mensaje de bloqueo usa las dos fechas (DD-06)", () => {
    assert.equal(
      textoCon("bloquear.exito", {
        nombre: "Bruno Andrade",
        fecha: formato.fechaLargaDia("2026-12-18"),
        siguiente: formato.diaSiguiente("2026-12-18"),
      }),
      "Bloqueamos la cuenta de Bruno Andrade hasta el viernes 18 de diciembre. Desde el sábado 19 puede volver a entrar.",
    );
  });
});
