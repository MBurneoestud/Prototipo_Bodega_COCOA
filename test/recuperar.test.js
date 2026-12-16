const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Pedir el enlace para restablecer la clave: POST /api/sesion/recuperar
// (Spec 05, HU-1.3, CA-05.1 a CA-05.4).

const MSG = {
  correoVacio: "Escribe tu correo institucional.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
};

const URL_CLIENTE = "https://bodega.example.com";

// Doble de Supabase: solo auth.resetPasswordForEmail. Cualquier consulta a una
// tabla (from) o cualquier otra llamada de Auth hace fallar el test (CA-05.2).
function crearSupabaseFalso({ respuesta = { data: {}, error: null } } = {}) {
  const llamadas = { reset: [], from: [], getUser: 0 };
  const supabase = {
    from(nombre) {
      llamadas.from.push(nombre);
      throw new Error(`La ruta no debe consultar la tabla ${nombre}`);
    },
    auth: {
      async resetPasswordForEmail(correo, opciones) {
        llamadas.reset.push({ correo, opciones });
        if (respuesta instanceof Error) throw respuesta;
        return respuesta;
      },
      async getUser() {
        llamadas.getUser += 1;
        throw new Error("La ruta no debe pedir sesión");
      },
    },
  };
  return { supabase, llamadas };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(opciones) {
  const { supabase, llamadas } = crearSupabaseFalso(opciones);
  const app = crearApp({ supabase, urlCliente: `${URL_CLIENTE}/` });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  return { base: `http://localhost:${servidor.address().port}`, llamadas };
}

async function pedirEnlace(base, cuerpo) {
  const r = await fetch(`${base}/api/sesion/recuperar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

// Silencia console.error mientras corre `fn` y devuelve lo que se escribió.
async function capturarConsola(fn) {
  const original = console.error;
  const escrito = [];
  console.error = (...args) => escrito.push(args);
  try {
    return { resultado: await fn(), escrito };
  } finally {
    console.error = original;
  }
}

describe("POST /api/sesion/recuperar", () => {
  test("CA-05.1: normaliza el correo, pide el enlace a /nueva-clave y responde 202 sin sesión", async () => {
    const { base, llamadas } = await levantar();
    const r = await pedirEnlace(base, {
      correo: " Ana.Perez@estud.usfq.edu.ec",
    });
    assert.equal(r.status, 202);
    assert.deepEqual(r.cuerpo, {});
    assert.deepEqual(llamadas.reset, [
      {
        correo: "ana.perez@estud.usfq.edu.ec",
        opciones: { redirectTo: `${URL_CLIENTE}/nueva-clave` },
      },
    ]);
    assert.equal(llamadas.getUser, 0);
  });

  test("CA-05.2: un correo sin cuenta responde igual que uno con cuenta y no consulta perfiles", async () => {
    // Supabase Auth acepta la petición aunque el correo no tenga usuario.
    const { base, llamadas } = await levantar();
    const r = await pedirEnlace(base, { correo: "nadie@estud.usfq.edu.ec" });
    assert.equal(r.status, 202);
    assert.deepEqual(r.cuerpo, {});
    assert.deepEqual(llamadas.from, []);
  });

  test("CA-05.2: el límite de envíos de Supabase (429) responde el mismo 202", async () => {
    const { base, llamadas } = await levantar({
      respuesta: {
        data: null,
        error: {
          status: 429,
          code: "over_email_send_rate_limit",
          message:
            "For security purposes, you can only request this after 42 seconds.",
        },
      },
    });
    const r = await pedirEnlace(base, {
      correo: "ana.perez@estud.usfq.edu.ec",
    });
    assert.equal(r.status, 202);
    assert.deepEqual(r.cuerpo, {});
    assert.deepEqual(llamadas.from, []);
  });

  test("CA-05.2: el límite se reconoce también solo por el código", async () => {
    const { base } = await levantar({
      respuesta: {
        data: null,
        error: { code: "over_email_send_rate_limit", message: "límite" },
      },
    });
    const r = await pedirEnlace(base, {
      correo: "ana.perez@estud.usfq.edu.ec",
    });
    assert.equal(r.status, 202);
    assert.deepEqual(r.cuerpo, {});
  });

  test("CA-05.3: un correo de otro dominio responde 400 y no llama a Auth", async () => {
    const { base, llamadas } = await levantar();
    const r = await pedirEnlace(base, { correo: "ana@gmail.com" });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.correo, MSG.dominio);
    assert.equal(llamadas.reset.length, 0);
  });

  test("CA-05.3: un correo vacío, solo espacios o ausente responde 400 y no llama a Auth", async () => {
    const { base, llamadas } = await levantar();
    for (const cuerpo of [
      { correo: "" },
      { correo: "   " },
      {},
      { correo: 5 },
    ]) {
      const r = await pedirEnlace(base, cuerpo);
      assert.equal(r.status, 400, JSON.stringify(cuerpo));
      assert.equal(r.cuerpo.detalles.correo, MSG.correoVacio);
    }
    assert.equal(llamadas.reset.length, 0);
  });

  test("CA-05.3: un dominio parecido al de la USFQ también se rechaza", async () => {
    const { base, llamadas } = await levantar();
    for (const correo of [
      "ana@estud.usfq.edu.ec.evil.com",
      "ana@otro.usfq.edu.ec",
      "@estud.usfq.edu.ec",
    ]) {
      const r = await pedirEnlace(base, { correo });
      assert.equal(r.status, 400, correo);
      assert.equal(r.cuerpo.detalles.correo, MSG.dominio);
    }
    assert.equal(llamadas.reset.length, 0);
  });

  test("CA-05.4: otro error de Supabase responde 500 genérico y lo escribe en la consola", async () => {
    const { base } = await levantar({
      respuesta: {
        data: null,
        error: { status: 500, message: "Error sending recovery email" },
      },
    });
    const { resultado: r, escrito } = await capturarConsola(() =>
      pedirEnlace(base, { correo: "ana.perez@estud.usfq.edu.ec" }),
    );
    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
    assert.match(String(escrito.flat()), /Error sending recovery email/);
  });

  test("CA-05.4: si la llamada a Auth lanza (sin red), responde 500 genérico", async () => {
    const { base } = await levantar({
      respuesta: new Error("fetch failed"),
    });
    const { resultado: r } = await capturarConsola(() =>
      pedirEnlace(base, { correo: "ana.perez@estud.usfq.edu.ec" }),
    );
    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
  });
});

describe("Spec 42 · recuperar la clave en inglés (CA-42.13)", () => {
  async function pedirEnIngles(base, cuerpo) {
    const r = await fetch(`${base}/api/sesion/recuperar`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Idioma": "en" },
      body: JSON.stringify(cuerpo),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  }

  test("un correo de otro dominio responde en inglés, también en el campo", async () => {
    const { base } = await levantar();
    const r = await pedirEnIngles(base, { correo: "ana@gmail.com" });
    assert.equal(r.status, 400);
    const mensaje = "Use your email ending in @estud.usfq.edu.ec.";
    assert.deepEqual(r.cuerpo, {
      error: mensaje,
      detalles: { correo: mensaje },
    });
  });

  test("sin correo responde en inglés", async () => {
    const { base } = await levantar();
    const r = await pedirEnIngles(base, { correo: "" });
    assert.equal(r.cuerpo.detalles.correo, "Enter your university email.");
  });

  test("sin X-Idioma sigue en español", async () => {
    const { base } = await levantar();
    const r = await pedirEnlace(base, { correo: "ana@gmail.com" });
    assert.equal(r.cuerpo.error, MSG.dominio);
  });

  test("los mensajes en es y en tienen las mismas claves", () => {
    const { MENSAJES } = require("../src/routes/sesion");
    assert.deepEqual(
      Object.keys(MENSAJES.en).sort(),
      Object.keys(MENSAJES.es).sort(),
    );
  });
});
