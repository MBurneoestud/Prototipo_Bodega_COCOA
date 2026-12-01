const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const MSG = {
  correoVacio: "Escribe tu correo institucional.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  claveVacia: "Escribe tu clave.",
  credenciales:
    "El correo o la clave no son correctos. Revísalos y vuelve a intentarlo.",
  conexion:
    "No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.",
  bloqueo:
    "Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.",
};

let entrar;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "sesion",
    "entrar.js",
  );
  ({ entrar } = await import(pathToFileURL(archivo).href));
});

// Doble de supabase.auth: registra las llamadas y responde lo que se le indica.
function crearAuth(
  respuesta = { data: { session: { access_token: "tok" } }, error: null },
) {
  const llamadas = { signIn: [], signOut: 0 };
  const auth = {
    async signInWithPassword(credenciales) {
      llamadas.signIn.push(credenciales);
      if (respuesta instanceof Error) throw respuesta;
      return respuesta;
    },
    async signOut() {
      llamadas.signOut += 1;
      return { error: null };
    },
  };
  return { auth, llamadas };
}

function crearPedirSesion(status, cuerpo) {
  const tokens = [];
  const pedirSesion = async (token) => {
    tokens.push(token);
    if (status instanceof Error) throw status;
    return { status, cuerpo };
  };
  return { pedirSesion, tokens };
}

const ESTUDIANTE = {
  correo: "ana.perez@estud.usfq.edu.ec",
  rol: "estudiante",
  avisoPrivacidadPendiente: false,
};

describe("entrar", () => {
  test("CA-03.1: normaliza el correo antes de llamar a signInWithPassword", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion, tokens } = crearPedirSesion(200, ESTUDIANTE);
    const r = await entrar(
      { correo: "  Ana.Perez@ESTUD.usfq.edu.ec ", clave: "secreta" },
      { auth, pedirSesion },
    );
    assert.deepEqual(llamadas.signIn, [
      { email: "ana.perez@estud.usfq.edu.ec", password: "secreta" },
    ]);
    assert.deepEqual(tokens, ["tok"]);
    assert.equal(r.destino, "/fechas");
    assert.deepEqual(r.sesion, ESTUDIANTE);
  });

  test("CA-03.3: un estudiante que ya vio el aviso va a /fechas", async () => {
    const { auth } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, ESTUDIANTE);
    const r = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.equal(r.destino, "/fechas");
  });

  test("CA-03.3: el admin va a /admin", async () => {
    const { auth } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, {
      correo: "santiago@usfq.edu.ec",
      rol: "admin",
      avisoPrivacidadPendiente: false,
    });
    const r = await entrar(
      { correo: "santiago@usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.equal(r.destino, "/admin");
  });

  test("CA-03.9: un estudiante con el aviso pendiente va a /privacidad", async () => {
    const { auth } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, {
      ...ESTUDIANTE,
      avisoPrivacidadPendiente: true,
    });
    const r = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.equal(r.destino, "/privacidad");
  });

  test("CA-03.4: ana@gmail.com da el error de campo del dominio y no llama a auth", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion, tokens } = crearPedirSesion(200, ESTUDIANTE);
    const r = await entrar(
      { correo: "ana@gmail.com", clave: "x" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { errores: { correo: MSG.dominio } });
    assert.deepEqual(llamadas.signIn, []);
    assert.deepEqual(tokens, []);
  });

  test("un dominio parecido tampoco pasa", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, ESTUDIANTE);
    for (const correo of ["ana@usfq.edu.ec.com", "ana@xusfq.edu.ec", "ana"]) {
      const r = await entrar({ correo, clave: "x" }, { auth, pedirSesion });
      assert.deepEqual(r, { errores: { correo: MSG.dominio } }, correo);
    }
    assert.deepEqual(llamadas.signIn, []);
  });

  test("correo y clave vacíos dan sus errores de campo sin llamar a auth", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, ESTUDIANTE);
    const r = await entrar({ correo: "   ", clave: "" }, { auth, pedirSesion });
    assert.deepEqual(r, {
      errores: { correo: MSG.correoVacio, clave: MSG.claveVacia },
    });
    const r2 = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r2, { errores: { clave: MSG.claveVacia } });
    assert.deepEqual(llamadas.signIn, []);
  });

  test("CA-03.5: clave incorrecta y correo inexistente dan el mismo mensaje", async () => {
    const { pedirSesion, tokens } = crearPedirSesion(200, ESTUDIANTE);
    const claveMala = crearAuth({
      data: { session: null },
      error: {
        status: 400,
        code: "invalid_credentials",
        message: "Invalid login credentials",
      },
    });
    const noExiste = crearAuth({
      data: { session: null },
      error: { status: 400, code: "user_not_found", message: "User not found" },
    });
    const r1 = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "mala" },
      { auth: claveMala.auth, pedirSesion },
    );
    const r2 = await entrar(
      { correo: "maria.lopez@estud.usfq.edu.ec", clave: "x" },
      { auth: noExiste.auth, pedirSesion },
    );
    assert.deepEqual(r1, { error: MSG.credenciales });
    assert.deepEqual(r2, r1);
    assert.deepEqual(tokens, []);
  });

  test("un error de red de Supabase Auth da el mensaje de conexión", async () => {
    const { pedirSesion } = crearPedirSesion(200, ESTUDIANTE);
    const sinRed = crearAuth({
      data: { session: null },
      error: {
        name: "AuthRetryableFetchError",
        status: 0,
        message: "Failed to fetch",
      },
    });
    const lanza = crearAuth(new TypeError("Failed to fetch"));
    for (const { auth } of [sinRed, lanza]) {
      const r = await entrar(
        { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
        { auth, pedirSesion },
      );
      assert.deepEqual(r, { error: MSG.conexion });
    }
  });

  test("CA-03.6: con 403 de la API cierra la sesión y devuelve su error", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(403, { error: MSG.bloqueo });
    const r = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.bloqueo });
    assert.equal(llamadas.signOut, 1);
  });

  test("si la API no responde, cierra la sesión y da el mensaje de conexión", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(new TypeError("Failed to fetch"));
    const r = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.conexion });
    assert.equal(llamadas.signOut, 1);
  });

  test("con un 500 de la API, cierra la sesión y da el mensaje de conexión", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(500, {
      error: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
    });
    const r = await entrar(
      { correo: "ana.perez@estud.usfq.edu.ec", clave: "x" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.conexion });
    assert.equal(llamadas.signOut, 1);
  });
});
