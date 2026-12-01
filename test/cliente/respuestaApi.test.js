const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Cuándo una respuesta de la API cierra la sesión del cliente (Spec 06, CA-1.4.5).

let debeCerrarSesion;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "sesion",
    "respuestaApi.js",
  );
  ({ debeCerrarSesion } = await import(pathToFileURL(archivo).href));
});

describe("debeCerrarSesion", () => {
  test("CA-06.8: 401 cierra la sesión", () => {
    assert.equal(
      debeCerrarSesion(401, { error: "Tu sesión terminó. Vuelve a entrar." }),
      true,
    );
    assert.equal(debeCerrarSesion(401, null), true);
  });

  test("CA-06.8: un 403 con código de cuenta cierra la sesión", () => {
    for (const codigo of [
      "cuenta_bloqueada",
      "cuenta_de_baja",
      "dominio_no_permitido",
    ]) {
      assert.equal(
        debeCerrarSesion(403, { error: "mensaje", codigo }),
        true,
        codigo,
      );
    }
  });

  test("CA-06.8: el 403 de requerirAdmin (sin código) no cierra la sesión", () => {
    assert.equal(
      debeCerrarSesion(403, {
        error: "No tienes acceso al panel de la bodega.",
      }),
      false,
    );
    assert.equal(debeCerrarSesion(403, null), false);
  });

  test("CA-06.8: un 400, un 409, un 200 o un código desconocido no la cierran", () => {
    assert.equal(
      debeCerrarSesion(400, {
        error: "Revisa los datos marcados.",
        detalles: { hasta: "x" },
      }),
      false,
    );
    assert.equal(debeCerrarSesion(409, { error: "x" }), false);
    assert.equal(debeCerrarSesion(200, {}), false);
    assert.equal(
      debeCerrarSesion(403, { error: "x", codigo: "otro_codigo" }),
      false,
    );
    assert.equal(
      debeCerrarSesion(400, { error: "x", codigo: "cuenta_bloqueada" }),
      false,
    );
  });
});
