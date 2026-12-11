const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Cliente de la Spec 24: «Tus fechas» con horarios especiales (CA-2.6.6),
// textoHorario, rutas del panel y textos en los dos idiomas (RN-42).

const raiz = path.join(__dirname, "..", "..", "client", "src");
const importar = (...partes) =>
  import(pathToFileURL(path.join(raiz, ...partes)).href);

let f;
let rutas;
let es;
let en;
before(async () => {
  f = await importar("reserva", "fechas.js");
  rutas = await importar("rutas.js");
  es = (await importar("textos", "es.js")).default;
  en = (await importar("textos", "en.js")).default;
});

const HORARIO = { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" };
const SABADO_ESPACIO = {
  tipo: "espacio",
  dias: [6],
  desde: "09:00",
  hasta: "13:00",
};
// jue 3 dic 2026, 10:00 en Ecuador.
const AHORA = new Date("2026-12-03T15:00:00Z");
const dia = (dias, fecha) => dias.find((d) => d.fecha === fecha);

describe("proximosDias con horarios especiales (CA-2.6.6)", () => {
  test("un sábado que solo abre un espacio se elige y dice «solo esp.»", () => {
    const dias = f.proximosDias(AHORA, [], HORARIO, 14, [SABADO_ESPACIO]);
    assert.deepEqual(dia(dias, "2026-12-05"), {
      fecha: "2026-12-05",
      etiqueta: "sáb 5 dic",
      cerrado: false,
      soloEspacios: true,
    });
    assert.equal(dia(dias, "2026-12-06").cerrado, true); // domingo, sin tramos
    assert.equal(dia(dias, "2026-12-04").soloEspacios, undefined);
  });

  test("un tramo de un producto abre el día sin etiqueta", () => {
    const dias = f.proximosDias(AHORA, [], HORARIO, 14, [
      SABADO_ESPACIO,
      { tipo: "producto", dias: [6], desde: "10:00", hasta: "12:00" },
    ]);
    assert.deepEqual(dia(dias, "2026-12-05"), {
      fecha: "2026-12-05",
      etiqueta: "sáb 5 dic",
      cerrado: false,
    });
  });

  test("un feriado cierra también el horario especial (DD-21)", () => {
    const dias = f.proximosDias(AHORA, ["2026-12-12"], HORARIO, 14, [
      SABADO_ESPACIO,
    ]);
    assert.equal(dia(dias, "2026-12-12").cerrado, true);
    assert.equal(dia(dias, "2026-12-12").soloEspacios, undefined);
  });

  test("sin especiales, nada cambia (Spec 08)", () => {
    const dias = f.proximosDias(AHORA, [], HORARIO);
    assert.equal(dia(dias, "2026-12-05").cerrado, true);
  });
});

describe("franjas por día", () => {
  test("un día «solo esp.» muestra solo las franjas de sus tramos", () => {
    assert.deepEqual(f.franjas(HORARIO, [SABADO_ESPACIO], "2026-12-05"), [
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
      "11:30",
      "12:00",
      "12:30",
      "13:00",
    ]);
  });

  test("un día del general suma las franjas de los tramos de ese día", () => {
    const lista = f.franjas(
      HORARIO,
      [{ tipo: "producto", dias: [2], desde: "00:00", hasta: "01:00" }],
      "2026-12-08",
    );
    assert.deepEqual(lista.slice(0, 4), ["00:00", "00:30", "01:00", "08:30"]);
    assert.equal(lista.at(-1), "17:00");
    assert.equal(new Set(lista).size, lista.length);
  });

  test("sin fecha, las del general (Spec 08)", () => {
    assert.equal(f.franjas(HORARIO).length, 18);
  });
});

describe("textoHorario", () => {
  test("«lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00»", () => {
    assert.equal(
      f.textoHorario([SABADO_ESPACIO, HORARIO]),
      "lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00",
    );
    assert.equal(
      f.textoHorario([{ dias: [1, 3, 5], desde: "14:00", hasta: "17:00" }]),
      "lun, mié y vie · 14:00 – 17:00",
    );
  });
});

describe("rutas del horario (DD-21)", () => {
  const ADMIN = { rol: "admin", avisoPrivacidadPendiente: false };
  const ESTUDIANTE = { rol: "estudiante", avisoPrivacidadPendiente: false };

  test("el admin llega a Horario y a los formularios de horario especial", () => {
    assert.deepEqual(rutas.resolverRuta("/admin/horario", ADMIN), {
      pantalla: "horario",
    });
    assert.deepEqual(rutas.resolverRuta("/admin/catalogo/24/horario", ADMIN), {
      pantalla: "horarioProducto",
      id: "24",
    });
    assert.deepEqual(rutas.resolverRuta("/admin/espacios/2/horario", ADMIN), {
      pantalla: "horarioEspacio",
      id: "2",
    });
    assert.deepEqual(rutas.resolverRuta("/admin/espacios/2/editar", ADMIN), {
      pantalla: "editarEspacio",
      id: "2",
    });
  });

  test("un estudiante no entra al panel", () => {
    assert.deepEqual(rutas.resolverRuta("/admin/horario", ESTUDIANTE), {
      pantalla: "sinAcceso",
    });
  });
});

describe("textos de la Spec 24 (RN-42)", () => {
  test("cada texto nuevo existe en español y en inglés", () => {
    const prefijos = [
      "horario.",
      "horarioEsp.",
      "formHorario.",
      "barraPanel.horario",
    ];
    const nuevas = Object.keys(es).filter((k) =>
      prefijos.some((p) => k.startsWith(p)),
    );
    nuevas.push(
      "fechas.soloEsp",
      "fechas.soloEspAyuda",
      "fechas.soloEspAviso",
      "catalogo.soloEspacios",
      "catalogo.horario",
      "catalogo.fueraDeHorario",
      "catalogo.fueraAyuda",
      "catalogo.boton.fuera",
    );
    for (const k of nuevas) {
      assert.ok(k in es, `falta en es: ${k}`);
      assert.ok(k in en, `falta en en: ${k}`);
    }
    assert.equal(en["barraPanel.horario"], "Schedule");
    assert.equal(en["catalogo.fueraDeHorario"], "outside hours");
    assert.equal(en["fechas.soloEsp"], "spaces only");
  });
});
