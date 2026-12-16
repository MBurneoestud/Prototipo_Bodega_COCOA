const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// POST /api/tareas/avisos (Spec 38, CA-38.5): la llama pg_cron cada 5 min con
// la cabecera x-clave-tarea. Sin la clave correcta, 401 sin tocar la base.

const CLAVE = "clave-de-prueba-0123456789abcdef";
const AHORA = new Date("2026-12-03T13:52:00Z");

function crearSupabase(avisos = []) {
  const llamadas = [];
  return {
    llamadas,
    async rpc(nombre, args) {
      llamadas.push({ nombre, args });
      assert.equal(nombre, "tomar_avisos");
      return { data: avisos, error: null };
    },
    from: () => assert.fail("no debía leer tablas"),
  };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function pedir({ supabase, claveTareas, cabecera }) {
  const app = crearApp({ supabase, claveTareas, reloj: () => AHORA });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const headers = cabecera === undefined ? {} : { "x-clave-tarea": cabecera };
  const r = await fetch(
    `http://127.0.0.1:${servidor.address().port}/api/tareas/avisos`,
    { method: "POST", headers },
  );
  return { status: r.status, cuerpo: await r.json() };
}

describe("POST /api/tareas/avisos (CA-38.5)", () => {
  for (const [caso, claveTareas, cabecera] of [
    ["sin cabecera", CLAVE, undefined],
    ["con otra clave", CLAVE, "otra-clave"],
    ["con una clave más corta", CLAVE, CLAVE.slice(0, 10)],
    ["sin CLAVE_TAREAS en el entorno", undefined, CLAVE],
    ["con CLAVE_TAREAS vacía", "", ""],
  ]) {
    test(`${caso}: 401 y no llama a tomar_avisos`, async () => {
      const supabase = crearSupabase();
      const r = await pedir({ supabase, claveTareas, cabecera });
      assert.equal(r.status, 401);
      assert.equal(supabase.llamadas.length, 0);
    });
  }

  test("con la clave correcta: 200 con los conteos y la hora de ahora", async () => {
    const supabase = crearSupabase([
      { reserva_id: 41, tipo: "recordatorio" },
      { reserva_id: 42, tipo: "retraso" },
      { reserva_id: 43, tipo: "retraso" },
    ]);
    const r = await pedir({ supabase, claveTareas: CLAVE, cabecera: CLAVE });
    assert.equal(r.status, 200);
    // Sin correo configurado no se toma el resumen (Spec 39).
    assert.deepEqual(r.cuerpo, {
      recordatorios: 1,
      retrasos: 2,
      resumen: false,
    });
    assert.deepEqual(supabase.llamadas, [
      { nombre: "tomar_avisos", args: { p_ahora: AHORA.toISOString() } },
    ]);
  });
});
