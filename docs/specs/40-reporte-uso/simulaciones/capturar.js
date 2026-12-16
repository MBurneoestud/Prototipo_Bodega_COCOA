// Capturas de la Spec 40 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto:
//   node docs/specs/40-reporte-uso/simulaciones/capturar.js [nombre]
// Escribe las simulaciones en esta carpeta y saca las capturas en ../capturas.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const SIM = "docs/specs/40-reporte-uso/simulaciones";
const OUT = "docs/specs/40-reporte-uso/capturas";
const BASE = "docs/specs/34-importar-catalogo/simulaciones/base-admin.json";
const URL_REPORTE = "http://localhost:5173/admin/catalogo/reporte";
const URL_CATALOGO = "http://localhost:5173/admin/catalogo";
const REPORTE = "**/api/admin/reporte?**";

const p = (nombre, categoria, reservas, extra = {}) => ({
  tipo: "producto",
  nombre,
  nombreEn: null,
  categoria,
  categoriaEn: null,
  reservas,
  ...extra,
});
// Los del wireframe, y otros con 0 que no se ven en pantalla.
const ITEMS = [
  p("Sony PXW-Z90V", "Cámaras", 14, { categoriaEn: "Cameras" }),
  p("Trípode Manfrotto MVH500A", "Trípodes", 12, { categoriaEn: "Tripods" }),
  p("Sony Lavalier UWP-D11", "Microfonía y Accesorios", 11),
  p("Grabadora portátil Tascam DR-05", "Grabadoras y Mezcladoras", 9),
  { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1", categoria: null, reservas: 8 },
  {
    tipo: "espacio",
    nombre: "Estudio Podcast",
    nombreEn: "Podcast Studio",
    categoria: null,
    reservas: 7,
  },
  p("Oculus quest", "Interactividad", 6),
  p("Avenger Steel Baby Stand", "Grip", 5),
  p("Insta360 X3 360° Camera", "Cámaras", 5, { categoriaEn: "Cameras" }),
  p("Tascam DR-40", "Grabadoras y Mezcladoras", 4),
  p("Zoom H6", "Grabadoras y Mezcladoras", 3),
  p("Aputure 300D", "Luces", 0),
].map((f, i) => ({ puesto: i + 1, id: i + 1, ...f }));

const reporte = (desde, hasta, items) => ({
  url: REPORTE,
  metodo: "GET",
  status: 200,
  cuerpo: { desde, hasta, items },
});
const alAbrir = reporte("2026-06-10", "2026-12-10", ITEMS);
const simulaciones = {
  reporte: [alAbrir],
  // Al abrir salen dos peticiones (StrictMode en desarrollo): `veces: 2`.
  // La de «Ver reporte» no termina.
  armando: [
    { ...reporte("2026-08-17", "2026-12-10", ITEMS), retraso: 60000 },
    { ...alAbrir, veces: 2 },
  ],
  "sin-reservas": [
    reporte(
      "2026-01-01",
      "2026-01-31",
      ITEMS.map((f) => ({ ...f, reservas: 0 })),
    ),
    { ...alAbrir, veces: 2 },
  ],
  "error-fechas": [
    {
      url: REPORTE,
      metodo: "GET",
      status: 400,
      cuerpo: {
        error: "El reporte no se armó. Revisa las fechas.",
        detalles: {
          desde: "La fecha «Desde» tiene que ser anterior a «Hasta».",
        },
      },
    },
    { ...alAbrir, veces: 2 },
  ],
};
for (const [nombre, lista] of Object.entries(simulaciones)) {
  fs.writeFileSync(
    path.join(SIM, `${nombre}.json`),
    `${JSON.stringify(lista, null, 2)}\n`,
  );
}

// Las etiquetas cambian con el idioma; se traducen al armar los argumentos.
const fechas = (desde, hasta) => [
  "--rellenar",
  `Desde=${desde}`,
  ...(hasta ? ["--rellenar", `Hasta=${hasta}`] : []),
  "--clic",
  "Ver reporte",
];
const EN = { "Desde=": "From=", "Hasta=": "To=", "Ver reporte": "See report" };
const enIngles = (pasos) =>
  pasos.map((a) =>
    Object.entries(EN).reduce((t, [es, en]) => t.replace(es, en), a),
  );
const casos = [
  ["catalogo-movil", 390, URL_CATALOGO, "reporte", []],
  ["reporte-movil", 390, URL_REPORTE, "reporte", []],
  ["reporte-escritorio", 1280, URL_REPORTE, "reporte", []],
  ["armando-movil", 390, URL_REPORTE, "armando", fechas("2026-08-17")],
  [
    "sin-reservas-movil",
    390,
    URL_REPORTE,
    "sin-reservas",
    fechas("2026-01-01", "2026-01-31"),
  ],
  [
    "error-fechas-movil",
    390,
    URL_REPORTE,
    "error-fechas",
    fechas("2026-12-15"),
  ],
];
const ingles = ["reporte-movil", "reporte-escritorio", "sin-reservas-movil", "error-fechas-movil"];

const solo = process.argv[2];
for (const [nombre, ancho, url, sim, pasos] of casos) {
  for (const en of [false, true]) {
    if (en && !ingles.includes(nombre)) continue;
    const salida = `${en ? "en-" : ""}${nombre}`;
    if (solo && salida !== solo) continue;
    const args = [
      "scripts/captura.js",
      "--salida",
      `${OUT}/${salida}.png`,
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
      ...(en ? ["--local", "cocoa.idioma=en"] : []),
      "--url",
      url,
      ...(en ? enIngles(pasos) : pasos),
    ];
    try {
      execFileSync("node", args, { stdio: "inherit" });
    } catch {
      console.error(`FALLÓ: ${salida}`);
    }
  }
}
