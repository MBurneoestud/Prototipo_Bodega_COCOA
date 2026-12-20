const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Lógica de la pantalla «Solicitudes» (Specs 10 y 13), sin React ni DOM.

let bandeja;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "reserva",
    "bandeja.js",
  );
  bandeja = await import(pathToFileURL(archivo).href);
});

const BRUNO = {
  id: 41,
  estudiante: { nombre: "Bruno Andrade", semestre: 4 },
  conflictos: [],
};
const CARLA = {
  id: 42,
  estudiante: { nombre: "Carla Mena", semestre: 7 },
  conflictos: [],
};

describe("textos de una solicitud", () => {
  test("el botón nombra al estudiante por su primer nombre", () => {
    assert.equal(bandeja.textoAprobar(BRUNO), "Aprobar la de Bruno");
  });

  test("sin nombre, el botón dice solo «Aprobar»", () => {
    assert.equal(
      bandeja.textoAprobar({ ...BRUNO, estudiante: { nombre: null } }),
      "Aprobar",
    );
  });

  test("S35: el choque nombra la unidad y a quien tiene la reserva aprobada", () => {
    assert.equal(
      bandeja.textoChoque({ etiqueta: "Oculus quest #2", estudiante: "Ana" }),
      "Oculus quest #2 choca con la reserva de Ana",
    );
    assert.equal(
      bandeja.textoChoque({
        etiqueta: "30 × Avenger Steel Baby Stand",
        estudiante: null,
      }),
      "No hay 30 × Avenger Steel Baby Stand en la bodega",
    );
  });

  test("semestre como en «Cuentas»", () => {
    assert.equal(bandeja.textoSemestre(BRUNO), "4.º semestre");
    assert.equal(
      bandeja.textoSemestre({ ...BRUNO, estudiante: { semestre: null } }),
      "",
    );
  });

  test("RN-18: una solicitud con choque no se puede aprobar", () => {
    assert.equal(bandeja.sePuedeAprobar(BRUNO), true);
    assert.equal(
      bandeja.sePuedeAprobar({
        ...BRUNO,
        conflictos: [{ etiqueta: "Oculus quest #2", estudiante: "Ana" }],
      }),
      false,
    );
  });

  test("mensaje de éxito al aprobar o rechazar", () => {
    assert.equal(
      bandeja.mensajeExito("aprobar", BRUNO),
      "Aprobaste la reserva de Bruno.",
    );
    assert.equal(
      bandeja.mensajeExito("rechazar", BRUNO),
      "Rechazaste la solicitud de Bruno.",
    );
  });
});

describe("textos de la Spec 13", () => {
  test("mensaje de éxito al marcar retirada, devuelta o no retirada", () => {
    assert.equal(
      bandeja.mensajeExito("retirada", CARLA),
      "Marcaste como retirada la reserva de Carla.",
    );
    assert.equal(
      bandeja.mensajeExito("devuelta", CARLA),
      "Marcaste como devuelta la reserva de Carla.",
    );
    assert.equal(
      bandeja.mensajeExito("no-retirada", CARLA),
      "Marcaste como no retirada la reserva de Carla.",
    );
  });

  test("sin nombre, «este estudiante»", () => {
    assert.equal(
      bandeja.mensajeExito("retirada", { estudiante: { nombre: null } }),
      "Marcaste como retirada la reserva de este estudiante.",
    );
  });
});

// Spec 13: son las 10:00 del mar 1 dic en Ecuador.
const AHORA = new Date("2026-12-01T15:00:00Z");
const reserva = (id, estado, inicio, fin, extra = {}) => ({
  id,
  estado,
  inicio,
  fin,
  atrasada: false,
  estudiante: { nombre: `Est ${id}`, semestre: 3 },
  items: [],
  ...extra,
});
const PEND = reserva(
  41,
  "pendiente",
  "2026-12-03T14:00:00.000Z",
  "2026-12-03T18:00:00.000Z",
  { conflictos: [] },
);
// Hoy a las 14:00 y el jue 3 dic.
const APR_HOY = reserva(
  51,
  "aprobada",
  "2026-12-01T19:00:00.000Z",
  "2026-12-01T22:00:00.000Z",
);
const APR_JUE = reserva(
  7,
  "aprobada",
  "2026-12-03T15:00:00.000Z",
  "2026-12-03T17:30:00.000Z",
);
// Ana, atrasada (fin lun 30 nov 13:00); Elena, hoy a las 17:00.
const RET_ANA = reserva(
  50,
  "retirada",
  "2026-11-30T14:00:00.000Z",
  "2026-11-30T18:00:00.000Z",
  { atrasada: true },
);
const RET_ELENA = reserva(
  52,
  "retirada",
  "2026-12-01T13:30:00.000Z",
  "2026-12-01T22:00:00.000Z",
);

const BANDEJA = {
  contadores: { pendientes: 1, hoy: 1, retiradas: 2, atrasadas: 1 },
  pendientes: [PEND],
  aprobadas: [APR_HOY, APR_JUE],
  retiradas: [RET_ANA, RET_ELENA],
};
const ids = (lista) => lista.map((r) => r.id);

describe("contarBandeja", () => {
  test("cuenta pendientes, aprobadas de hoy en Ecuador, retiradas y atrasadas", () => {
    assert.deepEqual(bandeja.contarBandeja(BANDEJA, AHORA), {
      pendientes: 1,
      hoy: 1,
      retiradas: 2,
      atrasadas: 1,
    });
  });

  test("S36: 23:30 en Ecuador sigue siendo hoy aunque en UTC ya sea mañana", () => {
    const tarde = reserva(
      1,
      "aprobada",
      "2026-12-02T04:30:00.000Z",
      "2026-12-02T14:00:00.000Z",
    );
    const manana = reserva(
      2,
      "aprobada",
      "2026-12-02T05:00:00.000Z",
      "2026-12-02T14:00:00.000Z",
    );
    const datos = { pendientes: [], aprobadas: [tarde, manana], retiradas: [] };
    assert.equal(bandeja.contarBandeja(datos, AHORA).hoy, 1);
  });
});

describe("aplicarCambio", () => {
  test("retirada: pasa de «Por retirar» a «Retiradas», ordenada por fin, y bajan los de hoy", () => {
    const despues = { ...APR_HOY, estado: "retirada" };
    const nueva = bandeja.aplicarCambio(BANDEJA, "retirada", despues, AHORA);
    assert.deepEqual(ids(nueva.aprobadas), [7]);
    // Fin de Carla = fin de Elena: va después (wireframe «Retirada»).
    assert.deepEqual(ids(nueva.retiradas), [50, 52, 51]);
    assert.deepEqual(nueva.contadores, {
      pendientes: 1,
      hoy: 0,
      retiradas: 3,
      atrasadas: 1,
    });
  });

  test("devuelta: sale de «Retiradas»; si era atrasada, bajan las dos", () => {
    const despues = { ...RET_ANA, estado: "devuelta", atrasada: false };
    const nueva = bandeja.aplicarCambio(BANDEJA, "devuelta", despues, AHORA);
    assert.deepEqual(ids(nueva.retiradas), [52]);
    assert.deepEqual(nueva.contadores, {
      pendientes: 1,
      hoy: 1,
      retiradas: 1,
      atrasadas: 0,
    });
  });

  test("no retirada: sale de «Por retirar» y no entra en ninguna sección", () => {
    const despues = { ...APR_HOY, estado: "no retirada" };
    const nueva = bandeja.aplicarCambio(BANDEJA, "no-retirada", despues, AHORA);
    assert.deepEqual(ids(nueva.aprobadas), [7]);
    assert.deepEqual(ids(nueva.retiradas), [50, 52]);
    assert.equal(nueva.contadores.hoy, 0);
  });

  test("aprobar: la pendiente pasa a «Por retirar», ordenada por inicio", () => {
    const despues = { ...PEND, estado: "aprobada" };
    delete despues.conflictos;
    const nueva = bandeja.aplicarCambio(BANDEJA, "aprobar", despues, AHORA);
    assert.deepEqual(ids(nueva.pendientes), []);
    assert.deepEqual(ids(nueva.aprobadas), [51, 41, 7]);
    assert.equal(nueva.contadores.pendientes, 0);
  });

  test("rechazar: la pendiente sale de la lista y baja el contador", () => {
    const despues = { ...PEND, estado: "rechazada" };
    const nueva = bandeja.aplicarCambio(BANDEJA, "rechazar", despues, AHORA);
    assert.deepEqual(ids(nueva.pendientes), []);
    assert.deepEqual(ids(nueva.aprobadas), [51, 7]);
    assert.equal(nueva.contadores.pendientes, 0);
  });

  test("no cambia los datos de entrada", () => {
    const copia = structuredClone(BANDEJA);
    bandeja.aplicarCambio(
      BANDEJA,
      "retirada",
      { ...APR_HOY, estado: "retirada" },
      AHORA,
    );
    assert.deepEqual(BANDEJA, copia);
  });
});

describe("Spec 25: choques cruzados y piezas (CA-25.2, CA-25.3, CA-25.5, CA-25.6)", () => {
  test("textoChoque con un kit, el espacio completo, una estación y una pieza que falta", () => {
    assert.equal(
      bandeja.textoChoque({
        etiqueta: "Sony PXW-Z90V #3",
        estudiante: "Ana",
        con: { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1" },
      }),
      "Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana",
    );
    assert.equal(
      bandeja.textoChoque({
        etiqueta: "Laboratorio MS-204 · estación 2",
        estudiante: "Carla",
        con: { tipo: "espacio", nombre: "Laboratorio MS-204" },
      }),
      "Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla",
    );
    assert.equal(
      bandeja.textoChoque({
        etiqueta: "Laboratorio MS-204 (completo)",
        estudiante: "Diego",
        con: { tipo: "estacion", numero: 2, espacio: "Laboratorio MS-204" },
      }),
      "Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego",
    );
    assert.equal(
      bandeja.textoChoque({
        etiqueta: "KIT Sony PXW-Z90V #2",
        estudiante: null,
        falta: "Trípode Manfrotto MVH500A",
      }),
      "Al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas",
    );
  });

  test("etiquetaItem traduce «(completo)» y deja las demás", () => {
    assert.equal(
      bandeja.etiquetaItem("Laboratorio MS-204 (completo)"),
      "Laboratorio MS-204 (completo)",
    );
    assert.equal(bandeja.etiquetaItem("Estudio Podcast"), "Estudio Podcast");
    assert.equal(
      bandeja.etiquetaItem("Laboratorio MS-204 · estación 2"),
      "Laboratorio MS-204 · estación 2",
    );
  });
});

describe("Spec 43: qué acciones preguntan antes y con qué texto", () => {
  test("CA-43.1, CA-43.4: rechazar, retirada, devuelta y no retirada preguntan; aprobar no", () => {
    for (const accion of ["rechazar", "retirada", "devuelta", "no-retirada"]) {
      assert.equal(bandeja.pideConfirmacion(accion), true, accion);
    }
    assert.equal(bandeja.pideConfirmacion("aprobar"), false);
  });

  test("la pregunta nombra al estudiante por su nombre de pila", () => {
    const ana = { id: 7, estudiante: { nombre: "Ana Torres" } };
    assert.deepEqual(bandeja.textoConfirmar(ana, "rechazar"), {
      pregunta: "¿Rechazar la solicitud de Ana?",
      si: "Sí, rechazar",
    });
    assert.deepEqual(bandeja.textoConfirmar(ana, "retirada"), {
      pregunta: "¿Marcar como retirada la reserva de Ana?",
      si: "Sí, marcar retirada",
    });
    assert.deepEqual(bandeja.textoConfirmar(ana, "devuelta"), {
      pregunta: "¿Marcar como devuelta la reserva de Ana?",
      si: "Sí, marcar devuelta",
    });
    assert.deepEqual(bandeja.textoConfirmar(ana, "no-retirada"), {
      pregunta: "¿Marcar como no retirada la reserva de Ana?",
      si: "Sí, marcar no retirada",
    });
  });
});
