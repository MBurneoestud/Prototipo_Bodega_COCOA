const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 31 (HU-3.8; S59, DD-28): buscar en el catálogo del estudiante.

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let busqueda;
before(async () => {
  busqueda = await importar("catalogo", "busqueda.js");
});

// Catálogo como lo da GET /api/catalogo: las pestañas en desorden a propósito.
function catalogo() {
  return {
    kits: [
      { id: 4, nombre: "KIT Sony PXW-Z90V #1", estado: "disponible" },
      { id: 9, nombre: "KIT FICCIÓN Nro. 1", estado: "disponible" },
    ],
    audio: [
      {
        id: 12,
        nombre: "Grabadora portátil Tascam DR-05",
        tipo: "unidad",
        descripcion: "Sony no está en el nombre",
        unidades: [
          { id: 121, etiqueta: "#1", estado: "disponible" },
          { id: 122, etiqueta: "#2", estado: "en uso" },
        ],
      },
      { id: 13, nombre: "Tascam DR-40", tipo: "unidad", unidades: [] },
    ],
    camaras: [
      {
        id: 30,
        nombre: "Sony PXW-Z90V",
        tipo: "unidad",
        // La #8 está dañada: la API no la trae (RN-28).
        unidades: [
          { id: 303, etiqueta: "#3", estado: "en uso" },
          { id: 305, etiqueta: "#5", estado: "mantenimiento" },
        ],
      },
      { id: 31, nombre: "Cámara Canon", tipo: "unidad", unidades: [] },
    ],
    espacios: [
      {
        id: 2,
        nombre: "Set de televisión",
        nombreEn: "TV studio",
        estado: "disponible",
      },
    ],
  };
}

const resumen = (resultados) =>
  resultados.map((r) => [r.pestana, r.item.nombre]);

describe("Spec 31 · normalizarBusqueda", () => {
  test("sin espacios en los extremos, minúsculas y sin tildes", () => {
    assert.equal(busqueda.normalizarBusqueda("  Cámara "), "camara");
    assert.equal(busqueda.normalizarBusqueda("FICCIÓN"), "ficcion");
    assert.equal(busqueda.normalizarBusqueda("Pingüino"), "pinguino");
    assert.equal(busqueda.normalizarBusqueda(""), "");
    assert.equal(busqueda.normalizarBusqueda("   "), "");
  });
});

describe("Spec 31 · buscarEnCatalogo", () => {
  test("CA-31.1: «tascam», «TASCAM» y « Tascam » encuentran las dos Tascam en Audio", () => {
    for (const texto of ["tascam", "TASCAM", " Tascam "]) {
      assert.deepEqual(
        resumen(busqueda.buscarEnCatalogo(catalogo(), texto, "es")),
        [
          ["audio", "Grabadora portátil Tascam DR-05"],
          ["audio", "Tascam DR-40"],
        ],
      );
    }
  });

  test("CA-31.1: «sony» trae la cámara antes que el kit, sin buscar en la descripción", () => {
    assert.deepEqual(
      resumen(busqueda.buscarEnCatalogo(catalogo(), "sony", "es")),
      [
        ["camaras", "Sony PXW-Z90V"],
        ["kits", "KIT Sony PXW-Z90V #1"],
      ],
    );
  });

  test("CA-31.2: sin tildes ni mayúsculas", () => {
    assert.deepEqual(
      resumen(busqueda.buscarEnCatalogo(catalogo(), "camara", "es")),
      [["camaras", "Cámara Canon"]],
    );
    assert.deepEqual(
      resumen(busqueda.buscarEnCatalogo(catalogo(), "ficcion", "es")),
      [["kits", "KIT FICCIÓN Nro. 1"]],
    );
  });

  test("CA-31.2: el nombre en el idioma de la pantalla (S50)", () => {
    assert.deepEqual(
      resumen(busqueda.buscarEnCatalogo(catalogo(), "studio", "en")),
      [["espacios", "Set de televisión"]],
    );
    assert.deepEqual(busqueda.buscarEnCatalogo(catalogo(), "studio", "es"), []);
    // Sin nombreEn, en inglés se busca en el español.
    assert.equal(
      busqueda.buscarEnCatalogo(catalogo(), "tascam", "en").length,
      2,
    );
  });

  test("CA-31.2: vacío o de solo espacios → []", () => {
    assert.deepEqual(busqueda.buscarEnCatalogo(catalogo(), "", "es"), []);
    assert.deepEqual(busqueda.buscarEnCatalogo(catalogo(), "   ", "es"), []);
    assert.deepEqual(
      busqueda.buscarEnCatalogo(catalogo(), undefined, "es"),
      [],
    );
  });

  test("CA-31.3: el ítem es el mismo objeto de su pestaña, con sus estados", () => {
    const pestanas = catalogo();
    const [camara] = busqueda.buscarEnCatalogo(pestanas, "pxw", "es");
    assert.equal(camara.item, pestanas.camaras[0]);
    assert.deepEqual(
      camara.item.unidades.map((u) => [u.etiqueta, u.estado]),
      [
        ["#3", "en uso"],
        ["#5", "mantenimiento"],
      ],
    );
  });

  test("una pestaña que no llega (día de solo espacios) no rompe la búsqueda (Spec 31)", () => {
    const pestanas = { espacios: catalogo().espacios };
    assert.deepEqual(
      resumen(busqueda.buscarEnCatalogo(pestanas, "television", "es")),
      [["espacios", "Set de televisión"]],
    );
  });
});

// ---------------------------------------------------------------- Spec 32
// HU-4.10 (S60, DD-29): buscar en Solicitudes y en Cuentas.

// La bandeja como la da GET /api/admin/reservas, por sección.
function bandeja() {
  const reserva = (id, nombre, items, extra = {}) => ({
    id,
    nombre,
    nota: null,
    profesor: false,
    items,
    ...extra,
  });
  return {
    pendientes: [
      reserva(1, "Ana Torres", [{ etiqueta: "Sony PXW-Z90V #4" }]),
      reserva(2, "Bruno Andrade", [{ etiqueta: "Tascam DR-40 #1" }]),
    ],
    aprobadas: [
      reserva(3, "Bruno Andrade", [{ etiqueta: "2 × Trípode Manfrotto" }]),
      reserva(4, "Diego Salazar", [
        {
          etiqueta: "KIT Sony PXW-Z90V #1",
          piezas: ["Sony PXW-Z90V #4", "Trípode Manfrotto #2"],
        },
      ]),
      reserva(
        5,
        "Prof. Ramírez · Ficción II",
        [{ etiqueta: "Set de televisión" }],
        {
          nota: "Prof. Ramírez · Ficción II",
          profesor: true,
        },
      ),
    ],
    retiradas: [reserva(6, "Bruno Andrade", [{ etiqueta: "Canon C70 #2" }])],
  };
}

const ids = (reservas) => reservas.map((r) => r.id);

describe("Spec 32 · filtrarReservas (CA-32.2)", () => {
  test("«bruno» deja solo las de Bruno, en sus secciones", () => {
    const b = bandeja();
    assert.deepEqual(ids(busqueda.filtrarReservas(b.pendientes, "bruno")), [2]);
    assert.deepEqual(ids(busqueda.filtrarReservas(b.aprobadas, "bruno")), [3]);
    assert.deepEqual(ids(busqueda.filtrarReservas(b.retiradas, "BRUNO")), [6]);
  });

  test("«sony pxw-z90v #4» encuentra la de Ana (suelta) y la de Diego (dentro del kit, DD-22)", () => {
    const b = bandeja();
    const todas = [...b.pendientes, ...b.aprobadas, ...b.retiradas];
    assert.deepEqual(
      ids(busqueda.filtrarReservas(todas, "sony pxw-z90v #4")),
      [1, 4],
    );
  });

  test("la nota de un profesor (DD-26), sin tildes", () => {
    const b = bandeja();
    assert.deepEqual(
      ids(busqueda.filtrarReservas(b.aprobadas, "ramirez")),
      [5],
    );
  });

  test("la nota de una reserva de estudiante no cuenta: «bruno» no trae la de Ana", () => {
    const deAna = {
      id: 7,
      nombre: "Ana Torres",
      nota: "Grabo con Bruno",
      profesor: false,
      items: [{ etiqueta: "Canon C70 #1" }],
    };
    assert.deepEqual(busqueda.filtrarReservas([deAna], "bruno"), []);
  });
  test("vacío → la lista completa, la misma", () => {
    const b = bandeja();
    assert.equal(busqueda.filtrarReservas(b.pendientes, "  "), b.pendientes);
  });
});

describe("Spec 32 · filtrarCuentas (CA-32.6)", () => {
  const cuentas = [
    { id: "a", nombre: "José Ramírez", correo: "jramirez@estud.usfq.edu.ec" },
    {
      id: "b",
      nombre: "Daniela Ortiz",
      correo: "daniela.ortiz.ramirez@estud.usfq.edu.ec",
    },
    { id: "c", nombre: "Bruno Andrade", correo: "bandrade@estud.usfq.edu.ec" },
  ];
  const deCuentas = (texto) =>
    busqueda.filtrarCuentas(cuentas, texto).map((c) => c.id);

  test("por nombre o por correo, sin mayúsculas ni tildes", () => {
    assert.deepEqual(deCuentas("ramirez"), ["a", "b"]);
    assert.deepEqual(deCuentas("RAMÍREZ"), ["a", "b"]);
    assert.deepEqual(deCuentas("ortiz.ram"), ["b"]);
    assert.deepEqual(deCuentas("zapata"), []);
  });

  test("vacío → la lista completa", () => {
    assert.equal(busqueda.filtrarCuentas(cuentas, ""), cuentas);
  });
});
