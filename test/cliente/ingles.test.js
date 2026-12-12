const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 25, CA-25.11 (RN-42): con «cocoa.idioma» = «en», los textos nuevos del
// bloqueo cruzado salen en inglés, sin palabras en español. Cada archivo de
// test corre en su propio proceso: el idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

// Palabras de los textos en español de la Spec 25 que no pueden quedar.
const ESPANOL = /choca|estación|completo|reserva de|le falta|libre|fechas/;

let bandeja, textos;
before(async () => {
  bandeja = await importar("reserva", "bandeja.js");
  textos = await importar("textos", "index.js");
});

describe("CA-25.11 · textos del bloqueo cruzado en inglés", () => {
  test("etiquetaItem arma «(whole space)» y la estación en inglés", () => {
    assert.equal(
      bandeja.etiquetaItem("Laboratorio MS-204 (completo)"),
      "Laboratorio MS-204 (whole space)",
    );
    assert.equal(
      bandeja.etiquetaItem("Laboratorio MS-204 · estación 2"),
      "Laboratorio MS-204 · station 2",
    );
    assert.equal(bandeja.etiquetaItem("Estudio Podcast"), "Estudio Podcast");
  });

  test("los choques nuevos de la bandeja salen en inglés", () => {
    const choques = [
      {
        etiqueta: "Sony PXW-Z90V #3",
        estudiante: "Ana",
        con: { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1" },
      },
      {
        etiqueta: "Laboratorio MS-204 · estación 2",
        estudiante: "Carla",
        con: { tipo: "espacio", nombre: "Laboratorio MS-204" },
      },
      {
        etiqueta: "Laboratorio MS-204 (completo)",
        estudiante: "Diego",
        con: { tipo: "estacion", espacio: "Laboratorio MS-204", numero: 2 },
      },
      {
        etiqueta: "KIT Sony PXW-Z90V #2",
        estudiante: null,
        falta: "Trípode Manfrotto MVH500A",
      },
    ].map(bandeja.textoChoque);
    assert.deepEqual(choques, [
      "Sony PXW-Z90V #3 overlaps with KIT Sony PXW-Z90V #1 in Ana’s reservation",
      "Laboratorio MS-204 · station 2 overlaps with Laboratorio MS-204 (whole space) in Carla’s reservation",
      "Laboratorio MS-204 (whole space) overlaps with station 2 in Diego’s reservation",
      "KIT Sony PXW-Z90V #2 is missing a free Trípode Manfrotto MVH500A on those dates",
    ]);
    for (const c of choques) assert.doesNotMatch(c, ESPANOL);
  });

  test("Spec 26 (CA-26.7): vencimiento y no libres, en inglés y con su plural", async () => {
    const c = await importar("reserva", "carrito.js");
    const kit = { tipo: "kit", id: 7, nombre: "KIT GODOX foto estudio #1" };
    const avenger = { tipo: "cantidad", id: 5, nombre: "Avenger", cantidad: 3 };
    const valores = [
      textos.texto("carrito.vencido"),
      textos.texto("catalogo.revisarReserva"),
      c.textoResumen([kit, avenger, kit], 2),
      c.textoResumen([kit], 1),
      ...[
        "enUso",
        "mant",
        "faltanPiezas",
        "noEsta",
        { soloQuedan: 2 },
        { soloQuedan: 1 },
        { soloQuedan: 0 },
      ].map(c.textoMotivo),
      c.textoNoLibres("catalogo", 2),
      c.textoNoLibres("catalogo", 1),
      c.textoNoLibres("revisar", 2),
      c.textoNoLibres("revisar", 1),
      c.textoNoLibres("ayuda", 2),
      c.textoNoLibres("ayuda", 1),
      c.textoConItems(3),
      c.textoConItems(1),
    ];
    assert.deepEqual(valores, [
      "Your booking was emptied because there was no activity for 1 hour. Add what you need again.",
      "Review my booking",
      "5 items · 2 not free",
      "1 item · 1 not free",
      "No longer free on your dates",
      "Under maintenance",
      "A piece is missing on your dates",
      "Can no longer be booked on your dates",
      "Only 2 left on your dates",
      "Only 1 left on your dates",
      "None left on your dates",
      "2 items in your booking are no longer free on the new dates. Check them before sending.",
      "1 item in your booking is no longer free on the new dates. Check it before sending.",
      "2 items are no longer free on your dates. Remove them or change the dates.",
      "1 item is no longer free on your dates. Remove it or change the dates.",
      "Remove the 2 items that are not free or change the dates.",
      "Remove the item that is not free or change the dates.",
      "You have 3 items in your booking. If you change the dates, we’ll tell you which ones are no longer free.",
      "You have 1 item in your booking. If you change the dates, we’ll tell you if it is no longer free.",
    ]);
    for (const v of valores)
      assert.doesNotMatch(v, /ítem|reserva|fechas|libre/);
  });

  test("la tarjeta de kit y la de espacio del catálogo salen en inglés", () => {
    const { texto, textoCon } = textos;
    const valores = [
      texto("catalogo.faltanPiezas"),
      texto("catalogo.boton.faltanPiezas"),
      texto("catalogo.ningunoLibre"),
      textoCon("catalogo.soloLibre", { n: 1 }),
      textoCon("catalogo.soloLibres", { n: 2 }),
      texto("catalogo.completo"),
      texto("catalogo.boton.enUso"),
    ];
    assert.deepEqual(valores.slice(0, 5), [
      "missing pieces",
      "A piece is missing on your dates",
      "none free on your dates",
      "only 1 free on your dates",
      "only 2 free on your dates",
    ]);
    for (const v of valores) assert.doesNotMatch(v, ESPANOL);
  });
});
