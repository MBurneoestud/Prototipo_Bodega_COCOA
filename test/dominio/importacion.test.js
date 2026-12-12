const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarCatalogo,
  resumirImportacion,
  mensajeErrores,
  HOJAS,
} = require("../../src/dominio/importacion");
const { hojasEjemplo } = require("../../scripts/catalogo-ejemplo");

// Spec 34 · validar el Excel del catálogo (CA-34.1, CA-2.7.5) y el mensaje final.

// Hojas mínimas y válidas, como las devuelve read-excel-file: [{ sheet, data }].
function hojasValidas() {
  return [
    {
      sheet: "Categorías",
      data: [
        ["slug", "name"],
        ["camaras", "Cámaras"],
      ],
    },
    {
      sheet: "Productos",
      data: [
        [
          "slug",
          "name",
          "description",
          "category_slug",
          "vendor",
          "model_number",
        ],
        ["sony-z90", "Sony PXW-Z90V", null, "camaras", "Sony", "Z90"],
        ["tascam", "Tascam DR-40", "Grabadora", "camaras", null, null],
      ],
    },
    {
      sheet: "Unidades",
      data: [
        ["legacy_id", "product_slug", "serial_number", "notes"],
        [1201, "sony-z90", "S1", null],
        ["1202", "tascam", null, null],
      ],
    },
    {
      sheet: "Ítems por cantidad",
      data: [
        ["legacy_id", "product_slug", "name", "quantity"],
        [631, "tascam", "Pilas", 18],
      ],
    },
    {
      sheet: "Kits",
      data: [
        ["legacy_id", "slug", "name", "description"],
        [7, "kit-sony-1", "KIT Sony #1", null],
      ],
    },
    {
      sheet: "Contenido de kits",
      data: [
        ["kit_legacy_id", "product_slug", "quantity"],
        [7, "sony-z90", 1],
        [7, "tascam", 2],
      ],
    },
  ];
}

const hoja = (hojas, nombre) => hojas.find((h) => h.sheet === nombre);

describe("validarCatalogo", () => {
  test("hojas válidas: sin errores y con los datos para la función", () => {
    const { datos, errores } = validarCatalogo(hojasValidas());
    assert.deepEqual(errores, []);
    assert.deepEqual(datos.categorias, [{ slug: "camaras", name: "Cámaras" }]);
    assert.deepEqual(datos.productos[0], {
      slug: "sony-z90",
      name: "Sony PXW-Z90V",
      description: null,
      category_slug: "camaras",
      vendor: "Sony",
      model_number: "Z90",
    });
    assert.deepEqual(datos.unidades, [
      {
        legacy_id: 1201,
        product_slug: "sony-z90",
        serial_number: "S1",
        notes: null,
      },
      {
        legacy_id: 1202,
        product_slug: "tascam",
        serial_number: null,
        notes: null,
      },
    ]);
    assert.deepEqual(datos.items, [
      { legacy_id: 631, product_slug: "tascam", name: "Pilas", quantity: 18 },
    ]);
    assert.deepEqual(datos.kits, [
      {
        legacy_id: 7,
        slug: "kit-sony-1",
        name: "KIT Sony #1",
        description: null,
      },
    ]);
    assert.deepEqual(datos.contenido, [
      { kit_legacy_id: 7, product_slug: "sony-z90", quantity: 1 },
      { kit_legacy_id: 7, product_slug: "tascam", quantity: 2 },
    ]);
  });

  test("CA-34.1: los cuatro errores a la vez, con su hoja, sus filas y el mensaje", () => {
    const hojas = hojasValidas();
    hoja(hojas, "Productos").data[2][1] = "  "; // fila 3 sin nombre
    hoja(hojas, "Unidades").data.push([1201, "tascam", null, null]); // fila 4 repite 1201
    hoja(hojas, "Contenido de kits").data[1][1] = "sony-fs5"; // fila 2
    hoja(hojas, "Ítems por cantidad").data[1][3] = "dos"; // fila 2
    const { errores } = validarCatalogo(hojas);
    assert.deepEqual(errores, [
      { hoja: "Productos", filas: [3], mensaje: "Falta el nombre." },
      {
        hoja: "Unidades",
        filas: [2, 4],
        mensaje: "El legacy_id 1201 está repetido.",
      },
      {
        hoja: "Ítems por cantidad",
        filas: [2],
        mensaje: "La cantidad debe ser un número entero, por ejemplo 2.",
      },
      {
        hoja: "Contenido de kits",
        filas: [2],
        mensaje: "El producto «sony-fs5» no existe.",
      },
    ]);
    assert.equal(
      mensajeErrores(errores),
      "No se puede importar: 4 filas tienen errores.",
    );
  });

  test("falta una hoja o una columna: solo esos errores", () => {
    const sinKits = hojasValidas().filter((h) => h.sheet !== "Kits");
    assert.deepEqual(validarCatalogo(sinKits).errores, [
      { hoja: "Kits", filas: [], mensaje: "Falta la hoja «Kits»." },
    ]);
    const sinSlug = hojasValidas();
    hoja(sinSlug, "Productos").data[0][0] = "codigo";
    assert.deepEqual(validarCatalogo(sinSlug).errores, [
      {
        hoja: "Productos",
        filas: [],
        mensaje: "Falta la columna «slug» en la hoja «Productos».",
      },
    ]);
  });

  test("sin slug, sin legacy_id y referencias que no están en el archivo", () => {
    const hojas = hojasValidas();
    hoja(hojas, "Categorías").data[1][0] = null;
    hoja(hojas, "Productos").data[1][3] = "grip";
    hoja(hojas, "Unidades").data[2][0] = null;
    hoja(hojas, "Contenido de kits").data[1][0] = 1203;
    const { errores } = validarCatalogo(hojas);
    assert.deepEqual(
      errores.map((e) => [e.hoja, e.filas, e.mensaje]),
      [
        ["Categorías", [2], "Falta el slug."],
        ["Productos", [2], "La categoría «grip» no existe."],
        ["Productos", [3], "La categoría «camaras» no existe."],
        ["Unidades", [3], "Falta el legacy_id."],
        ["Contenido de kits", [2], "El kit 1203 no existe."],
      ],
    );
  });

  test("la cantidad es un entero de 1 en adelante; las filas vacías se saltan", () => {
    for (const malo of [0, -1, 2.5, "dos", null]) {
      const hojas = hojasValidas();
      hoja(hojas, "Contenido de kits").data[1][2] = malo;
      assert.deepEqual(
        validarCatalogo(hojas).errores.map((e) => e.mensaje),
        ["La cantidad debe ser un número entero, por ejemplo 2."],
        String(malo),
      );
    }
    const hojas = hojasValidas();
    hoja(hojas, "Unidades").data.push(
      [null, null, null, null],
      ["", " ", null, null],
    );
    assert.deepEqual(validarCatalogo(hojas).errores, []);
    assert.equal(validarCatalogo(hojas).datos.unidades.length, 2);
  });

  test("un kit sin filas en «Contenido de kits» es un error de la hoja Kits", () => {
    const hojas = hojasValidas();
    hoja(hojas, "Kits").data.push([8, "kit-vacio", "KIT vacío", null]);
    assert.deepEqual(validarCatalogo(hojas).errores, [
      {
        hoja: "Kits",
        filas: [3],
        mensaje: "El kit 8 no tiene contenido en la hoja «Contenido de kits».",
      },
    ]);
    // Con la hoja solo con encabezados, ningún kit tiene contenido.
    const vacia = hojasValidas();
    hoja(vacia, "Contenido de kits").data.splice(1);
    assert.deepEqual(
      validarCatalogo(vacia).errores.map((e) => [e.hoja, e.filas]),
      [["Kits", [2]]],
    );
  });

  test("con una fila, el mensaje va en singular", () => {
    assert.equal(
      mensajeErrores([{ hoja: "Kits", filas: [3], mensaje: "x" }]),
      "No se puede importar: 1 fila tiene errores.",
    );
    // Cuenta las entradas de «Filas con errores», como los wireframes.
    assert.equal(
      mensajeErrores([
        { hoja: "Kits", filas: [3], mensaje: "x" },
        { hoja: "Kits", filas: [3], mensaje: "y" },
        { hoja: "Unidades", filas: [3, 5], mensaje: "z" },
      ]),
      "No se puede importar: 3 filas tienen errores.",
    );
  });

  test("CA-34.1: el archivo de ejemplo (los CSV del demo) no tiene errores", () => {
    const { datos, errores } = validarCatalogo(hojasEjemplo());
    assert.deepEqual(errores, []);
    assert.equal(datos.productos.length, 30);
    assert.equal(datos.unidades.length, 100);
    assert.equal(datos.items.length, 10);
    assert.equal(datos.kits.length, 5);
    assert.equal(datos.contenido.length, 19);
  });

  test("las seis hojas, en orden", () => {
    assert.deepEqual(
      HOJAS.map((h) => h.hoja),
      [
        "Categorías",
        "Productos",
        "Unidades",
        "Ítems por cantidad",
        "Kits",
        "Contenido de kits",
      ],
    );
  });
});

describe("resumirImportacion", () => {
  test("el mensaje de los wireframes", () => {
    assert.equal(
      resumirImportacion({
        resumen: {
          productos: { nuevos: 12, actualizados: 30 },
          unidades: { bajas: 3 },
        },
      }),
      "Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.",
    );
  });

  test("en singular", () => {
    assert.equal(
      resumirImportacion({
        resumen: {
          productos: { nuevos: 1, actualizados: 1 },
          unidades: { bajas: 1 },
        },
      }),
      "Importaste el catálogo: 1 producto nuevo, 1 actualizado y 1 unidad dada de baja. Las reservas no cambiaron.",
    );
  });
});
