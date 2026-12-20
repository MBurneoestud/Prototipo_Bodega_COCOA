const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
  validarAlta,
  validarBloqueo,
  estadoCuenta,
  CARRERAS,
  textoCarrera,
} = require("../../src/dominio/cuentas");
const { fechaLarga } = require("../../src/dominio/horario");

describe("normalizarCorreo", () => {
  test("CA-03.1: recorta los espacios y pasa a minúsculas", () => {
    assert.equal(
      normalizarCorreo("  Ana.Perez@ESTUD.usfq.edu.ec "),
      "ana.perez@estud.usfq.edu.ec",
    );
  });

  test("un valor que no es texto da texto vacío", () => {
    assert.equal(normalizarCorreo(undefined), "");
    assert.equal(normalizarCorreo(null), "");
    assert.equal(normalizarCorreo(42), "");
  });
});

describe("rolPorCorreo", () => {
  test("CA-03.2: estudiante, admin y dominios no permitidos", () => {
    assert.equal(rolPorCorreo("ana.perez@estud.usfq.edu.ec"), "estudiante");
    assert.equal(rolPorCorreo("santiago@usfq.edu.ec"), "admin");
    assert.equal(rolPorCorreo("ana@gmail.com"), null);
    assert.equal(rolPorCorreo("ana@usfq.edu.ec.com"), null);
  });

  test("rechaza subdominios, dominios parecidos y correos sin usuario", () => {
    assert.equal(rolPorCorreo("ana@otro.usfq.edu.ec"), null);
    assert.equal(rolPorCorreo("ana@xusfq.edu.ec"), null);
    assert.equal(rolPorCorreo("ana@estudusfq.edu.ec"), null);
    assert.equal(rolPorCorreo("@usfq.edu.ec"), null);
    assert.equal(rolPorCorreo("@estud.usfq.edu.ec"), null);
    assert.equal(rolPorCorreo("a@b@usfq.edu.ec"), null);
    assert.equal(rolPorCorreo(""), null);
    assert.equal(rolPorCorreo(undefined), null);
  });

  test("solo reconoce correos ya normalizados", () => {
    assert.equal(rolPorCorreo("Ana@USFQ.edu.ec"), null);
    assert.equal(rolPorCorreo(" ana@usfq.edu.ec"), null);
  });
});

describe("bloqueoVigente", () => {
  const hasta = "2026-12-18";

  test("CA-03.6: el jueves 17 a las 23:30 en Ecuador sigue bloqueado", () => {
    // 23:30 en Ecuador = 04:30 UTC del viernes 18
    assert.equal(bloqueoVigente(hasta, new Date("2026-12-18T04:30:00Z")), true);
  });

  test("CA-03.6: el viernes 18 a las 16:00 sigue bloqueado (inclusive)", () => {
    assert.equal(
      bloqueoVigente(hasta, new Date("2026-12-18T16:00:00-05:00")),
      true,
    );
  });

  test("CA-03.6: el sábado 19 a las 00:30 en Ecuador (05:30 UTC) ya no", () => {
    assert.equal(
      bloqueoVigente(hasta, new Date("2026-12-19T05:30:00Z")),
      false,
    );
  });

  test("el viernes 18 a las 23:59 en Ecuador (sábado en UTC) sigue bloqueado", () => {
    assert.equal(bloqueoVigente(hasta, new Date("2026-12-19T04:59:00Z")), true);
  });

  test("sin fecha de bloqueo no está bloqueado", () => {
    const ahora = new Date("2026-12-01T12:00:00Z");
    assert.equal(bloqueoVigente(null, ahora), false);
    assert.equal(bloqueoVigente(undefined, ahora), false);
    assert.equal(bloqueoVigente("", ahora), false);
  });

  test("una fecha mal formada no bloquea", () => {
    const ahora = new Date("2026-12-01T12:00:00Z");
    assert.equal(bloqueoVigente("18/12/2026", ahora), false);
    assert.equal(bloqueoVigente("2026-12-18T00:00:00Z", ahora), false);
  });

  test("un reloj no válido no rompe ni bloquea", () => {
    assert.equal(bloqueoVigente(hasta, new Date("x")), false);
    assert.equal(bloqueoVigente(hasta, undefined), false);
  });
});

describe("mensajeBloqueo", () => {
  test("CA-03.6: usa la fecha larga", () => {
    assert.equal(
      mensajeBloqueo("2026-12-18"),
      "Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.",
    );
  });
});

describe("fechaLarga", () => {
  test("se exporta sin cambiar su comportamiento", () => {
    assert.equal(fechaLarga("2026-12-18"), "viernes 18 de diciembre");
    assert.equal(fechaLarga("2026-12-03"), "jueves 3 de diciembre");
  });
});

describe("validarAlta (Spec 04)", () => {
  const MSG = {
    correoVacio: "Escribe el correo institucional.",
    dominio:
      "El estudiante necesita un correo que termine en @estud.usfq.edu.ec.",
    nombre: "Escribe el nombre.",
    semestreVacio: "Escribe el semestre.",
    semestre: "Escribe el semestre como un número entero, por ejemplo 5.",
  };
  const valido = {
    correo: "ana.perez@estud.usfq.edu.ec",
    nombre: "Ana Pérez",
    semestre: 5,
    carrera: "periodismo",
  };

  test("CA-04.1: normaliza el correo, recorta el nombre y pasa el semestre a entero", () => {
    const r = validarAlta({
      correo: " Ana.Perez@estud.usfq.edu.ec",
      nombre: " Ana Pérez ",
      semestre: "5",
      carrera: "periodismo",
    });
    assert.deepEqual(r, {
      datos: {
        correo: "ana.perez@estud.usfq.edu.ec",
        nombre: "Ana Pérez",
        semestre: 5,
        carrera: "periodismo",
        nivel: null,
      },
      detalles: {},
    });
  });

  test("CA-04.2: rechaza @gmail.com y @usfq.edu.ec con el mismo mensaje", () => {
    for (const correo of [
      "ana@gmail.com",
      "ana@usfq.edu.ec",
      "ANA@USFQ.EDU.EC",
    ]) {
      assert.deepEqual(
        validarAlta({ ...valido, correo }).detalles,
        { correo: MSG.dominio },
        correo,
      );
    }
  });

  test("CA-04.4: un cuerpo vacío marca los tres campos a la vez", () => {
    assert.deepEqual(validarAlta({}).detalles, {
      correo: MSG.correoVacio,
      nombre: MSG.nombre,
      semestre: MSG.semestreVacio,
      carrera: "Elige la carrera.",
    });
    assert.deepEqual(validarAlta(undefined).detalles, {
      correo: MSG.correoVacio,
      nombre: MSG.nombre,
      semestre: MSG.semestreVacio,
      carrera: "Elige la carrera.",
    });
  });

  test("CA-04.4: nombre y semestre solo con espacios cuentan como vacíos", () => {
    const r = validarAlta({
      correo: "   ",
      nombre: "   ",
      semestre: "  ",
      carrera: "periodismo",
    });
    assert.deepEqual(r.detalles, {
      correo: MSG.correoVacio,
      nombre: MSG.nombre,
      semestre: MSG.semestreVacio,
    });
    assert.deepEqual(validarAlta({ ...valido, semestre: null }).detalles, {
      semestre: MSG.semestreVacio,
    });
  });

  test("CA-04.4: semestres que no son un entero de 1 en adelante", () => {
    for (const semestre of [
      0,
      -1,
      5.5,
      "quinto",
      "5a",
      "0",
      "-1",
      "5.5",
      "1e1",
      "0x5",
      true,
      [5],
      {},
      Infinity,
      NaN,
    ]) {
      assert.deepEqual(
        validarAlta({ ...valido, semestre }).detalles,
        { semestre: MSG.semestre },
        String(semestre),
      );
    }
  });

  test('CA-04.4: 5 y "5" son válidos, y no hay máximo', () => {
    for (const semestre of [5, "5", " 5 ", 1, 12, "20"]) {
      const r = validarAlta({ ...valido, semestre });
      assert.deepEqual(r.detalles, {}, String(semestre));
      assert.equal(r.datos.semestre, Number(String(semestre).trim()));
    }
  });

  test("un correo que no es texto cuenta como vacío", () => {
    assert.deepEqual(validarAlta({ ...valido, correo: 5 }).detalles, {
      correo: MSG.correoVacio,
    });
  });
});

// Spec 28 (HU-1.6; RN-47, S56): carrera y, solo para Cine, nivel.
describe("validarAlta · carrera y nivel (Spec 28, CA-28.8)", () => {
  const MSG = {
    carreraVacia: "Elige la carrera.",
    carreraFuera: "Elige una carrera de la lista.",
    nivel: "Elige el nivel: 1, 2 o 3.",
    soloCine: "Solo Cine tiene nivel.",
  };
  const base = {
    correo: "ana.torres@estud.usfq.edu.ec",
    nombre: "Ana Torres",
    semestre: 3,
  };

  // Spec 44: la lista completa del cliente (16 dic 2026), en su orden.
  const NUEVE = [
    "publicidad",
    "periodismo",
    "diseno_comunicacional",
    "diseno_medios_interactivos",
    "comunicacion",
    "cine",
    "diseno_modas",
    "artes_visuales",
    "animacion_digital",
  ];

  test("CARRERAS es la lista completa de S56 (Spec 44), como códigos", () => {
    assert.deepEqual(CARRERAS, NUEVE);
  });

  test("una carrera sin nivel deja nivel en null; Cine con nivel lo guarda", () => {
    for (const carrera of NUEVE.filter((c) => c !== "cine")) {
      const r = validarAlta({ ...base, carrera });
      assert.deepEqual(r.detalles, {}, carrera);
      assert.equal(r.datos.carrera, carrera);
      assert.equal(r.datos.nivel, null);
    }
    for (const nivel of [1, 2, 3]) {
      const r = validarAlta({ ...base, carrera: "cine", nivel });
      assert.deepEqual(r.detalles, {});
      assert.equal(r.datos.nivel, nivel);
    }
    // nivel null explícito con otra carrera también vale.
    assert.deepEqual(
      validarAlta({ ...base, carrera: "diseno_modas", nivel: null }).detalles,
      {},
    );
  });

  test("sin carrera, o vacía: «Elige la carrera.»", () => {
    for (const carrera of [undefined, null, "", "   "]) {
      assert.deepEqual(
        validarAlta({ ...base, carrera }).detalles,
        { carrera: MSG.carreraVacia },
        String(carrera),
      );
    }
  });

  test("una carrera fuera de la lista: «Elige una carrera de la lista.»", () => {
    // «otra» salió de la lista con la Spec 44 (CA-44.5).
    for (const carrera of [
      "arquitectura",
      "otra",
      "Cine",
      "cine ",
      5,
      ["cine"],
    ]) {
      assert.deepEqual(
        validarAlta({ ...base, carrera }).detalles,
        { carrera: MSG.carreraFuera },
        String(carrera),
      );
    }
  });

  test("Cine sin nivel, o con un nivel que no es 1, 2 o 3 entero", () => {
    for (const nivel of [undefined, null, 0, 4, "2", 2.5, -1, true, NaN]) {
      assert.deepEqual(
        validarAlta({ ...base, carrera: "cine", nivel }).detalles,
        { nivel: MSG.nivel },
        String(nivel),
      );
    }
  });

  test("otra carrera con nivel: «Solo Cine tiene nivel.»", () => {
    for (const nivel of [1, 2, "1", 0]) {
      assert.deepEqual(
        validarAlta({ ...base, carrera: "periodismo", nivel }).detalles,
        { nivel: MSG.soloCine },
        String(nivel),
      );
    }
  });

  test("los mensajes se suman a los de la Spec 04, todos a la vez", () => {
    assert.deepEqual(validarAlta({ carrera: "cine" }).detalles, {
      correo: "Escribe el correo institucional.",
      nombre: "Escribe el nombre.",
      semestre: "Escribe el semestre.",
      nivel: MSG.nivel,
    });
  });
});

describe("textoCarrera (Spec 28, CA-28.8)", () => {
  test("nombres de la lista, con el nivel solo en Cine", () => {
    assert.equal(textoCarrera({ carrera: "cine", nivel: 2 }), "Cine · nivel 2");
    assert.equal(
      textoCarrera({ carrera: "periodismo", nivel: null }),
      "Periodismo",
    );
    assert.equal(textoCarrera({ carrera: "comunicacion" }), "Comunicación");
    // Spec 44: los nombres de la lista completa; «otra» ya no tiene nombre.
    assert.equal(
      textoCarrera({ carrera: "diseno_modas", nivel: null }),
      "Artes Visuales: Diseño de Modas",
    );
    assert.equal(
      textoCarrera({ carrera: "diseno_comunicacional" }),
      "Diseño Gráfico: Diseño Comunicacional",
    );
    assert.equal(textoCarrera({ carrera: "otra", nivel: null }), null);
  });

  test("sin carrera, null", () => {
    assert.equal(textoCarrera({ carrera: null, nivel: null }), null);
    assert.equal(textoCarrera({}), null);
    assert.equal(textoCarrera(undefined), null);
  });
});

// Spec 06 (HU-1.4): bloqueo con fecha de fin y estado de la cuenta.
const BLOQUEO = {
  vacio: "Elige hasta qué fecha queda bloqueada.",
  pasada: "Elige una fecha que todavía no haya pasado.",
};
// 1 dic 2026, 10:00 en Ecuador.
const UNO_DIC = new Date("2026-12-01T15:00:00Z");

describe("validarBloqueo", () => {
  test("CA-06.2: sin fecha pide elegirla", () => {
    assert.equal(validarBloqueo(undefined, UNO_DIC), BLOQUEO.vacio);
    assert.equal(validarBloqueo(null, UNO_DIC), BLOQUEO.vacio);
    assert.equal(validarBloqueo("", UNO_DIC), BLOQUEO.vacio);
    assert.equal(validarBloqueo("   ", UNO_DIC), BLOQUEO.vacio);
  });

  test("CA-06.2: un texto que no es una fecha real AAAA-MM-DD pide elegirla", () => {
    for (const valor of [
      "2026-02-30",
      "2026-13-01",
      "2026-12-00",
      "18/12/2026",
      "2026-12-18T00:00:00Z",
      "2026-1-18",
      20261218,
      {},
    ]) {
      assert.equal(
        validarBloqueo(valor, UNO_DIC),
        BLOQUEO.vacio,
        String(valor),
      );
    }
  });

  test("CA-06.2: una fecha anterior a hoy en Ecuador no vale", () => {
    assert.equal(validarBloqueo("2026-11-30", UNO_DIC), BLOQUEO.pasada);
    assert.equal(validarBloqueo("2025-12-18", UNO_DIC), BLOQUEO.pasada);
  });

  test("CA-06.2: hoy y fechas futuras son válidas", () => {
    assert.equal(validarBloqueo("2026-12-01", UNO_DIC), null);
    assert.equal(validarBloqueo("2026-12-18", UNO_DIC), null);
    assert.equal(validarBloqueo("2028-02-29", UNO_DIC), null);
  });

  test("S36: «hoy» es el día de Ecuador, no el de UTC", () => {
    // 2 dic 02:00 UTC = 1 dic 21:00 en Ecuador: el 1 dic todavía vale.
    const nocheEc = new Date("2026-12-02T02:00:00Z");
    assert.equal(validarBloqueo("2026-12-01", nocheEc), null);
    // 2 dic 05:30 UTC = 2 dic 00:30 en Ecuador: el 1 dic ya pasó.
    const madrugadaEc = new Date("2026-12-02T05:30:00Z");
    assert.equal(validarBloqueo("2026-12-01", madrugadaEc), BLOQUEO.pasada);
  });
});

describe("estadoCuenta", () => {
  test("CA-06.4: con dado_de_baja_en es «baja», aunque tenga bloqueo", () => {
    assert.equal(
      estadoCuenta(
        {
          dado_de_baja_en: "2026-12-01T15:00:00Z",
          bloqueado_hasta: "2026-12-18",
        },
        UNO_DIC,
      ),
      "baja",
    );
  });

  test("CA-06.1: con un bloqueo vigente es «bloqueada»", () => {
    assert.equal(
      estadoCuenta(
        { dado_de_baja_en: null, bloqueado_hasta: "2026-12-18" },
        UNO_DIC,
      ),
      "bloqueada",
    );
    assert.equal(
      estadoCuenta({ bloqueado_hasta: "2026-12-01" }, UNO_DIC),
      "bloqueada",
    );
  });

  test("CA-06.1: un bloqueo con fecha pasada da «activa»", () => {
    const sabado19 = new Date("2026-12-19T05:30:00Z"); // 00:30 en Ecuador
    assert.equal(
      estadoCuenta({ bloqueado_hasta: "2026-12-18" }, sabado19),
      "activa",
    );
  });

  test("sin bloqueo ni baja es «activa»", () => {
    assert.equal(estadoCuenta({ bloqueado_hasta: null }, UNO_DIC), "activa");
    assert.equal(estadoCuenta({}, UNO_DIC), "activa");
  });
});
