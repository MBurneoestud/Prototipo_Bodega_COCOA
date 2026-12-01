const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
  validarAlta,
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
  };

  test("CA-04.1: normaliza el correo, recorta el nombre y pasa el semestre a entero", () => {
    const r = validarAlta({
      correo: " Ana.Perez@estud.usfq.edu.ec",
      nombre: " Ana Pérez ",
      semestre: "5",
    });
    assert.deepEqual(r, {
      datos: {
        correo: "ana.perez@estud.usfq.edu.ec",
        nombre: "Ana Pérez",
        semestre: 5,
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
    });
    assert.deepEqual(validarAlta(undefined).detalles, {
      correo: MSG.correoVacio,
      nombre: MSG.nombre,
      semestre: MSG.semestreVacio,
    });
  });

  test("CA-04.4: nombre y semestre solo con espacios cuentan como vacíos", () => {
    const r = validarAlta({ correo: "   ", nombre: "   ", semestre: "  " });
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
