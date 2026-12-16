const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 42 (CA-42.7, CA-42.10, CA-42.12): con «cocoa.idioma» = «en», el carrito
// y el catálogo muestran el nombre y la descripción en inglés si los tienen.
// El idioma se fija antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let c;
let textos;
before(async () => {
  c = await importar("reserva", "carrito.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 42 · carrito en inglés", () => {
  test("CA-42.10: la unidad con nombreEn sale en inglés con su número", () => {
    assert.equal(
      c.etiqueta({
        tipo: "unidad",
        id: 182,
        nombre: "Oculus quest",
        nombreEn: "Oculus headset",
        etiqueta: "#2",
      }),
      "Oculus headset #2",
    );
  });

  test("CA-42.10: el espacio sin nombreEn sale en español", () => {
    assert.equal(
      c.etiqueta({ tipo: "espacio", id: 2, nombre: "Estudio Podcast" }),
      "Estudio Podcast",
    );
    assert.equal(
      c.etiqueta({
        tipo: "espacio",
        id: 1,
        nombre: "Estudio de TV",
        nombreEn: "TV Studio",
      }),
      "TV Studio",
    );
  });

  test("por cantidad, con y sin nombreEn", () => {
    const avenger = {
      tipo: "cantidad",
      id: 5,
      nombre: "Avenger Steel Baby Stand",
      cantidad: 3,
    };
    assert.equal(c.etiqueta(avenger), "3 × Avenger Steel Baby Stand");
    assert.equal(
      c.etiqueta({ ...avenger, nombreEn: "Baby stand" }),
      "3 × Baby stand",
    );
  });

  test("un carrito guardado antes de la spec, sin nombreEn, es válido y sale en español", () => {
    const viejo = {
      tipo: "unidad",
      id: 181,
      nombre: "Oculus quest",
      etiqueta: "#1",
    };
    assert.equal(c.esItemValido(viejo), true);
    assert.equal(c.etiqueta(viejo), "Oculus quest #1");
  });

  test("el kit conserva su nombre propio", () => {
    assert.equal(
      c.etiqueta({ tipo: "kit", id: 4, nombre: "KIT Sony PXW-Z90V #1" }),
      "KIT Sony PXW-Z90V #1",
    );
  });
});

describe("Spec 42 · textos del catálogo en inglés (CA-42.7, CA-42.12)", () => {
  test("descripcionEnIdioma: el inglés si lo hay; si no, el español", () => {
    assert.equal(
      textos.descripcionEnIdioma("Viene con visor", "Comes with a headset"),
      "Comes with a headset",
    );
    assert.equal(
      textos.descripcionEnIdioma("Viene con visor", null),
      "Viene con visor",
    );
    assert.equal(textos.nombreEnIdioma("Oculus quest", ""), "Oculus quest");
  });
});
