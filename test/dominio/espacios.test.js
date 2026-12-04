const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarEspacio,
  resumenEstaciones,
} = require("../../src/dominio/espacios");

// Spec 23, CA-23.10: validarEspacio y resumenEstaciones.

describe("validarEspacio", () => {
  test("recorta el nombre, guarda vacíos como null y soloProfesoresAdmin falso si no viene", () => {
    assert.deepEqual(
      validarEspacio({
        nombre: "  Sala de edición ",
        nombreEn: "  ",
        descripcion: "",
      }),
      {
        datos: {
          nombre: "Sala de edición",
          nombreEn: null,
          descripcion: null,
          descripcionEn: null,
          soloProfesoresAdmin: false,
        },
      },
    );
  });

  test("acepta todos los campos", () => {
    assert.deepEqual(
      validarEspacio({
        nombre: "Estudio de TV",
        nombreEn: "TV Studio",
        descripcion: "Set con tres cámaras",
        descripcionEn: "Three-camera set",
        soloProfesoresAdmin: true,
      }).datos,
      {
        nombre: "Estudio de TV",
        nombreEn: "TV Studio",
        descripcion: "Set con tres cámaras",
        descripcionEn: "Three-camera set",
        soloProfesoresAdmin: true,
      },
    );
  });

  test("sin nombre, o con más de 120 caracteres, da el mensaje del nombre", () => {
    for (const nombre of [undefined, "", "   ", 7, "x".repeat(121)]) {
      assert.deepEqual(validarEspacio({ nombre }).detalles, {
        nombre: "Escribe el nombre del espacio.",
      });
    }
    assert.equal(
      validarEspacio(null).detalles.nombre,
      "Escribe el nombre del espacio.",
    );
  });

  test("nombreEn y descripciones demasiado largos", () => {
    const { detalles } = validarEspacio({
      nombre: "H104",
      nombreEn: "x".repeat(121),
      descripcion: "x".repeat(2001),
      descripcionEn: "x".repeat(2001),
    });
    assert.deepEqual(detalles, {
      nombreEn: "Usa como máximo 120 caracteres.",
      descripcion: "Usa como máximo 2000 caracteres.",
      descripcionEn: "Usa como máximo 2000 caracteres.",
    });
  });

  test("soloProfesoresAdmin que no es booleano", () => {
    for (const v of ["true", 1, null]) {
      assert.deepEqual(
        validarEspacio({ nombre: "H104", soloProfesoresAdmin: v }).detalles,
        {
          soloProfesoresAdmin:
            "Indica si el espacio es solo para profesores y admin.",
        },
      );
    }
  });
});

describe("resumenEstaciones", () => {
  test("cero, una y varias", () => {
    assert.equal(resumenEstaciones(0), "Sin estaciones");
    assert.equal(resumenEstaciones(1), "1 estación");
    assert.equal(resumenEstaciones(3), "3 estaciones");
  });
});
