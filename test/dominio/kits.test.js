const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { validarKit, resumenKit } = require("../../src/dominio/kits");

// Spec 22, CA-22.8: validación del kit y resumen de su contenido.

const MSG = {
  nombre: "Escribe el nombre del kit.",
  componentes: "Agrega al menos un componente.",
  cantidad: "Cada componente lleva entre 1 y 50 piezas.",
};

describe("validarKit", () => {
  test("recorta el nombre, deja en null las descripciones vacías y suma repetidos", () => {
    const r = validarKit({
      nombre: "  KIT Sony PXW-Z90V #3 ",
      descripcion: "  ",
      descripcionEn: " Camera and tripod. ",
      componentes: [
        { productoId: 24, cantidad: 1 },
        { productoId: 28, cantidad: 1 },
        { productoId: 24, cantidad: 2 },
      ],
    });
    assert.deepEqual(r, {
      datos: {
        nombre: "KIT Sony PXW-Z90V #3",
        descripcion: null,
        descripcionEn: "Camera and tripod.",
        componentes: [
          { productoId: 24, cantidad: 3 },
          { productoId: 28, cantidad: 1 },
        ],
      },
    });
  });

  test("sin nombre ni componentes: los dos mensajes y el resumen", () => {
    assert.deepEqual(validarKit({ nombre: " ", componentes: [] }), {
      error: "Falta el nombre y al menos un componente. El kit no se creó.",
      detalles: { nombre: MSG.nombre, componentes: MSG.componentes },
    });
  });

  test("solo sin nombre", () => {
    const r = validarKit({ componentes: [{ productoId: 1, cantidad: 1 }] });
    assert.equal(r.error, "Falta el nombre.");
    assert.deepEqual(r.detalles, { nombre: MSG.nombre });
  });

  test("solo sin componentes, o componentes que no son lista", () => {
    for (const componentes of [[], undefined, "24", {}]) {
      const r = validarKit({ nombre: "KIT", componentes });
      assert.equal(r.error, "Falta al menos un componente.");
      assert.deepEqual(r.detalles, { componentes: MSG.componentes });
    }
  });

  test("nombre de más de 120 caracteres", () => {
    const r = validarKit({
      nombre: "x".repeat(121),
      componentes: [{ productoId: 1, cantidad: 1 }],
    });
    assert.equal(r.error, "Falta el nombre.");
  });

  test("cantidad fuera de 1 a 50 o producto no entero", () => {
    for (const c of [
      { productoId: 24, cantidad: 0 },
      { productoId: 24, cantidad: 51 },
      { productoId: 24, cantidad: 1.5 },
      { productoId: "24", cantidad: 1 },
      { productoId: 0, cantidad: 1 },
      null,
    ]) {
      const r = validarKit({ nombre: "KIT", componentes: [c] });
      assert.deepEqual(r, {
        error: "Revisa los campos marcados.",
        detalles: { componentes: MSG.cantidad },
      });
    }
  });

  test("la suma de un repetido no pasa de 50", () => {
    const r = validarKit({
      nombre: "KIT",
      componentes: [
        { productoId: 24, cantidad: 30 },
        { productoId: 24, cantidad: 30 },
      ],
    });
    assert.deepEqual(r.detalles, { componentes: MSG.cantidad });
  });

  test("descripción de más de 2000 caracteres", () => {
    const r = validarKit({
      nombre: "KIT",
      descripcion: "x".repeat(2001),
      componentes: [{ productoId: 1, cantidad: 1 }],
    });
    assert.equal(r.error, "Revisa los campos marcados.");
    assert.ok(r.detalles.descripcion);
  });

  test("un cuerpo que no es objeto", () => {
    assert.equal(
      validarKit(null).error,
      "Falta el nombre y al menos un componente. El kit no se creó.",
    );
  });
});

describe("resumenKit", () => {
  const linea = (id, quantity) => ({
    product_id: id,
    product: `P${id}`,
    quantity,
  });

  test("2 productos · 2 piezas", () => {
    assert.equal(
      resumenKit([linea(24, 1), linea(28, 1)]),
      "2 productos · 2 piezas",
    );
  });

  test("1 producto · 1 pieza", () => {
    assert.equal(resumenKit([linea(24, 1)]), "1 producto · 1 pieza");
  });

  test("las líneas del mismo producto se suman: 3 productos · 12 piezas", () => {
    assert.equal(
      resumenKit([
        linea(1, 1),
        linea(1, 1),
        linea(1, 1),
        linea(2, 4),
        linea(3, 5),
      ]),
      "3 productos · 12 piezas",
    );
  });
});
