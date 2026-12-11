// Spec 24 · CA-24.11: tramos, horario especial, abreEn y textoHorario.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  validarTramo,
  validarHorarioEspecial,
  abreEn,
  textoHorario,
  validarRango,
} = require("../../src/dominio/horario");

const HORA = "Usa una hora en punto o y media: 08:30.";
const GENERAL = { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" };
const SABADO = { dias: [6], desde: "09:00", hasta: "13:00" };
const ec = (fechaHora) => `${fechaHora}-05:00`;

describe("validarTramo", () => {
  test("devuelve los días ordenados y sin repetir", () => {
    assert.deepEqual(
      validarTramo({ dias: [5, 1, 3, 1], desde: "08:30", hasta: "17:00" }),
      {
        datos: { dias: [1, 3, 5], desde: "08:30", hasta: "17:00" },
      },
    );
  });

  test("sin días: «Marca al menos un día.»", () => {
    assert.deepEqual(
      validarTramo({ dias: [], desde: "08:30", hasta: "17:00" }).detalles,
      {
        dias: "Marca al menos un día.",
      },
    );
    assert.ok(
      validarTramo({ dias: [0, 8], desde: "08:30", hasta: "17:00" }).detalles
        .dias,
    );
  });

  test("horas que no son en punto o y media", () => {
    for (const h of ["08:45", "8:30", "24:00", "", null, 830]) {
      assert.equal(
        validarTramo({ dias: [1], desde: h, hasta: "17:00" }).detalles.desde,
        HORA,
      );
    }
  });

  test("fin antes o igual al inicio (CA-2.6.5)", () => {
    for (const hasta of ["08:00", "09:00"]) {
      assert.deepEqual(
        validarTramo({ dias: [1], desde: "09:00", hasta }).detalles,
        {
          hasta: "Pon un fin después del inicio.",
        },
      );
    }
  });

  test("acepta la madrugada (S21) y 23:30", () => {
    assert.ok(
      validarTramo({ dias: [1], desde: "00:00", hasta: "06:00" }).datos,
    );
    assert.ok(
      validarTramo({ dias: [7], desde: "22:00", hasta: "23:30" }).datos,
    );
  });

  test("un cuerpo que no es objeto no rompe", () => {
    assert.ok(validarTramo(null).detalles);
  });
});

describe("validarHorarioEspecial", () => {
  test("CA-24.5: el tramo 2 repite el viernes y tiene horas mal", () => {
    const r = validarHorarioEspecial([
      GENERAL,
      { dias: [6, 5], desde: "09:15", hasta: "09:00" },
    ]);
    assert.deepEqual(r.detalles, {
      "tramo2.dias": "El vie ya está en el tramo 1.",
      "tramo2.desde": HORA,
      "tramo2.hasta": "Pon un fin después del inicio.",
    });
  });

  test("una hora sin formato no se compara: solo su mensaje de formato", () => {
    assert.deepEqual(
      validarTramo({ dias: [1], desde: "9h", hasta: "09:00" }).detalles,
      { desde: HORA },
    );
  });

  test("CA-24.5: con hasta antes de desde válido, también nombra tramo2.hasta", () => {
    const r = validarHorarioEspecial([
      GENERAL,
      { dias: [6, 5], desde: "09:30", hasta: "09:00" },
    ]);
    assert.equal(r.detalles["tramo2.hasta"], "Pon un fin después del inicio.");
    assert.equal(r.detalles["tramo2.dias"], "El vie ya está en el tramo 1.");
  });

  test("el sábado repetido nombra el tramo donde ya está", () => {
    const r = validarHorarioEspecial([
      SABADO,
      { dias: [6], desde: "14:00", hasta: "15:00" },
    ]);
    assert.equal(r.detalles["tramo2.dias"], "El sáb ya está en el tramo 1.");
  });

  test("dos tramos válidos", () => {
    assert.deepEqual(validarHorarioEspecial([GENERAL, SABADO]), {
      datos: [GENERAL, SABADO],
    });
  });

  test("de 1 a 7 tramos", () => {
    assert.ok(validarHorarioEspecial([]).detalles.tramos);
    assert.ok(validarHorarioEspecial(null).detalles.tramos);
    const ocho = Array.from({ length: 8 }, (_, i) => ({
      dias: [(i % 7) + 1],
      desde: "08:00",
      hasta: "09:00",
    }));
    assert.ok(validarHorarioEspecial(ocho).detalles.tramos);
  });
});

describe("abreEn", () => {
  const tramos = [GENERAL, SABADO];

  test("abre dentro del tramo, con los extremos incluidos", () => {
    assert.equal(abreEn(tramos, ec("2026-12-05T09:00:00"), []), true);
    assert.equal(abreEn(tramos, ec("2026-12-05T13:00:00"), []), true);
    assert.equal(abreEn(tramos, ec("2026-12-05T13:30:00"), []), false);
    assert.equal(abreEn(tramos, ec("2026-12-06T10:00:00"), []), false); // domingo
  });

  test("un feriado cierra también el horario especial (DD-21)", () => {
    assert.equal(
      abreEn(tramos, ec("2026-12-26T10:00:00"), ["2026-12-26"]),
      false,
    );
  });

  test("calcula en hora de Ecuador aunque el instante venga en otra zona (S36)", () => {
    // 2026-12-05T14:00Z = sáb 09:00 en Ecuador.
    assert.equal(abreEn(tramos, "2026-12-05T14:00:00Z", []), true);
    // 2026-12-05T03:00+09:00 = vie 4 dic 13:00 en Ecuador.
    assert.equal(abreEn([SABADO], "2026-12-05T03:00:00+09:00", []), false);
  });

  test("madrugada de la sala de edición (S21)", () => {
    const madrugada = [{ dias: [2], desde: "00:00", hasta: "06:00" }];
    assert.equal(abreEn(madrugada, ec("2026-12-08T03:30:00"), []), true);
    assert.equal(abreEn(madrugada, ec("2026-12-08T06:30:00"), []), false);
  });

  test("un instante que no es fecha no abre", () => {
    assert.equal(abreEn(tramos, "nada", []), false);
  });
});

describe("textoHorario", () => {
  test("rango de días y tramo suelto", () => {
    assert.equal(
      textoHorario([SABADO, GENERAL]),
      "lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00",
    );
  });

  test("días sueltos con comas e «y»", () => {
    assert.equal(
      textoHorario([{ dias: [5, 1, 3], desde: "14:00", hasta: "17:00" }]),
      "lun, mié y vie · 14:00 – 17:00",
    );
    assert.equal(
      textoHorario([{ dias: [1, 2], desde: "14:00", hasta: "17:00" }]),
      "lun y mar · 14:00 – 17:00",
    );
  });

  test("en inglés", () => {
    assert.equal(
      textoHorario([GENERAL, SABADO], "en"),
      "Mon–Fri · 08:30 – 17:00 and Sat · 09:00 – 13:00",
    );
    assert.equal(
      textoHorario([{ dias: [1, 3, 5], desde: "14:00", hasta: "17:00" }], "en"),
      "Mon, Wed and Fri · 14:00 – 17:00",
    );
  });
});

describe("validarRango con horario de la base y especiales", () => {
  const contexto = {
    ahora: new Date("2026-12-03T08:00:00-05:00"),
    feriados: [],
  };
  const validar = (inicio, fin, extra = {}) =>
    validarRango({ inicio, fin }, { ...contexto, ...extra });

  test("CA-24.7: un tramo del sábado abre el sábado", () => {
    assert.deepEqual(
      validar(ec("2026-12-05T09:00:00"), ec("2026-12-05T13:00:00"), {
        horario: GENERAL,
        especiales: [SABADO],
      }),
      [],
    );
  });

  test("CA-24.7: sin tramos, el sábado sigue cerrado", () => {
    const errores = validar(
      ec("2026-12-05T09:00:00"),
      ec("2026-12-05T13:00:00"),
      {
        horario: GENERAL,
      },
    );
    assert.ok(
      errores.some(
        (e) => e.mensaje === "La bodega no atiende los fines de semana.",
      ),
    );
  });

  test("fuera de todo tramo, el mensaje es el del general", () => {
    const errores = validar(
      ec("2026-12-05T14:00:00"),
      ec("2026-12-05T15:00:00"),
      {
        horario: GENERAL,
        especiales: [SABADO],
      },
    );
    assert.ok(
      errores.some(
        (e) => e.mensaje === "La bodega no atiende los fines de semana.",
      ),
    );
  });

  test("CA-24.8: el feriado gana al tramo especial", () => {
    const errores = validar(
      ec("2026-12-26T09:00:00"),
      ec("2026-12-26T13:00:00"),
      {
        horario: GENERAL,
        especiales: [SABADO],
        feriados: ["2026-12-26"],
      },
    );
    assert.ok(
      errores.some(
        (e) => e.mensaje === "La bodega no atiende ese día porque es feriado.",
      ),
    );
  });

  test("CA-24.2: con hasta 16:00, un retiro a las 16:30 da el horario nuevo", () => {
    const errores = validar(
      ec("2026-12-03T16:30:00"),
      ec("2026-12-04T10:00:00"),
      {
        horario: { ...GENERAL, hasta: "16:00" },
      },
    );
    assert.deepEqual(errores, [
      { campo: "inicio", mensaje: "La bodega atiende de 08:30 a 16:00." },
    ]);
  });

  test("CA-24.1: un retiro el jue 3 dic · 08:30 vale con el general de la base", () => {
    assert.deepEqual(
      validar(ec("2026-12-03T08:30:00"), ec("2026-12-03T10:00:00"), {
        horario: GENERAL,
      }),
      [],
    );
  });
});
