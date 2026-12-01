const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Carrito de la reserva (Spec 09, CA-09.8) y su guardado en el teléfono (CA-3.3.5).

const raiz = path.join(__dirname, "..", "..", "client", "src");
let c;
let almacen;
before(async () => {
  c = await import(
    pathToFileURL(path.join(raiz, "reserva", "carrito.js")).href
  );
  almacen = await import(
    pathToFileURL(path.join(raiz, "reserva", "almacen.js")).href
  );
});

const OCULUS_1 = {
  tipo: "unidad",
  id: 181,
  nombre: "Oculus quest",
  etiqueta: "#1",
};
const OCULUS_2 = {
  tipo: "unidad",
  id: 182,
  nombre: "Oculus quest",
  etiqueta: "#2",
};
const AVENGER = (cantidad) => ({
  tipo: "cantidad",
  id: 5,
  nombre: "Avenger Steel Baby Stand",
  cantidad,
});
const KIT = { tipo: "kit", id: 4, nombre: "KIT Sony PXW-Z90V #1" };
const PODCAST = { tipo: "espacio", id: 2, nombre: "Estudio Podcast" };

describe("carrito.js (CA-09.8)", () => {
  test("#1, #2, 3 Avenger y otra vez la #2: tres líneas y 5 ítems; sin la #1, 4", () => {
    let items = [];
    items = c.agregarItem(items, OCULUS_1);
    items = c.agregarItem(items, OCULUS_2);
    items = c.agregarItem(items, AVENGER(3));
    items = c.agregarItem(items, OCULUS_2);
    assert.equal(items.length, 3);
    assert.equal(items.filter((i) => i.id === 182).length, 1);
    assert.deepEqual(c.resumenCarrito(items), { lineas: 3, piezas: 5 });

    items = c.quitarItem(items, c.claveItem(OCULUS_1));
    assert.deepEqual(c.resumenCarrito(items), { lineas: 2, piezas: 4 });
  });

  test("las etiquetas son las de DESIGN.md", () => {
    assert.equal(c.etiqueta(OCULUS_2), "Oculus quest #2");
    assert.equal(c.etiqueta(AVENGER(3)), "3 × Avenger Steel Baby Stand");
    assert.equal(c.etiqueta(KIT), "KIT Sony PXW-Z90V #1");
    assert.equal(c.etiqueta(PODCAST), "Estudio Podcast");
  });

  test("el mismo producto por cantidad suma a su línea, hasta el máximo", () => {
    let items = c.agregarItem([], AVENGER(3), { maximo: 13 });
    items = c.agregarItem(items, AVENGER(4), { maximo: 13 });
    assert.deepEqual(items, [{ ...AVENGER(7) }]);
    items = c.agregarItem(items, AVENGER(10), { maximo: 13 });
    assert.equal(items[0].cantidad, 13);
  });

  test("kits y espacios van una sola vez y cuentan 1", () => {
    let items = c.agregarItem([], KIT);
    items = c.agregarItem(items, KIT);
    items = c.agregarItem(items, PODCAST);
    assert.deepEqual(c.resumenCarrito(items), { lineas: 2, piezas: 2 });
    assert.equal(c.estaEnCarrito(items, "kit", 4), true);
    assert.equal(c.estaEnCarrito(items, "kit", 5), false);
  });

  test("no modifica la lista que recibe", () => {
    const items = Object.freeze([Object.freeze({ ...OCULUS_1 })]);
    assert.doesNotThrow(() => c.agregarItem(items, OCULUS_2));
    assert.doesNotThrow(() => c.quitarItem(items, "unidad-181"));
  });

  test("solo guarda lo que la API necesita para enviar", () => {
    assert.deepEqual(c.itemsParaEnviar([OCULUS_2, AVENGER(3), KIT]), [
      { tipo: "unidad", id: 182 },
      { tipo: "cantidad", id: 5, cantidad: 3 },
      { tipo: "kit", id: 4 },
    ]);
  });
});

describe("almacen: el carrito sigue al recargar (CA-3.3.5)", () => {
  const memoria = () => {
    const datos = new Map();
    return {
      getItem: (k) => (datos.has(k) ? datos.get(k) : null),
      setItem: (k, v) => datos.set(k, String(v)),
      removeItem: (k) => datos.delete(k),
      datos,
    };
  };

  test("guarda y vuelve a leer el carrito, junto al rango", () => {
    const m = memoria();
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    almacen.guardarCarrito([OCULUS_2, AVENGER(3)], m);
    // «Recargar»: se vuelve a leer del mismo almacén.
    assert.deepEqual(almacen.leerCarrito(m), [OCULUS_2, AVENGER(3)]);
    assert.deepEqual(almacen.leerRango(m), { inicio: "a", fin: "b" });
    assert.ok(JSON.parse(m.datos.get("cocoa.reserva")).actualizadoEn);
  });

  test("cambiar el rango no borra el carrito (recorte del 2 dic)", () => {
    const m = memoria();
    almacen.guardarCarrito([KIT], m);
    almacen.guardarRango({ inicio: "c", fin: "d" }, m);
    assert.deepEqual(almacen.leerCarrito(m), [KIT]);
  });

  test("vaciar deja el carrito vacío y conserva el rango", () => {
    const m = memoria();
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    almacen.guardarCarrito([KIT], m);
    almacen.vaciarCarrito(m);
    assert.deepEqual(almacen.leerCarrito(m), []);
    assert.deepEqual(almacen.leerRango(m), { inicio: "a", fin: "b" });
  });

  test("sin carrito, o con algo que no es una lista de ítems, da []", () => {
    const m = memoria();
    assert.deepEqual(almacen.leerCarrito(m), []);
    m.setItem("cocoa.reserva", JSON.stringify({ items: "x" }));
    assert.deepEqual(almacen.leerCarrito(m), []);
    m.setItem(
      "cocoa.reserva",
      JSON.stringify({ items: [{ tipo: "nada" }, KIT] }),
    );
    assert.deepEqual(almacen.leerCarrito(m), [KIT]);
    assert.deepEqual(almacen.leerCarrito(undefined), []);
  });
});
