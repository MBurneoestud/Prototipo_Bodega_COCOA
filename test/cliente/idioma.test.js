const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 25: si el navegador bloquea el almacenamiento, leer localStorage lanza
// SecurityError. Los textos igual cargan, en español. Corre en su propio proceso.
globalThis.localStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
};

const archivo = path.join(
  __dirname,
  "..",
  "..",
  "client",
  "src",
  "textos",
  "index.js",
);
const cargar = () => import(pathToFileURL(archivo).href);

// Almacén en memoria con la interfaz de localStorage.
function crearAlmacen(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
  };
}

const bloqueado = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("SecurityError");
  },
};

test("con el almacenamiento bloqueado, los textos cargan en español", async () => {
  const { texto, idioma } = await cargar();
  assert.equal(texto("barra.salir"), "Salir");
  assert.equal(idioma, "es");
});

describe("CA-42.1 · leerIdioma", () => {
  test("«en» muestra inglés", async () => {
    const { leerIdioma } = await cargar();
    assert.equal(leerIdioma(crearAlmacen({ "cocoa.idioma": "en" })), "en");
  });

  test("sin valor, con un valor raro o bloqueado, español", async () => {
    const { leerIdioma } = await cargar();
    assert.equal(leerIdioma(crearAlmacen()), "es");
    assert.equal(leerIdioma(crearAlmacen({ "cocoa.idioma": "EN" })), "es");
    assert.equal(leerIdioma(crearAlmacen({ "cocoa.idioma": "fr" })), "es");
    assert.equal(leerIdioma(bloqueado), "es");
    assert.equal(leerIdioma(undefined), "es");
  });
});

describe("CA-42.9 · cambiarIdioma", () => {
  test("guarda «en» o «es» en cocoa.idioma", async () => {
    const { cambiarIdioma } = await cargar();
    const almacen = crearAlmacen();
    cambiarIdioma("en", almacen);
    assert.equal(almacen.getItem("cocoa.idioma"), "en");
    cambiarIdioma("es", almacen);
    assert.equal(almacen.getItem("cocoa.idioma"), "es");
  });

  test("un valor que no es «en» guarda «es»", async () => {
    const { cambiarIdioma } = await cargar();
    const almacen = crearAlmacen();
    cambiarIdioma("fr", almacen);
    assert.equal(almacen.getItem("cocoa.idioma"), "es");
  });

  test("con el almacenamiento bloqueado no lanza", async () => {
    const { cambiarIdioma } = await cargar();
    assert.doesNotThrow(() => cambiarIdioma("en", bloqueado));
    assert.doesNotThrow(() => cambiarIdioma("en", undefined));
  });
});

describe("S68 · barra.otroIdioma nombra el otro idioma en ese idioma", () => {
  test("«English» en español y «Español» en inglés", async () => {
    const leer = async (nombre) =>
      (
        await import(
          pathToFileURL(path.join(path.dirname(archivo), nombre)).href
        )
      ).default;
    assert.equal((await leer("es.js"))["barra.otroIdioma"], "English");
    assert.equal((await leer("en.js"))["barra.otroIdioma"], "Español");
  });
});
