const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const {
  normalizarBusqueda,
  numeroDeUnidad,
  coincide,
} = require("../../src/dominio/busqueda");

// Spec 32 (HU-4.10; S60, DD-29): buscar en el panel. CA-32.1.

let cliente;
before(async () => {
  cliente = await import(
    pathToFileURL(
      path.join(
        __dirname,
        "..",
        "..",
        "client",
        "src",
        "catalogo",
        "busqueda.js",
      ),
    ).href
  );
});

describe("CA-32.1 · normalizarBusqueda", () => {
  test("sin espacios en los extremos, minúsculas y sin tildes ni diéresis", () => {
    assert.equal(normalizarBusqueda("  Cámara "), "camara");
    assert.equal(normalizarBusqueda("FICCIÓN"), "ficcion");
    assert.equal(normalizarBusqueda("Pingüino"), "pinguino");
    assert.equal(normalizarBusqueda(""), "");
    assert.equal(normalizarBusqueda(undefined), "");
  });

  test("da lo mismo que la del cliente (Spec 31)", () => {
    for (const texto of ["  Cámara ", "FICCIÓN", "Ramírez"]) {
      assert.equal(
        normalizarBusqueda(texto),
        cliente.normalizarBusqueda(texto),
      );
    }
  });
});

describe("CA-32.1 · numeroDeUnidad", () => {
  test("«#3», «# 3» y «#03» → 3", () => {
    assert.equal(numeroDeUnidad("#3"), 3);
    assert.equal(numeroDeUnidad("# 3"), 3);
    assert.equal(numeroDeUnidad("#03"), 3);
    assert.equal(numeroDeUnidad("  #12 "), 12);
  });

  test("cualquier otro texto → null", () => {
    for (const texto of ["3", "#", "#3a", "tascam #3", "", "#-3", undefined]) {
      assert.equal(numeroDeUnidad(texto), null, String(texto));
    }
  });
});

describe("CA-32.1 · coincide", () => {
  test("el nombre normalizado contiene el texto normalizado", () => {
    assert.equal(coincide("José Ramírez", "RAMIREZ"), true);
    assert.equal(coincide("Grabadora portátil Tascam DR-05", " tascam "), true);
    assert.equal(coincide("Tascam DR-40", "sony"), false);
    assert.equal(coincide(null, "sony"), false);
  });
});
