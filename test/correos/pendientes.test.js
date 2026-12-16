const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  siguienteIntento,
  nombrarCorreo,
} = require("../../src/correos/pendientes");

// Spec 27, CA-27.8 (DD-24, S30): cuándo se reintenta un correo y cómo se
// nombra en el panel.

const AHORA = new Date("2026-12-03T15:40:00.000Z");
const mas = (min) => new Date(AHORA.getTime() + min * 60_000).toISOString();

describe("siguienteIntento", () => {
  test("a 1, 5 y 30 min; después del cuarto intento, null", () => {
    assert.equal(siguienteIntento(1, AHORA).toISOString(), mas(1));
    assert.equal(siguienteIntento(2, AHORA).toISOString(), mas(5));
    assert.equal(siguienteIntento(3, AHORA).toISOString(), mas(30));
    assert.equal(siguienteIntento(4, AHORA), null);
    assert.equal(siguienteIntento(7, AHORA), null);
  });

  test("no cambia la fecha que recibe", () => {
    const ahora = new Date(AHORA);
    siguienteIntento(1, ahora);
    assert.equal(ahora.getTime(), AHORA.getTime());
  });
});

describe("nombrarCorreo", () => {
  const casos = [
    [
      {
        tipo: "nueva solicitud",
        destino: "admins",
        estudianteNombre: "Bruno Andrade",
      },
      { que: "Nueva solicitud de Bruno Andrade", para: "los admins" },
    ],
    [
      {
        tipo: "aprobación",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
      },
      { que: "Aprobación para Carla Mena", para: "Carla Mena (estudiante)" },
    ],
    [
      { tipo: "aprobación", destino: "admins", estudianteNombre: "Carla Mena" },
      { que: "Reserva aprobada de Carla Mena", para: "los admins" },
    ],
    [
      {
        tipo: "aprobación",
        destino: "seguridad",
        estudianteNombre: "Carla Mena",
      },
      { que: "Reserva aprobada de Carla Mena", para: "seguridad" },
    ],
    [
      {
        tipo: "rechazo",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
      },
      { que: "Rechazo para Carla Mena", para: "Carla Mena (estudiante)" },
    ],
    // Spec 38
    [
      {
        tipo: "recordatorio",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
      },
      { que: "Recordatorio para Carla Mena", para: "Carla Mena (estudiante)" },
    ],
    [
      {
        tipo: "retraso",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
      },
      {
        que: "Aviso de retraso para Carla Mena",
        para: "Carla Mena (estudiante)",
      },
    ],
    // Spec 37
    [
      {
        tipo: "modificación",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
      },
      {
        que: "Cambio de reserva para Carla Mena",
        para: "Carla Mena (estudiante)",
      },
    ],
    [
      {
        tipo: "modificación",
        destino: "seguridad",
        estudianteNombre: "Carla Mena",
      },
      { que: "Reserva modificada de Carla Mena", para: "seguridad" },
    ],
    [
      {
        tipo: "cancelación",
        destino: "admins",
        estudianteNombre: "Carla Mena",
      },
      { que: "Reserva cancelada de Carla Mena", para: "los admins" },
    ],
  ];
  for (const [entrada, esperado] of casos) {
    test(`${entrada.tipo} · ${entrada.destino}`, () => {
      assert.deepEqual(nombrarCorreo(entrada), esperado);
    });
  }

  test("sin nombre, «un estudiante»", () => {
    for (const estudianteNombre of [null, undefined, "", "  "]) {
      assert.deepEqual(
        nombrarCorreo({
          tipo: "rechazo",
          destino: "estudiante",
          estudianteNombre,
        }),
        {
          que: "Rechazo para un estudiante",
          para: "un estudiante",
        },
      );
    }
  });
});
