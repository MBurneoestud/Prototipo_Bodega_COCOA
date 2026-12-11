const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Lógica de «Editar la reserva» y «Agregar un ítem» (Spec 20), sin React ni DOM.

let e;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "reserva",
    "edicion.js",
  );
  e = await import(pathToFileURL(archivo).href);
});

const DR05 = (id, numero) => ({
  tipo: "unidad",
  id,
  cantidad: 1,
  etiqueta: `Grabadora portátil Tascam DR-05 #${numero}`,
  productoId: 30,
  grupo: "Grabadora portátil Tascam DR-05",
  numero,
});
const STAND = {
  tipo: "cantidad",
  id: 5,
  cantidad: 3,
  etiqueta: "3 × Avenger Steel Baby Stand",
  productoId: 5,
  grupo: "Avenger Steel Baby Stand",
  numero: null,
};

const RESERVA = {
  id: 41,
  estado: "pendiente",
  inicio: "2026-12-03T14:00:00.000Z",
  fin: "2026-12-03T18:00:00.000Z",
  estudiante: { nombre: "Bruno Andrade", semestre: 4 },
  items: [DR05(301, 1), STAND],
};

const CATALOGO = {
  rango: { inicio: RESERVA.inicio, fin: RESERVA.fin },
  pestanas: {
    camaras: [],
    audio: [
      {
        id: 30,
        nombre: "Grabadora portátil Tascam DR-05",
        tipo: "unidad",
        unidades: [
          {
            id: 301,
            etiqueta: "#1",
            estado: "en uso",
            quien: "Ana",
            rango: {
              inicio: "2026-12-03T18:00:00.000Z",
              fin: "2026-12-03T21:00:00.000Z",
            },
          },
          { id: 302, etiqueta: "#2", estado: "disponible" },
          { id: 303, etiqueta: "#3", estado: "en uso", quien: "Carla" },
          { id: 304, etiqueta: "#4", estado: "mantenimiento" },
        ],
      },
    ],
    luces: [
      {
        id: 5,
        nombre: "Avenger Steel Baby Stand",
        tipo: "cantidad",
        libres: 4,
      },
    ],
    otros: [],
    kits: [
      { id: 4, nombre: "KIT Sony PXW-Z90V #1", estado: "disponible" },
      {
        id: 6,
        nombre: "KIT Sony PXW-Z90V #2",
        estado: "en uso",
        quien: "Diego",
      },
      { id: 7, nombre: "KIT FS5 FICCIÓN #1", estado: "disponible" },
    ],
    espacios: [{ id: 2, nombre: "Estudio Podcast", estado: "disponible" }],
  },
};

describe("borrador", () => {
  test("se crea con los ítems de la reserva, ninguno nuevo", () => {
    const b = e.crearBorrador(RESERVA);
    assert.equal(b.reservaId, 41);
    assert.deepEqual(
      b.items.map((i) => [i.id, i.nuevo]),
      [
        [301, false],
        [5, false],
      ],
    );
  });

  test("cambiar la unidad por otra del mismo producto", () => {
    const b = e.cambiarUnidad(e.crearBorrador(RESERVA), 0, {
      id: 302,
      etiqueta: "#2",
    });
    assert.equal(b.items[0].id, 302);
    assert.equal(b.items[0].numero, 2);
    assert.equal(b.items[0].etiqueta, "Grabadora portátil Tascam DR-05 #2");
  });

  test("cambiar un kit por otro con el mismo nombre base", () => {
    const kit = {
      tipo: "kit",
      id: 4,
      cantidad: 1,
      etiqueta: "KIT Sony PXW-Z90V #1",
      productoId: null,
      grupo: "KIT Sony PXW-Z90V",
      numero: 1,
      piezas: ["Sony PXW-Z90V #3"],
    };
    const b = e.cambiarUnidad(
      e.crearBorrador({ ...RESERVA, items: [kit] }),
      0,
      { id: 6, etiqueta: "#2", nombre: "KIT Sony PXW-Z90V #2" },
    );
    assert.deepEqual(
      [b.items[0].id, b.items[0].etiqueta],
      [6, "KIT Sony PXW-Z90V #2"],
    );
    // Spec 25: las piezas del #1 no se muestran en el #2; al volver, sí.
    assert.equal(b.items[0].piezas, undefined);
    const vuelta = e.cambiarUnidad(
      e.crearBorrador({ ...RESERVA, items: [kit] }),
      0,
      {
        id: 4,
        etiqueta: "#1",
        nombre: "KIT Sony PXW-Z90V #1",
      },
    );
    assert.deepEqual(vuelta.items[0].piezas, ["Sony PXW-Z90V #3"]);
  });

  test("la cantidad va de 1 al máximo y la etiqueta la nombra", () => {
    let b = e.crearBorrador(RESERVA);
    b = e.cambiarCantidad(b, 1, 2);
    assert.equal(b.items[1].cantidad, 2);
    assert.equal(b.items[1].etiqueta, "2 × Avenger Steel Baby Stand");
    assert.equal(e.cambiarCantidad(b, 1, 0).items[1].cantidad, 1);
  });

  test("quitar, pero nunca el único ítem", () => {
    let b = e.crearBorrador(RESERVA);
    b = e.quitarItem(b, 0);
    assert.deepEqual(
      b.items.map((i) => i.id),
      [5],
    );
    assert.equal(e.sePuedeQuitar(b), false);
    assert.deepEqual(
      e.quitarItem(b, 0).items.map((i) => i.id),
      [5],
    );
  });

  test("agregar marca el ítem como nuevo y no repite", () => {
    let b = e.crearBorrador(RESERVA);
    b = e.agregarAlBorrador(b, DR05(302, 2));
    assert.deepEqual(
      b.items.map((i) => [i.id, i.nuevo]),
      [
        [301, false],
        [5, false],
        [302, true],
      ],
    );
    assert.equal(e.agregarAlBorrador(b, DR05(302, 2)).items.length, 3);
    assert.equal(e.estaEnBorrador(b, "unidad", 302), true);
    assert.equal(e.estaEnBorrador(b, "kit", 302), false);
  });

  test("la lista que se envía con PUT", () => {
    const b = e.cambiarCantidad(e.crearBorrador(RESERVA), 1, 2);
    assert.deepEqual(e.paraGuardar(b), [
      { tipo: "unidad", id: 301, cantidad: 1 },
      { tipo: "cantidad", id: 5, cantidad: 2 },
    ]);
  });
});

describe("selector de unidades", () => {
  test("las unidades del producto, con quién ocupa cada una", () => {
    const opciones = e.opcionesDe(CATALOGO, DR05(301, 1));
    assert.deepEqual(
      opciones.map((o) => [
        o.id,
        o.etiqueta,
        o.elegida,
        o.deshabilitada,
        o.nota,
      ]),
      [
        [301, "#1", true, false, "Ana"],
        [302, "#2", false, false, null],
        [303, "#3", false, true, "Carla"],
        [304, "#4", false, true, "mant."],
      ],
    );
  });

  test("los kits con el mismo nombre base", () => {
    const kit = { tipo: "kit", id: 4, grupo: "KIT Sony PXW-Z90V", numero: 1 };
    const opciones = e.opcionesDe(CATALOGO, kit);
    assert.deepEqual(
      opciones.map((o) => [o.id, o.etiqueta, o.deshabilitada, o.nota]),
      [
        [4, "#1", false, null],
        [6, "#2", true, "Diego"],
      ],
    );
  });

  test("sin catálogo, solo la elegida", () => {
    const opciones = e.opcionesDe(null, DR05(301, 1));
    assert.deepEqual(
      opciones.map((o) => [o.id, o.etiqueta, o.elegida]),
      [[301, "#1", true]],
    );
  });

  test("el choque de la elegida, con el rango de la otra reserva", () => {
    assert.equal(
      e.textoChoqueElegida(CATALOGO, DR05(301, 1)),
      "#1 choca con la reserva de Ana (jue 3 dic · 13:00 – 16:00).",
    );
    assert.equal(e.textoChoqueElegida(CATALOGO, DR05(302, 2)), null);
  });

  test("el máximo de un ítem por cantidad es lo libre", () => {
    assert.equal(e.maximoCantidad(CATALOGO, STAND), 4);
    // Sin catálogo, no se sube de lo que ya tiene.
    assert.equal(e.maximoCantidad(null, STAND), 3);
  });
});

describe("agregar un ítem", () => {
  test("una unidad del catálogo, como ítem del borrador", () => {
    const producto = CATALOGO.pestanas.audio[0];
    assert.deepEqual(
      e.itemDeUnidad(producto, producto.unidades[1]),
      DR05(302, 2),
    );
  });

  test("un ítem por cantidad, un kit y un espacio", () => {
    assert.deepEqual(e.itemDeCantidad(CATALOGO.pestanas.luces[0], 2), {
      tipo: "cantidad",
      id: 5,
      cantidad: 2,
      etiqueta: "2 × Avenger Steel Baby Stand",
      productoId: 5,
      grupo: "Avenger Steel Baby Stand",
      numero: null,
    });
    assert.deepEqual(e.itemEntero("kit", CATALOGO.pestanas.kits[1]), {
      tipo: "kit",
      id: 6,
      cantidad: 1,
      etiqueta: "KIT Sony PXW-Z90V #2",
      productoId: null,
      grupo: "KIT Sony PXW-Z90V",
      numero: 2,
    });
    assert.equal(
      e.itemEntero("espacio", CATALOGO.pestanas.espacios[0]).grupo,
      null,
    );
  });

  test("debajo de cada unidad: «esta» si ya está, quién la ocupa, o mant.", () => {
    const b = e.crearBorrador(RESERVA);
    const producto = CATALOGO.pestanas.audio[0];
    assert.deepEqual(
      producto.unidades.map((u) => e.notaAlAgregar(b, u)),
      ["esta", null, "Carla", "mant."],
    );
    assert.deepEqual(
      producto.unidades.map((u) => e.sePuedeAgregar(b, u)),
      [false, true, false, false],
    );
  });
});

describe("textos", () => {
  test("títulos y mensajes con el primer nombre", () => {
    assert.equal(e.tituloEditar(RESERVA), "Editar la reserva de Bruno");
    assert.equal(
      e.tituloEditar({ ...RESERVA, editable: false }),
      "Reserva de Bruno",
    );
    assert.equal(
      e.mensajeGuardada(RESERVA),
      "Guardaste los cambios de la reserva de Bruno.",
    );
    assert.equal(e.volverAEditar(RESERVA), "← Editar la reserva de Bruno");
  });

  test("último ítem: en una aprobada, sin «recházala»", () => {
    assert.equal(
      e.textoUltimoItem("pendiente"),
      "No puedes quitar el único ítem. Si la reserva ya no sirve, recházala.",
    );
    assert.equal(
      e.textoUltimoItem("aprobada"),
      "No puedes quitar el único ítem.",
    );
  });

  test("aviso de una reserva que no se modifica, con el estado exacto", () => {
    assert.equal(
      e.textoNoEditable("no retirada"),
      "Solo se modifican las reservas pendientes o aprobadas. Esta está «No retirada».",
    );
  });

  test("una línea de «Cambios» y «Modificada por…» en hora de Ecuador", () => {
    assert.equal(
      e.textoCambio({ en: "2026-12-02T16:40:00.000Z", por: "Luis Daniel" }),
      "mié 2 dic · 11:40 · Luis Daniel",
    );
    assert.equal(
      e.textoModificada({ por: "Santiago", en: "2026-12-02T20:20:00.000Z" }),
      "Modificada por Santiago · mié 2 dic · 15:20",
    );
    assert.equal(e.textoModificada(null), null);
  });

  test("«Libre el jue 3 dic · 09:00 – 13:00»", () => {
    assert.equal(e.textoLibre(RESERVA), "Libre el jue 3 dic · 09:00 – 13:00");
  });
});
