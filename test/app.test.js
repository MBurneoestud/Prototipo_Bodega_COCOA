const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { crearApp } = require("../src/app");
const { ErrorApi } = require("../src/errores");

// Doble de Supabase: registra cualquier acceso a sus propiedades.
function crearSupabaseFalso() {
  const llamadas = [];
  const doble = new Proxy(
    {},
    {
      get(_objetivo, propiedad) {
        llamadas.push(String(propiedad));
        return () => doble;
      },
    },
  );
  return { doble, llamadas };
}

// Rutas que solo existen en los tests, para lanzar errores a propósito.
function rutasDePrueba() {
  const router = express.Router();
  router.get("/prueba/error-api", () => {
    throw new ErrorApi(400, "Revisa los datos.", {
      correo: "Falta el correo.",
    });
  });
  router.get("/prueba/error-interno", () => {
    throw new Error('relation "reservas" does not exist');
  });
  router.post("/prueba/eco", (req, res) => res.json(req.body));
  return router;
}

describe("app de la API", () => {
  let servidor;
  let base;
  const { doble, llamadas } = crearSupabaseFalso();
  const erroresOriginales = console.error;

  before(async () => {
    console.error = () => {}; // el 500 escribe el error en consola
    const app = crearApp({ supabase: doble, rutasExtra: rutasDePrueba() });
    await new Promise((resolver) => {
      servidor = app.listen(0, resolver);
    });
    base = `http://127.0.0.1:${servidor.address().port}`;
  });

  after(() => {
    console.error = erroresOriginales;
    servidor.close();
  });

  test("CA-01.1: GET /api/salud responde 200 sin tocar Supabase", async () => {
    const respuesta = await fetch(`${base}/api/salud`);
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), { estado: "ok" });
    assert.deepEqual(llamadas, []);
  });

  test("CA-01.2: una ruta desconocida bajo /api responde 404", async () => {
    const respuesta = await fetch(`${base}/api/no-existe`);
    assert.equal(respuesta.status, 404);
    assert.deepEqual(await respuesta.json(), {
      error: "No encontramos esa ruta.",
    });
  });

  test("CA-01.3: un ErrorApi responde con su status, mensaje y detalles", async () => {
    const respuesta = await fetch(`${base}/api/prueba/error-api`);
    assert.equal(respuesta.status, 400);
    assert.deepEqual(await respuesta.json(), {
      error: "Revisa los datos.",
      detalles: { correo: "Falta el correo." },
    });
  });

  test("CA-01.3: un ErrorApi sin detalles no incluye la clave detalles", async () => {
    const app = crearApp({
      supabase: doble,
      rutasExtra: express.Router().get("/sin-detalles", () => {
        throw new ErrorApi(409, "Ya existe.");
      }),
    });
    const srv = await new Promise((r) => {
      const s = app.listen(0, () => r(s));
    });
    try {
      const respuesta = await fetch(
        `http://127.0.0.1:${srv.address().port}/api/sin-detalles`,
      );
      assert.equal(respuesta.status, 409);
      assert.deepEqual(await respuesta.json(), { error: "Ya existe." });
    } finally {
      srv.close();
    }
  });

  test("CA-01.4: un error inesperado responde 500 genérico sin filtrar datos", async () => {
    const respuesta = await fetch(`${base}/api/prueba/error-interno`);
    assert.equal(respuesta.status, 500);
    const cuerpo = await respuesta.text();
    assert.deepEqual(JSON.parse(cuerpo), {
      error: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
    });
    for (const palabra of ["relation", "reservas", "stack"]) {
      assert.ok(!cuerpo.includes(palabra), `el cuerpo contiene «${palabra}»`);
    }
  });

  test("CA-01.5: un JSON mal formado responde 400", async () => {
    const respuesta = await fetch(`${base}/api/prueba/eco`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"a":',
    });
    assert.equal(respuesta.status, 400);
    assert.deepEqual(await respuesta.json(), {
      error: "El cuerpo de la petición no es un JSON válido.",
    });
  });

  test("CA-42.14: sin X-Idioma y con Accept-Language en inglés, el 404 sale en español", async () => {
    for (const headers of [
      { "Accept-Language": "en-US,en;q=0.9" },
      { "X-Idioma": "fr" },
      { "X-Idioma": "EN" },
    ]) {
      const respuesta = await fetch(`${base}/api/no-existe`, { headers });
      assert.deepEqual(await respuesta.json(), {
        error: "No encontramos esa ruta.",
      });
    }
  });

  test("CA-42.13: con X-Idioma: en, los mensajes generales salen en inglés", async () => {
    const en = { "X-Idioma": "en" };
    const noExiste = await fetch(`${base}/api/no-existe`, { headers: en });
    assert.equal(noExiste.status, 404);
    assert.deepEqual(await noExiste.json(), {
      error: "We couldn’t find that route.",
    });

    const interno = await fetch(`${base}/api/prueba/error-interno`, {
      headers: en,
    });
    assert.equal(interno.status, 500);
    assert.deepEqual(await interno.json(), {
      error: "Something went wrong. Try again in a few minutes.",
    });

    const json = await fetch(`${base}/api/prueba/eco`, {
      method: "POST",
      headers: { ...en, "Content-Type": "application/json" },
      body: '{"a":',
    });
    assert.equal(json.status, 400);
    assert.deepEqual(await json.json(), {
      error: "The request body isn’t valid JSON.",
    });
  });

  test("CA-42.14: req.idioma es «en» solo con X-Idioma: en", async () => {
    const app = crearApp({
      supabase: doble,
      rutasExtra: express
        .Router()
        .get("/idioma", (req, res) => res.json({ idioma: req.idioma })),
    });
    const srv = await new Promise((r) => {
      const s = app.listen(0, () => r(s));
    });
    try {
      const url = `http://127.0.0.1:${srv.address().port}/api/idioma`;
      const pedir = async (headers) =>
        (await (await fetch(url, { headers })).json()).idioma;
      assert.equal(await pedir({ "X-Idioma": "en" }), "en");
      assert.equal(await pedir({ "X-Idioma": "es" }), "es");
      assert.equal(await pedir({}), "es");
      assert.equal(await pedir({ "Accept-Language": "en" }), "es");
    } finally {
      srv.close();
    }
  });

  test("un JSON válido llega a la ruta", async () => {
    const respuesta = await fetch(`${base}/api/prueba/eco`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"a":1}',
    });
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), { a: 1 });
  });
});
