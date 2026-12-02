const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  nuevaSolicitud,
  aprobadaEstudiante,
  aprobadaAdmin,
  rechazadaEstudiante,
} = require("../../src/correos/plantillas");

// Plantillas de los correos (Spec 11, CA-11.5 y reglas de los textos).
// Las fechas llegan en ISO (UTC); los textos van en hora de Ecuador.

const ESTUDIANTE = {
  nombre: "Ana Pérez",
  correo: "ana.perez@estud.usfq.edu.ec",
  semestre: 5,
};

const RESERVA = {
  id: 41,
  inicio: "2026-12-03T14:00:00.000Z", // jue 3 dic, 09:00 en Ecuador
  fin: "2026-12-04T22:00:00.000Z", // vie 4 dic, 17:00 en Ecuador
  nota: "Para el corto de Cine II",
  estudiante: ESTUDIANTE,
  items: [
    { tipo: "unidad", etiqueta: "Oculus quest #2", cantidad: 1 },
    { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
    { tipo: "espacio", etiqueta: "Estudio Podcast", cantidad: 1 },
  ],
};

const URL_CLIENTE = "https://bodega.example.com";

function todos(reserva = RESERVA) {
  return [
    nuevaSolicitud({ reserva, urlCliente: URL_CLIENTE }),
    aprobadaEstudiante({ reserva }),
    aprobadaAdmin({ reserva }),
    rechazadaEstudiante({ reserva }),
  ];
}

describe("nuevaSolicitud (CA-5.1.1)", () => {
  test("asunto con estudiante y rango", () => {
    const { asunto } = nuevaSolicitud({
      reserva: RESERVA,
      urlCliente: URL_CLIENTE,
    });
    assert.equal(
      asunto,
      "Nueva solicitud de Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
  });

  test("texto con nombre, correo, semestre, rango, ítems, nota y enlace", () => {
    const { texto } = nuevaSolicitud({
      reserva: RESERVA,
      urlCliente: URL_CLIENTE,
    });
    for (const parte of [
      "Ana Pérez",
      "ana.perez@estud.usfq.edu.ec",
      "5",
      "jue 3 dic · 09:00 – vie 4 dic · 17:00",
      "Oculus quest #2",
      "KIT Sony PXW-Z90V #1",
      "Estudio Podcast",
      "Para el corto de Cine II",
      "https://bodega.example.com/admin/solicitudes",
    ]) {
      assert.ok(texto.includes(parte), `falta «${parte}» en:\n${texto}`);
    }
  });

  test("una línea por ítem", () => {
    const { texto } = nuevaSolicitud({
      reserva: RESERVA,
      urlCliente: URL_CLIENTE,
    });
    const lineas = texto.split("\n");
    for (const it of RESERVA.items) {
      assert.ok(
        lineas.some((l) => l.trim() === `- ${it.etiqueta}`),
        `falta la línea de ${it.etiqueta}`,
      );
    }
  });

  test("sin nota dice «Sin nota»", () => {
    for (const nota of [null, ""]) {
      const { texto } = nuevaSolicitud({
        reserva: { ...RESERVA, nota },
        urlCliente: URL_CLIENTE,
      });
      assert.ok(texto.includes("Sin nota"));
    }
  });
});

describe("aprobadaEstudiante (CA-5.2.1, DD-06)", () => {
  test("asunto y primera línea con 2 ítems más, sin artículo", () => {
    const { asunto, texto } = aprobadaEstudiante({ reserva: RESERVA });
    assert.equal(asunto, "Tu reserva está aprobada");
    assert.equal(
      texto.split("\n")[0],
      "Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.",
    );
  });

  test("después los ítems y la devolución", () => {
    const { texto } = aprobadaEstudiante({ reserva: RESERVA });
    for (const it of RESERVA.items)
      assert.ok(texto.includes(`- ${it.etiqueta}`));
    assert.ok(
      texto.includes("Devuélvela el viernes 4 de diciembre hasta las 17:00."),
    );
  });

  test("con un solo ítem, sin «y … más»", () => {
    const { texto } = aprobadaEstudiante({
      reserva: { ...RESERVA, items: RESERVA.items.slice(0, 1) },
    });
    assert.equal(
      texto.split("\n")[0],
      "Tu reserva de Oculus quest #2 está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.",
    );
  });

  test("con dos ítems, «1 ítem más» en singular", () => {
    const { texto } = aprobadaEstudiante({
      reserva: { ...RESERVA, items: RESERVA.items.slice(0, 2) },
    });
    assert.ok(
      texto.startsWith(
        "Tu reserva de Oculus quest #2 y 1 ítem más está aprobada.",
      ),
    );
  });
});

describe("aprobadaAdmin (RN-36)", () => {
  test("asunto con estudiante y rango; texto con estudiante, rango e ítems", () => {
    const { asunto, texto } = aprobadaAdmin({ reserva: RESERVA });
    assert.equal(
      asunto,
      "Reserva aprobada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
    for (const parte of [
      "Ana Pérez",
      "ana.perez@estud.usfq.edu.ec",
      "jue 3 dic · 09:00 – vie 4 dic · 17:00",
      ...RESERVA.items.map((i) => `- ${i.etiqueta}`),
    ]) {
      assert.ok(texto.includes(parte), `falta «${parte}»`);
    }
  });
});

describe("rechazadaEstudiante (CA-5.2.2, RN-21)", () => {
  test("asunto y texto exactos, sin motivo", () => {
    const { asunto, texto } = rechazadaEstudiante({ reserva: RESERVA });
    assert.equal(asunto, "Tu solicitud no fue aprobada");
    assert.equal(
      texto,
      "Tu solicitud de reserva del jueves 3 de diciembre desde las 09:00 no fue aprobada. Si tienes dudas, habla con la bodega.",
    );
  });
});

describe("CA-11.5: fechas y horas en Ecuador", () => {
  test("una reserva del jue 3 dic · 17:00 en Ecuador dice 17:00, nunca PM ni 22:00", () => {
    const reserva = {
      ...RESERVA,
      inicio: "2026-12-03T22:00:00.000Z", // jue 3 dic, 17:00 en Ecuador
      fin: "2026-12-04T22:00:00.000Z",
    };
    const correos = todos(reserva);
    const [, aprobada, , rechazada] = correos;
    assert.ok(aprobada.texto.includes("jueves 3 de diciembre desde las 17:00"));
    assert.ok(
      rechazada.texto.includes("jueves 3 de diciembre desde las 17:00"),
    );
    for (const { asunto, texto } of correos) {
      const todo = `${asunto}\n${texto}`;
      assert.ok(!/\b(AM|PM)\b|\b[ap]\.\s?m\./.test(todo), todo);
      assert.ok(!todo.includes("22:00"), todo);
    }
  });

  test("una reserva que cruza la medianoche UTC queda en su día de Ecuador", () => {
    const reserva = {
      ...RESERVA,
      inicio: "2026-12-04T00:30:00.000Z", // jue 3 dic, 19:30 en Ecuador
      fin: "2026-12-04T03:00:00.000Z",
    };
    const { texto } = rechazadaEstudiante({ reserva });
    assert.ok(texto.includes("jueves 3 de diciembre desde las 19:30"));
  });
});

test("ningún correo dice «confirmada» (DESIGN.md, Tono de voz)", () => {
  for (const { asunto, texto } of todos()) {
    assert.ok(!/confirmad/i.test(`${asunto}\n${texto}`));
  }
});
