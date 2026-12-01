const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");

const entrada = path.join(__dirname, "..", "src", "index.js");

// Ejecuta src/index.js desde una carpeta vacía, para que dotenv no cargue el .env real.
function ejecutarConEntorno(entorno) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "cocoa-"));
  try {
    return spawnSync(process.execPath, [entrada], {
      cwd: carpeta,
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        ...entorno,
      },
      encoding: "utf8",
      timeout: 10000,
    });
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
}

test("CA-01.6: sin SUPABASE_SECRET_KEY termina con código 1 y nombra la variable", () => {
  const r = ejecutarConEntorno({ SUPABASE_URL: "https://ejemplo.supabase.co" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /SUPABASE_SECRET_KEY/);
  assert.ok(!r.stderr.includes("https://ejemplo.supabase.co"));
});

test("sin SUPABASE_URL termina con código 1 y nombra la variable", () => {
  const r = ejecutarConEntorno({ SUPABASE_SECRET_KEY: "clave-de-prueba" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /SUPABASE_URL/);
  assert.ok(!r.stderr.includes("clave-de-prueba"));
});
