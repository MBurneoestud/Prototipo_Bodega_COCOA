const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 35 (HU-4.7): los textos armados de las incidencias, en español. Los
// datos son los de los wireframes de docs/specs/35-incidencias/wireframes/.

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const base = {
  reserva: null,
  nota: null,
  diasRetraso: null,
  bloqueadoHasta: null,
  registradaPor: "Santiago",
  anula: null,
  anuladaPor: null,
};

let inc;
before(async () => {
  inc = await importar("cuentas", "incidencias.js");
});

describe("Spec 35 · textos de las incidencias", () => {
  test("el tipo con su dato", () => {
    const titulo = (i) => inc.tituloIncidencia({ ...base, ...i });
    assert.equal(titulo({ tipo: "dano" }), "Daño");
    assert.equal(titulo({ tipo: "extravio" }), "Extravío");
    assert.equal(titulo({ tipo: "multa" }), "Multa");
    assert.equal(titulo({ tipo: "otra" }), "Otra");
    assert.equal(titulo({ tipo: "no_retiro" }), "No retiro");
    assert.equal(
      titulo({ tipo: "bloqueo", bloqueadoHasta: "2027-01-01" }),
      "Bloqueo · hasta el vie 1 ene",
    );
    assert.equal(
      titulo({ tipo: "entrega_tardia", diasRetraso: 2 }),
      "Entrega tardía · 2 días",
    );
    assert.equal(
      titulo({ tipo: "entrega_tardia", diasRetraso: 1 }),
      "Entrega tardía · 1 día",
    );
  });

  test("la fecha y la reserva", () => {
    assert.equal(inc.fechaIncidencia({ fecha: "2026-12-09" }), "mié 9 dic");
    assert.equal(
      inc.lineaReserva({
        id: 38,
        inicio: "2026-12-03T15:00:00.000Z",
        fin: "2026-12-03T18:00:00.000Z",
      }),
      "Reserva del jue 3 dic · 10:00 – 13:00",
    );
    assert.equal(
      inc.lineaReserva({
        id: 36,
        inicio: "2026-12-01T14:00:00.000Z",
        fin: "2026-12-02T22:00:00.000Z",
      }),
      "Reserva del mar 1 dic · 09:00 – mié 2 dic · 17:00",
    );
  });

  test("quién y cómo la registró", () => {
    const linea = (i) => inc.lineaAutor({ ...base, ...i });
    assert.equal(
      linea({ tipo: "dano", registradaPor: "Luis Daniel" }),
      "Registrada por Luis Daniel",
    );
    assert.equal(
      linea({ tipo: "bloqueo" }),
      "Se registró al bloquear la cuenta · Santiago",
    );
    assert.equal(
      linea({ tipo: "entrega_tardia" }),
      "Se registró al marcar «Devuelta» · Santiago",
    );
    assert.equal(
      linea({ tipo: "no_retiro", registradaPor: "Luis Daniel" }),
      "Se registró al marcar «No retirada» · Luis Daniel",
    );
    // Un admin sin perfil no tiene nombre.
    assert.equal(
      linea({ tipo: "multa", registradaPor: null }),
      "Registrada por un admin",
    );
    assert.equal(
      linea({ tipo: "no_retiro", registradaPor: null }),
      "Se registró al marcar «No retirada»",
    );
  });

  test("anulada y la que anula", () => {
    assert.equal(
      inc.lineaAnulada({ anuladaPor: { id: 75, fecha: "2026-12-10" } }),
      "La anuló la incidencia del jue 10 dic.",
    );
    assert.equal(
      inc.lineaAnula({ anula: { id: 74, tipo: "dano", fecha: "2026-12-09" } }),
      "Anula el daño del mié 9 dic.",
    );
    assert.equal(
      inc.lineaAnula({
        anula: { id: 73, tipo: "entrega_tardia", fecha: "2026-12-04" },
      }),
      "Anula la entrega tardía del vie 4 dic.",
    );
  });

  test("el mensaje de éxito", () => {
    assert.equal(
      inc.textoRegistrada("dano", "Ana Torres"),
      "Registraste un daño en el historial de Ana Torres.",
    );
    assert.equal(
      inc.textoRegistrada("extravio", "Ana Torres"),
      "Registraste un extravío en el historial de Ana Torres.",
    );
    assert.equal(
      inc.textoRegistrada("multa", "Ana Torres"),
      "Registraste una multa en el historial de Ana Torres.",
    );
    assert.equal(
      inc.textoRegistrada("otra", "Ana Torres"),
      "Registraste una incidencia en el historial de Ana Torres.",
    );
  });

  test("el aviso de arriba nombra lo que falta y lo que hay que revisar", () => {
    assert.equal(
      inc.avisoErrores({ tipo: "Elige el tipo.", nota: "Escribe qué pasó." }),
      "Falta el tipo y la nota. No se registró nada.",
    );
    assert.equal(
      inc.avisoErrores({ nota: "Escribe qué pasó." }),
      "Falta la nota. No se registró nada.",
    );
    assert.equal(
      inc.avisoErrores({
        fecha: "La fecha no puede ser posterior a hoy.",
        nota: "La nota puede tener hasta 500 caracteres.",
      }),
      "Revisa la fecha y la nota. No se registró nada.",
    );
    assert.equal(
      inc.avisoErrores({
        tipo: "Elige el tipo.",
        reservaId: "Elige una de sus reservas.",
      }),
      "Falta el tipo. Revisa la reserva. No se registró nada.",
    );
  });

  test("los errores de la API en el idioma de la pantalla", () => {
    assert.equal(inc.errorIncidencia("Elige el tipo."), "Elige el tipo.");
    assert.equal(inc.errorIncidencia("Otro mensaje"), "Otro mensaje");
  });

  test("las opciones de las listas", () => {
    assert.equal(
      inc.opcionAnula({ tipo: "dano", fecha: "2026-12-09" }),
      "Daño · mié 9 dic",
    );
    // Solo las que no están anuladas.
    assert.deepEqual(
      inc
        .anulables([
          { ...base, id: 75, tipo: "otra", anula: { id: 74 } },
          { ...base, id: 74, tipo: "dano", anuladaPor: { id: 75 } },
          { ...base, id: 72, tipo: "entrega_tardia" },
        ])
        .map((i) => i.id),
      [75, 72],
    );
  });
});
