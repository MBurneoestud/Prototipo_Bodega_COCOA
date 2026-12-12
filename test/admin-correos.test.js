const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Spec 27 (CA-27.4 a CA-27.7; CA-5.1.3, S54, DD-24): «Correos sin enviar» en
// el panel. Un doble de Supabase con la cola en memoria y un doble de correo.

const AHORA = new Date("2026-12-03T16:00:00.000Z");
const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};
const MENSAJE_503 =
  "El correo sigue sin salir. Vuelve a intentarlo más tarde o revisa la configuración del correo.";

function tablasBase() {
  return {
    perfiles: [],
    reservas: [
      {
        id: 58,
        inicio: "2026-12-03T14:00:00+00:00",
        fin: "2026-12-03T18:00:00+00:00",
      },
      {
        id: 61,
        inicio: "2026-12-04T14:00:00+00:00",
        fin: "2026-12-04T22:00:00+00:00",
      },
    ],
    correos_pendientes: [
      {
        id: 7,
        tipo: "aprobación",
        destino: "estudiante",
        reserva_id: 61,
        estudiante_nombre: "Carla Mena",
        para: ["carla.mena@estud.usfq.edu.ec"],
        asunto: "Tu reserva está aprobada",
        texto: "Texto de Carla",
        intentos: 4,
        ultimo_intento: "2026-12-03T15:45:00.000Z",
        siguiente_intento: null,
        ultimo_error: "ECONNREFUSED",
        creado_en: "2026-12-03T15:09:00.000Z",
      },
      {
        id: 5,
        tipo: "nueva solicitud",
        destino: "admins",
        reserva_id: 58,
        estudiante_nombre: "Bruno Andrade",
        para: ["santiago@usfq.edu.ec", "maria@usfq.edu.ec"],
        asunto: "Nueva solicitud de Bruno Andrade",
        texto: "Texto de Bruno",
        intentos: 4,
        ultimo_intento: "2026-12-03T15:40:00.000Z",
        siguiente_intento: null,
        ultimo_error: "ETIMEDOUT",
        creado_en: "2026-12-03T15:04:00.000Z",
      },
      {
        // Todavía en reintentos automáticos: no sale en el panel.
        id: 9,
        tipo: "rechazo",
        destino: "estudiante",
        reserva_id: null,
        estudiante_nombre: "Diego Ruiz",
        para: ["diego@estud.usfq.edu.ec"],
        asunto: "Tu solicitud no fue aprobada",
        texto: "Texto de Diego",
        intentos: 2,
        ultimo_intento: "2026-12-03T15:58:00.000Z",
        siguiente_intento: "2026-12-03T16:03:00.000Z",
        ultimo_error: "ECONNREFUSED",
        creado_en: "2026-12-03T15:57:00.000Z",
      },
    ],
  };
}

function crearSupabaseFalso(tablas = tablasBase()) {
  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    const orden = [];
    let accion = { tipo: "select" };
    const ejecutar = (unica) => {
      const elegidas = tablas[nombre].filter((f) =>
        filtros.every((cumple) => cumple(f)),
      );
      if (accion.tipo === "update") {
        for (const f of elegidas) Object.assign(f, accion.cambios);
        return { data: null, error: null };
      }
      if (accion.tipo === "delete") {
        tablas[nombre] = tablas[nombre].filter((f) => !elegidas.includes(f));
        return { data: null, error: null };
      }
      const filas = elegidas.map((f) => ({ ...f }));
      for (const col of [...orden].reverse()) {
        filas.sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0));
      }
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select: () => c,
      update(cambios) {
        accion = { tipo: "update", cambios };
        return c;
      },
      delete() {
        accion = { tipo: "delete" };
        return c;
      },
      eq(col, valor) {
        filtros.push((f) => f[col] === valor);
        return c;
      },
      is(col, valor) {
        filtros.push((f) => (f[col] ?? null) === valor);
        return c;
      },
      in(col, valores) {
        filtros.push((f) => valores.includes(f[col]));
        return c;
      },
      order(col) {
        orden.push(col);
        return c;
      },
      maybeSingle: async () => ejecutar(true),
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar(false)).then(resolver, rechazar);
      },
    };
    return c;
  }
  return {
    tablas,
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        return user
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { status: 401, message: "no" } };
      },
    },
    from,
    // Los reintentos automáticos de las peticiones: nada vencido.
    rpc: async () => ({ data: [], error: null }),
  };
}

function crearCorreoFalso({ falla = false } = {}) {
  const enviados = [];
  return {
    enviados,
    async enviar(m) {
      if (falla) {
        const e = new Error("caído");
        e.code = "ECONNREFUSED";
        throw e;
      }
      enviados.push(m);
    },
  };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar({ supabase = crearSupabaseFalso(), correo } = {}) {
  const app = crearApp({ supabase, correo, reloj: () => AHORA });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  return async (metodo, ruta, token = "token-admin") => {
    const r = await fetch(`${base}${ruta}`, {
      method: metodo,
      headers: { authorization: `Bearer ${token}` },
    });
    const texto = await r.text();
    await Promise.all([...app.locals.correosEnCurso]);
    return { status: r.status, cuerpo: texto ? JSON.parse(texto) : null };
  };
}

describe("GET /api/admin/correos (CA-27.4)", () => {
  test("los que agotaron los reintentos, del más antiguo al más nuevo, sin direcciones, asunto, texto ni error", async () => {
    const pedir = await levantar({ correo: crearCorreoFalso() });
    const r = await pedir("GET", "/admin/correos");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.correos, [
      {
        id: 5,
        tipo: "nueva solicitud",
        destino: "admins",
        estudianteNombre: "Bruno Andrade",
        que: "Nueva solicitud de Bruno Andrade",
        para: "los admins",
        reserva: {
          id: 58,
          inicio: "2026-12-03T14:00:00+00:00",
          fin: "2026-12-03T18:00:00+00:00",
        },
        intentos: 4,
        ultimoIntento: "2026-12-03T15:40:00.000Z",
      },
      {
        id: 7,
        tipo: "aprobación",
        destino: "estudiante",
        estudianteNombre: "Carla Mena",
        que: "Aprobación para Carla Mena",
        para: "Carla Mena (estudiante)",
        reserva: {
          id: 61,
          inicio: "2026-12-04T14:00:00+00:00",
          fin: "2026-12-04T22:00:00+00:00",
        },
        intentos: 4,
        ultimoIntento: "2026-12-03T15:45:00.000Z",
      },
    ]);
    const json = JSON.stringify(r.cuerpo);
    for (const dato of ["@", "Texto de", "Tu reserva está", "ECONNREFUSED"]) {
      assert.ok(!json.includes(dato), `no debía incluir «${dato}»`);
    }
  });

  test("sin reserva (se borró), `reserva` es null", async () => {
    const supabase = crearSupabaseFalso();
    supabase.tablas.correos_pendientes[0].reserva_id = null;
    const pedir = await levantar({ supabase });
    const r = await pedir("GET", "/admin/correos");
    assert.equal(r.cuerpo.correos[1].reserva, null);
  });
});

describe("POST /api/admin/correos/:id/reintentar (CA-27.5)", () => {
  test("con el correo funcionando: 200, mismo asunto y texto, y la fila se borra", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso();
    const pedir = await levantar({ supabase, correo });
    const r = await pedir("POST", "/admin/correos/5/reintentar");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      enviado: true,
      que: "Nueva solicitud de Bruno Andrade",
    });
    assert.deepEqual(correo.enviados, [
      {
        para: ["santiago@usfq.edu.ec", "maria@usfq.edu.ec"],
        asunto: "Nueva solicitud de Bruno Andrade",
        texto: "Texto de Bruno",
      },
    ]);
    assert.deepEqual(
      supabase.tablas.correos_pendientes.map((f) => f.id),
      [7, 9],
    );
  });

  test("con el correo caído: 503 con el mensaje, intentos 5 y la fila sigue en el panel", async () => {
    const supabase = crearSupabaseFalso();
    const pedir = await levantar({
      supabase,
      correo: crearCorreoFalso({ falla: true }),
    });
    const original = console.error;
    console.error = () => {};
    let r;
    try {
      r = await pedir("POST", "/admin/correos/5/reintentar");
    } finally {
      console.error = original;
    }
    assert.equal(r.status, 503);
    assert.deepEqual(r.cuerpo, { error: MENSAJE_503, intentos: 5 });
    const fila = supabase.tablas.correos_pendientes.find((f) => f.id === 5);
    assert.equal(fila.intentos, 5);
    assert.equal(fila.siguiente_intento, null);
    assert.equal(fila.ultimo_intento, AHORA.toISOString());
    assert.equal(fila.ultimo_error, "ECONNREFUSED");
  });

  test("sin correo configurado: 503 sin tocar la fila", async () => {
    const supabase = crearSupabaseFalso();
    const pedir = await levantar({ supabase, correo: null });
    const r = await pedir("POST", "/admin/correos/5/reintentar");
    assert.equal(r.status, 503);
    assert.deepEqual(r.cuerpo, { error: MENSAJE_503, intentos: 4 });
    assert.deepEqual(
      supabase.tablas.correos_pendientes,
      tablasBase().correos_pendientes,
    );
  });

  test("uno que no existe: 404", async () => {
    const pedir = await levantar({ correo: crearCorreoFalso() });
    for (const id of ["999", "abc", "0"]) {
      const r = await pedir("POST", `/admin/correos/${id}/reintentar`);
      assert.equal(r.status, 404);
      assert.equal(r.cuerpo.error, "No encontramos ese correo.");
    }
  });
});

describe("DELETE /api/admin/correos/:id (CA-27.6)", () => {
  test("lo borra sin enviarlo: 204", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso();
    const pedir = await levantar({ supabase, correo });
    const r = await pedir("DELETE", "/admin/correos/7");
    assert.equal(r.status, 204);
    assert.equal(correo.enviados.length, 0);
    assert.deepEqual(
      supabase.tablas.correos_pendientes.map((f) => f.id),
      [5, 9],
    );
  });

  test("uno que no existe: 404", async () => {
    const pedir = await levantar({ correo: crearCorreoFalso() });
    const r = await pedir("DELETE", "/admin/correos/999");
    assert.equal(r.status, 404);
    assert.equal(r.cuerpo.error, "No encontramos ese correo.");
  });
});

describe("Solo el admin (CA-27.7, S54)", () => {
  for (const [metodo, ruta] of [
    ["GET", "/admin/correos"],
    ["POST", "/admin/correos/5/reintentar"],
    ["DELETE", "/admin/correos/5"],
  ]) {
    test(`${metodo} ${ruta} da 403 a un estudiante`, async () => {
      const supabase = crearSupabaseFalso();
      const correo = crearCorreoFalso();
      const pedir = await levantar({ supabase, correo });
      const r = await pedir(metodo, ruta, "token-ana");
      assert.equal(r.status, 403);
      assert.equal(r.cuerpo.error, "No tienes acceso al panel de la bodega.");
      assert.equal(supabase.tablas.correos_pendientes.length, 3);
      assert.equal(correo.enviados.length, 0);
    });
  }
});
