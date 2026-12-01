const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Pantalla «Crea tu clave» (Spec 04, CA-04.8 y CA-04.9).

const MSG = {
  corta: "Usa al menos 8 caracteres.",
  distintas: "Las claves no coinciden.",
  noGuardada: "No pudimos guardar tu clave. Vuelve a intentarlo.",
  conexion:
    "No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.",
  bloqueo:
    "Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.",
};

let estadoEnlace;
let guardarClave;
before(async () => {
  const archivo = path.join(
    __dirname,
    "..",
    "..",
    "client",
    "src",
    "sesion",
    "crearClave.js",
  );
  ({ estadoEnlace, guardarClave } = await import(pathToFileURL(archivo).href));
});

// Doble de supabase.auth: registra las llamadas y responde lo que se le indica.
function crearAuth({
  actualizar = { data: { user: { id: "id-ana" } }, error: null },
  token = "tok-invitacion",
} = {}) {
  const llamadas = { updateUser: [], signOut: 0 };
  const auth = {
    async updateUser(cambios) {
      llamadas.updateUser.push(cambios);
      if (actualizar instanceof Error) throw actualizar;
      return actualizar;
    },
    async getSession() {
      return {
        data: { session: token ? { access_token: token } : null },
        error: null,
      };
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

const NUEVO = {
  correo: "ana.perez@estud.usfq.edu.ec",
  rol: "estudiante",
  avisoPrivacidadPendiente: true,
};

describe("guardarClave", () => {
  test("CA-04.8: menos de 8 caracteres da el error en clave y no llama a auth", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion, tokens } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "1234567", repetida: "1234567" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { errores: { clave: MSG.corta } });
    assert.deepEqual(llamadas.updateUser, []);
    assert.deepEqual(tokens, []);
  });

  test("CA-04.8: dos claves distintas dan el error en repetida y no llaman a auth", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segur0" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { errores: { repetida: MSG.distintas } });
    assert.deepEqual(llamadas.updateUser, []);
  });

  test("CA-04.8: con las dos claves vacías o sin valores, error en clave", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, NUEVO);
    assert.deepEqual(await guardarClave({}, { auth, pedirSesion }), {
      errores: { clave: MSG.corta },
    });
    assert.deepEqual(
      await guardarClave({ clave: "", repetida: "" }, { auth, pedirSesion }),
      { errores: { clave: MSG.corta } },
    );
    assert.deepEqual(llamadas.updateUser, []);
  });

  test("CA-04.8: una clave corta y distinta marca los dos campos", async () => {
    const { auth } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "123", repetida: "456" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, {
      errores: { clave: MSG.corta, repetida: MSG.distintas },
    });
  });

  test("CA-04.8: con «clave-segura» dos veces, guarda la clave y va al aviso de privacidad", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion, tokens } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(llamadas.updateUser, [{ password: "clave-segura" }]);
    assert.deepEqual(tokens, ["tok-invitacion"]);
    assert.deepEqual(r, { destino: "/privacidad", sesion: NUEVO });
    assert.equal(llamadas.signOut, 0);
  });

  test("con 8 caracteres exactos es válida", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(200, {
      ...NUEVO,
      avisoPrivacidadPendiente: false,
    });
    const r = await guardarClave(
      { clave: "12345678", repetida: "12345678" },
      { auth, pedirSesion },
    );
    assert.equal(llamadas.updateUser.length, 1);
    assert.equal(r.destino, "/fechas");
  });

  test("si updateUser responde con error, mensaje general y no pide la sesión", async () => {
    const { auth } = crearAuth({
      actualizar: {
        data: { user: null },
        error: { status: 422, message: "weak password" },
      },
    });
    const { pedirSesion, tokens } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.noGuardada });
    assert.deepEqual(tokens, []);
  });

  test("si updateUser lanza (sin conexión), mensaje general", async () => {
    const { auth } = crearAuth({ actualizar: new TypeError("fetch failed") });
    const { pedirSesion } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.noGuardada });
  });

  test("si la API rechaza la cuenta, cierra la sesión y devuelve su mensaje", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(403, { error: MSG.bloqueo });
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.bloqueo });
    assert.equal(llamadas.signOut, 1);
  });

  test("si GET /api/sesion no responde, cierra la sesión y da el mensaje de conexión", async () => {
    const { auth, llamadas } = crearAuth();
    const { pedirSesion } = crearPedirSesion(new TypeError("fetch failed"));
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.conexion });
    assert.equal(llamadas.signOut, 1);
  });

  test("si no queda sesión después de guardar, mensaje general", async () => {
    const { auth } = crearAuth({ token: null });
    const { pedirSesion, tokens } = crearPedirSesion(200, NUEVO);
    const r = await guardarClave(
      { clave: "clave-segura", repetida: "clave-segura" },
      { auth, pedirSesion },
    );
    assert.deepEqual(r, { error: MSG.noGuardada });
    assert.deepEqual(tokens, []);
  });
});

describe("estadoEnlace", () => {
  const SESION = {
    access_token: "tok",
    user: { email: "ana@estud.usfq.edu.ec" },
  };

  test("CA-04.9: un hash con error_code da «vencido», aunque haya sesión", () => {
    const hash =
      "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
    assert.equal(estadoEnlace(hash, null), "vencido");
    assert.equal(estadoEnlace(hash, SESION), "vencido");
  });

  test("CA-04.9: sin sesión da «vencido»", () => {
    assert.equal(estadoEnlace("", null), "vencido");
    assert.equal(estadoEnlace(undefined, undefined), "vencido");
  });

  test("CA-04.9: con sesión y sin error da «valido»", () => {
    assert.equal(estadoEnlace("", SESION), "valido");
    assert.equal(estadoEnlace("#", SESION), "valido");
    assert.equal(estadoEnlace("#access_token=x&type=invite", SESION), "valido");
  });
});
