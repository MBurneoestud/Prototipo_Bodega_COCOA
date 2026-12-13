const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 35, CA-35.7 (RN-42): con «cocoa.idioma» = «en», los textos de las
// incidencias salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /incidencia|registr|anul|daño|extravío|multa|otra\b|bloqueo|retiro|entrega|tardía|reserva|nota|fecha|tipo|falta|revisa|hasta|cancelar|opcional|historial|ninguna/i;

const base = {
  reserva: null,
  nota: null,
  diasRetraso: null,
  bloqueadoHasta: null,
  registradaPor: "Santiago",
  anula: null,
  anuladaPor: null,
};

let inc, textos;
before(async () => {
  inc = await importar("cuentas", "incidencias.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 35 · incidencias en inglés", () => {
  test("los textos armados", () => {
    const titulo = (i) => inc.tituloIncidencia({ ...base, ...i });
    assert.equal(titulo({ tipo: "dano" }), "Damage");
    assert.equal(titulo({ tipo: "extravio" }), "Loss");
    assert.equal(titulo({ tipo: "multa" }), "Fine");
    assert.equal(titulo({ tipo: "otra" }), "Other");
    assert.equal(titulo({ tipo: "no_retiro" }), "No pick-up");
    assert.equal(
      titulo({ tipo: "bloqueo", bloqueadoHasta: "2027-01-01" }),
      "Block · until Fri Jan 1",
    );
    assert.equal(
      titulo({ tipo: "entrega_tardia", diasRetraso: 2 }),
      "Late return · 2 days",
    );
    assert.equal(
      titulo({ tipo: "entrega_tardia", diasRetraso: 1 }),
      "Late return · 1 day",
    );
    assert.equal(
      inc.lineaAutor({ ...base, tipo: "dano", registradaPor: "Luis Daniel" }),
      "Logged by Luis Daniel",
    );
    assert.equal(
      inc.lineaAutor({ ...base, tipo: "bloqueo" }),
      "Logged when blocking the account · Santiago",
    );
    assert.equal(
      inc.lineaAutor({ ...base, tipo: "multa", registradaPor: null }),
      "Logged by an admin",
    );
    assert.equal(
      inc.lineaAnula({ anula: { id: 74, tipo: "dano", fecha: "2026-12-09" } }),
      "Voids the damage from Wed Dec 9.",
    );
    assert.equal(
      inc.lineaAnulada({ anuladaPor: { id: 75, fecha: "2026-12-10" } }),
      "Voided by the incident from Thu Dec 10.",
    );
    assert.equal(
      inc.textoRegistrada("dano", "Ana Torres"),
      "You logged a damage in Ana Torres's history.",
    );
    assert.equal(
      inc.avisoErrores({ tipo: "Elige el tipo.", nota: "Escribe qué pasó." }),
      "Missing the type and the note. Nothing was logged.",
    );
    assert.equal(
      inc.errorIncidencia("La fecha no puede ser posterior a hoy."),
      "The date can't be later than today.",
    );
  });

  test("ningún texto de las incidencias queda en español", () => {
    const sueltos = [
      "incidencias.registrar",
      "incidencias.anulada",
      "incidencia.titulo",
      "incidencia.tipo",
      "incidencia.fecha",
      "incidencia.fechaAyuda",
      "incidencia.reserva",
      "incidencia.sinReserva",
      "incidencia.anula",
      "incidencia.noAnula",
      "incidencia.nota",
      "incidencia.notaAyuda",
      "incidencia.boton",
      "incidencia.enviando",
      "incidencia.cancelar",
    ];
    for (const clave of sueltos) {
      assert.doesNotMatch(textos.texto(clave), ESPANOL, clave);
    }
    for (const mensaje of [
      "Elige el tipo.",
      "Elige un tipo de la lista.",
      "Elige una fecha.",
      "Escribe qué pasó.",
      "La nota puede tener hasta 500 caracteres.",
      "Elige una de sus reservas.",
      "Solo una incidencia «Otra» anula a otra.",
      "Elige una incidencia de este estudiante que no esté anulada.",
    ]) {
      assert.doesNotMatch(inc.errorIncidencia(mensaje), ESPANOL, mensaje);
    }
    assert.equal(
      textos.textoCon("incidencias.titulo", { n: 5 }),
      "Incidents (5)",
    );
    assert.equal(
      textos.textoCon("incidencias.ninguna", { nombre: "Ana Torres" }),
      "Ana Torres has no incidents.",
    );
    assert.equal(
      textos.textoCon("incidencia.subtitulo", { nombre: "Ana Torres" }),
      "It's added to Ana Torres's history.",
    );
  });
});
