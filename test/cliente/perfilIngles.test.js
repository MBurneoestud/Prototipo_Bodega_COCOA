const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 30, CA-30.6 (RN-42): con «cocoa.idioma» = «en», los textos del perfil
// salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /semestre|actualizado|ahora|guardaste|ítem|reservas|cuentas|todavía|editar|guardar|cargando|volver|conexión/i;

let perfil, textos;
before(async () => {
  perfil = await importar("cuentas", "perfil.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 30 · perfil en inglés", () => {
  test("los textos armados", () => {
    assert.equal(
      perfil.resumenItems(["Sony FS5 #2", "Estudio de fotografía"]),
      "Sony FS5 #2 and 1 more item",
    );
    assert.equal(
      perfil.resumenItems(["Sony FS5 #2", "a", "b"]),
      "Sony FS5 #2 and 2 more items",
    );
    assert.equal(
      perfil.textoActualizado("2026-08-10T14:00:00Z"),
      "Updated Mon Aug 10",
    );
    assert.equal(
      perfil.textoAhora({
        semestre: 3,
        semestreActualizadoEn: "2026-08-10T14:00:00Z",
      }),
      "Now: Semester 3 · updated Mon Aug 10",
    );
    assert.equal(
      perfil.textoGuardado("Ana Torres", 4),
      "You saved Ana Torres's semester: Semester 4.",
    );
  });

  test("los errores de semestre de la API, en inglés", () => {
    assert.equal(
      perfil.errorSemestre(
        "Escribe el semestre como un número entero, por ejemplo 5.",
      ),
      "Enter the semester as a whole number, for example 5.",
    );
    assert.equal(
      perfil.errorSemestre("Escribe el semestre."),
      "Enter the semester.",
    );
    assert.equal(perfil.errorSemestre("Otro"), "Otro");
  });

  test("ningún texto del perfil queda en español", () => {
    for (const clave of [
      "perfil.volver",
      "perfil.semestre",
      "perfil.editar",
      "perfil.guardar",
      "perfil.guardando",
      "perfil.cancelar",
      "perfil.errorConexion",
      "perfil.reservas",
      "perfil.sinReservas",
      "perfil.cargando",
      "perfil.volverCuentas",
      "perfil.columnaEstado",
      "perfil.columnaFechas",
      "perfil.columnaItems",
    ]) {
      assert.doesNotMatch(textos.texto(clave), ESPANOL, clave);
    }
    assert.equal(textos.texto("perfil.volver"), "← Accounts");
    assert.equal(textos.textoCon("perfil.reservas", { n: 4 }), "Bookings (4)");
    assert.equal(
      textos.textoCon("perfil.sinReservas", { nombre: "Ana Torres" }),
      "Ana Torres has no bookings yet.",
    );
  });
});
