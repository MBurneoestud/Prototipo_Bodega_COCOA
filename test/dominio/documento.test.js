// Spec 37 (CA-37.2, CA-37.3, CA-37.7): qué llevan el PDF y el Excel.
// El servidor en UTC: las fechas tienen que salir igual en hora de Ecuador.
process.env.TZ = "UTC";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  datosDocumento,
  filasExcel,
  documentoAnterior,
} = require("../../src/dominio/documento");

const ec = (fechaHora) => new Date(`${fechaHora}:00-05:00`).toISOString();

// La reserva 128 de Ana, en el formato de la bandeja más sus eventos.
function reservaAna(eventosExtra = []) {
  return {
    id: 128,
    estado: "aprobada",
    inicio: ec("2026-12-03T09:00"),
    fin: ec("2026-12-03T13:00"),
    profesor: false,
    nombre: "Ana Torres",
    estudiante: {
      id: "id-ana",
      nombre: "Ana Torres",
      correo: "ana.torres@estud.usfq.edu.ec",
      semestre: 5,
    },
    items: [
      { tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 },
      { tipo: "unidad", etiqueta: "Trípode Manfrotto MVH500A #1", cantidad: 1 },
      {
        tipo: "cantidad",
        etiqueta: "3 × Avenger Steel Baby Stand",
        cantidad: 3,
      },
    ],
    eventos: [
      {
        id: 1,
        estado_anterior: null,
        estado_nuevo: "pendiente",
        hecho_por: "id-ana",
        por: "Ana Torres",
        hecho_en: ec("2026-11-30T10:00"),
        cambios: null,
      },
      {
        id: 2,
        estado_anterior: "pendiente",
        estado_nuevo: "aprobada",
        hecho_por: "id-admin",
        por: "Santiago",
        hecho_en: ec("2026-12-01T14:20"),
        cambios: null,
      },
      ...eventosExtra,
    ],
  };
}

const GENERADO = ec("2026-12-01T14:20");

describe("datosDocumento", () => {
  test("CA-37.2: la reserva de Ana, con los textos y el orden de pdf-aprobada.svg", () => {
    assert.deepEqual(datosDocumento(reservaAna(), { generadoEn: GENERADO }), {
      encabezado: "Bodega COCOA · USFQ",
      titulo: "Reserva aprobada n.º 128",
      reemplaza: null,
      quien: {
        titulo: "Estudiante",
        lineas: ["Ana Torres", "ana.torres@estud.usfq.edu.ec"],
      },
      retiro: "jueves 3 de diciembre · 09:00",
      devolucion: "jueves 3 de diciembre · 13:00",
      tituloItems: "Ítems (3)",
      items: [
        { item: "Sony FS5", numeroOCantidad: "#2" },
        { item: "Trípode Manfrotto MVH500A", numeroOCantidad: "#1" },
        { item: "Avenger Steel Baby Stand", numeroOCantidad: "3" },
      ],
      aprobo: "Santiago · martes 1 de diciembre · 14:20",
      modifico: null,
      pie: "Generado el martes 1 de diciembre · 14:20",
    });
  });

  test("CA-37.2: la de un profesor, como pdf-profesor.svg (DD-26)", () => {
    const d = datosDocumento(
      {
        id: 131,
        estado: "aprobada",
        inicio: ec("2026-12-04T09:00"),
        fin: ec("2026-12-04T13:00"),
        profesor: true,
        nombre: "Prof. López · Cine II",
        estudiante: null,
        items: [
          { tipo: "unidad", etiqueta: "Sony PXW-Z90V #2", cantidad: 1 },
          {
            tipo: "unidad",
            etiqueta: "Trípode Manfrotto MVH500A #3",
            cantidad: 1,
          },
        ],
        eventos: [
          {
            id: 9,
            estado_anterior: null,
            estado_nuevo: "aprobada",
            por: "Santiago",
            hecho_en: ec("2026-12-02T11:40"),
            cambios: null,
          },
        ],
      },
      { generadoEn: ec("2026-12-02T11:40") },
    );
    assert.equal(d.titulo, "Reserva aprobada n.º 131");
    assert.deepEqual(d.quien, {
      titulo: "Profesor",
      lineas: ["Prof. López · Cine II", "Reserva hecha por el admin"],
    });
    assert.equal(d.retiro, "viernes 4 de diciembre · 09:00");
    assert.equal(d.tituloItems, "Ítems (2)");
    assert.equal(
      d.aprobo,
      "Santiago · al crearla, el miércoles 2 de diciembre · 11:40",
    );
    assert.equal(d.pie, "Generado el miércoles 2 de diciembre · 11:40");
  });

  test("CA-37.4: modificada después de aprobarse, como pdf-modificada.svg", () => {
    const reserva = reservaAna([
      {
        id: 3,
        estado_anterior: "aprobada",
        estado_nuevo: "aprobada",
        por: "Santiago",
        hecho_en: ec("2026-12-02T10:05"),
        cambios: { agregados: [], quitados: [] },
      },
    ]);
    const anterior = documentoAnterior(reserva.eventos);
    assert.equal(anterior, ec("2026-12-01T14:20"));
    const d = datosDocumento(reserva, {
      generadoEn: ec("2026-12-02T10:05"),
      reemplazaA: anterior,
    });
    assert.equal(d.reemplaza, "Reemplaza al PDF del mar 1 dic · 14:20.");
    assert.equal(d.titulo, "Reserva aprobada n.º 128");
    assert.equal(d.aprobo, "Santiago · martes 1 de diciembre · 14:20");
    assert.equal(d.modifico, "Santiago · miércoles 2 de diciembre · 10:05");
  });

  test("un cambio de ítems antes de aprobar no es «Modificó» ni reemplaza a nada", () => {
    const reserva = reservaAna();
    reserva.eventos.splice(1, 0, {
      id: 5,
      estado_anterior: "pendiente",
      estado_nuevo: "pendiente",
      por: "Santiago",
      hecho_en: ec("2026-12-01T09:00"),
      cambios: { agregados: [], quitados: [] },
    });
    assert.equal(
      datosDocumento(reserva, { generadoEn: GENERADO }).modifico,
      null,
    );
    assert.equal(documentoAnterior(reserva.eventos), null);
  });

  test("sin el nombre del admin (no tiene perfil), «Alguien de la bodega»", () => {
    const reserva = reservaAna();
    reserva.eventos[1].por = null;
    assert.equal(
      datosDocumento(reserva, { generadoEn: GENERADO }).aprobo,
      "Alguien de la bodega · martes 1 de diciembre · 14:20",
    );
  });

  test("un kit con piezas, una fila por pieza; un kit o un espacio, enteros", () => {
    const reserva = reservaAna();
    reserva.items = [
      {
        tipo: "kit",
        etiqueta: "KIT Sony PXW-Z90V #1",
        cantidad: 1,
        piezas: ["Sony PXW-Z90V #3", "3 × Avenger Steel Baby Stand"],
      },
      { tipo: "kit", etiqueta: "KIT Lentes #2", cantidad: 1 },
      { tipo: "espacio", etiqueta: "Estudio Podcast", cantidad: 1 },
    ];
    assert.deepEqual(datosDocumento(reserva, { generadoEn: GENERADO }).items, [
      { item: "KIT Sony PXW-Z90V #1 · Sony PXW-Z90V", numeroOCantidad: "#3" },
      {
        item: "KIT Sony PXW-Z90V #1 · Avenger Steel Baby Stand",
        numeroOCantidad: "3",
      },
      { item: "KIT Lentes #2", numeroOCantidad: "1" },
      { item: "Estudio Podcast", numeroOCantidad: "1" },
    ]);
  });
});

describe("filasExcel", () => {
  test("CA-37.3, CA-37.7: una fila por ítem, con las fechas en hora de Ecuador", () => {
    const filas = filasExcel(reservaAna());
    assert.equal(filas.length, 3);
    assert.deepEqual(Object.keys(filas[0]), [
      "Reserva",
      "Estudiante",
      "Correo",
      "Retiro",
      "Devolución",
      "Ítem",
      "Número o cantidad",
      "Aprobó",
    ]);
    assert.deepEqual(filas[0], {
      Reserva: 128,
      Estudiante: "Ana Torres",
      Correo: "ana.torres@estud.usfq.edu.ec",
      // Excel no tiene zonas: 09:00 de Ecuador se guarda como 09:00.
      Retiro: new Date(Date.UTC(2026, 11, 3, 9, 0)),
      Devolución: new Date(Date.UTC(2026, 11, 3, 13, 0)),
      Ítem: "Sony FS5",
      "Número o cantidad": "#2",
      Aprobó: "Santiago",
    });
    assert.equal(filas[2]["Número o cantidad"], "3");
  });
});
