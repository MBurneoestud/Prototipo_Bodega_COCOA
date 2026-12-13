const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Bloqueo y baja de cuentas (Spec 06, HU-1.4): rutas del admin y requerirSesion.

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  baja: "Tu cuenta ya no está activa. Si crees que es un error, habla con la bodega.",
  bloqueo:
    "Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  noEncontrada: "No encontramos esa cuenta.",
  yaDeBaja: "Esta cuenta está dada de baja.",
  hastaVacio: "Elige hasta qué fecha queda bloqueada.",
  hastaPasada: "Elige una fecha que todavía no haya pasado.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
};

const ID_ANA = "11111111-1111-4111-8111-111111111111";
const ID_LUIS = "22222222-2222-4222-8222-222222222222";
const ID_ADMIN = "33333333-3333-4333-8333-333333333333";
const ID_INEXISTENTE = "44444444-4444-4444-8444-444444444444";

const USUARIOS = {
  "token-admin": { id: ID_ADMIN, email: "santiago@usfq.edu.ec" },
  "token-ana": { id: ID_ANA, email: "ana.perez@estud.usfq.edu.ec" },
  "token-gmail": { id: "id-gmail", email: "ana@gmail.com" },
};

// Relojes (hora de Ecuador = UTC−5).
const UNO_DIC = new Date("2026-12-01T15:00:00Z"); // mar 1 dic 10:00
const DOS_DIC = new Date("2026-12-02T15:00:00Z"); // mié 2 dic 10:00
const VIE_18_16H = new Date("2026-12-18T21:00:00Z"); // vie 18 dic 16:00
const SAB_19_0030 = new Date("2026-12-19T05:30:00Z"); // sáb 19 dic 00:30

function perfilesIniciales() {
  return [
    {
      id: ID_ANA,
      correo: "ana.perez@estud.usfq.edu.ec",
      nombre: "Ana Pérez",
      semestre: 5,
      bloqueado_hasta: null,
      dado_de_baja_en: null,
      aviso_privacidad_visto_en: "2026-11-30T15:00:00Z",
      creado_en: "2026-11-20T15:00:00Z",
    },
    {
      id: ID_LUIS,
      correo: "luis.mena@estud.usfq.edu.ec",
      nombre: "Luis Mena",
      semestre: 8,
      bloqueado_hasta: null,
      dado_de_baja_en: null,
      aviso_privacidad_visto_en: null,
      creado_en: "2026-11-21T15:00:00Z",
    },
    {
      id: ID_ADMIN,
      correo: "santiago@usfq.edu.ec",
      nombre: null,
      semestre: null,
      bloqueado_hasta: null,
      dado_de_baja_en: null,
      aviso_privacidad_visto_en: "2026-11-01T15:00:00Z",
      creado_en: "2026-11-01T15:00:00Z",
    },
  ];
}

// Doble de Supabase: Auth (getUser y admin.deleteUser, que no se debe llamar) y una
// tabla `perfiles` en memoria con select / update y los filtros eq, is y like.
function crearSupabaseFalso({ cambios = {} } = {}) {
  const tabla = perfilesIniciales().map((f) => ({ ...f, ...cambios[f.id] }));
  const llamadas = { borrar: [], deletes: 0, updates: [], rpc: [] };

  function consulta(nombre) {
    // Spec 28 (CA-28.6): la lista lee la carrera; aquí ninguna cuenta la tiene,
    // y bloquear o dar de baja funciona igual.
    if (nombre === "perfiles_academicos") {
      const vacia = {
        select: () => vacia,
        in: () => vacia,
        then: (resolver) => resolver({ data: [], error: null }),
      };
      return vacia;
    }
    assert.equal(nombre, "perfiles");
    const estado = { operacion: "select", filtros: [], datos: null };

    const coincide = (fila) =>
      estado.filtros.every(([tipo, col, valor]) => {
        if (tipo === "eq") return fila[col] === valor;
        if (tipo === "is") return fila[col] === valor;
        const sufijo = valor.replace(/^%/, "");
        return typeof fila[col] === "string" && fila[col].endsWith(sufijo);
      });

    const ejecutar = () => {
      const filas = tabla.filter(coincide);
      if (estado.operacion === "update") {
        llamadas.updates.push({ datos: estado.datos, filtros: estado.filtros });
        for (const fila of filas) Object.assign(fila, estado.datos);
      }
      return { data: filas.map((f) => ({ ...f })), error: null };
    };

    const c = {
      select() {
        return c;
      },
      update(datos) {
        estado.operacion = "update";
        estado.datos = datos;
        return c;
      },
      insert() {
        throw new Error("bloquear o dar de baja no inserta perfiles");
      },
      upsert() {
        throw new Error("bloquear o dar de baja no usa upsert");
      },
      delete() {
        llamadas.deletes += 1;
        throw new Error("bloquear o dar de baja no borra perfiles");
      },
      eq(col, valor) {
        estado.filtros.push(["eq", col, valor]);
        return c;
      },
      is(col, valor) {
        estado.filtros.push(["is", col, valor]);
        return c;
      },
      like(col, valor) {
        estado.filtros.push(["like", col, valor]);
        return c;
      },
      order() {
        return c;
      },
      maybeSingle() {
        const r = ejecutar();
        return Promise.resolve({ data: r.data[0] ?? null, error: null });
      },
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar()).then(resolver, rechazar);
      },
    };
    return c;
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
      admin: {
        async deleteUser(id) {
          llamadas.borrar.push(id);
          return { data: {}, error: null };
        },
      },
    },
    from: consulta,
    // Como bloquear_cuenta de 019 (Spec 35): bloquea si no está dada de baja.
    async rpc(nombre, args) {
      assert.equal(nombre, "bloquear_cuenta");
      llamadas.rpc.push(args);
      const f = tabla.find(
        (x) => x.id === args.p_perfil_id && x.dado_de_baja_en == null,
      );
      if (!f) return { data: { ok: false, motivo: "de_baja" }, error: null };
      f.bloqueado_hasta = args.p_hasta;
      return { data: { ok: true, cuenta: { ...f } }, error: null };
    },
  };
  const fila = (id) => tabla.find((f) => f.id === id);
  return { supabase, tabla, fila, llamadas };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

// `reloj` es un objeto mutable para cambiar la hora entre peticiones.
async function levantar(doble, ahora = UNO_DIC) {
  const reloj = { ahora };
  const app = crearApp({ supabase: doble.supabase, reloj: () => reloj.ahora });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const base = `http://127.0.0.1:${servidor.address().port}`;

  async function pedir(metodo, ruta, token, cuerpo) {
    const headers = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (cuerpo !== undefined) headers["content-type"] = "application/json";
    const r = await fetch(`${base}/api${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  }
  return { pedir, reloj };
}

const bloquear = (pedir, id, hasta, token = "token-admin") =>
  pedir("POST", `/admin/cuentas/${id}/bloqueo`, token, { hasta });
const desbloquear = (pedir, id, token = "token-admin") =>
  pedir("DELETE", `/admin/cuentas/${id}/bloqueo`, token);
const darDeBaja = (pedir, id, token = "token-admin") =>
  pedir("POST", `/admin/cuentas/${id}/baja`, token);
const cuentaDe = (lista, id) => lista.find((c) => c.id === id);

describe("CA-06.1: bloquear con fecha de fin", () => {
  test("bloquea hasta el 18 dic, corta la sesión ese día y la devuelve el sábado 19", async () => {
    const doble = crearSupabaseFalso();
    const { pedir, reloj } = await levantar(doble, UNO_DIC);

    const r = await bloquear(pedir, ID_ANA, "2026-12-18");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      id: ID_ANA,
      correo: "ana.perez@estud.usfq.edu.ec",
      nombre: "Ana Pérez",
      semestre: 5,
      creadoEn: "2026-11-20T15:00:00Z",
      estado: "bloqueada",
      bloqueadoHasta: "2026-12-18",
    });
    assert.equal(doble.fila(ID_ANA).bloqueado_hasta, "2026-12-18");
    // CA-35.3: bloquea con bloquear_cuenta, que registra la incidencia.
    assert.deepEqual(doble.llamadas.rpc, [
      { p_perfil_id: ID_ANA, p_hasta: "2026-12-18", p_por: ID_ADMIN },
    ]);

    reloj.ahora = VIE_18_16H;
    const vie = await pedir("GET", "/sesion", "token-ana");
    assert.equal(vie.status, 403);
    assert.deepEqual(vie.cuerpo, {
      error: MSG.bloqueo,
      codigo: "cuenta_bloqueada",
    });

    reloj.ahora = SAB_19_0030;
    const sab = await pedir("GET", "/sesion", "token-ana");
    assert.equal(sab.status, 200);
    const lista = await pedir("GET", "/admin/cuentas", "token-admin");
    assert.equal(lista.status, 200);
    const ana = cuentaDe(lista.cuerpo, ID_ANA);
    assert.equal(ana.estado, "activa");
    assert.equal("bloqueadoHasta" in ana, false);
  });

  test("GET /api/admin/cuentas muestra «bloqueada» con bloqueadoHasta mientras dura", async () => {
    const doble = crearSupabaseFalso({
      cambios: { [ID_ANA]: { bloqueado_hasta: "2026-12-18" } },
    });
    const { pedir } = await levantar(doble, UNO_DIC);
    const lista = await pedir("GET", "/admin/cuentas", "token-admin");
    assert.equal(lista.status, 200);
    const ana = cuentaDe(lista.cuerpo, ID_ANA);
    assert.equal(ana.estado, "bloqueada");
    assert.equal(ana.bloqueadoHasta, "2026-12-18");
    assert.equal(cuentaDe(lista.cuerpo, ID_LUIS).estado, "activa");
    assert.equal(cuentaDe(lista.cuerpo, ID_ADMIN), undefined);
  });

  test("CA-35.3: si se dio de baja antes de bloquear, bloquear_cuenta responde de_baja → 409", async () => {
    const doble = crearSupabaseFalso();
    doble.supabase.rpc = async () => ({
      data: { ok: false, motivo: "de_baja" },
      error: null,
    });
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await bloquear(pedir, ID_ANA, "2026-12-18");
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.yaDeBaja);
  });

  test("bloquear una cuenta ya bloqueada cambia la fecha de fin", async () => {
    const doble = crearSupabaseFalso({
      cambios: { [ID_ANA]: { bloqueado_hasta: "2026-12-18" } },
    });
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await bloquear(pedir, ID_ANA, "2026-12-24");
    assert.equal(r.status, 200);
    assert.equal(doble.fila(ID_ANA).bloqueado_hasta, "2026-12-24");
  });
});

describe("CA-06.2: fecha de fin no válida", () => {
  const casos = [
    ["sin hasta", undefined, MSG.hastaVacio],
    ["hasta vacío", "", MSG.hastaVacio],
    ["fecha pasada", "2026-11-30", MSG.hastaPasada],
    ["fecha que no existe", "2026-02-30", MSG.hastaVacio],
  ];
  for (const [nombre, hasta, mensaje] of casos) {
    test(`${nombre} → 400 con detalles.hasta y no cambia nada`, async () => {
      const doble = crearSupabaseFalso();
      const { pedir } = await levantar(doble, UNO_DIC);
      const cuerpo = hasta === undefined ? {} : { hasta };
      const r = await pedir(
        "POST",
        `/admin/cuentas/${ID_ANA}/bloqueo`,
        "token-admin",
        cuerpo,
      );
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.detalles.hasta, mensaje);
      assert.equal(typeof r.cuerpo.error, "string");
      assert.equal(doble.fila(ID_ANA).bloqueado_hasta, null);
      assert.deepEqual(doble.llamadas.updates, []);
    });
  }

  test("sin cuerpo → 400 con detalles.hasta", async () => {
    const doble = crearSupabaseFalso();
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await pedir(
      "POST",
      `/admin/cuentas/${ID_ANA}/bloqueo`,
      "token-admin",
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.hasta, MSG.hastaVacio);
  });

  test("hoy (2026-12-01) → 200", async () => {
    const doble = crearSupabaseFalso();
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await bloquear(pedir, ID_ANA, "2026-12-01");
    assert.equal(r.status, 200);
    assert.equal(doble.fila(ID_ANA).bloqueado_hasta, "2026-12-01");
  });
});

describe("CA-06.3: quitar el bloqueo", () => {
  test("el 2 dic deja bloqueado_hasta en nulo y el estudiante entra de inmediato", async () => {
    const doble = crearSupabaseFalso({
      cambios: { [ID_ANA]: { bloqueado_hasta: "2026-12-18" } },
    });
    const { pedir } = await levantar(doble, DOS_DIC);

    const antes = await pedir("GET", "/sesion", "token-ana");
    assert.equal(antes.status, 403);

    const r = await desbloquear(pedir, ID_ANA);
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.estado, "activa");
    assert.equal("bloqueadoHasta" in r.cuerpo, false);
    assert.equal(doble.fila(ID_ANA).bloqueado_hasta, null);

    const despues = await pedir("GET", "/sesion", "token-ana");
    assert.equal(despues.status, 200);
  });
});

describe("CA-06.4: dar de baja", () => {
  test("guarda dado_de_baja_en sin borrar nada y corta la sesión con cuenta_de_baja", async () => {
    const doble = crearSupabaseFalso();
    const { pedir } = await levantar(doble, UNO_DIC);

    const r = await darDeBaja(pedir, ID_ANA);
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.estado, "baja");
    assert.equal(r.cuerpo.correo, "ana.perez@estud.usfq.edu.ec");
    assert.equal(doble.fila(ID_ANA).dado_de_baja_en, UNO_DIC.toISOString());
    assert.deepEqual(doble.llamadas.borrar, [], "no llama a deleteUser");
    assert.equal(doble.llamadas.deletes, 0, "no borra el perfil");
    assert.equal(doble.tabla.length, 3);

    const lista = await pedir("GET", "/admin/cuentas", "token-admin");
    const ana = cuentaDe(lista.cuerpo, ID_ANA);
    assert.equal(ana.estado, "baja");
    assert.equal("bloqueadoHasta" in ana, false);

    const sesion = await pedir("GET", "/sesion", "token-ana");
    assert.equal(sesion.status, 403);
    assert.deepEqual(sesion.cuerpo, {
      error: MSG.baja,
      codigo: "cuenta_de_baja",
    });
  });

  test("la baja se revisa antes que el bloqueo", async () => {
    const doble = crearSupabaseFalso({
      cambios: {
        [ID_ANA]: {
          bloqueado_hasta: "2026-12-18",
          dado_de_baja_en: "2026-11-30T15:00:00Z",
        },
      },
    });
    const { pedir } = await levantar(doble, UNO_DIC);
    const sesion = await pedir("GET", "/sesion", "token-ana");
    assert.equal(sesion.status, 403);
    assert.equal(sesion.cuerpo.codigo, "cuenta_de_baja");
  });
});

describe("CA-06.5: la sesión abierta se corta en la siguiente petición", () => {
  for (const [nombre, accion, codigo] of [
    ["bloqueo", (p) => bloquear(p, ID_ANA, "2026-12-18"), "cuenta_bloqueada"],
    ["baja", (p) => darDeBaja(p, ID_ANA), "cuenta_de_baja"],
  ]) {
    test(`${nombre}: el mismo token pasa a 403 con ${codigo}`, async () => {
      const doble = crearSupabaseFalso();
      const { pedir } = await levantar(doble, UNO_DIC);

      const r1 = await pedir("GET", "/sesion", "token-ana");
      assert.equal(r1.status, 200);

      const r = await accion(pedir);
      assert.equal(r.status, 200);

      const r2 = await pedir("POST", "/sesion/aviso-privacidad", "token-ana");
      assert.equal(r2.status, 403);
      assert.equal(r2.cuerpo.codigo, codigo);
    });
  }
});

describe("CA-06.6: cuenta dada de baja e ids que no son de un estudiante", () => {
  const acciones = [
    ["bloquear", (p, id) => bloquear(p, id, "2026-12-18")],
    ["quitar el bloqueo", (p, id) => desbloquear(p, id)],
    ["dar de baja otra vez", (p, id) => darDeBaja(p, id)],
  ];

  for (const [nombre, accion] of acciones) {
    test(`${nombre} una cuenta dada de baja → 409 y no cambia nada`, async () => {
      const baja = "2026-11-30T15:00:00Z";
      const doble = crearSupabaseFalso({
        cambios: {
          [ID_ANA]: { dado_de_baja_en: baja, bloqueado_hasta: "2026-12-10" },
        },
      });
      const { pedir } = await levantar(doble, UNO_DIC);
      const r = await accion(pedir, ID_ANA);
      assert.equal(r.status, 409);
      assert.deepEqual(r.cuerpo, { error: MSG.yaDeBaja });
      assert.equal(doble.fila(ID_ANA).dado_de_baja_en, baja);
      assert.equal(doble.fila(ID_ANA).bloqueado_hasta, "2026-12-10");
      assert.deepEqual(doble.llamadas.updates, []);
    });

    for (const [caso, id] of [
      ["un id inexistente", ID_INEXISTENTE],
      ["un id que no es uuid", "no-es-un-uuid"],
      ["el id de un admin", ID_ADMIN],
    ]) {
      test(`${nombre} con ${caso} → 404`, async () => {
        const doble = crearSupabaseFalso();
        const { pedir } = await levantar(doble, UNO_DIC);
        const r = await accion(pedir, id);
        assert.equal(r.status, 404);
        assert.deepEqual(r.cuerpo, { error: MSG.noEncontrada });
        assert.deepEqual(doble.llamadas.updates, []);
        assert.equal(doble.fila(ID_ADMIN).dado_de_baja_en, null);
        assert.equal(doble.fila(ID_ADMIN).bloqueado_hasta, null);
      });
    }
  }

  // Bloquear pasa por bloquear_cuenta, que hace la misma comprobación en la base
  // de datos (Spec 35; verificación 35.6_07).
  test("el update solo toca filas sin baja (no pisa una baja hecha a la vez)", async () => {
    const doble = crearSupabaseFalso({
      cambios: { [ID_ANA]: { bloqueado_hasta: "2026-12-18" } },
    });
    const { pedir } = await levantar(doble, UNO_DIC);
    await desbloquear(pedir, ID_ANA);
    assert.deepEqual(doble.llamadas.updates[0].filtros, [
      ["eq", "id", ID_ANA],
      ["is", "dado_de_baja_en", null],
    ]);
  });
});

describe("CA-06.7: un estudiante no puede usar las rutas", () => {
  for (const [nombre, accion] of [
    ["bloquear", (p) => bloquear(p, ID_LUIS, "2026-12-18", "token-ana")],
    ["quitar el bloqueo", (p) => desbloquear(p, ID_LUIS, "token-ana")],
    ["dar de baja", (p) => darDeBaja(p, ID_LUIS, "token-ana")],
  ]) {
    test(`${nombre} → 403 sin codigo y no cambia nada`, async () => {
      const doble = crearSupabaseFalso();
      const { pedir } = await levantar(doble, UNO_DIC);
      const r = await accion(pedir);
      assert.equal(r.status, 403);
      assert.deepEqual(r.cuerpo, { error: MSG.admin });
      assert.deepEqual(doble.llamadas.updates, []);
    });
  }

  test("sin sesión → 401", async () => {
    const doble = crearSupabaseFalso();
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await pedir("POST", `/admin/cuentas/${ID_ANA}/baja`);
    assert.equal(r.status, 401);
    assert.deepEqual(r.cuerpo, { error: MSG.sesion });
  });
});

describe("codigo en los 403 de requerirSesion", () => {
  test("una cuenta de otro dominio lleva dominio_no_permitido", async () => {
    const doble = crearSupabaseFalso();
    const { pedir } = await levantar(doble, UNO_DIC);
    const r = await pedir("GET", "/sesion", "token-gmail");
    assert.equal(r.status, 403);
    assert.deepEqual(r.cuerpo, {
      error: MSG.dominio,
      codigo: "dominio_no_permitido",
    });
  });
});
