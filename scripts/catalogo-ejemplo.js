// Archivo de ejemplo de la importación del catálogo (Spec 34): las seis hojas
// del formato provisional, armadas con los CSV del catálogo demo (solo lectura).
//
// Uso: node scripts/catalogo-ejemplo.js [salida.xlsx]
//   Por defecto escribe docs/specs/34-importar-catalogo/catalogo-ejemplo.xlsx.
// `hojasEjemplo()` devuelve las mismas hojas que leería read-excel-file, para
// los tests.
const fs = require("node:fs");
const path = require("node:path");

const CSV = path.join(__dirname, "..", "catalogo_demo_estudiantes", "csv");

// CSV con comillas, comas y saltos de línea dentro de los campos (RFC 4180).
function leerCsv(nombre) {
  const texto = fs
    .readFileSync(path.join(CSV, `${nombre}.csv`), "utf8")
    .replace(/^﻿/, "");
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto[i];
    if (comillas) {
      if (ch === '"' && texto[i + 1] === '"') {
        campo += '"';
        i += 1;
      } else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === ",") {
      fila.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i += 1;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += ch;
  }
  if (campo !== "" || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  const [encabezados, ...resto] = filas.filter((f) => f.some((c) => c !== ""));
  return resto.map((f) =>
    Object.fromEntries(encabezados.map((c, i) => [c, f[i] ?? ""])),
  );
}

const vacio = (v) => (v === "" || v === undefined ? null : v);
const entero = (v) => (vacio(v) === null ? null : Number(v));

function hojasEjemplo() {
  const categorias = leerCsv("categories");
  const productos = leerCsv("products");
  const kits = leerCsv("kits");
  const slugCategoria = new Map(categorias.map((c) => [c.id, c.slug]));
  const slugProducto = new Map(productos.map((p) => [p.id, p.slug]));
  const legacyKit = new Map(kits.map((k) => [k.id, entero(k.legacy_id)]));
  return [
    {
      sheet: "Categorías",
      data: [["slug", "name"], ...categorias.map((c) => [c.slug, c.name])],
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
        ...productos.map((p) => [
          p.slug,
          p.name,
          vacio(p.description),
          slugCategoria.get(p.category_id) ?? null,
          vacio(p.vendor),
          vacio(p.model_number),
        ]),
      ],
    },
    {
      sheet: "Unidades",
      data: [
        ["legacy_id", "product_slug", "serial_number", "notes"],
        ...leerCsv("assets").map((a) => [
          entero(a.legacy_id),
          slugProducto.get(a.product_id),
          vacio(a.serial_number),
          vacio(a.notes),
        ]),
      ],
    },
    {
      sheet: "Ítems por cantidad",
      data: [
        ["legacy_id", "product_slug", "name", "quantity"],
        ...leerCsv("stock_items").map((s) => [
          entero(s.legacy_id),
          slugProducto.get(s.product_id),
          s.name,
          entero(s.quantity),
        ]),
      ],
    },
    {
      sheet: "Kits",
      data: [
        ["legacy_id", "slug", "name", "description"],
        ...kits.map((k) => [
          entero(k.legacy_id),
          k.slug,
          k.name,
          vacio(k.description),
        ]),
      ],
    },
    {
      sheet: "Contenido de kits",
      data: [
        ["kit_legacy_id", "product_slug", "quantity"],
        ...leerCsv("kit_items").map((ki) => [
          legacyKit.get(ki.kit_id),
          slugProducto.get(ki.product_id),
          entero(ki.quantity),
        ]),
      ],
    },
  ];
}

// Las hojas como .xlsx (Buffer), con write-excel-file (dependencia de desarrollo).
async function escribirXlsx(hojas) {
  const escribir = require("write-excel-file/node").default;
  const celda = (v) => (v === null || v === undefined ? null : { value: v });
  return escribir(
    hojas.map((h) => ({
      sheet: h.sheet,
      data: h.data.map((f) => f.map(celda)),
    })),
  ).toBuffer();
}

// --datos: escribe en la salida estándar el JSON que la API manda a
// importar_catalogo con el archivo de ejemplo (para la verificación de CA-34.8).
if (require.main === module && process.argv[2] === "--datos") {
  const leer = require("read-excel-file/node").default;
  const { validarCatalogo } = require("../src/dominio/importacion.js");
  const xlsx = path.join(
    __dirname,
    "..",
    "docs",
    "specs",
    "34-importar-catalogo",
    "catalogo-ejemplo.xlsx",
  );
  leer(fs.readFileSync(xlsx)).then((hojas) => {
    const { datos, errores } = validarCatalogo(hojas);
    if (errores.length > 0) throw new Error(JSON.stringify(errores));
    process.stdout.write(JSON.stringify(datos));
  });
} else if (require.main === module) {
  const salida =
    process.argv[2] ??
    path.join(
      __dirname,
      "..",
      "docs",
      "specs",
      "34-importar-catalogo",
      "catalogo-ejemplo.xlsx",
    );
  escribirXlsx(hojasEjemplo()).then((buffer) => {
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, buffer);
    console.log(`Archivo de ejemplo en ${salida} (${buffer.length} bytes)`);
  });
}

module.exports = { hojasEjemplo, escribirXlsx };
