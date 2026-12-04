const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarProducto,
  validarUnidad,
  resumenUnidades,
} = require("../../src/dominio/productos");

// Spec 21, CA-21.10: validación de producto y unidad, y resumen de la lista.

const MSG = {
  nombre: "Escribe el nombre del producto.",
  descripcion: "Escribe una descripción.",
  categoria: "Elige una categoría.",
  nivel: "Elige un nivel de 1 a 3 o «Sin nivel».",
  unidades: "Indica entre 1 y 50 unidades.",
  estado: "Elige un estado: Disponible, Mantenimiento, Dañado o Extraviado.",
};

const valido = {
  nombre: "  Zoom H6 ",
  nombreEn: "",
  descripcion: " Grabadora de seis canales. ",
  descripcionEn: "   ",
  categoria: 5,
  nivel: 2,
  unidades: 4,
};

describe("validarProducto", () => {
  test("recorta los textos y guarda los opcionales vacíos como null (S50)", () => {
    const { datos, detalles } = validarProducto(valido, { crear: true });
    assert.equal(detalles, undefined);
    assert.deepEqual(datos, {
      nombre: "Zoom H6",
      nombreEn: null,
      descripcion: "Grabadora de seis canales.",
      descripcionEn: null,
      categoria: 5,
      nivel: 2,
      unidades: 4,
    });
  });

  test("sin nombre, nivel 4 y 0 unidades da los tres mensajes (CA-21.2)", () => {
    const r = validarProducto(
      { ...valido, nombre: "  ", nivel: 4, unidades: 0 },
      { crear: true },
    );
    assert.equal(r.datos, undefined);
    assert.deepEqual(r.detalles, {
      nombre: MSG.nombre,
      nivel: MSG.nivel,
      unidades: MSG.unidades,
    });
  });

  test("descripción y categoría obligatorias", () => {
    const r = validarProducto({ nombre: "X", nivel: null }, {});
    assert.deepEqual(r.detalles, {
      descripcion: MSG.descripcion,
      categoria: MSG.categoria,
    });
  });

  test("nivel null o ausente es «Sin nivel»; 1 a 3 enteros", () => {
    for (const nivel of [null, undefined]) {
      assert.equal(validarProducto({ ...valido, nivel }, {}).datos.nivel, null);
    }
    for (const nivel of [0, 1.5, "2", -1]) {
      assert.equal(
        validarProducto({ ...valido, nivel }, {}).detalles.nivel,
        MSG.nivel,
      );
    }
  });

  test("las unidades solo se piden al crear, de 1 a 50", () => {
    const { datos } = validarProducto({ ...valido, unidades: 0 }, {});
    assert.equal("unidades" in datos, false);
    for (const unidades of [51, 2.5, "4", undefined]) {
      assert.equal(
        validarProducto({ ...valido, unidades }, { crear: true }).detalles
          .unidades,
        MSG.unidades,
      );
    }
    assert.equal(
      validarProducto({ ...valido, unidades: 50 }, { crear: true }).datos
        .unidades,
      50,
    );
  });

  test("largos máximos: nombre 120, descripción 2000", () => {
    const r = validarProducto(
      {
        ...valido,
        nombre: "a".repeat(121),
        nombreEn: "b".repeat(121),
        descripcion: "c".repeat(2001),
        descripcionEn: "d".repeat(2001),
      },
      {},
    );
    assert.deepEqual(Object.keys(r.detalles).sort(), [
      "descripcion",
      "descripcionEn",
      "nombre",
      "nombreEn",
    ]);
    assert.equal(r.detalles.nombre, MSG.nombre);
    assert.equal(r.detalles.descripcion, MSG.descripcion);
  });

  test("un cuerpo que no es objeto no rompe", () => {
    assert.ok(validarProducto(null, { crear: true }).detalles.nombre);
  });
});

describe("validarUnidad", () => {
  test("serie opcional, recortada, vacía → null", () => {
    assert.deepEqual(validarUnidad({ serie: " 18A0021 ", estado: "dañado" }), {
      datos: { serie: "18A0021", estado: "dañado" },
    });
    assert.deepEqual(validarUnidad({ serie: "  ", estado: "disponible" }), {
      datos: { serie: null, estado: "disponible" },
    });
    assert.equal(
      validarUnidad({ serie: "x".repeat(61), estado: "disponible" }).detalles
        .serie,
      "Usa como máximo 60 caracteres.",
    );
  });

  test("solo los cuatro estados que pone el admin (RN-27)", () => {
    for (const estado of [
      "disponible",
      "mantenimiento",
      "dañado",
      "extraviado",
    ]) {
      assert.equal(validarUnidad({ estado }).datos.estado, estado);
    }
    for (const estado of ["en uso", "baja", "", undefined, "Disponible"]) {
      assert.deepEqual(validarUnidad({ estado }).detalles, {
        estado: MSG.estado,
      });
    }
  });
});

describe("resumenUnidades", () => {
  const u = (...estados) => estados.map((estado) => ({ estado }));

  test("textos de la lista", () => {
    assert.equal(
      resumenUnidades(u("disponible", "mantenimiento", "disponible")),
      "3 unidades · 1 en mantenimiento",
    );
    assert.equal(
      resumenUnidades(u(...Array(8).fill("disponible"), "dañado")),
      "9 unidades · 1 dañada",
    );
    assert.equal(resumenUnidades(u("disponible")), "1 unidad");
  });

  test("las bajas no cuentan y los estados van en orden", () => {
    assert.equal(
      resumenUnidades(
        u("extraviado", "dañado", "baja", "mantenimiento", "dañado", "baja"),
      ),
      "4 unidades · 1 en mantenimiento · 2 dañadas · 1 extraviada",
    );
    assert.equal(resumenUnidades(u("baja")), "Sin unidades");
    assert.equal(resumenUnidades([]), "Sin unidades");
  });
});
