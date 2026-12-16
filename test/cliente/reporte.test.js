const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 40 · textos y fechas de «Reporte de uso» (CA-40.6; CA-5.6.1, CA-5.6.3,
// CA-5.6.5), sin React.

let m;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "catalogo",
    "reporte.js",
  );
  m = await import(pathToFileURL(archivo).href);
});

const fila = (puesto, nombre, reservas, extra = {}) => ({
  puesto,
  tipo: "producto",
  id: puesto,
  nombre,
  nombreEn: null,
  categoria: "Cámaras",
  categoriaEn: "Cameras",
  reservas,
  ...extra,
});

describe("Spec 40 · reporte en español", () => {
  test("los errores de fechas de la API quedan igual en español", () => {
    assert.equal(m.errorFecha("Elige una fecha."), "Elige una fecha.");
    assert.equal(
      m.errorFecha("La fecha «Desde» tiene que ser anterior a «Hasta»."),
      "La fecha «Desde» tiene que ser anterior a «Hasta».",
    );
  });

  test("CA-5.6.1: los últimos 6 meses, también con meses más cortos", () => {
    assert.equal(m.seisMesesAntes("2026-12-10"), "2026-06-10");
    assert.equal(m.seisMesesAntes("2026-03-10"), "2025-09-10");
    assert.equal(m.seisMesesAntes("2026-08-31"), "2026-02-28");
  });

  test("el rango: «Del 10 jun al 10 dic 2026», y con dos años", () => {
    assert.equal(
      m.textoRango("2026-06-10", "2026-12-10"),
      "Del 10 jun al 10 dic 2026",
    );
    assert.equal(
      m.textoRango("2025-12-01", "2026-01-31"),
      "Del 1 dic 2025 al 31 ene 2026",
    );
  });

  test("CA-5.6.3: los 10 primeros con reservas, y el título según cuántos", () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      fila(i + 1, `Ítem ${i + 1}`, 12 - i),
    );
    assert.equal(m.primeros(items).length, 10);
    const cuatro = [
      fila(1, "A", 3),
      fila(2, "B", 2),
      fila(3, "C", 1),
      fila(4, "D", 1),
      fila(5, "E", 0),
    ];
    assert.equal(m.primeros(cuatro).length, 4);
    assert.equal(m.textoTitulo(10), "Los 10 más rentados");
    assert.equal(m.textoTitulo(4), "Los 4 más rentados");
    assert.equal(m.textoTitulo(1), "El más rentado");
    assert.deepEqual(m.primeros([fila(1, "A", 0)]), []); // CA-5.6.5
  });

  test("«14 reservas», «1 reserva»; la categoría, o «Kit» / «Espacio»", () => {
    assert.equal(m.textoReservas(14), "14 reservas");
    assert.equal(m.textoReservas(1), "1 reserva");
    assert.equal(m.categoriaItem(fila(1, "Sony", 1)), "Cámaras");
    assert.equal(
      m.categoriaItem(fila(1, "KIT", 1, { tipo: "kit", categoria: null })),
      "Kit",
    );
    assert.equal(
      m.categoriaItem(
        fila(1, "Estudio", 1, { tipo: "espacio", categoria: null }),
      ),
      "Espacio",
    );
    assert.equal(
      m.celdaCategoria(fila(1, "KIT", 1, { tipo: "kit", categoria: null })),
      "—",
    );
    assert.equal(m.textoTipo(fila(1, "Sony", 1)), "Producto");
  });

  test("el nombre del archivo sale de Content-Disposition", () => {
    const fechas = { desde: "2026-06-10", hasta: "2026-12-10" };
    assert.equal(
      m.nombreArchivo(
        'attachment; filename="reporte-de-uso-2026-06-10-a-2026-12-10.xlsx"',
        fechas,
      ),
      "reporte-de-uso-2026-06-10-a-2026-12-10.xlsx",
    );
    assert.equal(
      m.nombreArchivo(null, fechas),
      "reporte-de-uso-2026-06-10-a-2026-12-10.xlsx",
    );
  });
});
