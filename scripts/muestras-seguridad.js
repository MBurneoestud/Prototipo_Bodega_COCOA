// Spec 37: escribe un PDF y un Excel de ejemplo con los datos de los
// wireframes (docs/specs/37-pdf-seguridad/wireframes/), para compararlos.
//   node scripts/muestras-seguridad.js [carpeta]
// Sin red ni Supabase: la reserva es la del wireframe.

const fs = require("node:fs");
const path = require("node:path");
const { crearPdf, crearExcel } = require("../src/correos/adjuntos");
const { datosDocumento, filasExcel } = require("../src/dominio/documento");

const ec = (fechaHora) => new Date(`${fechaHora}:00-05:00`).toISOString();

const evento = (id, estadoAnterior, por, hechoEn, cambios = null) => ({
  id,
  estado_anterior: estadoAnterior,
  estado_nuevo: "aprobada",
  por,
  hecho_en: ec(hechoEn),
  cambios,
});

const ANA = {
  id: 128,
  inicio: ec("2026-12-03T09:00"),
  fin: ec("2026-12-03T13:00"),
  profesor: false,
  nombre: "Ana Torres",
  estudiante: { nombre: "Ana Torres", correo: "ana.torres@estud.usfq.edu.ec" },
  items: [
    { tipo: "unidad", etiqueta: "Sony FS5 #2" },
    { tipo: "unidad", etiqueta: "Trípode Manfrotto MVH500A #1" },
    { tipo: "cantidad", etiqueta: "3 × Avenger Steel Baby Stand", cantidad: 3 },
  ],
  eventos: [evento(2, "pendiente", "Santiago", "2026-12-01T14:20")],
};

const PROFESOR = {
  id: 131,
  inicio: ec("2026-12-04T09:00"),
  fin: ec("2026-12-04T13:00"),
  profesor: true,
  nombre: "Prof. López · Cine II",
  estudiante: null,
  items: [
    { tipo: "unidad", etiqueta: "Sony PXW-Z90V #2" },
    { tipo: "unidad", etiqueta: "Trípode Manfrotto MVH500A #3" },
  ],
  eventos: [evento(9, null, "Santiago", "2026-12-02T11:40")],
};

const MODIFICADA = {
  ...ANA,
  fin: ec("2026-12-03T17:00"),
  eventos: [
    ...ANA.eventos,
    evento(3, "aprobada", "Santiago", "2026-12-02T10:05", { agregados: [] }),
  ],
};

async function main() {
  const carpeta =
    process.argv[2] ??
    path.join(__dirname, "..", "docs", "specs", "37-pdf-seguridad", "muestras");
  fs.mkdirSync(carpeta, { recursive: true });
  const muestras = [
    ["pdf-aprobada.pdf", ANA, { generadoEn: ec("2026-12-01T14:20") }],
    ["pdf-profesor.pdf", PROFESOR, { generadoEn: ec("2026-12-02T11:40") }],
    [
      "pdf-modificada.pdf",
      MODIFICADA,
      {
        generadoEn: ec("2026-12-02T10:05"),
        reemplazaA: ec("2026-12-01T14:20"),
      },
    ],
  ];
  for (const [nombre, reserva, opciones] of muestras) {
    const pdf = await crearPdf(datosDocumento(reserva, opciones));
    fs.writeFileSync(path.join(carpeta, nombre), pdf);
  }
  fs.writeFileSync(
    path.join(carpeta, "reserva-128.xlsx"),
    await crearExcel(filasExcel(ANA)),
  );
  console.log(`Muestras en ${carpeta}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
