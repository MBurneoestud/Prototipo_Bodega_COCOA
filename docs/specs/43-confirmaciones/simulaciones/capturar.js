// Capturas de la Spec 43 con --simular, con el cliente en http://localhost:5173.
// Se corre desde la raíz del proyecto:
//   node docs/specs/43-confirmaciones/simulaciones/capturar.js [nombre]
// Escribe las simulaciones en esta carpeta y saca las capturas en ../capturas.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const SIM = "docs/specs/43-confirmaciones/simulaciones";
const OUT = "docs/specs/43-confirmaciones/capturas";
const BASE = "docs/specs/34-importar-catalogo/simulaciones/base-admin.json";
const APP = "http://localhost:5173";

// ---------------------------------------------------------------- Solicitudes
const solicitud = (id, estado, nombre, semestre, inicio, fin, etiqueta) => ({
  id,
  estado,
  inicio,
  fin,
  nota: null,
  vencida: false,
  atrasada: false,
  profesor: false,
  nombre,
  estudiante: {
    id: `00000000-0000-4000-8000-00000000000${id % 10}`,
    nombre,
    correo: `${nombre.toLowerCase().replace(" ", ".")}@estud.usfq.edu.ec`,
    semestre,
    score: 100,
  },
  items: [{ tipo: "unidad", etiqueta, cantidad: 1 }],
  conflictos: [],
  modificada: null,
});
const ANA = solicitud(
  51,
  "pendiente",
  "Ana Torres",
  3,
  "2026-12-22T14:00:00.000Z",
  "2026-12-22T18:00:00.000Z",
  "Sony PXW-Z90V #4",
);
const BRUNO = solicitud(
  52,
  "aprobada",
  "Bruno Andrade",
  4,
  "2026-12-21T15:00:00.000Z",
  "2026-12-21T17:00:00.000Z",
  "Tascam DR-40 #2",
);
const contadores = { pendientes: 1, hoy: 1, retiradas: 0, atrasadas: 0 };
const bandeja = (estado, reservas, extra = {}) => ({
  url: `**/api/admin/reservas?estado=${estado}`,
  metodo: "GET",
  status: 200,
  cuerpo: { contadores, correosSinEnviar: 0, reservas },
  ...extra,
});
const BANDEJA = [
  bandeja("aprobada", [BRUNO]),
  bandeja("retirada", []),
  bandeja("cancelada", []),
  bandeja("pendiente", [ANA]),
];
const RECHAZAR = "**/api/admin/reservas/51/rechazar";
const rechazo = {
  url: RECHAZAR,
  metodo: "POST",
  status: 200,
  cuerpo: { reserva: { ...ANA, estado: "rechazada" } },
};

// ------------------------------------------------------- Cuentas, Horario…
const CUENTAS = {
  url: "**/api/admin/cuentas",
  metodo: "GET",
  status: 200,
  cuerpo: [
    {
      id: "00000000-0000-4000-8000-00000000a001",
      correo: "ana.torres@estud.usfq.edu.ec",
      nombre: "Ana Torres",
      semestre: 3,
      creadoEn: "2026-11-20T15:00:00.000Z",
      estado: "bloqueada",
      bloqueadoHasta: "2026-12-23",
      carrera: "cine",
      nivel: 2,
    },
    {
      id: "00000000-0000-4000-8000-00000000b001",
      correo: "bruno.andrade@estud.usfq.edu.ec",
      nombre: "Bruno Andrade",
      semestre: 4,
      creadoEn: "2026-12-02T15:00:00.000Z",
      estado: "activa",
      carrera: "periodismo",
      nivel: null,
    },
  ],
};
const HORARIO = {
  url: "**/api/admin/horario",
  metodo: "GET",
  status: 200,
  cuerpo: {
    horario: { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
    finSemestre: "2026-12-18",
    feriados: [
      { fecha: "2026-12-25", nombre: "Navidad" },
      { fecha: "2027-01-01", nombre: "Año Nuevo" },
    ],
  },
};
const CORREOS = JSON.parse(
  fs.readFileSync(
    "docs/specs/27-correos-fallidos/simulaciones/correos.json",
    "utf8",
  ),
);
const FOTO =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20400%20300%22%3E%3Crect%20width%3D%22400%22%20height%3D%22300%22%20fill%3D%22%23d9d9d9%22%2F%3E%3C%2Fsvg%3E";
const PRODUCTO = [
  {
    url: "**/api/admin/categorias",
    metodo: "GET",
    status: 200,
    cuerpo: {
      categorias: [
        { id: 3, nombre: "Cámaras", grupo: "camaras" },
        { id: 5, nombre: "Grabadoras y Mezcladoras", grupo: "audio" },
      ],
    },
  },
  {
    url: "**/api/admin/productos/24",
    metodo: "GET",
    status: 200,
    cuerpo: {
      id: 24,
      nombre: "Sony FS5",
      nombreEn: "",
      descripcion: "",
      descripcionEn: null,
      categoriaId: 3,
      categoria: "Cámaras",
      grupo: "camaras",
      nivel: 2,
      tipo: "unidad",
      cantidad: 0,
      fotos: [{ id: 21, url: FOTO }],
      unidades: [],
      bajas: [],
      siguienteNumero: 1,
    },
  },
];

const simulaciones = {
  solicitudes: BANDEJA,
  // «Sí, rechazar» no termina: se ve «Rechazando…».
  rechazando: [...BANDEJA, { ...rechazo, retraso: 60000 }],
  // Al recargar después de rechazar, Ana ya no está en Pendientes. Al abrir
  // salen dos peticiones (StrictMode): `veces: 2`.
  rechazada: [
    bandeja("pendiente", []),
    ...BANDEJA.slice(0, 3),
    bandeja("pendiente", [ANA], { veces: 2 }),
    rechazo,
  ],
  cuentas: [CUENTAS],
  horario: [HORARIO],
  correos: CORREOS,
  producto: PRODUCTO,
};
for (const [nombre, lista] of Object.entries(simulaciones)) {
  fs.writeFileSync(
    path.join(SIM, `${nombre}.json`),
    `${JSON.stringify(lista, null, 2)}\n`,
  );
}

const clic = (...textos) => textos.flatMap((t) => ["--clic", t]);
const SOLICITUDES = `${APP}/admin/solicitudes`;
const EDITAR = `${APP}/admin/catalogo/24/editar`;
const salir = ["--rellenar", "Nombre=Sony FS5 II", ...clic("Cancelar")];
// [nombre, ancho, url, simulación, pasos, inglés]
const casos = [
  ["solicitudes-movil", 390, SOLICITUDES, "solicitudes", []],
  ["solicitudes-escritorio", 1280, SOLICITUDES, "solicitudes", []],
  [
    "rechazar-confirmar-movil",
    390,
    SOLICITUDES,
    "solicitudes",
    clic("Rechazar"),
  ],
  [
    "rechazar-confirmar-escritorio",
    1280,
    SOLICITUDES,
    "solicitudes",
    clic("Rechazar"),
  ],
  [
    "rechazando-movil",
    390,
    SOLICITUDES,
    "rechazando",
    clic("Rechazar", "Sí, rechazar"),
  ],
  [
    "rechazada-movil",
    390,
    SOLICITUDES,
    "rechazada",
    [...clic("Rechazar", "Sí, rechazar"), "--esperar", "800"],
  ],
  // CA-43.5: la pregunta de Ana se cierra al abrir la de Bruno.
  [
    "retiro-confirmar-movil",
    390,
    SOLICITUDES,
    "solicitudes",
    clic("Rechazar", "Marcar retirada"),
  ],
  [
    "quitar-bloqueo-confirmar-movil",
    390,
    `${APP}/admin/cuentas`,
    "cuentas",
    clic("Quitar bloqueo"),
  ],
  [
    "quitar-feriado-confirmar-movil",
    390,
    `${APP}/admin/horario`,
    "horario",
    clic("Quitar el feriado del vie 25 dic 2026"),
  ],
  [
    "descartar-correo-confirmar-movil",
    390,
    `${APP}/admin/correos`,
    "correos",
    clic("Descartar"),
  ],
  ["salir-sin-guardar-movil", 390, EDITAR, "producto", salir],
  ["salir-sin-guardar-escritorio", 1280, EDITAR, "producto", salir],
  [
    "en-rechazar-confirmar-movil",
    390,
    SOLICITUDES,
    "solicitudes",
    clic("Decline"),
    true,
  ],
];

const solo = process.argv[2];
for (const [nombre, ancho, url, sim, pasos, ingles] of casos) {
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
    "2026-12-20T09:30:00-05:00",
    "--simular",
    BASE,
    "--simular",
    `${SIM}/${sim}.json`,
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
