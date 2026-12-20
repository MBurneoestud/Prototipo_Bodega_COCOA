const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 28 (HU-1.6; RN-47, DD-25): la carrera en Cuentas, el mensaje de éxito,
// los errores de la API en el idioma de la pantalla y el teclado del nivel.
// En español; la versión en inglés está en carreraIngles.test.js.

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let carrera;
before(async () => {
  carrera = await importar("cuentas", "carrera.js");
});

describe("Spec 28 · carrera en español", () => {
  // Spec 44 (CA-44.1): la lista completa, en el orden de la tabla, sin «Otra».
  const NOMBRES = {
    publicidad: "Publicidad",
    periodismo: "Periodismo",
    diseno_comunicacional: "Diseño Gráfico: Diseño Comunicacional",
    diseno_medios_interactivos: "Diseño de Medios Interactivos",
    comunicacion: "Comunicación",
    cine: "Cine",
    diseno_modas: "Artes Visuales: Diseño de Modas",
    artes_visuales: "Artes Visuales",
    animacion_digital: "Animación Digital",
  };

  test("CARRERAS, en el orden de la lista", () => {
    assert.deepEqual(carrera.CARRERAS, Object.keys(NOMBRES));
  });

  test("CA-44.1: el nombre de cada carrera; «otra» ya no está", () => {
    for (const [codigo, nombre] of Object.entries(NOMBRES)) {
      if (codigo === "cine") continue;
      assert.equal(carrera.textoCarrera({ carrera: codigo }), nombre);
    }
    assert.equal(carrera.textoCarrera({ carrera: "otra" }), null);
  });

  test("CA-44.3: el éxito con Diseño de Modas", () => {
    assert.equal(
      carrera.textoExitoAlta({
        nombre: "Ana Torres",
        correo: "ana.torres@estud.usfq.edu.ec",
        carrera: "diseno_modas",
        nivel: null,
      }),
      "Creamos la cuenta de Ana Torres (Artes Visuales: Diseño de Modas). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.",
    );
  });

  test("textoCarrera: con el nivel solo en Cine; sin carrera, null", () => {
    assert.equal(
      carrera.textoCarrera({ carrera: "cine", nivel: 2 }),
      "Cine · nivel 2",
    );
    assert.equal(
      carrera.textoCarrera({ carrera: "periodismo", nivel: null }),
      "Periodismo",
    );
    assert.equal(
      carrera.textoCarrera({ carrera: "comunicacion" }),
      "Comunicación",
    );
    assert.equal(carrera.textoCarrera({ carrera: null, nivel: null }), null);
    assert.equal(carrera.textoCarrera({}), null);
  });

  test("el éxito nombra la carrera entre paréntesis", () => {
    assert.equal(
      carrera.textoExitoAlta({
        nombre: "Ana Torres",
        correo: "ana.torres@estud.usfq.edu.ec",
        carrera: "cine",
        nivel: 2,
      }),
      "Creamos la cuenta de Ana Torres (Cine · nivel 2). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.",
    );
    assert.equal(
      carrera.textoExitoAlta({
        nombre: "Ana Torres",
        correo: "ana.torres@estud.usfq.edu.ec",
        carrera: "periodismo",
        nivel: null,
      }),
      "Creamos la cuenta de Ana Torres (Periodismo). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.",
    );
  });

  test("los errores de carrera y nivel de la API quedan igual en español", () => {
    for (const m of [
      "Elige la carrera.",
      "Elige una carrera de la lista.",
      "Elige el nivel: 1, 2 o 3.",
      "Solo Cine tiene nivel.",
      "Otro mensaje que no se conoce.",
    ]) {
      assert.equal(carrera.errorCarrera(m), m);
    }
    assert.equal(carrera.errorCarrera(undefined), undefined);
  });

  test("las flechas mueven el nivel en círculo; Inicio y Fin van a 1 y 3", () => {
    const casos = [
      [null, "ArrowRight", 1],
      [null, "ArrowDown", 1],
      [null, "ArrowLeft", 3],
      [1, "ArrowRight", 2],
      [3, "ArrowRight", 1],
      [1, "ArrowLeft", 3],
      [2, "ArrowUp", 1],
      [2, "Home", 1],
      [1, "End", 3],
      [2, "Tab", null],
      [2, "a", null],
    ];
    for (const [actual, tecla, esperado] of casos) {
      assert.equal(
        carrera.moverNivel(actual, tecla),
        esperado,
        `${actual} ${tecla}`,
      );
    }
  });
});
