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

  test("Spec 37: dice que van adjuntos; la de un profesor, con su nota (DD-26)", () => {
    assert.ok(
      aprobadaAdmin({ reserva: RESERVA }).texto.endsWith(
        "Van adjuntos el PDF y el Excel de la reserva.",
      ),
    );
    const { asunto, texto } = aprobadaAdmin({
      reserva: {
        ...RESERVA,
        profesor: true,
        nombre: "Prof. López · Cine II",
        estudiante: null,
      },
    });
    assert.ok(asunto.startsWith("Reserva aprobada · Prof. López · Cine II · "));
    assert.ok(
      texto.includes(
        "Profesor: Prof. López · Cine II\nReserva hecha por el admin",
      ),
    );
  });
});

describe("Spec 37: reserva modificada y cancelada (CA-37.4, CA-37.5, CA-37.7)", () => {
  const {
    modificadaAdmin,
    modificadaEstudiante,
    canceladaAdmin,
  } = require("../../src/correos/plantillas");

  test("modificadaEstudiante: la reserva actualizada, en fecha larga y 24 h", () => {
    const { asunto, texto } = modificadaEstudiante({ reserva: RESERVA });
    assert.equal(asunto, "Tu reserva cambió");
    assert.equal(
      texto,
      [
        "La bodega cambió los ítems de tu reserva. Retírala el jueves 3 de diciembre desde las 09:00.",
        "",
        "- Oculus quest #2",
        "- KIT Sony PXW-Z90V #1",
        "- Estudio Podcast",
        "",
        "Devuélvela el viernes 4 de diciembre hasta las 17:00.",
      ].join("\n"),
    );
  });

  test("modificadaAdmin: «Reserva modificada», que reemplaza a los anteriores", () => {
    const { asunto, texto } = modificadaAdmin({ reserva: RESERVA });
    assert.equal(
      asunto,
      "Reserva modificada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
    assert.ok(texto.startsWith("Se modificó esta reserva aprobada."));
    assert.ok(
      texto.endsWith("El PDF y el Excel adjuntos reemplazan a los anteriores."),
    );
  });

  test("canceladaAdmin: «Reserva cancelada», con el estudiante, las fechas y los ítems", () => {
    const { asunto, texto } = canceladaAdmin({ reserva: RESERVA });
    assert.equal(
      asunto,
      "Reserva cancelada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
    for (const parte of [
      "Se canceló esta reserva aprobada.",
      "Estudiante: Ana Pérez",
      "Fechas: jue 3 dic · 09:00 – vie 4 dic · 17:00",
      "- Estudio Podcast",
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

// ------------------------------------------------------------ Spec 38
// Recordatorio y aviso de retraso (CA-38.1, CA-38.4, CA-38.7). Sin artículo
// antes del ítem, como el de la aprobación (PRD, «Correo de aprobación»).
const {
  recordatorioEstudiante,
  retrasoEstudiante,
} = require("../../src/correos/plantillas");

const FS5 = {
  id: 128,
  inicio: "2026-12-03T14:00:00.000Z", // jue 3 dic, 09:00 en Ecuador
  fin: "2026-12-03T18:00:00.000Z", // jue 3 dic, 13:00 en Ecuador
  estudiante: ESTUDIANTE,
  items: [
    { tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 },
    { tipo: "unidad", etiqueta: "Trípode Manfrotto MVH500A #1", cantidad: 1 },
    { tipo: "cantidad", etiqueta: "3 × Avenger Steel Baby Stand", cantidad: 3 },
  ],
};

describe("recordatorioEstudiante (CA-38.1)", () => {
  test("a las 08:52 del mismo día: «hoy a las 09:00»", () => {
    assert.deepEqual(
      recordatorioEstudiante({
        reserva: FS5,
        ahora: new Date("2026-12-03T13:52:00Z"),
      }),
      {
        asunto: "Tu reserva empieza a las 09:00",
        texto:
          "Tu reserva de Sony FS5 #2 y 2 ítems más empieza hoy a las 09:00. Retírala en la bodega.",
      },
    );
  });

  test("si empieza otro día que el del envío, con la fecha larga", () => {
    const medianoche = {
      ...FS5,
      inicio: "2026-12-04T05:05:00.000Z", // vie 4 dic, 00:05 en Ecuador
      items: FS5.items.slice(0, 1),
    };
    assert.equal(
      recordatorioEstudiante({
        reserva: medianoche,
        ahora: new Date("2026-12-04T04:57:00Z"), // jue 3 dic, 23:57
      }).texto,
      "Tu reserva de Sony FS5 #2 empieza el viernes 4 de diciembre a las 00:05. Retírala en la bodega.",
    );
  });
});

describe("retrasoEstudiante (CA-38.4)", () => {
  test("a las 13:32 del mismo día: «venció hoy a las 13:00»", () => {
    assert.deepEqual(
      retrasoEstudiante({
        reserva: FS5,
        ahora: new Date("2026-12-03T18:32:00Z"),
      }),
      {
        asunto: "Tu reserva venció a las 13:00",
        texto:
          "Tu reserva de Sony FS5 #2 y 2 ítems más venció hoy a las 13:00. Devuélvela en la bodega lo antes posible.",
      },
    );
  });

  test("al día siguiente, con la fecha larga", () => {
    const tarde = { ...FS5, fin: "2026-12-04T04:45:00.000Z" }; // jue 3 dic, 23:45
    assert.equal(
      retrasoEstudiante({
        reserva: tarde,
        ahora: new Date("2026-12-04T05:15:00Z"), // vie 4 dic, 00:15
      }).texto,
      "Tu reserva de Sony FS5 #2 y 2 ítems más venció el jueves 3 de diciembre a las 23:45. Devuélvela en la bodega lo antes posible.",
    );
  });
});

describe("avisos con el servidor en UTC (CA-38.7)", () => {
  test("una reserva de las 09:00 de Ecuador dice 09:00, no 14:00", () => {
    const antes = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      const r = recordatorioEstudiante({
        reserva: FS5,
        ahora: new Date("2026-12-03T13:52:00Z"),
      });
      assert.match(r.asunto, /09:00/);
      assert.doesNotMatch(r.texto, /14:00/);
      const t = retrasoEstudiante({
        reserva: FS5,
        ahora: new Date("2026-12-03T18:32:00Z"),
      });
      assert.match(t.texto, /hoy a las 13:00/);
      assert.doesNotMatch(t.texto, /18:00/);
    } finally {
      if (antes === undefined) delete process.env.TZ;
      else process.env.TZ = antes;
    }
  });
});

// ---------------------------------------------------------------- Spec 39
const { resumenDiario } = require("../../src/correos/plantillas");

// Reservas en el formato de la bandeja (completar): nombre, inicio, fin, items.
const r = (nombre, inicio, fin, etiquetas) => ({
  nombre,
  inicio,
  fin,
  items: etiquetas.map((etiqueta) => ({ etiqueta })),
});
const FS5_Y = (n) => [
  "Sony FS5 #2",
  ...Array.from({ length: n }, (_, i) => `Ítem ${i}`),
];
const HOY = new Date("2026-12-03T12:32:00Z"); // jue 3 dic, 07:32 en Ecuador

const COMPLETO = {
  hoy: HOY,
  pendientes: [
    // vie 4 dic, 09:00 – 13:00
    r(
      "Bruno Andrade",
      "2026-12-04T14:00:00Z",
      "2026-12-04T18:00:00Z",
      FS5_Y(1),
    ),
    // vie 4 dic, 09:00 – lun 7 dic, 17:00
    r("Diego Ruiz", "2026-12-04T14:00:00Z", "2026-12-07T22:00:00Z", [
      "Canon C70 #1",
    ]),
  ],
  retiros: [
    r("Ana Torres", "2026-12-03T14:00:00Z", "2026-12-03T18:00:00Z", FS5_Y(2)),
    r("Eva Lara", "2026-12-03T15:00:00Z", "2026-12-04T15:00:00Z", [
      "Zoom H6 #1",
    ]),
    r("Clase de cine", "2026-12-03T16:00:00Z", "2026-12-03T19:00:00Z", [
      "Estudio de TV",
    ]),
  ],
  devoluciones: [
    r("Ana Torres", "2026-12-03T14:00:00Z", "2026-12-03T18:00:00Z", FS5_Y(2)),
    r("Fer Mora", "2026-12-02T14:00:00Z", "2026-12-03T20:00:00Z", [
      "Zoom H6 #2",
    ]),
  ],
  atrasadas: [
    r("Carla Mena", "2026-12-01T14:00:00Z", "2026-12-02T22:00:00Z", [
      "Grabadora portátil Tascam DR-05 #1",
    ]),
  ],
  mantenimiento: ["Sony PXW-Z90V #3", "Estudio Podcast"],
  urlCliente: URL_CLIENTE,
};

describe("resumenDiario (CA-39.2 a CA-39.4)", () => {
  test("asunto con el día de hoy en Ecuador", () => {
    assert.equal(
      resumenDiario(COMPLETO).asunto,
      "Resumen de la bodega · jue 3 dic",
    );
  });

  test("CA-39.2: las cinco secciones en orden, con su número y sus líneas", () => {
    assert.equal(
      resumenDiario(COMPLETO).texto,
      [
        "Por aprobar (2)",
        "- Bruno Andrade · vie 4 dic · 09:00 – 13:00 · Sony FS5 #2 y 1 ítem más",
        "- Diego Ruiz · vie 4 dic · 09:00 – lun 7 dic · 17:00 · Canon C70 #1",
        "",
        "Retiros de hoy (3)",
        "- 09:00 · Ana Torres · Sony FS5 #2 y 2 ítems más",
        "- 10:00 · Eva Lara · Zoom H6 #1",
        "- 11:00 · Clase de cine · Estudio de TV",
        "",
        "Devoluciones de hoy (2)",
        "- 13:00 · Ana Torres · Sony FS5 #2 y 2 ítems más",
        "- 15:00 · Fer Mora · Zoom H6 #2",
        "",
        "Atrasadas (1)",
        "- Carla Mena · venció el mié 2 dic · 17:00 · Grabadora portátil Tascam DR-05 #1",
        "",
        "En mantenimiento (2)",
        "- Sony PXW-Z90V #3",
        "- Estudio Podcast",
        "Siguen en mantenimiento hasta que los marques como disponibles.",
        "",
        `Revisa las solicitudes en el panel: ${URL_CLIENTE}/admin/solicitudes`,
      ].join("\n"),
    );
  });

  test("CA-39.2: sin pendientes no hay sección «Por aprobar»", () => {
    const { texto } = resumenDiario({ ...COMPLETO, pendientes: [] });
    assert.ok(!texto.includes("Por aprobar"));
    assert.ok(texto.startsWith("Retiros de hoy (3)"));
  });

  test("CA-39.3: solo mantenimiento lleva la frase del recordatorio", () => {
    const { texto } = resumenDiario({
      hoy: HOY,
      pendientes: [],
      retiros: [],
      devoluciones: [],
      atrasadas: [],
      mantenimiento: ["Sony PXW-Z90V #3"],
      urlCliente: URL_CLIENTE,
    });
    assert.equal(
      texto,
      [
        "En mantenimiento (1)",
        "- Sony PXW-Z90V #3",
        "Siguen en mantenimiento hasta que los marques como disponibles.",
        "",
        `Revisa las solicitudes en el panel: ${URL_CLIENTE}/admin/solicitudes`,
      ].join("\n"),
    );
  });

  test("CA-39.4: un día sin nada lo dice, con el enlace", () => {
    const { texto } = resumenDiario({ hoy: HOY, urlCliente: URL_CLIENTE });
    assert.equal(
      texto,
      [
        "Hoy no hay reservas ni unidades en mantenimiento.",
        "",
        `Revisa las solicitudes en el panel: ${URL_CLIENTE}/admin/solicitudes`,
      ].join("\n"),
    );
  });

  test("CA-39.7: con el servidor en UTC, las horas siguen en Ecuador", () => {
    const antes = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      const { asunto, texto } = resumenDiario({
        ...COMPLETO,
        hoy: new Date("2026-12-04T02:00:00Z"), // jue 3 dic, 21:00 en Ecuador
      });
      assert.equal(asunto, "Resumen de la bodega · jue 3 dic");
      assert.ok(texto.includes("- 09:00 · Ana Torres"));
    } finally {
      if (antes === undefined) delete process.env.TZ;
      else process.env.TZ = antes;
    }
  });
});
