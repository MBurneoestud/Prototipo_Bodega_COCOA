const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 40, CA-40.6 (RN-42, CA-5.6.8): con «cocoa.idioma» = «en», ningún texto
// de «Reporte de uso» queda en español. El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /reporte|desde|hasta|armando|rentad|reservas?\b|descarg|ítem|categoría|puesto|espacio|producto|catálogo|retirad/i;

let textos;
let m;
let claves; // las «reporte.*» del español, para recorrerlas en inglés
before(async () => {
  textos = await importar("textos", "index.js");
  m = await importar("catalogo", "reporte.js");
  const es = (await importar("textos", "es.js")).default;
  claves = Object.keys(es).filter((k) => k.startsWith("reporte."));
});

describe("Spec 40 · reporte en inglés", () => {
  test("los errores de fechas de la API salen en inglés (RN-42)", () => {
    assert.equal(m.errorFecha("Elige una fecha."), "Pick a date.");
    assert.equal(
      m.errorFecha("La fecha «Desde» tiene que ser anterior a «Hasta»."),
      "The «From» date has to be before «To».",
    );
    assert.equal(m.errorFecha("Otro mensaje."), "Otro mensaje.");
  });

  test("ningún texto de la pantalla queda en español", () => {
    assert.equal(textos.idioma, "en");
    assert.ok(claves.length > 20);
    for (const clave of claves) {
      const sinMarcas = textos.texto(clave).replace(/\{\w+\}/g, "");
      assert.doesNotMatch(sinMarcas, ESPANOL, clave);
    }
  });

  test("los del wireframe: «Usage report», «From», «To», «See report»…", () => {
    assert.equal(textos.texto("reporte.enlace"), "Usage report");
    assert.equal(textos.texto("reporte.desde"), "From");
    assert.equal(textos.texto("reporte.hasta"), "To");
    assert.equal(textos.texto("reporte.ver"), "See report");
    assert.equal(textos.texto("reporte.descargar"), "Download Excel");
    assert.equal(m.textoTitulo(10), "Top 10 most rented");
    assert.equal(m.textoReservas(14), "14 reservations");
    assert.equal(m.textoReservas(1), "1 reservation");
  });

  test("el rango, el tipo y los nombres en inglés (S50)", () => {
    assert.equal(
      m.textoRango("2026-06-10", "2026-12-10"),
      "From Jun 10 to Dec 10, 2026",
    );
    const f = {
      tipo: "producto",
      nombre: "Trípode",
      nombreEn: "Tripod",
      categoria: "Trípodes",
      categoriaEn: "Tripods",
    };
    assert.equal(m.nombreItem(f), "Tripod");
    assert.equal(m.categoriaItem(f), "Tripods");
    assert.equal(m.textoTipo({ tipo: "espacio" }), "Space");
    // Sin nombre en inglés, el de español.
    assert.equal(
      m.nombreItem({ nombre: "Estudio Podcast", nombreEn: null }),
      "Estudio Podcast",
    );
  });
});
