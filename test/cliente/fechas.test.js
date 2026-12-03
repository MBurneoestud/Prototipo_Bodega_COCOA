const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Funciones puras de «Tus fechas» y del bloque de fechas del catálogo (Spec 08).

const raiz = path.join(__dirname, "..", "..", "client", "src");
let f;
let almacen;
before(async () => {
  f = await import(pathToFileURL(path.join(raiz, "reserva", "fechas.js")).href);
  almacen = await import(
    pathToFileURL(path.join(raiz, "reserva", "almacen.js")).href
  );
});

const HORARIO = {
  dias: [1, 2, 3, 4, 5],
  desde: "08:30",
  hasta: "17:00",
  franjaMin: 30,
};

describe("proximosDias (CA-3.1.4)", () => {
  test("14 días desde hoy en Ecuador, con fines de semana y feriados cerrados", () => {
    // mar 1 dic 2026 a las 23:30 en Ecuador = mié 2 dic 04:30 UTC.
    const dias = f.proximosDias(
      new Date("2026-12-02T04:30:00Z"),
      ["2026-12-08"],
      HORARIO,
    );
    assert.equal(dias.length, 14);
    assert.deepEqual(dias[0], {
      fecha: "2026-12-01",
      etiqueta: "mar 1 dic",
      cerrado: false,
    });
    assert.deepEqual(dias[4], {
      fecha: "2026-12-05",
      etiqueta: "sáb 5 dic",
      cerrado: true,
    });
    assert.deepEqual(dias[5], {
      fecha: "2026-12-06",
      etiqueta: "dom 6 dic",
      cerrado: true,
    });
    assert.deepEqual(dias[7], {
      fecha: "2026-12-08",
      etiqueta: "mar 8 dic",
      cerrado: true,
    });
    assert.deepEqual(dias[13], {
      fecha: "2026-12-14",
      etiqueta: "lun 14 dic",
      cerrado: false,
    });
  });

  test("cruza de mes y de año sin saltar días", () => {
    const dias = f.proximosDias(new Date("2026-12-28T15:00:00Z"), [], HORARIO);
    assert.deepEqual(
      dias.slice(3, 6).map((d) => d.fecha),
      ["2026-12-31", "2027-01-01", "2027-01-02"],
    );
  });
});

describe("franjas (CA-3.1.2)", () => {
  test("de 08:30 a 17:00 cada 30 min, en 24 h", () => {
    const lista = f.franjas(HORARIO);
    assert.equal(lista.length, 18);
    assert.equal(lista[0], "08:30");
    assert.equal(lista[1], "09:00");
    assert.equal(lista.at(-1), "17:00");
    assert.ok(lista.every((h) => /^\d{2}:(00|30)$/.test(h)));
  });
});

describe("franjaPasada (CA-3.1.6)", () => {
  const ahora = new Date("2026-12-01T15:10:00Z"); // 10:10 en Ecuador
  test("hoy, las franjas que ya pasaron", () => {
    assert.equal(f.franjaPasada("2026-12-01", "10:00", ahora), true);
    assert.equal(f.franjaPasada("2026-12-01", "10:30", ahora), false);
  });
  test("mañana a primera hora no pasó (sin anticipación mínima)", () => {
    assert.equal(f.franjaPasada("2026-12-02", "08:30", ahora), false);
  });
});

describe("aIso y partesIso (S36)", () => {
  test("día y hora de Ecuador a ISO con -05:00", () => {
    assert.equal(f.aIso("2026-12-03", "09:00"), "2026-12-03T09:00:00-05:00");
  });
  test("de ISO (en cualquier zona) al día y la hora de Ecuador", () => {
    assert.deepEqual(f.partesIso("2026-12-03T22:00:00.000Z"), {
      fecha: "2026-12-03",
      hora: "17:00",
    });
    assert.deepEqual(f.partesIso("2026-12-03T09:00:00-05:00"), {
      fecha: "2026-12-03",
      hora: "09:00",
    });
  });
  test("un texto que no es fecha da null", () => {
    assert.equal(f.partesIso("mañana"), null);
  });
});

describe("formatoRango (CA-3.1.1, DESIGN.md)", () => {
  test("días distintos: jue 3 dic · 09:00 – vie 4 dic · 17:00", () => {
    assert.equal(
      f.formatoRango("2026-12-03T14:00:00.000Z", "2026-12-04T22:00:00.000Z"),
      "jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
  });
  test("mismo día: la fecha una sola vez", () => {
    assert.equal(
      f.formatoRango("2026-12-03T10:00:00-05:00", "2026-12-03T13:00:00-05:00"),
      "jue 3 dic · 10:00 – 13:00",
    );
  });
});

describe("formatoMomento (Spec 19, S36)", () => {
  test("«mié 2 dic · 16:40» en hora de Ecuador, aunque llegue en UTC", () => {
    assert.equal(f.formatoMomento("2026-12-02T21:40:00.000Z"), "mié 2 dic · 16:40");
  });
  test("cerca de medianoche cuenta el día de Ecuador", () => {
    assert.equal(f.formatoMomento("2026-12-03T04:30:00Z"), "mié 2 dic · 23:30");
  });
  test("sin fecha válida, texto vacío", () => {
    assert.equal(f.formatoMomento("no es fecha"), "");
  });
});

describe("almacen (cocoa.reserva)", () => {
  const memoria = () => {
    const datos = new Map();
    return {
      getItem: (k) => (datos.has(k) ? datos.get(k) : null),
      setItem: (k, v) => datos.set(k, String(v)),
      removeItem: (k) => datos.delete(k),
      datos,
    };
  };

  test("guarda y lee el rango con la clave cocoa.reserva", () => {
    const m = memoria();
    const rango = {
      inicio: "2026-12-03T09:00:00-05:00",
      fin: "2026-12-04T17:00:00-05:00",
    };
    almacen.guardarRango(rango, m);
    assert.deepEqual(JSON.parse(m.datos.get("cocoa.reserva")).rango, rango);
    assert.deepEqual(almacen.leerRango(m), rango);
  });

  test("conserva lo demás que haya guardado (la Spec 09 agrega el carrito)", () => {
    const m = memoria();
    m.setItem("cocoa.reserva", JSON.stringify({ items: [1], rango: null }));
    almacen.guardarRango({ inicio: "a", fin: "b" }, m);
    assert.deepEqual(JSON.parse(m.datos.get("cocoa.reserva")).items, [1]);
  });

  test("sin nada guardado, o con algo que no es un rango, da null", () => {
    const m = memoria();
    assert.equal(almacen.leerRango(m), null);
    m.setItem("cocoa.reserva", "no es json");
    assert.equal(almacen.leerRango(m), null);
    m.setItem("cocoa.reserva", JSON.stringify({ rango: { inicio: 3 } }));
    assert.equal(almacen.leerRango(m), null);
  });

  test("sin localStorage disponible no lanza", () => {
    assert.equal(almacen.leerRango(undefined), null);
    assert.doesNotThrow(() =>
      almacen.guardarRango({ inicio: "a", fin: "b" }, undefined),
    );
  });
});
