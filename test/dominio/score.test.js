const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { RESTA, calcularScore } = require("../../src/dominio/score");

let siguiente = 1;
const inc = (tipo, fecha, extra = {}) => ({
  id: siguiente++,
  tipo,
  fecha,
  anulaId: null,
  anuladaPor: null,
  ...extra,
});

describe("calcularScore (Spec 36)", () => {
  it("CA-36.1: tardía, no retiro y daño dan 55, en el orden de RESTA", () => {
    const r = calcularScore([
      inc("dano", "2026-12-09"),
      inc("no_retiro", "2026-12-05"),
      inc("entrega_tardia", "2026-12-04"),
    ]);
    assert.equal(r.score, 55);
    assert.deepEqual(r.restan, [
      { tipo: "entrega_tardia", cantidad: 1, puntos: 10 },
      { tipo: "no_retiro", cantidad: 1, puntos: 10 },
      { tipo: "dano", cantidad: 1, puntos: 25 },
    ]);
    assert.deepEqual(r.noRestan, []);
    assert.deepEqual(Object.keys(RESTA), [
      "entrega_tardia",
      "no_retiro",
      "dano",
      "extravio",
      "multa",
      "bloqueo",
    ]);
  });

  for (const fecha of ["2026-12-04", "2026-12-11"]) {
    it(`CA-36.2: un bloqueo del ${fecha} tras la tardía del 4 dic no resta`, () => {
      const r = calcularScore([
        inc("entrega_tardia", "2026-12-04"),
        inc("bloqueo", fecha),
      ]);
      assert.equal(r.score, 90);
      assert.deepEqual(r.noRestan, [
        { motivo: "bloqueo_por_retraso", tipo: "bloqueo", cantidad: 1 },
      ]);
    });
  }

  it("CA-36.2: un bloqueo 8 días después, sin tardía o con la tardía anulada, resta 25", () => {
    assert.equal(
      calcularScore([
        inc("entrega_tardia", "2026-12-04"),
        inc("bloqueo", "2026-12-12"),
      ]).score,
      65,
    );
    assert.equal(calcularScore([inc("bloqueo", "2026-12-04")]).score, 75);
    const tardia = inc("entrega_tardia", "2026-12-04", {
      anuladaPor: { id: 99 },
    });
    const r = calcularScore([
      tardia,
      inc("bloqueo", "2026-12-04"),
      inc("otra", "2026-12-05", { anulaId: tardia.id }),
    ]);
    assert.equal(r.score, 75);
    assert.deepEqual(r.restan, [{ tipo: "bloqueo", cantidad: 1, puntos: 25 }]);
  });

  it("CA-36.2: una tardía posterior al bloqueo no lo cubre", () => {
    assert.equal(
      calcularScore([
        inc("bloqueo", "2026-12-04"),
        inc("entrega_tardia", "2026-12-05"),
      ]).score,
      65,
    );
  });

  it("CA-36.3: el daño anulado y la «Otra» no restan; Ana de los wireframes da 80", () => {
    const dano = inc("dano", "2026-12-09", { anuladaPor: { id: 5 } });
    const r = calcularScore([
      inc("otra", "2026-12-10", { anulaId: dano.id }),
      dano,
      inc("bloqueo", "2026-12-04"),
      inc("entrega_tardia", "2026-12-04"),
      inc("no_retiro", "2026-11-20"),
    ]);
    assert.equal(r.score, 80);
    assert.deepEqual(r.restan, [
      { tipo: "entrega_tardia", cantidad: 1, puntos: 10 },
      { tipo: "no_retiro", cantidad: 1, puntos: 10 },
    ]);
    assert.deepEqual(r.noRestan, [
      { motivo: "bloqueo_por_retraso", tipo: "bloqueo", cantidad: 1 },
      { motivo: "anulada", tipo: "dano", cantidad: 1 },
      { motivo: "otra", tipo: "otra", cantidad: 1 },
    ]);
  });

  it("CA-36.4: nunca baja de 0, sin incidencias 100, una tardía de 5 días resta 10, cuenta lo viejo", () => {
    const bruno = [
      inc("dano", "2026-10-01"),
      inc("dano", "2026-10-02"),
      inc("extravio", "2026-10-03"),
      inc("multa", "2026-10-04"),
      inc("no_retiro", "2026-10-05"),
      inc("no_retiro", "2026-10-06"),
      inc("entrega_tardia", "2026-10-20"),
      inc("bloqueo", "2026-11-20"),
    ];
    const r = calcularScore(bruno);
    assert.equal(r.score, 0);
    assert.deepEqual(r.restan, [
      { tipo: "entrega_tardia", cantidad: 1, puntos: 10 },
      { tipo: "no_retiro", cantidad: 2, puntos: 20 },
      { tipo: "dano", cantidad: 2, puntos: 50 },
      { tipo: "extravio", cantidad: 1, puntos: 25 },
      { tipo: "multa", cantidad: 1, puntos: 25 },
      { tipo: "bloqueo", cantidad: 1, puntos: 25 },
    ]);
    assert.deepEqual(calcularScore([]), {
      score: 100,
      restan: [],
      noRestan: [],
    });
    assert.equal(
      calcularScore([inc("entrega_tardia", "2025-01-10", { diasRetraso: 5 })])
        .score,
      90,
    );
  });
});

describe("el score solo lo ve el admin (CA-36.7)", () => {
  it("solo las rutas del admin calculan el score", () => {
    const fs = require("node:fs");
    const path = require("node:path");
    const raiz = path.join(__dirname, "..", "..", "src");
    const usan = fs
      .readdirSync(raiz, { recursive: true })
      .filter((f) => f.endsWith(".js"))
      .filter((f) =>
        /require\([^)]*dominio\/score/.test(
          fs.readFileSync(path.join(raiz, f), "utf8"),
        ),
      )
      .map((f) => f.split(path.sep).join("/"))
      .sort();
    assert.deepEqual(usan, ["routes/adminReservas.js", "routes/cuentas.js"]);
    // Las dos montan requerirAdmin en todo su router.
    for (const f of usan) {
      assert.match(
        fs.readFileSync(path.join(raiz, f), "utf8"),
        /requerirAdmin/,
        f,
      );
    }
  });
});
