const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// Spec 42: toda petición a la API lleva X-Idioma con el idioma de la pantalla.
// Corre en su propio proceso: el idioma se lee al cargar los textos.
globalThis.localStorage = {
  getItem: (c) => (c === "cocoa.idioma" ? "en" : null),
};
const llamadas = [];
globalThis.fetch = async (ruta, opciones) => {
  llamadas.push({ ruta, headers: opciones.headers });
  return { status: 200, ok: true, json: async () => ({}) };
};

const api = path.join(
  __dirname,
  "..",
  "..",
  "client",
  "src",
  "sesion",
  "api.js",
);

test("pedir y la recuperación de la clave mandan X-Idioma: en", async () => {
  const { pedirSesion, pedirRecuperacion } = await import(
    pathToFileURL(api).href
  );
  await pedirSesion("token");
  await pedirRecuperacion("a@estud.usfq.edu.ec");
  assert.equal(llamadas.length, 2);
  for (const { headers } of llamadas) assert.equal(headers["X-Idioma"], "en");
  assert.equal(llamadas[0].headers.Authorization, "Bearer token");
});
