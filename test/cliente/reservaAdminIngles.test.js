const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 29, CA-29.10 (RN-42): con «cocoa.idioma» = «en», la reserva del admin
// no deja textos en español. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /reserva|para |estudiante|profesor\b|semestre|fechas|libre|crear|nota\b|cuenta|solicitudes|ítems/i;

let admin, bandeja, textos;
before(async () => {
  admin = await importar("reserva", "reservaAdmin.js");
  bandeja = await importar("reserva", "bandeja.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 29 · reserva del admin en inglés", () => {
  test("cada texto «nueva.*» existe en inglés y no queda en español", async () => {
    const { default: en } = await importar("textos", "en.js");
    const { default: es } = await importar("textos", "es.js");
    const claves = Object.keys(es).filter(
      (c) =>
        c.startsWith("nueva.") ||
        c === "solicitudes.reservaProfesor" ||
        c === "cuentas.generarReserva",
    );
    assert.ok(claves.length > 40);
    for (const clave of claves) {
      assert.ok(clave in en, `falta «${clave}» en inglés`);
      assert.doesNotMatch(en[clave], ESPANOL, clave);
    }
    assert.equal(textos.texto("solicitudes.columnaEstudiante"), "For");
  });

  test("los textos armados", () => {
    assert.equal(
      admin.mensajeCreada({
        nombre: "Prof. López · Cine II",
        inicio: "2026-12-04T14:00:00.000Z",
      }),
      "You created the booking for Prof. López · Cine II. It's already approved: pick-up on Friday, December 4 from 09:00.",
    );
    assert.deepEqual(
      admin.textoReservaPara({
        para: "estudiante",
        estudiante: {
          nombre: "Ana Torres",
          correo: "ana.torres@estud.usfq.edu.ec",
          semestre: 3,
        },
      }),
      {
        nombre: "Ana Torres",
        detalle: "ana.torres@estud.usfq.edu.ec · semester 3",
      },
    );
    assert.equal(
      bandeja.textoSemestre({ profesor: true }),
      "Professor booking",
    );
  });

  test("el mensaje de la API (solo en español, DT-12) se muestra entero, sin armar frases mixtas", () => {
    const api =
      "La Sony PXW-Z90V #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.";
    assert.equal(admin.lineaChoque(api), api);
    assert.equal(
      admin.mensajeNoCreada(api),
      `${api} The booking wasn't created.`,
    );
  });
});
