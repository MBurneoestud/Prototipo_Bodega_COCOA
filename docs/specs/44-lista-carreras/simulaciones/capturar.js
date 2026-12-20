// Capturas de la Spec 44 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto:
//   node docs/specs/44-lista-carreras/simulaciones/capturar.js
const { execFileSync } = require("node:child_process");

const OUT = "docs/specs/44-lista-carreras/capturas";
const BASE = "docs/specs/34-importar-catalogo/simulaciones/base-admin.json";
const CUENTAS = "docs/specs/28-carrera-nivel/simulaciones/cuentas.json";

// [nombre, ancho, carrera elegida (la más larga), inglés]
const casos = [
  ["carrera-larga-movil", 390, "Diseño Gráfico: Diseño Comunicacional"],
  ["carrera-larga-360", 360, "Diseño Gráfico: Diseño Comunicacional"],
  ["en-carrera-larga-movil", 390, "Graphic Design: Communication Design", true],
];

for (const [nombre, ancho, carrera, ingles] of casos) {
  execFileSync(
    "node",
    [
      "scripts/captura.js",
      "--salida",
      `${OUT}/${nombre}.png`,
      "--ancho",
      String(ancho),
      "--rol",
      "admin",
      "--simular",
      BASE,
      "--simular",
      CUENTAS,
      ...(ingles ? ["--local", "cocoa.idioma=en"] : []),
      "--url",
      "http://localhost:5173/admin/cuentas",
      "--rellenar",
      `${ingles ? "Major" : "Carrera"}=${carrera}`,
    ],
    { stdio: "inherit" },
  );
}
