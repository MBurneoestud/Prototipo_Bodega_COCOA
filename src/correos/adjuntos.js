// Los adjuntos para seguridad (Spec 37; RN-36, S64, DD-34): el PDF de una
// página A4, en Helvetica, sin colores ni imágenes, y el Excel con una hoja.
//   crearPdf(datosDocumento(...))  → Promise<Buffer>
//   crearExcel(filasExcel(...))    → Promise<Buffer>
//   adjuntosReserva(reserva, { generadoEn, reemplazaA }) → [{ nombre, contenido }]

const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");
const { datosDocumento, filasExcel } = require("../dominio/documento");

const MARGEN = 56;

function crearPdf(d) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: MARGEN,
      bufferPages: true,
      info: { Title: d.titulo },
    });
    const partes = [];
    doc.on("data", (p) => partes.push(p));
    doc.on("end", () => resolve(Buffer.concat(partes)));
    doc.on("error", reject);

    const ancho = doc.page.width - 2 * MARGEN;
    const etiqueta = (texto) =>
      doc.font("Helvetica-Bold").fontSize(9).text(texto).moveDown(0.2);
    const normal = (texto) => doc.font("Helvetica").fontSize(11).text(texto);

    doc.font("Helvetica").fontSize(10).text(d.encabezado).moveDown(0.6);
    doc.font("Helvetica-Bold").fontSize(18).text(d.titulo).moveDown(0.8);

    if (d.reemplaza) {
      const y = doc.y;
      doc.rect(MARGEN, y, ancho, 26).stroke();
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .text(d.reemplaza, MARGEN + 10, y + 8, { width: ancho - 20 });
      doc.x = MARGEN;
      doc.y = y + 26;
      doc.moveDown(0.8);
    }

    etiqueta(d.quien.titulo);
    d.quien.lineas.forEach(normal);
    doc.moveDown(0.8);

    // Retiro y Devolución lado a lado.
    const mitad = ancho / 2;
    const y = doc.y;
    doc.font("Helvetica-Bold").fontSize(9);
    doc.text("Retiro", MARGEN, y);
    doc.text("Devolución", MARGEN + mitad, y);
    doc.font("Helvetica").fontSize(11);
    doc.text(d.retiro, MARGEN, y + 14, { width: mitad - 10 });
    const yFin = doc.y;
    doc.text(d.devolucion, MARGEN + mitad, y + 14, { width: mitad - 10 });
    doc.x = MARGEN;
    doc.y = Math.max(yFin, doc.y);
    doc.moveDown(1);

    // Si no caben `alto` puntos antes del margen, sigue en otra página.
    const limite = () => doc.page.height - MARGEN;
    const reservar = (alto) => {
      if (doc.y + alto <= limite()) return false;
      doc.addPage();
      return true;
    };

    // «Ítems (n)» como tabla de dos columnas. Cada fila se mide antes de
    // dibujarla: el ítem y su número nunca quedan en páginas distintas, y la
    // cabecera se repite en cada página nueva.
    etiqueta(d.tituloItems);
    const anchoNumero = 120;
    const anchoItem = ancho - anchoNumero - 10;
    const fila = (izq, der, fuente) => {
      doc.font(fuente).fontSize(10);
      const alto =
        Math.max(
          doc.heightOfString(izq, { width: anchoItem }),
          doc.heightOfString(der, { width: anchoNumero }),
        ) + 8;
      if (reservar(alto) && fuente !== "Helvetica-Bold") {
        fila("Ítem", "Número o cantidad", "Helvetica-Bold");
        doc.font(fuente).fontSize(10);
      }
      const yFila = doc.y;
      doc.text(izq, MARGEN, yFila, { width: anchoItem });
      const yIzq = doc.y;
      doc.text(der, MARGEN + ancho - anchoNumero, yFila, {
        width: anchoNumero,
        align: "right",
      });
      doc.x = MARGEN;
      doc.y = Math.max(yIzq, doc.y) + 4;
      doc
        .moveTo(MARGEN, doc.y)
        .lineTo(MARGEN + ancho, doc.y)
        .lineWidth(0.5)
        .stroke();
      doc.y += 4;
    };
    fila("Ítem", "Número o cantidad", "Helvetica-Bold");
    for (const it of d.items) fila(it.item, it.numeroOCantidad, "Helvetica");
    doc.moveDown(1);

    // Aprobó, Modificó y la firma van juntos: si no caben, a otra página.
    reservar(d.modifico ? 150 : 115);
    etiqueta("Aprobó");
    normal(d.aprobo);
    if (d.modifico) {
      doc.moveDown(0.6);
      etiqueta("Modificó");
      normal(d.modifico);
    }

    // Espacio para la firma del guardia.
    doc.moveDown(3);
    doc
      .moveTo(MARGEN, doc.y)
      .lineTo(MARGEN + 220, doc.y)
      .lineWidth(0.75)
      .stroke();
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(9).text("Firma del guardia", MARGEN);

    // El pie va debajo del margen: sin margen inferior, para no abrir otra página.
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0;
      const yPie = doc.page.height - MARGEN + 16;
      doc.font("Helvetica").fontSize(8);
      doc.text(d.pie, MARGEN, yPie, { width: ancho / 2, lineBreak: false });
      doc.text(`Página ${i + 1} de ${count}`, MARGEN + ancho / 2, yPie, {
        width: ancho / 2,
        align: "right",
        lineBreak: false,
      });
    }
    doc.end();
  });
}

const ANCHOS = {
  Reserva: 10,
  Estudiante: 24,
  Correo: 32,
  Retiro: 18,
  Devolución: 18,
  Ítem: 36,
  "Número o cantidad": 18,
  Aprobó: 20,
};

async function crearExcel(filas) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(`Reserva ${filas[0].Reserva}`);
  hoja.columns = Object.keys(filas[0]).map((t) => ({
    header: t,
    key: t,
    width: ANCHOS[t] ?? 16,
  }));
  hoja.addRows(filas);
  hoja.getRow(1).font = { bold: true };
  // Fechas de Excel, ya en hora de Ecuador (filasExcel).
  for (const k of ["Retiro", "Devolución"]) {
    hoja.getColumn(k).numFmt = "dd/mm/yyyy hh:mm";
  }
  return Buffer.from(await libro.xlsx.writeBuffer());
}

// Los dos adjuntos de una reserva leída con sus eventos. Llama por
// `adjuntos.` para que un test pueda hacer fallar el PDF (CA-37.6).
async function adjuntosReserva(reserva, { generadoEn, reemplazaA = null }) {
  const [pdf, xlsx] = await Promise.all([
    adjuntos.crearPdf(datosDocumento(reserva, { generadoEn, reemplazaA })),
    adjuntos.crearExcel(filasExcel(reserva)),
  ]);
  return [
    { nombre: `reserva-${reserva.id}.pdf`, contenido: pdf },
    { nombre: `reserva-${reserva.id}.xlsx`, contenido: xlsx },
  ];
}

const adjuntos = { crearPdf, crearExcel, adjuntosReserva };
module.exports = adjuntos;
