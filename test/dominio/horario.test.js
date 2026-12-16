const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { HORARIO_GENERAL, validarRango } = require("../../src/dominio/horario");

const MSG = {
  fecha: "Elige una fecha y hora válidas.",
  franja: "Elige una hora en punto o y media.",
  horario: "La bodega atiende de 08:30 a 17:00.",
  finde: "La bodega no atiende los fines de semana.",
  feriado: "La bodega no atiende ese día porque es feriado.",
  orden: "La devolución tiene que ser después del retiro.",
  pasado: "Elige un retiro que todavía no haya pasado.",
};

// Hora de Ecuador (UTC−5) en ISO 8601 con zona.
const ec = (fechaHora) => `${fechaHora}-05:00`;

const contextoBase = {
  ahora: new Date("2026-11-30T12:00:00-05:00"),
  feriados: [],
};

const validar = (inicio, fin, contexto = {}) =>
  validarRango({ inicio, fin }, { ...contextoBase, ...contexto });

const INICIO_OK = ec("2026-12-03T09:00:00");
const FIN_OK = ec("2026-12-04T17:00:00");

describe("HORARIO_GENERAL", () => {
  test("es de lunes a viernes, de 08:30 a 17:00, en franjas de 30 min", () => {
    assert.deepEqual(HORARIO_GENERAL, {
      dias: [1, 2, 3, 4, 5],
      desde: "08:30",
      hasta: "17:00",
      franjaMin: 30,
    });
  });
});

describe("validarRango", () => {
  test("CA-02.1: jue 3 dic 09:00 – vie 4 dic 17:00 es válido", () => {
    assert.deepEqual(validar(INICIO_OK, FIN_OK), []);
  });

  test("CA-02.2: un inicio a las 09:15 no está en una franja de 30 min", () => {
    assert.deepEqual(validar(ec("2026-12-03T09:15:00"), FIN_OK), [
      { campo: "inicio", mensaje: MSG.franja },
    ]);
  });

  test("CA-02.2: un inicio a las 09:00:30 no está en una franja de 30 min", () => {
    assert.deepEqual(validar(ec("2026-12-03T09:00:30"), FIN_OK), [
      { campo: "inicio", mensaje: MSG.franja },
    ]);
  });

  test("CA-02.2: milisegundos distintos de 0 tampoco son una franja", () => {
    assert.deepEqual(validar(ec("2026-12-03T09:00:00.500"), FIN_OK), [
      { campo: "inicio", mensaje: MSG.franja },
    ]);
  });

  test("CA-02.3: un inicio a las 08:00 está fuera del horario", () => {
    assert.deepEqual(validar(ec("2026-12-03T08:00:00"), FIN_OK), [
      { campo: "inicio", mensaje: MSG.horario },
    ]);
  });

  test("CA-02.3: un fin a las 17:30 está fuera del horario", () => {
    assert.deepEqual(validar(INICIO_OK, ec("2026-12-04T17:30:00")), [
      { campo: "fin", mensaje: MSG.horario },
    ]);
  });

  test("CA-02.3: 08:30 y 17:00 son válidas", () => {
    assert.deepEqual(
      validar(ec("2026-12-03T08:30:00"), ec("2026-12-03T17:00:00")),
      [],
    );
  });

  test("CA-02.4: un inicio el sáb 5 dic es fin de semana", () => {
    assert.deepEqual(
      validar(ec("2026-12-05T09:00:00"), ec("2026-12-07T10:00:00")),
      [{ campo: "inicio", mensaje: MSG.finde }],
    );
  });

  test("CA-02.4: un fin el dom 6 dic es fin de semana", () => {
    assert.deepEqual(validar(INICIO_OK, ec("2026-12-06T10:00:00")), [
      { campo: "fin", mensaje: MSG.finde },
    ]);
  });

  test("CA-02.4: un fin el vie 25 dic feriado da el error de feriado", () => {
    assert.deepEqual(
      validar(INICIO_OK, ec("2026-12-25T10:00:00"), {
        feriados: ["2026-12-25"],
      }),
      [{ campo: "fin", mensaje: MSG.feriado }],
    );
  });

  test("CA-02.4: un inicio en feriado también da el error", () => {
    assert.deepEqual(
      validar(ec("2026-12-03T09:00:00"), FIN_OK, { feriados: ["2026-12-03"] }),
      [{ campo: "inicio", mensaje: MSG.feriado }],
    );
  });

  test("CA-02.5: un fin igual al inicio da error en rango", () => {
    assert.deepEqual(validar(INICIO_OK, INICIO_OK), [
      { campo: "rango", mensaje: MSG.orden },
    ]);
  });

  test("CA-02.5: un fin anterior al inicio da error en rango", () => {
    assert.deepEqual(
      validar(ec("2026-12-03T13:00:00"), ec("2026-12-03T10:00:00")),
      [{ campo: "rango", mensaje: MSG.orden }],
    );
  });

  test("CA-02.6: el miércoles a las 22:00 se puede reservar para el jueves 08:30", () => {
    assert.deepEqual(
      validar(ec("2026-12-03T08:30:00"), ec("2026-12-03T10:00:00"), {
        ahora: new Date(ec("2026-12-02T22:00:00")),
      }),
      [],
    );
  });

  test("CA-02.6: un inicio el miércoles a las 16:00 ya pasó", () => {
    assert.deepEqual(
      validar(ec("2026-12-02T16:00:00"), ec("2026-12-03T10:00:00"), {
        ahora: new Date(ec("2026-12-02T22:00:00")),
      }),
      [{ campo: "rango", mensaje: MSG.pasado }],
    );
  });

  test("CA-02.7: un fin después del fin de semestre dice hasta cuándo se puede", () => {
    assert.deepEqual(
      validar(INICIO_OK, ec("2026-12-21T10:00:00"), {
        finSemestre: "2026-12-18",
      }),
      [
        {
          campo: "rango",
          mensaje: "Puedes reservar hasta el viernes 18 de diciembre.",
        },
      ],
    );
  });

  test("CA-02.7: un fin el vie 18 dic a las 17:00 es válido", () => {
    assert.deepEqual(
      validar(INICIO_OK, ec("2026-12-18T17:00:00"), {
        finSemestre: "2026-12-18",
      }),
      [],
    );
  });

  test("CA-02.8: 22:00 UTC es 17:00 en Ecuador y es un fin válido", () => {
    assert.deepEqual(validar(INICIO_OK, "2026-12-03T22:00:00Z"), []);
  });

  test("CA-02.8: 13:00 UTC es 08:00 en Ecuador y está fuera del horario", () => {
    assert.deepEqual(validar("2026-12-03T13:00:00Z", FIN_OK), [
      { campo: "inicio", mensaje: MSG.horario },
    ]);
  });

  test("CA-02.8: un día UTC distinto al de Ecuador usa el día de Ecuador", () => {
    // 2026-12-05T03:00Z es viernes 4 dic 22:00 en Ecuador: fuera de horario, no fin de semana.
    assert.deepEqual(validar(INICIO_OK, "2026-12-05T03:00:00Z"), [
      { campo: "fin", mensaje: MSG.horario },
    ]);
  });

  test("CA-02.9: con un horario especial, sáb 5 dic 07:00 es válido", () => {
    const horario = {
      dias: [1, 2, 3, 4, 5, 6],
      desde: "07:00",
      hasta: "22:00",
      franjaMin: 30,
    };
    assert.deepEqual(
      validar(ec("2026-12-05T07:00:00"), ec("2026-12-05T21:30:00"), {
        horario,
      }),
      [],
    );
  });

  test("CA-02.9: el mensaje de horario usa las horas del horario recibido", () => {
    const horario = {
      dias: [1, 2, 3, 4, 5, 6],
      desde: "07:00",
      hasta: "22:00",
      franjaMin: 30,
    };
    assert.deepEqual(
      validar(ec("2026-12-05T06:30:00"), ec("2026-12-05T10:00:00"), {
        horario,
      }),
      [{ campo: "inicio", mensaje: "La bodega atiende de 07:00 a 22:00." }],
    );
  });

  test("CA-02.10: «mañana» no es una fecha válida", () => {
    assert.deepEqual(validar("mañana", FIN_OK), [
      { campo: "inicio", mensaje: MSG.fecha },
    ]);
  });

  test("CA-02.10: una fecha sin zona no es válida", () => {
    assert.deepEqual(validar("2026-12-03T09:00:00", FIN_OK), [
      { campo: "inicio", mensaje: MSG.fecha },
    ]);
  });

  test("CA-02.10: una fecha imposible no es válida", () => {
    assert.deepEqual(validar(ec("2026-02-30T09:00:00"), FIN_OK), [
      { campo: "inicio", mensaje: MSG.fecha },
    ]);
  });

  test("CA-02.10: valores que no son texto no lanzan excepciones", () => {
    assert.deepEqual(validar(undefined, 12345), [
      { campo: "inicio", mensaje: MSG.fecha },
      { campo: "fin", mensaje: MSG.fecha },
    ]);
    assert.doesNotThrow(() => validarRango(undefined, contextoBase));
    assert.doesNotThrow(() => validarRango(null, contextoBase));
  });

  test("varios problemas en un mismo campo dan un error por regla", () => {
    // sáb 5 dic a las 17:15: franja, horario y fin de semana.
    assert.deepEqual(validar(INICIO_OK, ec("2026-12-05T17:15:00")), [
      { campo: "fin", mensaje: MSG.franja },
      { campo: "fin", mensaje: MSG.horario },
      { campo: "fin", mensaje: MSG.finde },
    ]);
  });
});

// ---------------------------------------------------------------- Spec 39
describe("tocaResumen (Spec 39)", () => {
  const { tocaResumen } = require("../../src/dominio/horario");
  const calendario = { dias: [1, 2, 3, 4, 5], feriados: ["2026-12-25"] };
  // jue 3 dic 2026, en hora de Ecuador (UTC−5).
  const ec = (hhmm, fecha = "2026-12-03") =>
    new Date(`${fecha}T${hhmm}:00-05:00`);

  test("CA-39.1: desde las 07:30 y hasta las 17:20 de un día que abre", () => {
    assert.equal(tocaResumen(ec("07:25"), calendario), false);
    assert.equal(tocaResumen(ec("07:29"), calendario), false);
    assert.equal(tocaResumen(ec("07:30"), calendario), true);
    assert.equal(tocaResumen(ec("07:32"), calendario), true);
    assert.equal(tocaResumen(ec("17:20"), calendario), true);
    assert.equal(tocaResumen(ec("17:21"), calendario), false);
  });

  test("CA-39.5: sábado, domingo y feriado, no", () => {
    assert.equal(tocaResumen(ec("07:32", "2026-12-05"), calendario), false);
    assert.equal(tocaResumen(ec("07:32", "2026-12-06"), calendario), false);
    assert.equal(tocaResumen(ec("07:32", "2026-12-25"), calendario), false);
    assert.equal(tocaResumen(ec("07:32", "2026-12-07"), calendario), true);
  });

  test("CA-39.5: los días salen del horario general de la base de datos", () => {
    const conSabado = { dias: [1, 2, 3, 4, 5, 6], feriados: [] };
    assert.equal(tocaResumen(ec("07:32", "2026-12-05"), conSabado), true);
  });

  test("CA-39.7: la hora es la de Ecuador aunque el servidor esté en UTC", () => {
    assert.equal(
      tocaResumen(new Date("2026-12-03T12:32:00Z"), calendario),
      true,
    );
    // 02:00 UTC del viernes = 21:00 del jueves en Ecuador: fuera de hora.
    assert.equal(
      tocaResumen(new Date("2026-12-04T02:00:00Z"), calendario),
      false,
    );
    // 12:32 UTC del sábado = 07:32 del sábado en Ecuador.
    assert.equal(
      tocaResumen(new Date("2026-12-05T12:32:00Z"), calendario),
      false,
    );
  });

  test("sin calendario o con una fecha no válida, no", () => {
    assert.equal(tocaResumen(ec("07:32"), {}), false);
    assert.equal(tocaResumen(new Date("x"), calendario), false);
  });
});
