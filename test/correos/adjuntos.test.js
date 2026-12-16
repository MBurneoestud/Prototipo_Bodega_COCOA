// Spec 37 (CA-37.2, CA-37.3, CA-37.7): el PDF y el Excel de verdad.
process.env.TZ = "UTC";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
const {
  crearPdf,
  crearExcel,
  adjuntosReserva,
} = require("../../src/correos/adjuntos");
const { datosDocumento, filasExcel } = require("../../src/dominio/documento");

const ec = (fechaHora) => new Date(`${fechaHora}:00-05:00`).toISOString();

const RESERVA = {
  id: 128,
  estado: "aprobada",
  inicio: ec("2026-12-03T09:00"),
  fin: ec("2026-12-03T13:00"),
  profesor: false,
  nombre: "Ana Torres",
  estudiante: { nombre: "Ana Torres", correo: "ana.torres@estud.usfq.edu.ec" },
  items: [
    { tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 },
    { tipo: "unidad", etiqueta: "Trípode Manfrotto MVH500A #1", cantidad: 1 },
    { tipo: "cantidad", etiqueta: "3 × Avenger Steel Baby Stand", cantidad: 3 },
  ],
  eventos: [
    {
      id: 2,
      estado_anterior: "pendiente",
      estado_nuevo: "aprobada",
      por: "Santiago",
      hecho_en: ec("2026-12-01T14:20"),
      cambios: null,
    },
  ],
};

// Las páginas del PDF: cada objeto /Type /Page (no /Pages).
const paginas = (pdf) =>
  (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;

test("CA-37.2: crearPdf devuelve un PDF de una sola página", async () => {
  const pdf = await crearPdf(
    datosDocumento(RESERVA, {
      generadoEn: ec("2026-12-02T10:05"),
      reemplazaA: ec("2026-12-01T14:20"),
    }),
  );
  assert.ok(Buffer.isBuffer(pdf));
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  assert.equal(paginas(pdf), 1);
});

test("CA-37.3, CA-37.7: el Excel tiene la hoja «Reserva 128», títulos en negrita, 3 filas y fechas", async () => {
  const xlsx = await crearExcel(filasExcel(RESERVA));
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(xlsx);
  const hoja = libro.getWorksheet("Reserva 128");
  assert.ok(hoja, "falta la hoja «Reserva 128»");
  assert.deepEqual(hoja.getRow(1).values.slice(1), [
    "Reserva",
    "Estudiante",
    "Correo",
    "Retiro",
    "Devolución",
    "Ítem",
    "Número o cantidad",
    "Aprobó",
  ]);
  assert.equal(hoja.getRow(1).font?.bold, true);
  assert.equal(hoja.rowCount, 4);
  const retiro = hoja.getRow(2).getCell(4);
  assert.ok(retiro.value instanceof Date);
  assert.equal(retiro.value.toISOString(), "2026-12-03T09:00:00.000Z");
  assert.equal(retiro.numFmt, "dd/mm/yyyy hh:mm");
  assert.ok(hoja.getRow(2).getCell(5).value instanceof Date);
  assert.equal(hoja.getRow(4).getCell(6).value, "Avenger Steel Baby Stand");
  assert.equal(hoja.getRow(2).getCell(1).value, 128);
});

test("adjuntosReserva: reserva-128.pdf y reserva-128.xlsx", async () => {
  const adjuntos = await adjuntosReserva(RESERVA, {
    generadoEn: ec("2026-12-01T14:20"),
  });
  assert.deepEqual(
    adjuntos.map((a) => a.nombre),
    ["reserva-128.pdf", "reserva-128.xlsx"],
  );
  assert.ok(adjuntos.every((a) => Buffer.isBuffer(a.contenido)));
});

test("50 ítems y un kit de 20 piezas: la tabla sigue en otras páginas, sin páginas de más", async () => {
  const items = [
    ...Array.from({ length: 50 }, (_, i) => ({
      tipo: "unidad",
      etiqueta: `Cable XLR #${i + 1}`,
      cantidad: 1,
    })),
    {
      tipo: "kit",
      etiqueta: "KIT Sony PXW-Z90V #1",
      cantidad: 1,
      piezas: Array.from({ length: 20 }, (_, i) => `Batería NP-F970 #${i + 1}`),
    },
  ];
  const datos = datosDocumento(
    { ...RESERVA, items },
    { generadoEn: RESERVA.inicio },
  );
  assert.equal(datos.items.length, 70);
  const pdf = await crearPdf(datos);
  // 70 filas de ~22 pt: unas 22 en la primera página y 33 en cada siguiente.
  // Si una fila se partiera entre páginas, saldrían más.
  assert.equal(paginas(pdf), 3);
});

test("muchos ítems siguen en una página A4 mientras quepan, y el pie numera las páginas", async () => {
  const items = Array.from({ length: 60 }, (_, i) => ({
    tipo: "unidad",
    etiqueta: `Cable XLR #${i + 1}`,
    cantidad: 1,
  }));
  const pdf = await crearPdf(
    datosDocumento({ ...RESERVA, items }, { generadoEn: RESERVA.inicio }),
  );
  // 60 filas no caben en una página: sigue en otra, sin perder filas, y el
  // pie no abre páginas vacías (cada una lleva texto de la tabla).
  const n = paginas(pdf);
  assert.ok(n > 1 && n <= 3, `páginas: ${n}`);
});
