const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Lógica de la pantalla «Solicitudes» (Spec 10), sin React ni DOM.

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

describe("quitarSolicitud", () => {
  test("con 200, la solicitud sale de la lista y el contador baja", () => {
    const datos = {
      contadores: { pendientes: 2 },
      reservas: [BRUNO, CARLA],
    };
    assert.deepEqual(bandeja.quitarSolicitud(datos, 41), {
      contadores: { pendientes: 1 },
      reservas: [CARLA],
    });
  });

  test("si ya no estaba, no cambia nada", () => {
    const datos = { contadores: { pendientes: 1 }, reservas: [CARLA] };
    assert.deepEqual(bandeja.quitarSolicitud(datos, 41), datos);
  });
});
