const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Carrito de la reserva (Spec 09, CA-09.8) y su guardado en el teléfono (CA-3.3.5).

const raiz = path.join(__dirname, "..", "..", "client", "src");
let c;
let almacen;
before(async () => {
  c = await import(
    pathToFileURL(path.join(raiz, "reserva", "carrito.js")).href
  );
  almacen = await import(
    pathToFileURL(path.join(raiz, "reserva", "almacen.js")).href
  );
});

const OCULUS_1 = {
  tipo: "unidad",
  id: 181,
  nombre: "Oculus quest",
  etiqueta: "#1",
};
const OCULUS_2 = {
  tipo: "unidad",
  id: 182,
  nombre: "Oculus quest",
  etiqueta: "#2",
};
const AVENGER = (cantidad) => ({
  tipo: "cantidad",
  id: 5,
  nombre: "Avenger Steel Baby Stand",
  cantidad,
});
const KIT = { tipo: "kit", id: 4, nombre: "KIT Sony PXW-Z90V #1" };
const PODCAST = { tipo: "espacio", id: 2, nombre: "Estudio Podcast" };

describe("carrito.js (CA-09.8)", () => {
  test("#1, #2, 3 Avenger y otra vez la #2: tres líneas y 5 ítems; sin la #1, 4", () => {
    let items = [];
    items = c.agregarItem(items, OCULUS_1);
    items = c.agregarItem(items, OCULUS_2);
    items = c.agregarItem(items, AVENGER(3));
    items = c.agregarItem(items, OCULUS_2);
    assert.equal(items.length, 3);
    assert.equal(items.filter((i) => i.id === 182).length, 1);
    assert.deepEqual(c.resumenCarrito(items), { lineas: 3, piezas: 5 });

    items = c.quitarItem(items, c.claveItem(OCULUS_1));
    assert.deepEqual(c.resumenCarrito(items), { lineas: 2, piezas: 4 });
  });

  test("las etiquetas son las de DESIGN.md", () => {
    assert.equal(c.etiqueta(OCULUS_2), "Oculus quest #2");
    assert.equal(c.etiqueta(AVENGER(3)), "3 × Avenger Steel Baby Stand");
    assert.equal(c.etiqueta(KIT), "KIT Sony PXW-Z90V #1");
    assert.equal(c.etiqueta(PODCAST), "Estudio Podcast");
  });

  test("CA-42.10: en español, con nombreEn, la etiqueta sigue en español", () => {
    assert.equal(
      c.etiqueta({ ...OCULUS_2, nombreEn: "Oculus headset" }),
      "Oculus quest #2",
    );
    assert.equal(
      c.etiqueta({ ...AVENGER(2), nombreEn: "Baby stand" }),
      "2 × Avenger Steel Baby Stand",
    );
    assert.equal(
      c.etiqueta({ ...PODCAST, nombreEn: "Podcast Studio" }),
      "Estudio Podcast",
    );
  });

  test("CA-42.10: esItemValido acepta nombreEn como texto, null o ausente", () => {
    assert.equal(c.esItemValido(OCULUS_2), true);
    assert.equal(c.esItemValido({ ...OCULUS_2, nombreEn: null }), true);
    assert.equal(c.esItemValido({ ...OCULUS_2, nombreEn: "Oculus" }), true);
    assert.equal(c.esItemValido({ ...OCULUS_2, nombreEn: 3 }), false);
  });

  test("el mismo producto por cantidad suma a su línea, hasta el máximo", () => {
    let items = c.agregarItem([], AVENGER(3), { maximo: 13 });
    items = c.agregarItem(items, AVENGER(4), { maximo: 13 });
    assert.deepEqual(items, [{ ...AVENGER(7) }]);
    items = c.agregarItem(items, AVENGER(10), { maximo: 13 });
    assert.equal(items[0].cantidad, 13);
  });

  test("kits y espacios van una sola vez y cuentan 1", () => {
    let items = c.agregarItem([], KIT);
    items = c.agregarItem(items, KIT);
    items = c.agregarItem(items, PODCAST);
    assert.deepEqual(c.resumenCarrito(items), { lineas: 2, piezas: 2 });
    assert.equal(c.estaEnCarrito(items, "kit", 4), true);
    assert.equal(c.estaEnCarrito(items, "kit", 5), false);
  });

  test("no modifica la lista que recibe", () => {
    const items = Object.freeze([Object.freeze({ ...OCULUS_1 })]);
    assert.doesNotThrow(() => c.agregarItem(items, OCULUS_2));
    assert.doesNotThrow(() => c.quitarItem(items, "unidad-181"));
  });

  test("solo guarda lo que la API necesita para enviar", () => {
    assert.deepEqual(c.itemsParaEnviar([OCULUS_2, AVENGER(3), KIT]), [
      { tipo: "unidad", id: 182 },
      { tipo: "cantidad", id: 5, cantidad: 3 },
      { tipo: "kit", id: 4 },
    ]);
  });
});

// Spec 26 (CA-26.4): el carrito del wireframe contra el catálogo del vie 4 dic.
const SONY_2 = {
  tipo: "unidad",
  id: 12,
  nombre: "Sony PXW-Z90V",
  etiqueta: "#2",
};
const GODOX = { tipo: "kit", id: 7, nombre: "KIT GODOX foto estudio #1" };
const EST_2 = {
  tipo: "unidad",
  id: 902,
  nombre: "Laboratorio MS-204",
  etiqueta: "Est. 2",
  estacion: 2,
};
const LAB = { tipo: "espacio", id: 4, nombre: "Laboratorio MS-204" };

function catalogo({
  sony2 = "disponible",
  godox = "disponible",
  podcast = "disponible",
  libresAvenger = 13,
  est2 = "disponible",
  lab = "disponible",
} = {}) {
  return {
    camaras: [
      {
        id: 3,
        tipo: "unidad",
        nombre: "SONY PXW-Z90V",
        unidades: [
          { id: 11, etiqueta: "#1", estado: "disponible" },
          { id: 12, etiqueta: "#2", estado: sony2 },
        ],
      },
    ],
    audio: [],
    luces: [
      {
        id: 5,
        tipo: "cantidad",
        nombre: "Avenger Steel Baby Stand",
        libres: libresAvenger,
      },
    ],
    otros: [],
    kits: [{ id: 7, nombre: "KIT GODOX foto estudio #1", estado: godox }],
    espacios: [
      { id: 2, nombre: "Estudio Podcast", estado: podcast, estaciones: [] },
      {
        id: 4,
        nombre: "Laboratorio MS-204",
        estado: lab,
        estaciones: [
          { id: 901, numero: 1, etiqueta: "Est. 1", estado: "disponible" },
          { id: 902, numero: 2, etiqueta: "Est. 2", estado: est2 },
        ],
      },
    ],
  };
}

describe("itemsNoLibres (CA-26.4)", () => {
  const CARRITO = [SONY_2, GODOX, PODCAST, AVENGER(3)];

  test("#2 en uso, kit sin piezas, 2 Avenger: tres marcas, sin el Podcast", () => {
    const pestanas = catalogo({
      sony2: "en uso",
      godox: "faltan piezas",
      libresAvenger: 2,
    });
    assert.deepEqual(c.itemsNoLibres(CARRITO, pestanas), [
      { clave: "unidad-12", motivo: "enUso" },
      { clave: "kit-7", motivo: "faltanPiezas" },
      { clave: "cantidad-5", motivo: { soloQuedan: 2 } },
    ]);
  });

  test("todo libre: lista vacía (CA-26.6)", () => {
    assert.deepEqual(c.itemsNoLibres(CARRITO, catalogo()), []);
  });

  test("un ítem que ya no está en el catálogo da «noEsta»", () => {
    const pestanas = catalogo();
    pestanas.kits = [];
    pestanas.luces = [];
    assert.deepEqual(c.itemsNoLibres([GODOX, AVENGER(1)], pestanas), [
      { clave: "kit-7", motivo: "noEsta" },
      { clave: "cantidad-5", motivo: "noEsta" },
    ]);
    // Fuera de su horario especial (Spec 24): está, pero no se puede reservar.
    pestanas.espacios[0] = { ...pestanas.espacios[0], fueraDeHorario: true };
    assert.deepEqual(c.itemsNoLibres([PODCAST], pestanas), [
      { clave: "espacio-2", motivo: "noEsta" },
    ]);
    assert.deepEqual(c.itemsNoLibres([PODCAST], undefined), [
      { clave: "espacio-2", motivo: "noEsta" },
    ]);
  });

  test("mantenimiento, estación ocupada, espacio en uso y ninguno libre", () => {
    const pestanas = catalogo({
      sony2: "mantenimiento",
      est2: "en uso",
      lab: "en uso",
      libresAvenger: 0,
    });
    assert.deepEqual(
      c.itemsNoLibres([SONY_2, EST_2, LAB, AVENGER(1)], pestanas),
      [
        { clave: "unidad-12", motivo: "mant" },
        { clave: "unidad-902", motivo: "enUso" },
        { clave: "espacio-4", motivo: "enUso" },
        { clave: "cantidad-5", motivo: { soloQuedan: 0 } },
      ],
    );
  });

  test("pedir justo lo libre no marca nada", () => {
    const pestanas = catalogo({ libresAvenger: 3 });
    assert.deepEqual(c.itemsNoLibres([AVENGER(3)], pestanas), []);
  });
});

describe("textos del carrito con ítems no libres (CA-26.5, CA-26.7)", () => {
  test("barra: el total cuenta piezas y «no libres» cuenta líneas", () => {
    const items = [SONY_2, GODOX, PODCAST, AVENGER(3)];
    assert.equal(c.textoResumen(items, 3), "6 ítems · 3 no libres");
    assert.equal(c.textoResumen(items, 1), "6 ítems · 1 no libre");
    assert.equal(c.textoResumen(items, 0), "6 ítems · mismas fechas");
    assert.equal(c.textoResumen([GODOX], 1), "1 ítem · 1 no libre");
    assert.equal(c.textoResumen([GODOX]), "1 ítem · mismas fechas");
  });

  test("motivos de cada ítem", () => {
    assert.deepEqual(
      [
        "enUso",
        "mant",
        "faltanPiezas",
        "noEsta",
        { soloQuedan: 2 },
        { soloQuedan: 1 },
        { soloQuedan: 0 },
      ].map(c.textoMotivo),
      [
        "Ya no está libre en tus fechas",
        "Está en mantenimiento",
        "Falta una pieza en tus fechas",
        "Ya no se puede reservar en tus fechas",
        "Solo quedan 2 libres en tus fechas",
        "Solo queda 1 libre en tus fechas",
        "Ya no quedan libres en tus fechas",
      ],
    );
  });

  test("mensajes del catálogo, de Revisar y de Tus fechas, en singular y plural", () => {
    assert.equal(
      c.textoNoLibres("catalogo", 2),
      "2 ítems de tu reserva ya no están libres en las nuevas fechas. Revísalos antes de enviar.",
    );
    assert.equal(
      c.textoNoLibres("catalogo", 1),
      "1 ítem de tu reserva ya no está libre en las nuevas fechas. Revísalo antes de enviar.",
    );
    assert.equal(
      c.textoNoLibres("revisar", 2),
      "2 ítems ya no están libres en tus fechas. Quítalos o cambia las fechas.",
    );
    assert.equal(
      c.textoNoLibres("revisar", 1),
      "1 ítem ya no está libre en tus fechas. Quítalo o cambia las fechas.",
    );
    assert.equal(
      c.textoNoLibres("ayuda", 2),
      "Quita los 2 ítems que no están libres o cambia las fechas.",
    );
    assert.equal(
      c.textoNoLibres("ayuda", 1),
      "Quita el ítem que no está libre o cambia las fechas.",
    );
    assert.equal(
      c.textoConItems(3),
      "Tienes 3 ítems en tu reserva. Si cambias las fechas, te diremos cuáles ya no están libres.",
    );
    assert.equal(
      c.textoConItems(1),
      "Tienes 1 ítem en tu reserva. Si cambias las fechas, te diremos si ya no está libre.",
    );
  });
});

describe("almacen: el carrito sigue al recargar (CA-3.3.5)", () => {
  const memoria = () => {
    const datos = new Map();
    return {
      getItem: (k) => (datos.has(k) ? datos.get(k) : null),
      setItem: (k, v) => datos.set(k, String(v)),
      removeItem: (k) => datos.delete(k),
      datos,
    };
  };

  test("guarda y vuelve a leer el carrito, junto al rango", () => {
    const m = memoria();
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    almacen.guardarCarrito([OCULUS_2, AVENGER(3)], m);
    // «Recargar»: se vuelve a leer del mismo almacén.
    assert.deepEqual(almacen.leerCarrito(m), [OCULUS_2, AVENGER(3)]);
    assert.deepEqual(almacen.leerRango(m), { inicio: "a", fin: "b" });
    assert.ok(JSON.parse(m.datos.get("cocoa.reserva")).actualizadoEn);
  });

  test("cambiar el rango no borra el carrito (recorte del 2 dic)", () => {
    const m = memoria();
    almacen.guardarCarrito([KIT], m);
    almacen.guardarRango({ inicio: "c", fin: "d" }, m);
    assert.deepEqual(almacen.leerCarrito(m), [KIT]);
  });

  test("vaciar deja el carrito vacío y conserva el rango", () => {
    const m = memoria();
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    almacen.guardarCarrito([KIT], m);
    almacen.vaciarCarrito(m);
    assert.deepEqual(almacen.leerCarrito(m), []);
    assert.deepEqual(almacen.leerRango(m), { inicio: "a", fin: "b" });
  });

  test("sin carrito, o con algo que no es una lista de ítems, da []", () => {
    const m = memoria();
    assert.deepEqual(almacen.leerCarrito(m), []);
    m.setItem("cocoa.reserva", JSON.stringify({ items: "x" }));
    assert.deepEqual(almacen.leerCarrito(m), []);
    m.setItem(
      "cocoa.reserva",
      JSON.stringify({ items: [{ tipo: "nada" }, KIT] }),
    );
    assert.deepEqual(almacen.leerCarrito(m), [KIT]);
    assert.deepEqual(almacen.leerCarrito(undefined), []);
  });

  // Spec 33, CA-33.2: la nota de «Revisar y enviar» vive junto al carrito.
  test("guarda y vuelve a leer la nota sin tocar el carrito ni el rango", () => {
    const m = memoria();
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    almacen.guardarCarrito([KIT, PODCAST], m);
    almacen.guardarNota("Para un corto de la clase de Ficción.", m);
    assert.equal(almacen.leerNota(m), "Para un corto de la clase de Ficción.");
    assert.deepEqual(almacen.leerCarrito(m), [KIT, PODCAST]);
    assert.deepEqual(almacen.leerRango(m), { inicio: "a", fin: "b" });
  });

  test("vaciar el carrito (enviar o vencer) también borra la nota", () => {
    const m = memoria();
    almacen.guardarCarrito([KIT], m);
    almacen.guardarNota("algo", m);
    almacen.vaciarCarrito(m);
    assert.equal(almacen.leerNota(m), "");
  });

  test("una reserva guardada antes de la Spec 33, sin nota, la lee vacía", () => {
    const m = memoria();
    m.setItem("cocoa.reserva", JSON.stringify({ items: [KIT] }));
    assert.equal(almacen.leerNota(m), "");
    m.setItem("cocoa.reserva", JSON.stringify({ nota: 3 }));
    assert.equal(almacen.leerNota(m), "");
    assert.equal(almacen.leerNota(undefined), "");
  });

  test("salir borra la nota con todo lo demás", () => {
    const m = memoria();
    almacen.guardarNota("algo", m);
    almacen.borrarReserva(m);
    assert.equal(almacen.leerNota(m), "");
  });
});
