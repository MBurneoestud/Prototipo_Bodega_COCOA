const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 34 · textos de «Importar desde Excel» (CA-34.7), sin React.

let m;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "catalogo",
    "importacion.js",
  );
  m = await import(pathToFileURL(archivo).href);
});

const RESUMEN = {
  productos: { nuevos: 12, actualizados: 30 },
  unidades: { nuevos: 41, actualizados: 96, bajas: 3 },
  items: { nuevos: 2, actualizados: 10 },
  kits: { nuevos: 70, actualizados: 5 },
};

describe("importar desde Excel", () => {
  test("el resumen por tipo, como en el wireframe de la revisión", () => {
    assert.deepEqual(m.filasResumen(RESUMEN), [
      { tipo: "Productos", texto: "12 nuevos · 30 se actualizan" },
      {
        tipo: "Unidades",
        texto: "41 nuevas · 96 se actualizan · 3 pasan a baja",
      },
      { tipo: "Ítems por cantidad", texto: "2 nuevos · 10 se actualizan" },
      { tipo: "Kits", texto: "70 nuevos · 5 se actualizan" },
    ]);
  });

  test("en singular, y sin «pasan a baja» si no hay bajas", () => {
    assert.deepEqual(
      m
        .filasResumen({
          productos: { nuevos: 1, actualizados: 1 },
          unidades: { nuevos: 1, actualizados: 0, bajas: 1 },
          items: { nuevos: 0, actualizados: 0 },
          kits: { nuevos: 0, actualizados: 1 },
        })
        .map((f) => f.texto),
      [
        "1 nuevo · 1 se actualiza",
        "1 nueva · 0 se actualizan · 1 pasa a baja",
        "0 nuevos · 0 se actualizan",
        "0 nuevos · 1 se actualiza",
      ],
    );
    assert.equal(
      m.filasResumen({
        ...RESUMEN,
        unidades: { nuevos: 0, actualizados: 5, bajas: 0 },
      })[1].texto,
      "0 nuevas · 5 se actualizan",
    );
  });

  test("la hoja y las filas de cada error", () => {
    assert.equal(
      m.textoFilas({ hoja: "Productos", filas: [14] }),
      "Hoja Productos · fila 14",
    );
    assert.equal(
      m.textoFilas({ hoja: "Unidades", filas: [22, 31] }),
      "Hoja Unidades · filas 22 y 31",
    );
    assert.equal(
      m.textoFilas({ hoja: "Unidades", filas: [2, 5, 9] }),
      "Hoja Unidades · filas 2, 5 y 9",
    );
    assert.equal(m.textoFilas({ hoja: "Kits", filas: [] }), "Hoja Kits");
  });

  test("los mensajes de error, de baja con reserva y de éxito", () => {
    assert.equal(
      m.mensajeErrores(3),
      "No se puede importar: 3 filas tienen errores. Corrígelas en el Excel y vuelve a subirlo.",
    );
    assert.equal(
      m.mensajeErrores(1),
      "No se puede importar: 1 fila tiene errores. Corrígela en el Excel y vuelve a subirlo.",
    );
    assert.equal(m.textoMasErrores(12), "y 12 filas más con errores");
    assert.equal(
      m.mensajeBajaConReserva({
        unidad: "Tascam DR-40 #9",
        estudiante: "Ana",
        inicio: "2026-12-17T14:00:00+00:00",
      }),
      "No se puede importar. La Tascam DR-40 #9 no está en el archivo, pero está en la reserva de Ana del jue 17 dic. Cámbiala en esa reserva o agrégala al Excel, y vuelve a subirlo.",
    );
    assert.equal(m.textoVerReserva("Ana"), "Ver la reserva de Ana");
    assert.equal(m.textoVerReserva(null), "Ver la reserva");
    assert.equal(
      m.mensajeImportado(RESUMEN),
      "Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.",
    );
  });

  test("mientras importa, un clic en un enlace no navega", () => {
    const evento = (enEnlace) => {
      const e = { detenido: 0 };
      e.target = { closest: (s) => (s === "a" && enEnlace ? {} : null) };
      e.preventDefault = () => e.detenido++;
      e.stopPropagation = () => e.detenido++;
      return e;
    };
    const enlace = evento(true);
    assert.equal(m.detenerSiImporta(enlace, true), true);
    assert.equal(enlace.detenido, 2);
    const boton = evento(false);
    assert.equal(m.detenerSiImporta(boton, true), false);
    assert.equal(boton.detenido, 0);
    const libre = evento(true);
    assert.equal(m.detenerSiImporta(libre, false), false);
    assert.equal(libre.detenido, 0);
  });

  test("el archivo: .xlsx de hasta 5 MB, y su tamaño", () => {
    const ok = { name: "catalogo-cocoa-dic.XLSX", size: 84 * 1024 };
    assert.equal(m.errorArchivo(ok), null);
    for (const malo of [
      { name: "catalogo.csv", size: 10 },
      { name: "catalogo.xls", size: 10 },
      { name: "grande.xlsx", size: 5 * 1024 * 1024 + 1 },
    ]) {
      assert.equal(
        m.errorArchivo(malo),
        "Sube un Excel (.xlsx) de hasta 5 MB.",
        malo.name,
      );
    }
    assert.equal(m.textoTamano(84 * 1024), "84 KB");
    assert.equal(m.textoTamano(300), "1 KB");
    assert.equal(m.textoTamano(2.5 * 1024 * 1024), "2,5 MB");
  });
});
