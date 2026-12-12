const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 33 · textos de la página «Políticas de la bodega» (CA-33.3 y CA-33.4).

let textosPoliticas;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "reserva",
    "politicas.js",
  );
  ({ textosPoliticas } = await import(pathToFileURL(archivo).href));
});

const GENERAL = { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" };
const CIERRE = "La bodega cierra a las 17:20: el último turno es a las 17:00.";
const ESPACIOS =
  "Algunos espacios abren con horario especial: lo ves al elegir tus fechas.";
const FIJOS = [
  {
    titulo: "Cancelar tu reserva",
    texto:
      "Puedes cancelarla en «Mis reservas» hasta 1 hora antes de que empiece. Después, ya no se puede desde el sistema.",
  },
  {
    titulo: "Si no retiras",
    texto:
      "La bodega te espera 30 minutos desde el inicio de tu reserva. Después, la bodega la libera y la marca como «No retirada».",
  },
  {
    titulo: "Retrasos en la devolución",
    texto:
      "Cada día de retraso equivale a 2 semanas sin poder reservar: tu cuenta queda bloqueada ese tiempo.",
  },
];

describe("textosPoliticas", () => {
  test("CA-33.3: cinco apartados con el horario y los próximos feriados", () => {
    assert.deepEqual(
      textosPoliticas({
        horario: GENERAL,
        feriados: ["2026-12-25", "2027-01-01"],
        hoy: "2026-12-10",
      }),
      [
        {
          titulo: "Horario de retiro y devolución",
          texto: `Retiras y devuelves en este horario: lun a vie · 08:30 – 17:00. ${CIERRE}`,
        },
        {
          titulo: "Fines de semana y feriados",
          texto: `No se retira ni se devuelve en sábado, domingo ni feriados. Próximos feriados: vie 25 dic y vie 1 ene. ${ESPACIOS}`,
        },
        ...FIJOS,
      ],
    );
  });

  test("solo los feriados de hoy en adelante, como máximo tres", () => {
    const [, finde] = textosPoliticas({
      horario: GENERAL,
      feriados: [
        "2026-11-02",
        "2026-12-10",
        "2026-12-25",
        "2027-01-01",
        "2027-02-15",
      ],
      hoy: "2026-12-10",
    });
    assert.match(
      finde.texto,
      / Próximos feriados: jue 10 dic, vie 25 dic y vie 1 ene\. /,
    );
  });

  test("un solo feriado próximo va sin «y»", () => {
    const [, finde] = textosPoliticas({
      horario: GENERAL,
      feriados: ["2026-12-25"],
      hoy: "2026-12-10",
    });
    assert.match(finde.texto, / Próximos feriados: vie 25 dic\. /);
  });

  test("sin feriados próximos, sin esa frase", () => {
    const [, finde] = textosPoliticas({
      horario: GENERAL,
      feriados: ["2026-01-01"],
      hoy: "2026-12-10",
    });
    assert.equal(
      finde.texto,
      `No se retira ni se devuelve en sábado, domingo ni feriados. ${ESPACIOS}`,
    );
  });

  test("CA-33.4: sin horario, el texto de respaldo y sin feriados", () => {
    const apartados = textosPoliticas({
      horario: null,
      feriados: null,
      hoy: "2026-12-10",
    });
    assert.equal(apartados.length, 5);
    assert.equal(
      apartados[0].texto,
      `Retiras y devuelves en el horario de la bodega. ${CIERRE}`,
    );
    assert.equal(
      apartados[1].texto,
      `No se retira ni se devuelve en sábado, domingo ni feriados. ${ESPACIOS}`,
    );
    assert.deepEqual(apartados.slice(2), FIJOS);
  });
});
