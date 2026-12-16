const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 27, CA-27.10 (RN-42): con «cocoa.idioma» = «en», los correos sin
// enviar se nombran en inglés (la API los manda en español). El idioma se fija
// antes de importar.

globalThis.localStorage = {
  getItem: (clave) => (clave === "cocoa.idioma" ? "en" : null),
};

const CLIENTE = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(CLIENTE, ...partes)).href);

const ESPANOL =
  /correo|solicitud|aprobación|aprobada|rechazo|para|estudiante|seguridad|intentos|último|salió/i;

let correos, textos;
before(async () => {
  correos = await importar("reserva", "correos.js");
  textos = await importar("textos", "index.js");
});

describe("Spec 27 · correos sin enviar en inglés", () => {
  test("nombrarCorreo en inglés", () => {
    const casos = [
      [
        {
          tipo: "nueva solicitud",
          destino: "admins",
          estudianteNombre: "Bruno Andrade",
        },
        ["New request from Bruno Andrade", "the admins"],
      ],
      [
        {
          tipo: "aprobación",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Approval for Carla Mena", "Carla Mena (student)"],
      ],
      [
        {
          tipo: "aprobación",
          destino: "admins",
          estudianteNombre: "Carla Mena",
        },
        ["Approved booking from Carla Mena", "the admins"],
      ],
      [
        {
          tipo: "aprobación",
          destino: "seguridad",
          estudianteNombre: "Carla Mena",
        },
        ["Approved booking from Carla Mena", "security"],
      ],
      [
        { tipo: "rechazo", destino: "estudiante", estudianteNombre: "" },
        ["Rejection for a student", "a student"],
      ],
      // Spec 38
      [
        {
          tipo: "recordatorio",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Reminder for Carla Mena", "Carla Mena (student)"],
      ],
      [
        { tipo: "retraso", destino: "estudiante", estudianteNombre: "" },
        ["Late notice for a student", "a student"],
      ],
      // Spec 37
      [
        {
          tipo: "modificación",
          destino: "estudiante",
          estudianteNombre: "Carla Mena",
        },
        ["Booking change for Carla Mena", "Carla Mena (student)"],
      ],
      [
        {
          tipo: "modificación",
          destino: "seguridad",
          estudianteNombre: "Carla Mena",
        },
        ["Changed booking from Carla Mena", "security"],
      ],
      [
        {
          tipo: "cancelación",
          destino: "admins",
          estudianteNombre: "Carla Mena",
        },
        ["Cancelled booking from Carla Mena", "the admins"],
      ],
    ];
    for (const [correo, [que, para]] of casos) {
      assert.deepEqual(correos.nombrarCorreo(correo), { que, para });
    }
  });

  test("aviso, éxito e intentos en inglés", () => {
    assert.equal(
      correos.textoAvisoCorreos(1),
      "1 email was not sent after 4 attempts.",
    );
    assert.equal(
      correos.textoAvisoCorreos(2),
      "2 emails were not sent after 4 attempts.",
    );
    assert.equal(
      correos.textoReintentoOk({
        tipo: "nueva solicitud",
        destino: "admins",
        estudianteNombre: "Bruno Andrade",
      }),
      "The new request email from Bruno Andrade was sent.",
    );
    assert.equal(
      correos.textoIntentos({
        intentos: 4,
        ultimoIntento: "2026-12-03T15:40:00.000Z",
      }),
      "4 attempts · last Thu Dec 3 · 10:40",
    );
  });

  test("los textos de la pantalla no tienen español", () => {
    for (const clave of [
      "correos.titulo",
      "correos.ayuda",
      "correos.volver",
      "correos.verTodos",
      "correos.reintentar",
      "correos.reintentando",
      "correos.descartar",
      "correos.vacia",
      "correos.cargando",
      "correos.sigueSinSalir",
      "correos.columnaCorreo",
      "correos.columnaPara",
      "correos.columnaReserva",
      "correos.columnaIntentos",
      "correos.columnaAcciones",
      "correos.etiquetaPara",
      "correos.etiquetaReserva",
      "correos.sinReserva",
    ]) {
      // Sin las marcas {…}: «{para}» es el nombre del valor, no un texto.
      const valor = textos.texto(clave).replace(/\{\w+\}/g, "");
      assert.ok(!ESPANOL.test(valor), `${clave}: «${valor}»`);
    }
  });
});
