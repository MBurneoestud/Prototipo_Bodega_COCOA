// Capturas de la Spec 35 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto, después de generar.js:
//   node docs/specs/35-incidencias/simulaciones/capturar.js [nombre]
const { execFileSync } = require("node:child_process");

const ID = "11111111-1111-4111-8111-111111111111";
const SIM = "docs/specs/35-incidencias/simulaciones";
const OUT = "docs/specs/35-incidencias/capturas";
const URL_PERFIL = `http://localhost:5173/admin/cuentas/${ID}`;
const URL_FORM = `${URL_PERFIL}/incidencia`;

const rellenarForm = (reserva, nota) => [
  "--clic",
  "Daño",
  "--rellenar",
  `Reserva (opcional)=${reserva}`,
  "--rellenar",
  `Nota=${nota}`,
];
const rellenarEn = (reserva, nota) => [
  "--clic",
  "Damage",
  "--rellenar",
  `Booking (optional)=${reserva}`,
  "--rellenar",
  `Note=${nota}`,
];
const NOTA = "Devolvió la Tascam DR-05 #1 sin la tapa de las pilas.";
const RESERVA = "vie 4 dic · 14:00 – 17:00";

const casos = [
  ["perfil-movil", 390, URL_PERFIL, ["perfil"], []],
  ["perfil-escritorio", 1280, URL_PERFIL, ["perfil"], []],
  ["sin-incidencias-movil", 390, URL_PERFIL, ["sin-incidencias"], []],
  ["registrar-movil", 390, URL_FORM, ["perfil"], rellenarForm(RESERVA, NOTA)],
  [
    "registrar-escritorio",
    1280,
    URL_FORM,
    ["perfil"],
    rellenarForm(RESERVA, NOTA),
  ],
  [
    "error-movil",
    390,
    URL_FORM,
    ["error"],
    ["--clic", "Registrar incidencia", "--esperar", "500"],
  ],
  [
    "registrada-movil",
    390,
    URL_FORM,
    ["registrada"],
    [
      ...rellenarForm(RESERVA, NOTA),
      "--clic",
      "Registrar incidencia",
      "--esperar",
      "1200",
    ],
  ],
  ["otra-movil", 390, URL_FORM, ["perfil"], ["--clic", "Otra"]],
  ["en-perfil-movil", 390, URL_PERFIL, ["perfil"], [], true],
  [
    "en-registrar-movil",
    390,
    URL_FORM,
    ["perfil"],
    rellenarEn(
      "Fri Dec 4 · 14:00 – 17:00",
      "Returned the Tascam DR-05 #1 without the battery cover.",
    ),
    true,
  ],
  [
    "en-error-movil",
    390,
    URL_FORM,
    ["error"],
    ["--clic", "Log incident", "--esperar", "500"],
    true,
  ],
];

const solo = process.argv[2];
for (const [nombre, ancho, url, sims, pasos, ingles] of casos) {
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
    `${SIM}/base-admin.json`,
    ...sims.flatMap((s) => ["--simular", `${SIM}/${s}.json`]),
    ...(ingles ? ["--local", "cocoa.idioma=en"] : []),
    "--url",
    url,
    ...pasos,
  ];
  try {
    execFileSync("node", args, { stdio: "inherit" });
  } catch {
    console.error(`FALLÓ: ${nombre}`);
  }
}
