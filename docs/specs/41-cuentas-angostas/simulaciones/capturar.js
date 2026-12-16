// Capturas de la Spec 41 con --simular (las cuentas de la Spec 29), con el
// cliente en http://localhost:5173. Se corre desde la raíz del proyecto:
//   node docs/specs/41-cuentas-angostas/simulaciones/capturar.js [nombre] [carpeta]
// Las de 320 px van con --sin-desplazamiento: si la página se desplaza de lado,
// la captura falla y no se guarda (CA-41.1, CA-41.3).
const { execFileSync } = require("node:child_process");

const SIM = "docs/specs/29-reserva-admin/simulaciones";
const OUT = process.argv[3] ?? "docs/specs/41-cuentas-angostas/capturas";
const URL_CUENTAS = "http://localhost:5173/admin/cuentas";

const casos = [
  ["cuentas-320-movil", 320, false],
  ["en-cuentas-320-movil", 320, true],
  ["cuentas-390-movil", 390, false],
  ["cuentas-escritorio", 1280, false],
];

const solo = process.argv[2];
let fallas = 0;
for (const [nombre, ancho, ingles] of casos) {
  if (solo && solo !== "todas" && nombre !== solo) continue;
  const args = [
    "scripts/captura.js",
    "--salida",
    `${OUT}/${nombre}.png`,
    "--ancho",
    String(ancho),
    ...(ancho === 320 ? ["--sin-desplazamiento"] : []),
    "--rol",
    "admin",
    "--reloj",
    "2026-12-10T09:30:00-05:00",
    "--simular",
    `${SIM}/base-admin.json`,
    "--simular",
    `${SIM}/cuentas.json`,
    ...(ingles ? ["--local", "cocoa.idioma=en"] : []),
    "--url",
    URL_CUENTAS,
  ];
  try {
    execFileSync("node", args, { stdio: "inherit" });
  } catch {
    fallas += 1;
    console.error(`FALLÓ: ${nombre}`);
  }
}
process.exitCode = fallas > 0 ? 1 : 0;
