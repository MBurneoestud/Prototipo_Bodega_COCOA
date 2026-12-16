// Capturas de la Spec 42 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto:
//   node docs/specs/42-idioma/simulaciones/capturar.js [nombre]
// Escribe las simulaciones en esta carpeta y saca las capturas en ../capturas.
// Los mensajes de la API en inglés son los que ahora responde con X-Idioma: en.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const SIM = "docs/specs/42-idioma/simulaciones";
const OUT = "docs/specs/42-idioma/capturas";
const BASE_EST =
  "docs/specs/09-carrito-y-envio/simulaciones/base-estudiante.json";
const BASE_ADMIN = "docs/specs/35-incidencias/simulaciones/base-admin.json";
const URL = "http://localhost:5173";
const RELOJ = "2026-12-16T10:00:00-05:00";

const unidades = (base) => [
  { id: base + 1, etiqueta: "#1", estado: "en uso" },
  { id: base + 2, etiqueta: "#2", estado: "disponible" },
  { id: base + 3, etiqueta: "#3", estado: "mantenimiento" },
];
const RANGO = {
  inicio: "2026-12-17T14:00:00.000Z",
  fin: "2026-12-18T22:00:00.000Z",
};
const catalogo = {
  url: "**/api/catalogo?**",
  metodo: "GET",
  status: 200,
  cuerpo: {
    rango: RANGO,
    pestanas: {
      camaras: [
        {
          id: 40,
          nombre: "135MM T2.2 CINE DS LENS",
          nombreEn: "135MM T2.2 CINE DS LENS",
          descripcion: "Lente de 135 mm con ángulo de visión de 18,8°.",
          descripcionEn: "135 mm lens with an 18.8° angle of view.",
          fotos: [],
          tipo: "unidad",
          unidades: unidades(400),
        },
        {
          id: 24,
          nombre: "Sony PXW-Z90V",
          nombreEn: null,
          // Sin description_en: sale en español (S50).
          descripcion: "Videocámara 4K con zoom óptico de 12x.",
          descripcionEn: null,
          fotos: [],
          tipo: "unidad",
          unidades: unidades(240),
        },
      ],
      audio: [],
      luces: [],
      otros: [],
      kits: [
        {
          id: 1,
          nombre: "KIT Sony PXW-Z90V #1",
          descripcion: "Cámara con trípode para entrevistas.",
          descripcionEn: "Camera with tripod for interviews.",
          foto: null,
          contenido: [
            {
              producto: "Sony PXW-Z90V",
              productoEn: null,
              cantidad: 1,
              libres: 1,
            },
            {
              producto: "Trípode Manfrotto MVH500A",
              productoEn: "Manfrotto MVH500A tripod",
              cantidad: 1,
              libres: 2,
            },
          ],
          estado: "disponible",
        },
        {
          id: 2,
          nombre: "KIT ikan Onyx-Periodismo",
          descripcion: "Luces para periodismo.",
          descripcionEn: null,
          foto: null,
          contenido: [
            {
              producto: "Onyx Half x 1",
              productoEn: null,
              cantidad: 3,
              libres: 3,
            },
          ],
          estado: "disponible",
        },
      ],
      espacios: [
        {
          id: 2,
          nombre: "Estudio Podcast",
          nombreEn: "Podcast Studio",
          descripcion: "Sala con cuatro micrófonos.",
          descripcionEn: "Room with four microphones.",
          foto: null,
          estaciones: [],
          estado: "disponible",
        },
      ],
    },
  },
};

// Fechas y 3 ítems en el carrito (CA-42.2): una unidad sin name_en, un kit y
// un espacio con name_en (CA-42.10).
const reserva = JSON.stringify({
  rango: {
    inicio: "2026-12-17T09:00:00-05:00",
    fin: "2026-12-18T17:00:00-05:00",
  },
  items: [
    {
      tipo: "unidad",
      id: 242,
      nombre: "Sony PXW-Z90V",
      nombreEn: null,
      etiqueta: "#2",
    },
    { tipo: "kit", id: 1, nombre: "KIT Sony PXW-Z90V #1" },
    {
      tipo: "espacio",
      id: 2,
      nombre: "Estudio Podcast",
      nombreEn: "Podcast Studio",
    },
  ],
  nota: "",
  actualizadoEn: "2026-12-16T15:00:00.000Z",
});

const noLibre =
  "The Sony PXW-Z90V #2 is no longer free from Thu Dec 17 · 10:00 to Fri Dec 18 · 13:00. Choose another unit or change the dates.";
const simulaciones = {
  catalogo: [catalogo],
  "fechas-error": [
    {
      url: "**/api/catalogo?**",
      metodo: "GET",
      status: 400,
      cuerpo: {
        error: "Check your dates.",
        detalles: { rango: "You can book until Friday, December 18." },
      },
    },
  ],
  "no-libre": [
    catalogo,
    {
      url: "**/api/reservas",
      metodo: "POST",
      status: 409,
      cuerpo: { error: noLibre, detalles: { "unidad-242": noLibre } },
    },
  ],
  enviada: [
    catalogo,
    {
      url: "**/api/reservas",
      metodo: "POST",
      status: 201,
      cuerpo: {
        reserva: {
          id: 41,
          estado: "pendiente",
          ...RANGO,
          nota: null,
          items: [
            { tipo: "unidad", etiqueta: "Sony PXW-Z90V #2", cantidad: 1 },
            { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
            { tipo: "espacio", etiqueta: "Podcast Studio", cantidad: 1 },
          ],
        },
      },
    },
  ],
  "mis-reservas": [
    {
      url: "**/api/reservas",
      metodo: "GET",
      status: 200,
      cuerpo: {
        reservas: [
          {
            id: 41,
            estado: "pendiente",
            ...RANGO,
            nota: "Para el corto de Cine II",
            items: [
              { tipo: "unidad", etiqueta: "Sony PXW-Z90V #2", cantidad: 1 },
              { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
              {
                tipo: "espacio",
                etiqueta: "Laboratorio MS-204 (completo)",
                cantidad: 1,
              },
            ],
            cancelable: true,
            cancelarHasta: "2026-12-17T13:00:00.000Z",
          },
        ],
      },
    },
  ],
  "aviso-privacidad": [
    {
      url: "**/api/sesion",
      metodo: "GET",
      status: 200,
      cuerpo: {
        correo: "ana.perez@estud.usfq.edu.ec",
        rol: "estudiante",
        avisoPrivacidadPendiente: true,
      },
    },
  ],
};
for (const [nombre, lista] of Object.entries(simulaciones)) {
  fs.writeFileSync(
    path.join(SIM, `${nombre}.json`),
    `${JSON.stringify(lista, null, 2)}\n`,
  );
}

const sim = (nombre) => `${SIM}/${nombre}.json`;
const est = (...extra) => [
  "--rol",
  "estudiante",
  "--simular",
  BASE_EST,
  ...extra,
];
const admin = (...extra) => [
  "--rol",
  "admin",
  "--simular",
  BASE_ADMIN,
  ...extra,
];
const conReserva = ["--local", `cocoa.reserva=${reserva}`];
const SOLICITUDES = [
  "--simular",
  "docs/specs/36-score/simulaciones/solicitudes.json",
];

// [nombre, ancho, ruta, argumentos, inglés]
const casos = [
  // Los 6 estados de los wireframes.
  ["entrar-espanol-movil", 390, "/entrar", ["--simular", BASE_EST]],
  ["entrar-ingles-movil", 390, "/entrar", ["--simular", BASE_EST], true],
  [
    "catalogo-espanol-movil",
    390,
    "/catalogo",
    est("--simular", sim("catalogo"), ...conReserva),
  ],
  // CA-42.2: desde el catálogo en español, tocar «English» y recargar.
  [
    "catalogo-ingles-movil",
    390,
    "/catalogo",
    est(
      "--simular",
      sim("catalogo"),
      ...conReserva,
      "--clic",
      "English",
      "--esperar",
      "1500",
    ),
  ],
  ["panel-espanol-movil", 390, "/admin/solicitudes", admin(...SOLICITUDES)],
  [
    "panel-espanol-escritorio",
    1280,
    "/admin/solicitudes",
    admin(...SOLICITUDES),
  ],
  [
    "panel-ingles-movil",
    390,
    "/admin/solicitudes",
    admin(...SOLICITUDES),
    true,
  ],
  [
    "panel-ingles-escritorio",
    1280,
    "/admin/solicitudes",
    admin(...SOLICITUDES),
    true,
  ],
  // CA-42.3: desde el inglés, «Español» vuelve con las mismas fechas y carrito.
  [
    "catalogo-vuelve-espanol-movil",
    390,
    "/catalogo",
    est(
      "--simular",
      sim("catalogo"),
      ...conReserva,
      "--clic",
      "Español",
      "--esperar",
      "1500",
    ),
    true,
  ],
  // CA-42.8: las demás pantallas en inglés.
  ["en-recuperar-movil", 390, "/recuperar", ["--simular", BASE_EST], true],
  [
    "en-aviso-privacidad-movil",
    390,
    "/catalogo",
    est("--simular", sim("aviso-privacidad")),
    true,
  ],
  [
    "en-fechas-error-movil",
    390,
    "/fechas",
    est(
      "--simular",
      sim("fechas-error"),
      ...conReserva,
      "--clic",
      "See available equipment",
    ),
    true,
  ],
  [
    "en-catalogo-kits-movil",
    390,
    "/catalogo",
    est("--simular", sim("catalogo"), ...conReserva, "--clic", "Kits"),
    true,
  ],
  [
    "en-catalogo-espacios-movil",
    390,
    "/catalogo",
    est("--simular", sim("catalogo"), ...conReserva, "--clic", "Spaces"),
    true,
  ],
  [
    "en-revisar-movil",
    390,
    "/revisar",
    est("--simular", sim("catalogo"), ...conReserva),
    true,
  ],
  [
    "en-revisar-no-libre-movil",
    390,
    "/revisar",
    est("--simular", sim("no-libre"), ...conReserva, "--clic", "Send request"),
    true,
  ],
  [
    "en-enviada-movil",
    390,
    "/revisar",
    est("--simular", sim("enviada"), ...conReserva, "--clic", "Send request"),
    true,
  ],
  [
    "en-politicas-movil",
    390,
    "/politicas",
    est(
      "--simular",
      "docs/specs/33-politicas/simulaciones/estudiante.json",
      ...conReserva,
    ),
    true,
  ],
  [
    "en-mis-reservas-movil",
    390,
    "/mis-reservas",
    est("--simular", sim("mis-reservas")),
    true,
  ],
  [
    "en-catalogo-panel-movil",
    390,
    "/admin/catalogo",
    admin(
      "--simular",
      "docs/specs/21-productos-unidades/simulaciones/catalogo.json",
    ),
    true,
  ],
  [
    "en-cuentas-movil",
    390,
    "/admin/cuentas",
    admin("--simular", "docs/specs/28-carrera-nivel/simulaciones/cuentas.json"),
    true,
  ],
  [
    "en-horario-movil",
    390,
    "/admin/horario",
    admin("--simular", "docs/specs/24-horarios/simulaciones/horario.json"),
    true,
  ],
];

const solo = process.argv[2];
for (const [nombre, ancho, ruta, pasos, ingles] of casos) {
  if (solo && nombre !== solo) continue;
  // Las acciones (--clic…) van después de --url.
  const i = pasos.indexOf("--clic");
  const antes = i < 0 ? pasos : pasos.slice(0, i);
  const despues = i < 0 ? [] : pasos.slice(i);
  const args = [
    "scripts/captura.js",
    "--salida",
    `${OUT}/${nombre}.png`,
    "--ancho",
    String(ancho),
    "--reloj",
    RELOJ,
    ...antes,
    ...(ingles ? ["--local", "cocoa.idioma=en"] : []),
    "--url",
    `${URL}${ruta}`,
    ...despues,
  ];
  try {
    execFileSync("node", args, { stdio: "inherit" });
  } catch {
    console.error(`FALLÓ: ${nombre}`);
  }
}
