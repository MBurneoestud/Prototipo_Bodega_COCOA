const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Catálogo del panel (Spec 21): textos y clases sin React.

let m;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "catalogo",
    "panel.js",
  );
  m = await import(pathToFileURL(archivo).href);
});

describe("catálogo del panel", () => {
  test("«En uso» sale de la reserva retirada, no de la tabla (RN-27)", () => {
    assert.equal(
      m.estadoVisible({ estado: "disponible", enUsoPor: "Elena" }),
      "en uso",
    );
    assert.equal(
      m.estadoVisible({ estado: "disponible", enUsoPor: null }),
      "disponible",
    );
    assert.equal(
      m.estadoVisible({ estado: "mantenimiento", enUsoPor: "Elena" }),
      "mantenimiento",
    );
  });

  test("pares de color de los estados de la unidad", () => {
    assert.equal(
      m.claseEstadoUnidad("disponible"),
      "estado-reserva estado-reserva--aprobada",
    );
    assert.equal(
      m.claseEstadoUnidad("en uso"),
      "estado-reserva estado-reserva--retirada",
    );
    assert.equal(
      m.claseEstadoUnidad("mantenimiento"),
      "estado-reserva estado-reserva--pendiente",
    );
    assert.equal(
      m.claseEstadoUnidad("dañado"),
      "estado-reserva estado-reserva--rechazada",
    );
    assert.equal(
      m.claseEstadoUnidad("extraviado"),
      "estado-reserva estado-reserva--rechazada",
    );
    assert.equal(m.textoEstadoUnidad("en uso"), "En uso");
  });

  test("nivel como etiqueta", () => {
    assert.equal(m.textoNivel(2), "Nivel 2");
    assert.equal(m.textoNivel(null), "Sin nivel");
  });

  test("«En 4 reservas (1 aprobada, 3 pasadas)»", () => {
    assert.equal(
      m.textoReservasUnidad({
        total: 4,
        pendiente: 0,
        aprobada: 1,
        retirada: 0,
        pasadas: 3,
      }),
      "En 4 reservas (1 aprobada, 3 pasadas)",
    );
    assert.equal(
      m.textoReservasUnidad({
        total: 1,
        pendiente: 1,
        aprobada: 0,
        retirada: 0,
        pasadas: 0,
      }),
      "En 1 reserva (1 pendiente)",
    );
    assert.equal(m.textoReservasUnidad({ total: 0 }), "Sin reservas");
  });

  test("historial de la baja", () => {
    assert.equal(
      m.textoHistorial(6),
      "Sus 6 reservas pasadas y su historial se conservan.",
    );
    assert.equal(
      m.textoHistorial(1),
      "Su reserva pasada y su historial se conservan.",
    );
    assert.equal(m.textoHistorial(0), "Su historial se conserva.");
  });

  test("cuerpo de la API desde el formulario", () => {
    const datos = {
      nombre: "Zoom H6",
      nombreEn: "",
      descripcion: "x",
      descripcionEn: "",
      categoria: "5",
      nivel: "",
      unidades: "4",
    };
    assert.deepEqual(m.cuerpoProducto(datos, { crear: true }), {
      nombre: "Zoom H6",
      nombreEn: "",
      descripcion: "x",
      descripcionEn: "",
      categoria: 5,
      nivel: null,
      unidades: 4,
    });
    const editar = m.cuerpoProducto(
      { ...datos, nivel: "2", unidades: "abc" },
      { crear: false },
    );
    assert.equal(editar.nivel, 2);
    assert.equal("unidades" in editar, false);
    assert.equal(
      m.cuerpoProducto({ ...datos, unidades: "abc" }, { crear: true }).unidades,
      "abc",
    );
  });
});
