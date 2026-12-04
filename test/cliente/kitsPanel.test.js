const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 22: componentes del formulario de kit, sin llamar a la API hasta guardar.

let k;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "catalogo",
    "kits.js",
  );
  k = await import(pathToFileURL(archivo).href);
});

const camara = { id: 24, nombre: "Sony PXW-Z90V", categoria: "Cámaras" };
const tripode = {
  id: 28,
  nombre: "Trípode Manfrotto MVH500A",
  categoria: "Trípodes",
};
const lente = { id: 30, nombre: "Sony VPLL - Converter", categoria: "Óptica" };
const linea = (p, cantidad = 1) => ({
  productoId: p.id,
  producto: p.nombre,
  categoria: p.categoria,
  cantidad,
});

describe("agregar", () => {
  test("agrega con cantidad 1, o le sube la cantidad si ya está", () => {
    let e = k.estadoInicial([]);
    e = k.agregar(e, camara);
    e = k.agregar(e, tripode);
    e = k.agregar(e, camara);
    assert.deepEqual(e.componentes, [linea(camara, 2), linea(tripode)]);
  });

  test("no pasa de 50", () => {
    const e = k.agregar(k.estadoInicial([linea(camara, 50)]), camara);
    assert.equal(e.componentes[0].cantidad, 50);
  });
});

describe("cambiar cantidad", () => {
  test("− y + entre 1 y 50", () => {
    let e = k.estadoInicial([linea(camara, 1)]);
    e = k.cambiarCantidad(e, 24, -1);
    assert.equal(e.componentes[0].cantidad, 1);
    e = k.cambiarCantidad(e, 24, +1);
    assert.equal(e.componentes[0].cantidad, 2);
    e = k.cambiarCantidad(k.estadoInicial([linea(camara, 50)]), 24, +1);
    assert.equal(e.componentes[0].cantidad, 50);
  });
});

describe("quitar y deshacer", () => {
  test("al editar, quitar deja la línea «Quitaste…» y deshacer lo devuelve", () => {
    let e = k.estadoInicial([linea(camara), linea(tripode), linea(lente)]);
    e = k.quitar(e, 30);
    assert.deepEqual(
      e.componentes.map((c) => c.productoId),
      [24, 28],
    );
    assert.deepEqual(e.quitados, [linea(lente)]);
    e = k.deshacer(e, 30);
    assert.deepEqual(
      e.componentes.map((c) => c.productoId),
      [24, 28, 30],
    );
    assert.deepEqual(e.quitados, []);
  });

  test("en un kit nuevo, o con un producto agregado ahora, no queda la línea", () => {
    let e = k.agregar(k.estadoInicial([]), camara);
    e = k.quitar(e, 24);
    assert.deepEqual(e, { componentes: [], quitados: [], originales: [] });

    e = k.agregar(k.estadoInicial([linea(camara)]), lente);
    e = k.quitar(e, 30);
    assert.deepEqual(e.quitados, []);
  });

  test("volver a agregar un producto quitado lo saca de la línea gris", () => {
    let e = k.quitar(k.estadoInicial([linea(camara), linea(lente)]), 30);
    e = k.agregar(e, lente);
    assert.deepEqual(e.quitados, []);
    assert.equal(e.componentes.at(-1).cantidad, 1);
  });
});

test("cuerpoKit arma el cuerpo de la API", () => {
  const e = k.estadoInicial([linea(camara, 2)]);
  assert.deepEqual(
    k.cuerpoKit({ nombre: "KIT", descripcion: "", descripcionEn: "x" }, e),
    {
      nombre: "KIT",
      descripcion: "",
      descripcionEn: "x",
      componentes: [{ productoId: 24, cantidad: 2 }],
    },
  );
});

test("textoContenido: «1 × Sony PXW-Z90V, 1 × Trípode Manfrotto MVH500A»", () => {
  assert.equal(
    k.textoContenido([linea(camara), linea(tripode)]),
    "1 × Sony PXW-Z90V, 1 × Trípode Manfrotto MVH500A",
  );
});

test("textoResumenKit y textoPiezas", () => {
  assert.equal(
    k.textoResumenKit([linea(camara), linea(tripode)]),
    "2 productos · 2 piezas",
  );
  assert.equal(k.textoResumenKit([linea(camara)]), "1 producto · 1 pieza");
  assert.equal(k.textoPiezas(10), "10 piezas");
});
