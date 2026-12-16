const { test, describe, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { crearApp } = require("../src/app");
const { requerirSesion, requerirAdmin } = require("../src/sesion");

const MSG = {
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  bloqueo:
    "Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.",
  admin: "No tienes acceso al panel de la bodega.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
};

const USUARIOS = {
  "token-ana": { id: "id-ana", email: "Ana.Perez@estud.usfq.edu.ec" },
  "token-santiago": { id: "id-santiago", email: "santiago@usfq.edu.ec" },
  "token-gmail": { id: "id-gmail", email: "ana@gmail.com" },
  "token-nuevo": { id: "id-nuevo", email: "nuevo@estud.usfq.edu.ec" },
};

// Doble de Supabase con una tabla `perfiles` en memoria. Solo implementa lo que usa la API:
// select().eq().maybeSingle(), upsert(fila, { onConflict, ignoreDuplicates }) y
// update().eq().is().
function crearSupabaseFalso({ perfiles = {}, fallaPerfiles = false } = {}) {
  const tabla = new Map(Object.entries(perfiles));
  const registro = [];

  function consulta(nombre) {
    assert.equal(nombre, "perfiles");
    const filtros = [];
    let operacion = null;
    let datos = null;
    let opciones = null;

    const cumple = (fila) =>
      filtros.every(([tipo, col, valor]) =>
        tipo === "eq" ? fila[col] === valor : (fila[col] ?? null) === valor,
      );

    const ejecutar = () => {
      registro.push({ operacion, datos, opciones, filtros: [...filtros] });
      if (fallaPerfiles) {
        return { data: null, error: { message: "relation perfiles" } };
      }
      if (operacion === "select") {
        const fila = [...tabla.values()].find(cumple) ?? null;
        return { data: fila ? { ...fila } : null, error: null };
      }
      if (operacion === "upsert") {
        const existe = tabla.has(datos.id);
        if (!existe) tabla.set(datos.id, { ...datos });
        else if (!opciones?.ignoreDuplicates) {
          tabla.set(datos.id, { ...tabla.get(datos.id), ...datos });
        }
        return { data: null, error: null };
      }
      if (operacion === "update") {
        for (const [id, fila] of tabla) {
          if (cumple(fila)) tabla.set(id, { ...fila, ...datos });
        }
        return { data: null, error: null };
      }
      throw new Error(`operación no soportada: ${operacion}`);
    };

    const constructor = {
      select() {
        operacion = "select";
        return constructor;
      },
      upsert(fila, opc) {
        operacion = "upsert";
        datos = fila;
        opciones = opc;
        return constructor;
      },
      update(cambios) {
        operacion = "update";
        datos = cambios;
        return constructor;
      },
      eq(col, valor) {
        filtros.push(["eq", col, valor]);
        return constructor;
      },
      is(col, valor) {
        filtros.push(["is", col, valor]);
        return constructor;
      },
      maybeSingle() {
        return Promise.resolve(ejecutar());
      },
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar()).then(resolver, rechazar);
      },
    };
    return constructor;
  }

  const supabase = {
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        if (!user) {
          return {
            data: { user: null },
            error: { status: 403, message: "invalid JWT" },
          };
        }
        return { data: { user }, error: null };
      },
    },
    from: consulta,
  };
  return { supabase, tabla, registro };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(opciones) {
  const app = crearApp(opciones);
  const servidor = await new Promise((r) => {
    const s = app.listen(0, () => r(s));
  });
  servidores.push(servidor);
  return `http://127.0.0.1:${servidor.address().port}`;
}

const conToken = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

describe("GET /api/sesion", () => {
  test("CA-03.3: estudiante que ya vio el aviso", async () => {
    const { supabase } = crearSupabaseFalso({
      perfiles: {
        "id-ana": {
          id: "id-ana",
          bloqueado_hasta: null,
          aviso_privacidad_visto_en: "2026-11-30T15:00:00Z",
        },
      },
    });
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-ana"));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), {
      correo: "ana.perez@estud.usfq.edu.ec",
      rol: "estudiante",
      avisoPrivacidadPendiente: false,
    });
  });

  test("CA-03.3: admin", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-santiago"));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), {
      correo: "santiago@usfq.edu.ec",
      rol: "admin",
      avisoPrivacidadPendiente: false,
    });
  });

  test("CA-03.4: una cuenta @gmail.com responde 403 con el mensaje del dominio", async () => {
    const { supabase, registro } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-gmail"));
    assert.equal(r.status, 403);
    assert.deepEqual(await r.json(), {
      error: MSG.dominio,
      codigo: "dominio_no_permitido",
    });
    assert.deepEqual(registro, [], "no consulta perfiles");
  });

  describe("CA-03.6: bloqueo hasta el viernes 18 de diciembre", () => {
    const perfiles = {
      "id-ana": {
        id: "id-ana",
        bloqueado_hasta: "2026-12-18",
        aviso_privacidad_visto_en: "2026-11-30T15:00:00Z",
      },
    };
    const casos = [
      ["jueves 17 a las 23:30 en Ecuador", "2026-12-17T23:30:00-05:00", 403],
      ["viernes 18 a las 16:00", "2026-12-18T16:00:00-05:00", 403],
      [
        "sábado 19 a las 00:30 en Ecuador (05:30 UTC)",
        "2026-12-19T05:30:00Z",
        200,
      ],
    ];
    for (const [nombre, instante, status] of casos) {
      test(`${nombre} → ${status}`, async () => {
        const { supabase } = crearSupabaseFalso({ perfiles });
        const base = await levantar({
          supabase,
          reloj: () => new Date(instante),
        });
        const r = await fetch(`${base}/api/sesion`, conToken("token-ana"));
        assert.equal(r.status, status);
        if (status === 403) {
          assert.deepEqual(await r.json(), {
            error: MSG.bloqueo,
            codigo: "cuenta_bloqueada",
          });
        }
      });
    }

    test("el bloqueo se revisa en cada petición, no solo al entrar", async () => {
      const { supabase, tabla } = crearSupabaseFalso({
        perfiles: {
          "id-ana": { ...perfiles["id-ana"], bloqueado_hasta: null },
        },
      });
      const base = await levantar({
        supabase,
        reloj: () => new Date("2026-12-10T12:00:00-05:00"),
      });
      const r1 = await fetch(`${base}/api/sesion`, conToken("token-ana"));
      assert.equal(r1.status, 200);
      tabla.set("id-ana", {
        ...tabla.get("id-ana"),
        bloqueado_hasta: "2026-12-18",
      });
      const r2 = await fetch(`${base}/api/sesion`, conToken("token-ana"));
      assert.equal(r2.status, 403);
    });
  });

  test("CA-03.8: sin Authorization responde 401", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`);
    assert.equal(r.status, 401);
    assert.deepEqual(await r.json(), { error: MSG.sesion });
  });

  test("CA-03.8: un token que Supabase rechaza responde 401", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-falso"));
    assert.equal(r.status, 401);
    assert.deepEqual(await r.json(), { error: MSG.sesion });
  });

  test("CA-03.8: un Authorization que no es Bearer responde 401", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    for (const valor of [
      "token-ana",
      "Basic token-ana",
      "Bearer ",
      "Bearer a b",
    ]) {
      const r = await fetch(`${base}/api/sesion`, {
        headers: { Authorization: valor },
      });
      assert.equal(r.status, 401, valor);
    }
  });

  test("si Supabase Auth no responde, es un 500 genérico y no un 401", async () => {
    const { supabase } = crearSupabaseFalso();
    supabase.auth.getUser = async () => ({
      data: { user: null },
      error: { status: 0, message: "fetch failed" },
    });
    const base = await levantar({ supabase });
    const original = console.error;
    console.error = () => {};
    try {
      const r = await fetch(`${base}/api/sesion`, conToken("token-ana"));
      assert.equal(r.status, 500);
      assert.deepEqual(await r.json(), { error: MSG.inesperado });
    } finally {
      console.error = original;
    }
  });

  test("si falla la lectura de perfiles, es un 500 genérico", async () => {
    const { supabase } = crearSupabaseFalso({ fallaPerfiles: true });
    const base = await levantar({ supabase });
    const original = console.error;
    console.error = () => {};
    try {
      const r = await fetch(`${base}/api/sesion`, conToken("token-ana"));
      assert.equal(r.status, 500);
      const cuerpo = await r.text();
      assert.deepEqual(JSON.parse(cuerpo), { error: MSG.inesperado });
      assert.ok(!cuerpo.includes("perfiles"));
    } finally {
      console.error = original;
    }
  });
});

describe("CA-03.7: requerirAdmin", () => {
  let ejecutada;
  let base;

  beforeEach(async () => {
    ejecutada = 0;
    const rutas = express.Router();
    rutas.get("/admin/prueba", requerirSesion, requerirAdmin, (_req, res) => {
      ejecutada += 1;
      res.json({ ok: true });
    });
    const { supabase } = crearSupabaseFalso();
    base = await levantar({ supabase, rutasExtra: rutas });
  });

  test("un estudiante recibe 403 y la ruta no se ejecuta", async () => {
    const r = await fetch(`${base}/api/admin/prueba`, conToken("token-ana"));
    assert.equal(r.status, 403);
    assert.deepEqual(await r.json(), { error: MSG.admin });
    assert.equal(ejecutada, 0);
  });

  test("el admin sí la ejecuta", async () => {
    const r = await fetch(
      `${base}/api/admin/prueba`,
      conToken("token-santiago"),
    );
    assert.equal(r.status, 200);
    assert.equal(ejecutada, 1);
  });

  test("sin sesión responde 401 y la ruta no se ejecuta", async () => {
    const r = await fetch(`${base}/api/admin/prueba`);
    assert.equal(r.status, 401);
    assert.equal(ejecutada, 0);
  });
});

describe("CA-03.9: aviso de privacidad", () => {
  const RELOJ = () => new Date("2026-12-02T14:00:00Z");

  test("un estudiante sin fila tiene el aviso pendiente", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-nuevo"));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), {
      correo: "nuevo@estud.usfq.edu.ec",
      rol: "estudiante",
      avisoPrivacidadPendiente: true,
    });
  });

  test("POST /api/sesion/aviso-privacidad responde 204, crea la fila y guarda la fecha", async () => {
    const { supabase, tabla } = crearSupabaseFalso();
    const base = await levantar({ supabase, reloj: RELOJ });
    const r = await fetch(`${base}/api/sesion/aviso-privacidad`, {
      method: "POST",
      ...conToken("token-nuevo"),
    });
    assert.equal(r.status, 204);
    assert.equal(
      tabla.get("id-nuevo").aviso_privacidad_visto_en,
      "2026-12-02T14:00:00.000Z",
    );
    const despues = await fetch(`${base}/api/sesion`, conToken("token-nuevo"));
    assert.equal((await despues.json()).avisoPrivacidadPendiente, false);
  });

  test("con una fila sin fecha, la guarda sin tocar el resto", async () => {
    const { supabase, tabla } = crearSupabaseFalso({
      perfiles: {
        "id-nuevo": {
          id: "id-nuevo",
          bloqueado_hasta: null,
          aviso_privacidad_visto_en: null,
          creado_en: "2026-11-01T00:00:00Z",
        },
      },
    });
    const base = await levantar({ supabase, reloj: RELOJ });
    const r = await fetch(`${base}/api/sesion/aviso-privacidad`, {
      method: "POST",
      ...conToken("token-nuevo"),
    });
    assert.equal(r.status, 204);
    assert.deepEqual(tabla.get("id-nuevo"), {
      id: "id-nuevo",
      bloqueado_hasta: null,
      aviso_privacidad_visto_en: "2026-12-02T14:00:00.000Z",
      creado_en: "2026-11-01T00:00:00Z",
    });
  });

  test("no cambia la fecha si ya tenía una", async () => {
    const { supabase, tabla } = crearSupabaseFalso({
      perfiles: {
        "id-ana": {
          id: "id-ana",
          bloqueado_hasta: null,
          aviso_privacidad_visto_en: "2026-11-30T15:00:00Z",
        },
      },
    });
    const base = await levantar({ supabase, reloj: RELOJ });
    const r = await fetch(`${base}/api/sesion/aviso-privacidad`, {
      method: "POST",
      ...conToken("token-ana"),
    });
    assert.equal(r.status, 204);
    assert.equal(
      tabla.get("id-ana").aviso_privacidad_visto_en,
      "2026-11-30T15:00:00Z",
    );
  });

  test("sin sesión responde 401 y no escribe nada", async () => {
    const { supabase, registro } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion/aviso-privacidad`, {
      method: "POST",
    });
    assert.equal(r.status, 401);
    assert.deepEqual(registro, []);
  });

  test("un admin sin fila no tiene el aviso pendiente", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const r = await fetch(`${base}/api/sesion`, conToken("token-santiago"));
    assert.equal((await r.json()).avisoPrivacidadPendiente, false);
  });
});

describe("Spec 42 · mensajes de la sesión en inglés (CA-42.13)", () => {
  const enIngles = (token) => ({
    headers: { Authorization: `Bearer ${token}`, "X-Idioma": "en" },
  });

  test("una cuenta bloqueada responde en inglés, con la fecha en inglés y el mismo código", async () => {
    const { supabase } = crearSupabaseFalso({
      perfiles: {
        "id-ana": {
          id: "id-ana",
          bloqueado_hasta: "2026-12-18",
          aviso_privacidad_visto_en: "2026-11-30T15:00:00Z",
        },
      },
    });
    const base = await levantar({
      supabase,
      reloj: () => new Date("2026-12-17T15:00:00Z"),
    });
    const r = await fetch(`${base}/api/sesion`, enIngles("token-ana"));
    assert.equal(r.status, 403);
    assert.deepEqual(await r.json(), {
      error:
        "Your account is blocked until Friday, December 18. If you think this is a mistake, talk to the equipment room.",
      codigo: "cuenta_bloqueada",
    });
  });

  test("sin token, el 401 sale en inglés; sin X-Idioma, en español", async () => {
    const { supabase } = crearSupabaseFalso();
    const base = await levantar({ supabase });
    const en = await fetch(`${base}/api/sesion`, {
      headers: { "X-Idioma": "en" },
    });
    assert.equal(en.status, 401);
    assert.equal((await en.json()).error, "Your session ended. Sign in again.");
    const es = await fetch(`${base}/api/sesion`, {
      headers: { "Accept-Language": "en" },
    });
    assert.equal((await es.json()).error, MSG.sesion);
  });

  test("los mensajes en es y en tienen las mismas claves", () => {
    const { MENSAJES } = require("../src/sesion");
    assert.deepEqual(
      Object.keys(MENSAJES.en).sort(),
      Object.keys(MENSAJES.es).sort(),
    );
  });
});
