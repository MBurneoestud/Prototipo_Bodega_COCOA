const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 23 (CA-2.4.4, DD-20): el selector «Qué reservas» del estudiante, la
// etiqueta de una estación en el carrito y los textos del panel de espacios.

let e;
let carrito;
const cargar = (...partes) =>
  import(
    pathToFileURL(path.join(__dirname, "..", "..", "client", "src", ...partes))
      .href
  );
before(async () => {
  e = await cargar("catalogo", "espacios.js");
  carrito = await cargar("reserva", "carrito.js");
});

const lab = {
  id: 4,
  nombre: "Laboratorio MS-204",
  nombreEn: null,
  estado: "disponible",
  estaciones: [
    { id: 901, numero: 1, etiqueta: "Est. 1", estado: "disponible" },
    { id: 902, numero: 2, etiqueta: "Est. 2", estado: "disponible" },
    { id: 903, numero: 3, etiqueta: "Est. 3", estado: "mantenimiento" },
  ],
};

describe("opcionesEspacio", () => {
  test("«Completo» primero y una talla por estación, con su motivo", () => {
    assert.deepEqual(e.opcionesEspacio(lab), [
      { valor: "completo", texto: "Completo", motivo: null },
      { valor: 901, texto: "Est. 1", motivo: null },
      { valor: 902, texto: "Est. 2", motivo: null },
      { valor: 903, texto: "Est. 3", motivo: "mant." },
    ]);
  });

  test("el espacio completo en uso se ve, pero dice por qué", () => {
    const [completo] = e.opcionesEspacio({ ...lab, estado: "en uso" });
    assert.deepEqual(completo, {
      valor: "completo",
      texto: "Completo",
      motivo: "en uso",
    });
  });
});

describe("botonEspacio", () => {
  test("sin elegir, con el completo y con una estación", () => {
    assert.deepEqual(e.botonEspacio(lab, null, []), {
      etiqueta: "Elige qué reservas",
      deshabilitado: true,
    });
    assert.deepEqual(e.botonEspacio(lab, "completo", []), {
      etiqueta: "Agregar el espacio completo a la reserva",
      deshabilitado: false,
    });
    assert.deepEqual(e.botonEspacio(lab, 902, []), {
      etiqueta: "Agregar estación 2 a la reserva",
      deshabilitado: false,
    });
  });

  test("lo que ya está en el carrito no se agrega otra vez", () => {
    const enCarrito = [
      {
        tipo: "unidad",
        id: 902,
        nombre: "Laboratorio MS-204",
        etiqueta: "Est. 2",
        estacion: 2,
      },
    ];
    // `quitar` (Spec 29): la clave para «Quitar de la reserva» del admin.
    assert.deepEqual(e.botonEspacio(lab, 902, enCarrito), {
      etiqueta: "Ya está en tu reserva",
      deshabilitado: true,
      quitar: "unidad-902",
    });
    // La estación y el espacio completo van aparte (S2 fuera de alcance).
    assert.equal(
      e.botonEspacio(lab, "completo", enCarrito).deshabilitado,
      false,
    );
  });
});

describe("itemDeEspacio y la etiqueta del carrito", () => {
  test("una estación va como unidad con la etiqueta «<espacio> · estación N»", () => {
    const item = e.itemDeEspacio(lab, 902);
    assert.deepEqual(carrito.itemsParaEnviar([item]), [
      { tipo: "unidad", id: 902 },
    ]);
    assert.ok(carrito.esItemValido(item));
    assert.equal(carrito.etiqueta(item), "Laboratorio MS-204 · estación 2");
  });

  test("el espacio completo va como espacio, con su nombre (y nombreEn, Spec 42)", () => {
    const item = e.itemDeEspacio(lab, "completo");
    assert.deepEqual(item, {
      tipo: "espacio",
      id: 4,
      nombre: "Laboratorio MS-204",
      nombreEn: null,
    });
    assert.equal(
      e.itemDeEspacio({ ...lab, nombreEn: "MS-204 Lab" }, "completo").nombreEn,
      "MS-204 Lab",
    );
    assert.equal(carrito.etiqueta(item), "Laboratorio MS-204");
  });
});

describe("textos del panel", () => {
  test("textoEstaciones", () => {
    assert.equal(e.textoEstaciones(0), "Sin estaciones");
    assert.equal(e.textoEstaciones(1), "1 estación");
    assert.equal(e.textoEstaciones(3), "3 estaciones");
  });

  test("mensajeGuardado agrega la segunda oración solo si cambió la casilla", () => {
    assert.equal(
      e.mensajeGuardado("Estudio de TV", false, true),
      "Guardaste los cambios de Estudio de TV. Ya no aparece en el catálogo del estudiante.",
    );
    assert.equal(
      e.mensajeGuardado("Estudio de TV", true, false),
      "Guardaste los cambios de Estudio de TV. Ya aparece en el catálogo del estudiante.",
    );
    assert.equal(
      e.mensajeGuardado("Estudio de TV", true, true),
      "Guardaste los cambios de Estudio de TV.",
    );
  });

  test("tituloUnidad y rutaVolverUnidad para una estación y una unidad suelta", () => {
    const estacion = {
      id: 902,
      numero: 2,
      producto: { id: 90, nombre: "Estación · Laboratorio MS-204" },
      espacio: { id: 4, nombre: "Laboratorio MS-204" },
    };
    const suelta = {
      id: 1,
      numero: 2,
      producto: { id: 31, nombre: "Tascam DR-40" },
    };
    assert.equal(e.tituloUnidad(estacion), "Laboratorio MS-204 · estación 2");
    assert.equal(e.tituloUnidad(suelta), "Tascam DR-40 #2");
    assert.equal(e.rutaVolverUnidad(estacion), "/admin/espacios/4");
    assert.equal(e.rutaVolverUnidad(suelta), "/admin/catalogo/31");
    assert.equal(e.nombreVolverUnidad(estacion), "Laboratorio MS-204");
    assert.equal(e.nombreVolverUnidad(suelta), "Tascam DR-40");
  });
});

describe("Spec 25 (CA-3.2.6): espacio y estaciones ocupados", () => {
  const ocupado = (estados) => ({
    ...lab,
    estado: "en uso",
    estaciones: lab.estaciones.map((s, i) => ({ ...s, estado: estados[i] })),
  });

  test("con una estación libre, «Completo» en uso no bloquea la tarjeta", () => {
    const l = ocupado(["disponible", "en uso", "mantenimiento"]);
    assert.equal(e.todoOcupado(l), false);
    assert.deepEqual(e.botonEspacio(l, 901, []), {
      etiqueta: "Agregar estación 1 a la reserva",
      deshabilitado: false,
    });
  });

  test("con todo ocupado, el botón dice «En uso en tus fechas»", () => {
    const l = ocupado(["en uso", "en uso", "mantenimiento"]);
    assert.equal(e.todoOcupado(l), true);
    assert.deepEqual(e.botonEspacio(l, null, []), {
      etiqueta: "En uso en tus fechas",
      deshabilitado: true,
    });
  });
});
