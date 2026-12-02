// Spec 14: el Blueprint de Render (render.yaml) y el cliente sin host fijo.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..");
const RUTA_BLUEPRINT = path.join(RAIZ, "render.yaml");

// Lector del subconjunto de YAML que usa render.yaml (mapas, listas de mapas
// y escalares, con sangría de espacios), para no agregar dependencias.
function leerYaml(texto) {
  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+#.*$/, "").replace(/^\s*#.*$/, ""))
    .filter((l) => l.trim() !== "")
    .map((l) => ({
      sangria: l.length - l.trimStart().length,
      texto: l.trim(),
    }));
  let i = 0;

  function escalar(valor) {
    const v = valor.trim();
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) return v.slice(1, -1);
    if (v === "true") return true;
    if (v === "false") return false;
    return v;
  }

  function bloque(sangria) {
    if (lineas[i].texto.startsWith("- ")) return lista(sangria);
    return mapa(sangria);
  }

  function lista(sangria) {
    const items = [];
    while (
      i < lineas.length &&
      lineas[i].sangria === sangria &&
      lineas[i].texto.startsWith("- ")
    ) {
      // El primer par del elemento va en la misma línea que el guion.
      const resto = lineas[i].texto.slice(2);
      lineas[i] = { sangria: sangria + 2, texto: resto };
      items.push(mapa(sangria + 2));
    }
    return items;
  }

  function mapa(sangria) {
    const objeto = {};
    while (i < lineas.length && lineas[i].sangria === sangria) {
      const { texto } = lineas[i];
      if (texto.startsWith("- ")) break;
      const separador = texto.indexOf(":");
      assert.ok(separador > 0, `Línea de YAML no reconocida: «${texto}»`);
      const clave = texto.slice(0, separador).trim();
      const valor = texto.slice(separador + 1);
      assert.ok(!(clave in objeto), `Clave repetida en render.yaml: ${clave}`);
      i += 1;
      if (valor.trim() !== "") {
        objeto[clave] = escalar(valor);
      } else if (i < lineas.length && lineas[i].sangria > sangria) {
        objeto[clave] = bloque(lineas[i].sangria);
      } else if (
        i < lineas.length &&
        lineas[i].sangria === sangria &&
        lineas[i].texto.startsWith("- ")
      ) {
        objeto[clave] = lista(sangria);
      } else {
        objeto[clave] = null;
      }
    }
    return objeto;
  }

  const resultado = bloque(0);
  assert.equal(i, lineas.length, "render.yaml tiene líneas que no se leyeron");
  return resultado;
}

function leerBlueprint() {
  assert.ok(fs.existsSync(RUTA_BLUEPRINT), "Falta render.yaml en la raíz");
  return leerYaml(fs.readFileSync(RUTA_BLUEPRINT, "utf8"));
}

function servicio(nombre) {
  const encontrado = leerBlueprint().services.find((s) => s.name === nombre);
  assert.ok(encontrado, `Falta el servicio ${nombre}`);
  return encontrado;
}

const VARIABLES_API = [
  "NODE_VERSION",
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "URL_CLIENTE",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USUARIO",
  "SMTP_CLAVE",
  "CORREO_REMITENTE",
  "CORREOS_ADMIN",
  "CORREO_SEGURIDAD",
];
const VARIABLES_WEB = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];

test("CA-14.1: render.yaml declara exactamente los dos servicios, con el plan gratis", () => {
  const { services } = leerBlueprint();
  assert.deepEqual(
    services.map((s) => s.name),
    ["bodega-cocoa-api", "bodega-cocoa-web"],
  );

  const api = servicio("bodega-cocoa-api");
  assert.equal(api.type, "web");
  assert.equal(api.runtime, "node");
  assert.equal(api.plan, "free");
  assert.equal(api.rootDir, ".");
  assert.equal(api.buildCommand, "npm ci --omit=dev");
  assert.equal(api.startCommand, "node src/index.js");
  assert.equal(api.healthCheckPath, "/api/salud");

  const web = servicio("bodega-cocoa-web");
  assert.equal(web.type, "web");
  assert.equal(web.runtime, "static");
  assert.equal(web.plan, "free");
  assert.equal(web.rootDir, "client");
  assert.equal(web.buildCommand, "npm ci && npm run build");
  assert.equal(web.staticPublishPath, "dist");
});

test("CA-14.2: los secretos solo están en la API y ninguna variable tiene un valor escrito salvo NODE_VERSION", () => {
  const api = servicio("bodega-cocoa-api");
  const web = servicio("bodega-cocoa-web");

  assert.deepEqual(
    api.envVars.map((v) => v.key).sort(),
    [...VARIABLES_API].sort(),
  );
  assert.deepEqual(
    web.envVars.map((v) => v.key).sort(),
    [...VARIABLES_WEB].sort(),
  );

  for (const variable of [...api.envVars, ...web.envVars]) {
    if (variable.key === "NODE_VERSION") {
      assert.equal(String(variable.value), "20");
      assert.deepEqual(Object.keys(variable).sort(), ["key", "value"]);
    } else {
      assert.deepEqual(
        variable,
        { key: variable.key, sync: false },
        `${variable.key} debe tener solo sync: false, sin valor`,
      );
    }
  }

  for (const variable of web.envVars) {
    assert.doesNotMatch(variable.key, /SECRET|SMTP|CLAVE/);
  }
  // Ningún otro servicio ni grupo de variables lleva secretos.
  const texto = fs.readFileSync(RUTA_BLUEPRINT, "utf8");
  assert.equal(texto.match(/SUPABASE_SECRET_KEY/g).length, 1);
});

test("CA-14.3: las routes del Static Site son dos rewrite, primero /api/* y después /* a /index.html", () => {
  assert.equal(servicio("bodega-cocoa-api").routes, undefined);
  const { routes } = servicio("bodega-cocoa-web");
  assert.deepEqual(routes, [
    {
      type: "rewrite",
      source: "/api/*",
      destination: "https://prototipo-bodega-cocoa.onrender.com/api/*",
    },
    { type: "rewrite", source: "/*", destination: "/index.html" },
  ]);
});

function archivosDe(carpeta) {
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(carpeta, e.name);
    return e.isDirectory() ? archivosDe(ruta) : [ruta];
  });
}

test("CA-14.4: client/src no tiene localhost ni onrender.com", () => {
  const archivos = archivosDe(path.join(RAIZ, "client", "src"));
  assert.ok(archivos.length > 0);
  const conHost = archivos.filter((ruta) =>
    /localhost|onrender\.com/i.test(fs.readFileSync(ruta, "utf8")),
  );
  assert.deepEqual(
    conHost.map((r) => path.relative(RAIZ, r)),
    [],
  );
});

test("el lector de YAML entiende listas de mapas anidadas", () => {
  assert.deepEqual(
    leerYaml(
      'a:\n  - k: 1\n    s: false\n  - k: "x" # comentario\nb:\n- c: d\n',
    ),
    { a: [{ k: "1", s: false }, { k: "x" }], b: [{ c: "d" }] },
  );
});
