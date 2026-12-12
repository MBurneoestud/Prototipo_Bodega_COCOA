const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 34, CA-34.7 (RN-42): con «cocoa.idioma» = «en», los textos de
// «Importar desde Excel» salen en inglés. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /importar|archivo|revis|cambiar|cancelar|nuev|actualiz|baja|reserva|fila|hoja|errores|catálogo|sube|hasta|cargando/i;

let textos;
let m;
before(async () => {
  textos = await importar("textos", "index.js");
  m = await importar("catalogo", "importacion.js");
});

describe("Spec 34 · importar en inglés", () => {
  test("ningún texto de la pantalla queda en español", () => {
    assert.equal(textos.idioma, "en");
    for (const clave of [
      "importar.boton",
      "importar.titulo",
      "importar.intro",
      "importar.campo",
      "importar.elegir",
      "importar.cambiar",
      "importar.ayuda",
      "importar.revisar",
      "importar.revisando",
      "importar.cancelar",
      "importar.revisaTitulo",
      "importar.cambiarArchivo",
      "importar.queCambia",
      "importar.bajasAyuda",
      "importar.reservasNoCambian",
      "importar.importar",
      "importar.importando",
      "importar.volver",
    ]) {
      assert.doesNotMatch(textos.texto(clave), ESPANOL, clave);
    }
    const resumen = {
      productos: { nuevos: 12, actualizados: 30 },
      unidades: { nuevos: 41, actualizados: 96, bajas: 3 },
      items: { nuevos: 2, actualizados: 10 },
      kits: { nuevos: 70, actualizados: 5 },
    };
    for (const { tipo, texto } of m.filasResumen(resumen)) {
      assert.doesNotMatch(`${tipo} ${texto}`, ESPANOL, tipo);
    }
    for (const t of [
      m.mensajeErrores(3),
      m.textoMasErrores(12),
      m.textoBajasTitulo(3),
      m.textoErroresTitulo(3),
      m.mensajeBajaConReserva({
        unidad: "Tascam DR-40 #9",
        estudiante: "Ana",
        inicio: "2026-12-17T14:00:00+00:00",
      }),
      m.textoVerReserva("Ana"),
      m.mensajeImportado(resumen),
      m.errorArchivo({ name: "x.csv", size: 1 }),
    ]) {
      assert.doesNotMatch(t, ESPANOL, t);
    }
  });

  test("los textos que dan los wireframes en inglés", () => {
    assert.equal(textos.texto("importar.boton"), "Import from Excel");
    assert.equal(textos.texto("importar.campo"), "Catalog file");
    assert.equal(textos.texto("importar.revisar"), "Check the file");
    assert.equal(textos.texto("importar.revisaTitulo"), "Review the import");
    assert.equal(textos.texto("importar.queCambia"), "What will change");
    assert.equal(m.textoBajasTitulo(3), "Retired (3)");
    assert.equal(textos.texto("importar.importar"), "Import the catalog");
    assert.equal(m.textoErroresTitulo(3), "Rows with errors (3)");
    assert.equal(m.textoTamano(2.5 * 1024 * 1024), "2.5 MB");
  });
});
