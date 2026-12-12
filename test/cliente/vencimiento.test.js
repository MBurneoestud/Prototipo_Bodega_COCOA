const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 26 (CA-26.1, CA-26.3; S5, DD-23): el carrito vence tras 1 h sin
// actividad; vence solo el carrito, no las fechas.

const raiz = path.join(__dirname, "..", "..", "client", "src");
let almacen;
let memoria;
before(async () => {
  almacen = await import(
    pathToFileURL(path.join(raiz, "reserva", "almacen.js")).href
  );
  memoria = await import(
    pathToFileURL(path.join(raiz, "reserva", "memoria.js")).href
  );
});

const CLAVE = "cocoa.reserva";
const AHORA = Date.parse("2026-12-03T15:00:00.000Z");
const MIN = 60 * 1000;
const RANGO = {
  inicio: "2026-12-03T14:00:00.000Z",
  fin: "2026-12-03T18:00:00.000Z",
};
const ITEMS = [
  { tipo: "unidad", id: 12, nombre: "Sony PXW-Z90V", etiqueta: "#2" },
  { tipo: "kit", id: 4, nombre: "KIT GODOX foto estudio #1" },
  { tipo: "espacio", id: 2, nombre: "Estudio Podcast" },
];

function falso(guardado) {
  const datos = new Map();
  if (guardado !== undefined) {
    datos.set(
      CLAVE,
      typeof guardado === "string" ? guardado : JSON.stringify(guardado),
    );
  }
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    removeItem: (k) => datos.delete(k),
    datos,
  };
}

const hace = (min) => new Date(AHORA - min * MIN).toISOString();

describe("vencerSiHaceFalta (CA-26.1)", () => {
  test("3 ítems y 61 min sin actividad: vence, vacía el carrito y deja el rango", () => {
    const m = falso({ rango: RANGO, items: ITEMS, actualizadoEn: hace(61) });
    assert.equal(almacen.vencerSiHaceFalta(AHORA, m), true);
    assert.deepEqual(almacen.leerCarrito(m), []);
    assert.deepEqual(almacen.leerRango(m), RANGO);
  });

  test("a los 60 min exactos todavía no vence y no toca nada", () => {
    const m = falso({ rango: RANGO, items: ITEMS, actualizadoEn: hace(60) });
    const antes = m.datos.get(CLAVE);
    assert.equal(almacen.vencerSiHaceFalta(AHORA, m), false);
    assert.equal(m.datos.get(CLAVE), antes);
  });

  test("sin ítems, sin actualizadoEn o con una fecha ilegible: false, sin tocar nada", () => {
    for (const guardado of [
      { rango: RANGO, items: [], actualizadoEn: hace(120) },
      { rango: RANGO, items: ITEMS },
      { rango: RANGO, items: ITEMS, actualizadoEn: "ayer" },
      { rango: RANGO, items: ITEMS, actualizadoEn: 12 },
      "no es json",
    ]) {
      const m = falso(guardado);
      const antes = m.datos.get(CLAVE);
      assert.equal(almacen.vencerSiHaceFalta(AHORA, m), false);
      assert.equal(m.datos.get(CLAVE), antes);
    }
    assert.equal(almacen.vencerSiHaceFalta(AHORA, undefined), false);
  });

  test("acepta `ahora` como Date", () => {
    const m = falso({ items: ITEMS, actualizadoEn: hace(61) });
    assert.equal(almacen.vencerSiHaceFalta(new Date(AHORA), m), true);
  });
});

describe("actividad (CA-26.3)", () => {
  test("tocarReserva solo cambia actualizadoEn", () => {
    const m = falso({ rango: RANGO, items: ITEMS, actualizadoEn: hace(59) });
    almacen.tocarReserva(m);
    const guardado = JSON.parse(m.datos.get(CLAVE));
    assert.deepEqual(guardado.items, ITEMS);
    assert.deepEqual(guardado.rango, RANGO);
    assert.ok(Date.parse(guardado.actualizadoEn) > Date.parse(hace(59)));
  });

  test("agregar o quitar un ítem y cambiar las fechas reinician el plazo", () => {
    const ahora = Date.now();
    const viejo = new Date(ahora - 59 * MIN).toISOString();
    for (const actividad of [
      (m) => almacen.guardarCarrito(ITEMS.slice(0, 2), m),
      (m) => almacen.guardarRango(RANGO, m),
      (m) => almacen.tocarReserva(m),
    ]) {
      const m = falso({ rango: RANGO, items: ITEMS, actualizadoEn: viejo });
      actividad(m);
      // 59 min después de la actividad, todavía no vence.
      assert.equal(almacen.vencerSiHaceFalta(ahora + 59 * MIN, m), false);
      assert.equal(almacen.vencerSiHaceFalta(ahora + 61 * MIN, m), true);
    }
  });

  test("abrirPantallaReserva revisa el vencimiento antes de tocar la reserva", () => {
    const vencido = falso({ items: ITEMS, actualizadoEn: hace(61) });
    assert.equal(almacen.abrirPantallaReserva(AHORA, vencido), true);
    assert.deepEqual(almacen.leerCarrito(vencido), []);

    const vigente = falso({ items: ITEMS, actualizadoEn: hace(30) });
    assert.equal(almacen.abrirPantallaReserva(AHORA, vigente), false);
    const guardado = JSON.parse(vigente.datos.get(CLAVE));
    assert.deepEqual(guardado.items, ITEMS);
    assert.ok(Date.parse(guardado.actualizadoEn) > Date.parse(hace(30)));
  });
});

describe("marca de carrito vencido (CA-26.2)", () => {
  test("se marca, se lee sin borrarse y se olvida con la siguiente acción", () => {
    assert.equal(memoria.carritoVencido(), false);
    memoria.marcarVencido();
    assert.equal(memoria.carritoVencido(), true);
    assert.equal(memoria.carritoVencido(), true);
    memoria.olvidarVencido();
    assert.equal(memoria.carritoVencido(), false);
  });

  test("al cerrar la sesión no queda la marca", () => {
    memoria.marcarVencido();
    memoria.olvidarMemoria();
    assert.equal(memoria.carritoVencido(), false);
  });
});
