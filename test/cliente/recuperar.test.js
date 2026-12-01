const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Restablecer la clave en el cliente (Spec 05, CA-05.5 y CA-05.6).

const MSG = {
  correoVacio: "Escribe tu correo institucional.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  conexion:
    "No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.",
};

const carpeta = path.join(__dirname, "..", "..", "client", "src", "sesion");
const importar = (archivo) =>
  import(pathToFileURL(path.join(carpeta, archivo)).href);

let pedirEnlace;
let estadoEnlace;
let errorDeCorreo;
let errorDeCorreoEntrar;
let normalizarCorreoEntrar;
before(async () => {
  ({ pedirEnlace } = await importar("recuperar.js"));
  ({ estadoEnlace } = await importar("crearClave.js"));
  ({ errorDeCorreo } = await importar("correo.js"));
  ({
    errorDeCorreo: errorDeCorreoEntrar,
    normalizarCorreo: normalizarCorreoEntrar,
  } = await importar("entrar.js"));
});

// Doble de POST /api/sesion/recuperar: registra los correos y responde lo indicado.
function crearPedir(status, cuerpo = {}) {
  const correos = [];
  const pedir = async (correo) => {
    correos.push(correo);
    if (status instanceof Error) throw status;
    return { status, cuerpo };
  };
  return { pedir, correos };
}

describe("pedirEnlace", () => {
  test("CA-05.5: un correo de otro dominio da el error de campo y no llama a pedir", async () => {
    const { pedir, correos } = crearPedir(202);
    const r = await pedirEnlace({ correo: "ana@gmail.com" }, { pedir });
    assert.deepEqual(r, { errores: { correo: MSG.dominio } });
    assert.deepEqual(correos, []);
  });

  test("CA-05.5: un correo vacío o solo con espacios da el error de campo", async () => {
    const { pedir, correos } = crearPedir(202);
    for (const correo of ["", "   ", undefined]) {
      const r = await pedirEnlace({ correo }, { pedir });
      assert.deepEqual(r, { errores: { correo: MSG.correoVacio } });
    }
    assert.deepEqual(correos, []);
  });

  test("CA-05.5: con 202 devuelve el correo normalizado, el mismo que se pidió", async () => {
    const { pedir, correos } = crearPedir(202);
    const r = await pedirEnlace(
      { correo: "  Ana.Perez@ESTUD.usfq.edu.ec " },
      { pedir },
    );
    assert.deepEqual(r, {
      enviado: true,
      correo: "ana.perez@estud.usfq.edu.ec",
    });
    assert.deepEqual(correos, ["ana.perez@estud.usfq.edu.ec"]);
  });

  test("CA-05.5: con 400 devuelve el detalles.correo de la API como error de campo", async () => {
    const { pedir } = crearPedir(400, {
      error: MSG.dominio,
      detalles: { correo: MSG.dominio },
    });
    const r = await pedirEnlace(
      { correo: "ana.perez@estud.usfq.edu.ec" },
      { pedir },
    );
    assert.deepEqual(r, { errores: { correo: MSG.dominio } });
  });

  test("CA-05.5: un 400 sin detalles.correo da el mensaje general", async () => {
    const { pedir } = crearPedir(400, { error: "JSON no válido" });
    const r = await pedirEnlace(
      { correo: "ana.perez@estud.usfq.edu.ec" },
      { pedir },
    );
    assert.deepEqual(r, { error: MSG.conexion });
  });

  test("CA-05.5: sin conexión o con 500, el mensaje conexion.error", async () => {
    for (const status of [new TypeError("Failed to fetch"), 500, 502, 0]) {
      const { pedir } = crearPedir(status, null);
      const r = await pedirEnlace(
        { correo: "ana.perez@estud.usfq.edu.ec" },
        { pedir },
      );
      assert.deepEqual(r, { error: MSG.conexion }, String(status));
    }
  });
});

describe("validación del correo compartida con la entrada", () => {
  test("entrar.js usa las funciones de correo.js", () => {
    assert.equal(errorDeCorreoEntrar, errorDeCorreo);
    assert.equal(
      normalizarCorreoEntrar(" Ana@ESTUD.usfq.edu.ec "),
      "ana@estud.usfq.edu.ec",
    );
  });
});

describe("estadoEnlace en /nueva-clave", () => {
  const SESION = {
    access_token: "tok-recuperacion",
    user: { email: "ana.perez@estud.usfq.edu.ec" },
  };

  test("CA-05.6: el hash de un enlace de recuperación vencido da «vencido», aunque haya sesión", () => {
    const hash =
      "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
    assert.equal(estadoEnlace(hash, null), "vencido");
    assert.equal(estadoEnlace(hash, SESION), "vencido");
  });

  test("CA-05.6: con una sesión de recuperación válida da «valido»", () => {
    const hash =
      "#access_token=tok-recuperacion&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery";
    assert.equal(estadoEnlace(hash, SESION), "valido");
  });

  test("CA-05.6: sin sesión (enlace ya usado) da «vencido»", () => {
    assert.equal(estadoEnlace("", null), "vencido");
  });
});
