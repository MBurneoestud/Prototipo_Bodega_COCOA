const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");

let salir;
let borrarReserva;
before(async () => {
  ({ salir } = await import(
    pathToFileURL(path.join(CLIENTE, "sesion", "salir.js")).href
  ));
  ({ borrarReserva } = await import(
    pathToFileURL(path.join(CLIENTE, "reserva", "almacen.js")).href
  ));
});

// Almacén en memoria con la interfaz de localStorage.
function crearAlmacen(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  };
}

const reservaGuardada = JSON.stringify({
  rango: {
    inicio: "2026-12-07T09:00:00-05:00",
    fin: "2026-12-08T17:00:00-05:00",
  },
  items: [
    { tipo: "producto", id: "p1", cantidad: 1 },
    { tipo: "kit", id: "k1", cantidad: 1 },
  ],
  actualizadoEn: "2026-12-02T10:00:00.000Z",
});

// Doble de supabase.auth: registra las llamadas a signOut.
function crearAuth({ falla = false } = {}) {
  const llamadas = [];
  return {
    llamadas,
    async signOut(opciones) {
      llamadas.push(opciones);
      if (falla) throw new Error("sin red");
      return { error: null };
    },
  };
}

describe("CA-18.1 · salir", () => {
  test("borra cocoa.reserva, cierra la sesión local y devuelve /entrar", async () => {
    const almacen = crearAlmacen({ "cocoa.reserva": reservaGuardada });
    const auth = crearAuth();
    const resultado = await salir({ auth, almacen });
    assert.equal(almacen.getItem("cocoa.reserva"), null);
    assert.deepEqual(auth.llamadas, [{ scope: "local" }]);
    assert.deepEqual(resultado, { destino: "/entrar" });
  });

  test("si signOut lanza un error, igual borra lo guardado y devuelve /entrar", async () => {
    const almacen = crearAlmacen({ "cocoa.reserva": reservaGuardada });
    const auth = crearAuth({ falla: true });
    const resultado = await salir({ auth, almacen });
    assert.equal(almacen.getItem("cocoa.reserva"), null);
    assert.deepEqual(auth.llamadas, [{ scope: "local" }]);
    assert.deepEqual(resultado, { destino: "/entrar" });
  });

  test("CA-42.6: conserva cocoa.idioma", async () => {
    const almacen = crearAlmacen({
      "cocoa.reserva": reservaGuardada,
      "cocoa.idioma": "en",
    });
    await salir({ auth: crearAuth(), almacen });
    assert.equal(almacen.getItem("cocoa.reserva"), null);
    assert.equal(almacen.getItem("cocoa.idioma"), "en");
  });

  test("borra lo guardado antes de cerrar la sesión", async () => {
    const almacen = crearAlmacen({ "cocoa.reserva": reservaGuardada });
    let guardadoAlCerrar;
    const auth = {
      async signOut() {
        guardadoAlCerrar = almacen.getItem("cocoa.reserva");
        return { error: null };
      },
    };
    await salir({ auth, almacen });
    assert.equal(guardadoAlCerrar, null);
  });
});

describe("CA-18.2 · borrarReserva", () => {
  test("quita solo cocoa.reserva", () => {
    const almacen = crearAlmacen({
      "cocoa.reserva": reservaGuardada,
      "otra.clave": "se queda",
    });
    borrarReserva(almacen);
    assert.equal(almacen.getItem("cocoa.reserva"), null);
    assert.equal(almacen.getItem("otra.clave"), "se queda");
  });

  test("sin almacén no falla", () => {
    assert.doesNotThrow(() => borrarReserva(undefined));
  });

  test("si removeItem lanza, no falla", () => {
    const almacen = {
      removeItem() {
        throw new Error("modo privado");
      },
    };
    assert.doesNotThrow(() => borrarReserva(almacen));
  });
});

describe("CA-18.8 · el texto de «Salir» en los dos idiomas", () => {
  test("barra.salir es «Salir» en español y «Sign out» en inglés", async () => {
    const cargar = async (archivo) =>
      (await import(pathToFileURL(path.join(CLIENTE, "textos", archivo)).href))
        .default;
    assert.equal((await cargar("es.js"))["barra.salir"], "Salir");
    assert.equal((await cargar("en.js"))["barra.salir"], "Sign out");
  });
});
