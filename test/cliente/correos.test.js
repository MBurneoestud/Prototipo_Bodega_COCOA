const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 27 (CA-5.1.3, DD-24, RN-42): cómo se nombra cada correo sin enviar en
// el panel, el aviso de Solicitudes y el mensaje de éxito, en español.
// La versión en inglés está en correosIngles.test.js (otro proceso).

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

let correos;
before(async () => {
  correos = await importar("reserva", "correos.js");
});

const BRUNO = {
  tipo: "nueva solicitud",
  destino: "admins",
  estudianteNombre: "Bruno Andrade",
};

describe("Spec 27 · correos sin enviar en español", () => {
  test("nombrarCorreo: qué es y para quién, igual que la API", () => {
    const casos = [
      [BRUNO, ["Nueva solicitud de Bruno Andrade", "los admins"]],
      [
        {
          tipo: "aprobación",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Aprobación para Carla Mena", "Carla Mena (estudiante)"],
      ],
      [
        {
          tipo: "aprobación",
          destino: "admins",
          estudianteNombre: "Carla Mena",
        },
        ["Reserva aprobada de Carla Mena", "los admins"],
      ],
      [
        {
          tipo: "aprobación",
          destino: "seguridad",
          estudianteNombre: "Carla Mena",
        },
        ["Reserva aprobada de Carla Mena", "seguridad"],
      ],
      [
        { tipo: "rechazo", destino: "estudiante", estudianteNombre: null },
        ["Rechazo para un estudiante", "un estudiante"],
      ],
      // Spec 38
      [
        {
          tipo: "recordatorio",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Recordatorio para Carla Mena", "Carla Mena (estudiante)"],
      ],
      [
        { tipo: "retraso", destino: "estudiante", estudianteNombre: null },
        ["Aviso de retraso para un estudiante", "un estudiante"],
      ],
      // Spec 37
      [
        {
          tipo: "modificación",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Cambio de reserva para Carla Mena", "Carla Mena (estudiante)"],
      ],
      [
        {
          tipo: "modificación",
          destino: "seguridad",
          estudianteNombre: "Carla Mena",
        },
        ["Reserva modificada de Carla Mena", "seguridad"],
      ],
      [
        {
          tipo: "cancelación",
          destino: "admins",
          estudianteNombre: "Carla Mena",
        },
        ["Reserva cancelada de Carla Mena", "los admins"],
      ],
    ];
    for (const [correo, [que, para]] of casos) {
      assert.deepEqual(correos.nombrarCorreo(correo), { que, para });
    }
  });

  test("el aviso de Solicitudes, en singular y en plural", () => {
    assert.equal(
      correos.textoAvisoCorreos(1),
      "1 correo no salió después de 4 intentos.",
    );
    assert.equal(
      correos.textoAvisoCorreos(2),
      "2 correos no salieron después de 4 intentos.",
    );
  });

  test("el mensaje de éxito nombra el tipo en minúscula y al estudiante", () => {
    assert.equal(
      correos.textoReintentoOk(BRUNO),
      "Se envió el correo de nueva solicitud de Bruno Andrade.",
    );
    assert.equal(
      correos.textoReintentoOk({
        tipo: "aprobación",
        destino: "seguridad",
        estudianteNombre: "Carla Mena",
      }),
      "Se envió el correo de reserva aprobada de Carla Mena.",
    );
  });

  test("intentos y último intento, en 24 h y hora de Ecuador", () => {
    assert.equal(
      correos.textoIntentos({
        intentos: 4,
        ultimoIntento: "2026-12-03T15:40:00.000Z",
      }),
      "4 intentos · último jue 3 dic · 10:40",
    );
  });
});

describe("Spec 43 · descartar un correo pregunta antes", () => {
  test("CA-43.4: «¿Descartar el correo de nueva solicitud de Bruno?»", () => {
    assert.equal(
      correos.textoDescartar(BRUNO),
      "¿Descartar el correo de nueva solicitud de Bruno?",
    );
  });
  test("sin nombre, «un estudiante», como en el mensaje de éxito", () => {
    assert.equal(
      correos.textoDescartar({ ...BRUNO, estudianteNombre: null }),
      "¿Descartar el correo de nueva solicitud de un estudiante?",
    );
  });
});
