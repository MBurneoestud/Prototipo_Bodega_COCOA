// Capturas de la Spec 36 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto, después de generar.js:
//   node docs/specs/36-score/simulaciones/capturar.js [nombre]
const { execFileSync } = require("node:child_process");

const ID = "11111111-1111-4111-8111-111111111111";
const SIM = "docs/specs/36-score/simulaciones";
const BASE = "docs/specs/35-incidencias/simulaciones/base-admin.json";
const OUT = "docs/specs/36-score/capturas";
const URL_PERFIL = `http://localhost:5173/admin/cuentas/${ID}`;
const URL_SOLICITUDES = "http://localhost:5173/admin/solicitudes";

const casos = [
  ["perfil-movil", 390, URL_PERFIL, "perfil"],
  ["perfil-escritorio", 1280, URL_PERFIL, "perfil"],
  ["perfil-sin-incidencias-movil", 390, URL_PERFIL, "sin-incidencias"],
  ["solicitudes-movil", 390, URL_SOLICITUDES, "solicitudes"],
  ["solicitudes-escritorio", 1280, URL_SOLICITUDES, "solicitudes"],
  ["en-perfil-movil", 390, URL_PERFIL, "perfil", true],
  ["en-solicitudes-movil", 390, URL_SOLICITUDES, "solicitudes", true],
];

const solo = process.argv[2];
for (const [nombre, ancho, url, sim, ingles] of casos) {
  if (solo && nombre !== solo) continue;
  const args = [
    "scripts/captura.js",
    "--salida",
    `${OUT}/${nombre}.png`,
    "--ancho",
    String(ancho),
    "--rol",
    "admin",
    "--reloj",
    "2026-12-10T09:30:00-05:00",
    "--simular",
    BASE,
    "--simular",
    `${SIM}/${sim}.json`,
    ...(ingles ? ["--local", "cocoa.idioma=en"] : []),
    "--url",
    url,
  ];
  try {
    execFileSync("node", args, { stdio: "inherit" });
  } catch {
    console.error(`FALLÓ: ${nombre}`);
  }
}
