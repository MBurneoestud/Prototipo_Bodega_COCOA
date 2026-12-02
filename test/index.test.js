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

// Spec 11: sin las variables del correo la API arranca igual y lo avisa.
test("sin variables de correo arranca, nombra las que faltan y no muestra valores", async () => {
  const { spawn } = require("node:child_process");
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "cocoa-"));
  const hijo = spawn(process.execPath, [entrada], {
    cwd: carpeta,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      SUPABASE_URL: "https://ejemplo.supabase.co",
      SUPABASE_SECRET_KEY: "clave-de-prueba",
      PORT: "0",
      SMTP_HOST: "smtp.example.com",
      SMTP_CLAVE: "clave-smtp-secreta",
    },
  });
  let stdout = "";
  let stderr = "";
  hijo.stdout.on("data", (d) => (stdout += d));
  hijo.stderr.on("data", (d) => (stderr += d));
  try {
    await new Promise((resolver, rechazar) => {
      const limite = setTimeout(() => rechazar(new Error("no arrancó")), 8000);
      hijo.stdout.on("data", () => {
        if (stdout.includes("escuchando")) {
          clearTimeout(limite);
          resolver();
        }
      });
      hijo.on("exit", () => rechazar(new Error(`terminó: ${stderr}`)));
    });
  } finally {
    // En Windows la carpeta sigue en uso hasta que el proceso termina.
    const terminado = new Promise((r) =>
      hijo.exitCode !== null ? r() : hijo.once("exit", r),
    );
    hijo.kill();
    await terminado;
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
  const salida = stdout + stderr;
  assert.match(salida, /correos están desactivados/);
  for (const n of [
    "SMTP_PORT",
    "SMTP_USUARIO",
    "CORREO_REMITENTE",
    "CORREOS_ADMIN",
    "CORREO_SEGURIDAD",
  ]) {
    assert.ok(salida.includes(n), `no nombra ${n}`);
  }
  assert.ok(!salida.includes("SMTP_HOST,") && !salida.includes("SMTP_HOST "));
  assert.ok(!salida.includes("clave-smtp-secreta"));
  assert.ok(!salida.includes("smtp.example.com"));
});
