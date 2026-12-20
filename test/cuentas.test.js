const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Rutas de alta y lista de cuentas (Spec 04, HU-1.2).

const MSG = {
  revisa: "Revisa los datos marcados.",
  dominio:
    "El estudiante necesita un correo que termine en @estud.usfq.edu.ec.",
  repetida: "Ya existe una cuenta con ana.perez@estud.usfq.edu.ec.",
  admin: "No tienes acceso al panel de la bodega.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
};

const URL_CLIENTE = "https://bodega.example.com";
const AHORA = new Date("2026-12-01T15:00:00Z");

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

// Doble de Supabase: Auth (getUser, admin.inviteUserByEmail, admin.deleteUser) y las
// tablas `perfiles` y `perfiles_academicos` (Spec 28) en memoria. Solo implementa
// lo que usan las rutas: select().eq().maybeSingle(), select().in(), insert(fila),
// delete().eq() y select().like().order(). `escrituras` son los insert en
// `perfiles`; `academicos`, los de `perfiles_academicos`.
function crearSupabaseFalso({
  perfiles = [],
  academicos = [],
  invitar = null,
  fallaInsert = false,
  fallaSelect = false,
  fallaAcademico = false,
} = {}) {
  const tablas = {
    perfiles: [...perfiles],
    perfiles_academicos: [...academicos],
  };
  const tabla = tablas.perfiles;
  const llamadas = {
    invitar: [],
    borrar: [],
    escrituras: [],
    academicos: [],
    borrados: [],
    consultas: [],
  };
  let siguienteId = 1;

  function consulta(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filas0 = tablas[nombre];
    const estado = {
      tabla: nombre,
      operacion: null,
      filtros: [],
      orden: null,
      datos: null,
    };
    const cumple = (fila) =>
      estado.filtros.every(([tipo, col, valor]) => {
        if (tipo === "eq") return fila[col] === valor;
        if (tipo === "in") return valor.includes(fila[col]);
        // like '%sufijo'
        const sufijo = valor.replace(/^%/, "");
        return typeof fila[col] === "string" && fila[col].endsWith(sufijo);
      });

    const ejecutar = () => {
      llamadas.consultas.push({ ...estado });
      if (estado.operacion === "insert" && nombre === "perfiles_academicos") {
        llamadas.academicos.push(estado.datos);
        if (fallaAcademico) {
          return { data: null, error: { message: "insert académico falló" } };
        }
        filas0.push({ ...estado.datos });
        return { data: null, error: null };
      }
      if (estado.operacion === "insert") {
        llamadas.escrituras.push(estado.datos);
        if (fallaInsert) {
          return { data: null, error: { message: "insert perfiles falló" } };
        }
        const choca = tabla.some((f) => f.correo === estado.datos.correo);
        if (choca) {
          return { data: null, error: { code: "23505", message: "dup" } };
        }
        tabla.push({ creado_en: AHORA.toISOString(), ...estado.datos });
        return { data: null, error: null };
      }
      if (estado.operacion === "delete") {
        const quitar = filas0.filter(cumple);
        llamadas.borrados.push({ tabla: nombre, filtros: estado.filtros });
        for (const f of quitar) filas0.splice(filas0.indexOf(f), 1);
        return { data: null, error: null };
      }
      if (fallaSelect) {
        return { data: null, error: { message: "select perfiles falló" } };
      }
      const filas = filas0.filter((fila) =>
        estado.filtros.every(([tipo, col, valor]) => {
          if (tipo === "eq") return fila[col] === valor;
          if (tipo === "in") return valor.includes(fila[col]);
          // like '%sufijo'
          const sufijo = valor.replace(/^%/, "");
          return typeof fila[col] === "string" && fila[col].endsWith(sufijo);
        }),
      );
      if (estado.orden) {
        const [col, { ascending }] = estado.orden;
        filas.sort((a, b) =>
          ascending
            ? a[col].localeCompare(b[col])
            : b[col].localeCompare(a[col]),
        );
      }
      return { data: filas.map((f) => ({ ...f })), error: null };
    };

    const c = {
      select() {
        estado.operacion = estado.operacion ?? "select";
        return c;
      },
      insert(fila) {
        estado.operacion = "insert";
        estado.datos = fila;
        return c;
      },
      update() {
        throw new Error("las rutas de cuentas no actualizan perfiles");
      },
      upsert() {
        throw new Error("las rutas de cuentas no usan upsert");
      },
      // Solo para deshacer un alta a medias (Spec 28, CA-28.4).
      delete() {
        estado.operacion = "delete";
        return c;
      },
      eq(col, valor) {
        estado.filtros.push(["eq", col, valor]);
        return c;
      },
      in(col, valores) {
        estado.filtros.push(["in", col, valores]);
        return c;
      },
      like(col, valor) {
        estado.filtros.push(["like", col, valor]);
        return c;
      },
      order(col, opciones) {
        estado.orden = [col, opciones];
        return c;
      },
      maybeSingle() {
        const r = ejecutar();
        if (r.error) return Promise.resolve(r);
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
        async inviteUserByEmail(correo, opciones) {
          llamadas.invitar.push({ correo, opciones });
          if (invitar) return invitar(correo);
          return {
            data: {
              user: { id: `id-invitado-${siguienteId++}`, email: correo },
            },
            error: null,
          };
        },
        async deleteUser(id) {
          llamadas.borrar.push(id);
          return { data: {}, error: null };
        },
      },
    },
    from: consulta,
  };
  return { supabase, tabla, tablas, llamadas };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(doble) {
  const app = crearApp({
    supabase: doble.supabase,
    reloj: () => AHORA,
    urlCliente: URL_CLIENTE,
  });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  return `http://127.0.0.1:${servidor.address().port}`;
}

async function pedir(base, metodo, token, cuerpo) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) headers["content-type"] = "application/json";
  const r = await fetch(`${base}/api/admin/cuentas`, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

const ANA = {
  correo: " Ana.Perez@estud.usfq.edu.ec",
  nombre: " Ana Pérez ",
  semestre: "5",
  carrera: "periodismo",
};

describe("POST /api/admin/cuentas", () => {
  test("CA-04.1: crea la cuenta, invita al correo normalizado y guarda el perfil", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", ANA);

    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo, {
      id: "id-invitado-1",
      correo: "ana.perez@estud.usfq.edu.ec",
      nombre: "Ana Pérez",
      semestre: 5,
      carrera: "periodismo",
      nivel: null,
    });
    assert.deepEqual(doble.llamadas.invitar, [
      {
        correo: "ana.perez@estud.usfq.edu.ec",
        opciones: { redirectTo: `${URL_CLIENTE}/crear-clave` },
      },
    ]);
    assert.deepEqual(doble.llamadas.escrituras, [
      {
        id: "id-invitado-1",
        correo: "ana.perez@estud.usfq.edu.ec",
        nombre: "Ana Pérez",
        semestre: 5,
        semestre_actualizado_en: AHORA.toISOString(),
      },
    ]);
    assert.deepEqual(doble.llamadas.borrar, []);
  });

  test("CA-04.1: redirectTo no duplica la barra si URL_CLIENTE termina en /", async () => {
    const doble = crearSupabaseFalso();
    const app = crearApp({
      supabase: doble.supabase,
      reloj: () => AHORA,
      urlCliente: `${URL_CLIENTE}/`,
    });
    const servidor = app.listen(0);
    servidores.push(servidor);
    await new Promise((r) => servidor.once("listening", r));
    const base = `http://127.0.0.1:${servidor.address().port}`;

    const r = await pedir(base, "POST", "token-admin", ANA);

    assert.equal(r.status, 201);
    assert.equal(
      doble.llamadas.invitar[0].opciones.redirectTo,
      `${URL_CLIENTE}/crear-clave`,
    );
  });

  test("CA-04.2: @gmail.com y @usfq.edu.ec responden 400 y no invitan", async () => {
    for (const correo of ["ana@gmail.com", "ana@usfq.edu.ec"]) {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);

      const r = await pedir(base, "POST", "token-admin", { ...ANA, correo });

      assert.equal(r.status, 400, correo);
      assert.deepEqual(r.cuerpo, {
        error: MSG.revisa,
        detalles: { correo: MSG.dominio },
      });
      assert.deepEqual(doble.llamadas.invitar, []);
      assert.deepEqual(doble.llamadas.escrituras, []);
    }
  });

  test("CA-04.3: un perfil con el mismo correo (otras mayúsculas) responde 409 y no invita", async () => {
    const doble = crearSupabaseFalso({
      perfiles: [
        {
          id: "id-ana",
          correo: "ana.perez@estud.usfq.edu.ec",
          nombre: "Ana Pérez",
          semestre: 5,
          creado_en: "2026-11-30T10:00:00Z",
        },
      ],
    });
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", {
      ...ANA,
      correo: "ANA.PEREZ@estud.usfq.edu.ec",
    });

    assert.equal(r.status, 409);
    assert.deepEqual(r.cuerpo, {
      error: MSG.repetida,
      detalles: { correo: MSG.repetida },
    });
    assert.deepEqual(doble.llamadas.invitar, []);
    assert.deepEqual(doble.llamadas.escrituras, []);
  });

  test("CA-04.3: si Supabase dice que el correo ya está registrado, responde el mismo 409 y no guarda perfil", async () => {
    const doble = crearSupabaseFalso({
      invitar: () => ({
        data: { user: null },
        error: {
          status: 422,
          code: "email_exists",
          message: "A user with this email address has already been registered",
        },
      }),
    });
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", ANA);

    assert.equal(r.status, 409);
    assert.deepEqual(r.cuerpo.detalles, { correo: MSG.repetida });
    assert.deepEqual(doble.llamadas.escrituras, []);
    assert.deepEqual(doble.llamadas.borrar, []);
  });

  test("CA-04.3: también reconoce el mensaje de registro repetido sin código", async () => {
    const doble = crearSupabaseFalso({
      invitar: () => ({
        data: { user: null },
        error: {
          status: 422,
          message: "A user with this email address has already been registered",
        },
      }),
    });
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", ANA);

    assert.equal(r.status, 409);
  });

  test("CA-04.4: un cuerpo vacío responde 400 con los tres detalles y no invita", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", {});

    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo, {
      error: MSG.revisa,
      detalles: {
        correo: "Escribe el correo institucional.",
        nombre: "Escribe el nombre.",
        semestre: "Escribe el semestre.",
        carrera: "Elige la carrera.",
      },
    });
    assert.deepEqual(doble.llamadas.invitar, []);
  });

  test('CA-04.4: semestres no válidos responden 400; 5 y "5" son válidos', async () => {
    for (const semestre of [0, -1, 5.5, "quinto", "5a"]) {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await pedir(base, "POST", "token-admin", { ...ANA, semestre });
      assert.equal(r.status, 400, String(semestre));
      assert.deepEqual(r.cuerpo.detalles, {
        semestre: "Escribe el semestre como un número entero, por ejemplo 5.",
      });
      assert.deepEqual(doble.llamadas.invitar, []);
    }
    for (const semestre of [5, "5"]) {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await pedir(base, "POST", "token-admin", { ...ANA, semestre });
      assert.equal(r.status, 201, String(semestre));
      assert.equal(r.cuerpo.semestre, 5);
    }
  });

  test("CA-04.5: un estudiante recibe 403 y no se invita ni se escribe nada", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-ana", ANA);

    assert.equal(r.status, 403);
    assert.deepEqual(r.cuerpo, { error: MSG.admin });
    assert.deepEqual(doble.llamadas.invitar, []);
    assert.deepEqual(doble.llamadas.escrituras, []);
  });

  test("sin sesión responde 401 y no invita", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);

    const r = await pedir(base, "POST", null, ANA);

    assert.equal(r.status, 401);
    assert.deepEqual(r.cuerpo, { error: MSG.sesion });
    assert.deepEqual(doble.llamadas.invitar, []);
  });

  test("CA-04.6: si falla el guardado del perfil, borra el usuario invitado y responde 500 genérico", async () => {
    const doble = crearSupabaseFalso({ fallaInsert: true });
    const base = await levantar(doble);
    const consola = console.error;
    const registrado = [];
    console.error = (...args) => registrado.push(args);
    let r;
    try {
      r = await pedir(base, "POST", "token-admin", ANA);
    } finally {
      console.error = consola;
    }

    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
    assert.deepEqual(doble.llamadas.borrar, ["id-invitado-1"]);
    assert.ok(registrado.length > 0, "el error se escribe en la consola");
  });

  // Spec 45 (DT-29): la invitación que no sale, o que choca con el límite de
  // correos, se explica; el detalle de Supabase solo va a la consola.
  async function invitarCon(error) {
    const doble = crearSupabaseFalso({
      invitar: () => ({ data: { user: null }, error }),
    });
    const base = await levantar(doble);
    const consola = console.error;
    const registrado = [];
    console.error = (...args) => registrado.push(args.join(" "));
    let r;
    try {
      r = await pedir(base, "POST", "token-admin", ANA);
    } finally {
      console.error = consola;
    }
    return { r, doble, registro: registrado.join("\n") };
  }

  test("CA-45.1: si no sale el correo, 502 con correo_no_enviado y no guarda nada", async () => {
    const { r, doble } = await invitarCon({
      status: 500,
      code: "unexpected_failure",
      message: "Error sending invite email",
    });
    assert.equal(r.status, 502);
    assert.deepEqual(r.cuerpo, {
      error:
        "No pudimos enviar la invitación a ana.perez@estud.usfq.edu.ec. La cuenta no se creó. El servicio de correo todavía no puede escribir a estudiantes: avisa a quien administra el sistema.",
      codigo: "correo_no_enviado",
    });
    assert.deepEqual(doble.llamadas.escrituras, []);
    assert.deepEqual(doble.llamadas.academicos, []);
  });

  test("CA-45.1: reconoce el mensaje sin importar mayúsculas", async () => {
    const { r } = await invitarCon({
      status: 500,
      message:
        "error SENDING INVITE EMAIL: gomail: 550 You can only send testing emails",
    });
    assert.equal(r.status, 502);
    assert.equal(r.cuerpo.codigo, "correo_no_enviado");
  });

  test("CA-45.2: demasiados correos, por code o por status 429, responde 429 y no guarda nada", async () => {
    for (const error of [
      { status: 429, code: "over_email_send_rate_limit" },
      {
        code: "over_email_send_rate_limit",
        message: "Email rate limit exceeded",
      },
      { status: 429, message: "Too many requests" },
    ]) {
      const { r, doble } = await invitarCon(error);
      assert.equal(r.status, 429, JSON.stringify(error));
      assert.deepEqual(r.cuerpo, {
        error:
          "Se enviaron demasiados correos en poco tiempo. La cuenta no se creó. Vuelve a intentarlo en una hora.",
        codigo: "demasiados_correos",
      });
      assert.deepEqual(doble.llamadas.escrituras, []);
      assert.deepEqual(doble.llamadas.academicos, []);
    }
  });

  test("CA-45.3: el detalle de Supabase va a la consola, no a la respuesta", async () => {
    const original =
      "Error sending invite email: gomail: 550 You can only send testing emails to your own email address (Resend)";
    for (const error of [
      { status: 500, code: "unexpected_failure", message: original },
      { status: 429, code: "over_email_send_rate_limit", message: original },
    ]) {
      const { r, registro } = await invitarCon(error);
      const cuerpo = JSON.stringify(r.cuerpo);
      for (const prohibido of ["gomail", "550", "Resend", original]) {
        assert.ok(!cuerpo.includes(prohibido), `${prohibido} en ${cuerpo}`);
      }
      assert.ok(registro.includes(String(error.status)), registro);
      assert.ok(registro.includes(error.code), registro);
      assert.ok(registro.includes(original), registro);
    }
  });

  test("CA-45.4: si la invitación falla por otro motivo, responde 500 genérico y no guarda perfil", async () => {
    const doble = crearSupabaseFalso({
      invitar: () => ({
        data: { user: null },
        error: { status: 500, message: "Database error" },
      }),
    });
    const base = await levantar(doble);
    const consola = console.error;
    console.error = () => {};
    let r;
    try {
      r = await pedir(base, "POST", "token-admin", ANA);
    } finally {
      console.error = consola;
    }

    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
    assert.deepEqual(doble.llamadas.escrituras, []);
  });
});

describe("GET /api/admin/cuentas", () => {
  const PERFILES = [
    {
      id: "id-1",
      correo: "luis@estud.usfq.edu.ec",
      nombre: "Luis Andrade",
      semestre: 3,
      creado_en: "2026-11-28T10:00:00Z",
      aviso_privacidad_visto_en: null,
    },
    {
      id: "id-admin",
      correo: "santiago@usfq.edu.ec",
      nombre: "Santiago",
      semestre: null,
      creado_en: "2026-12-01T09:00:00Z",
    },
    {
      id: "id-2",
      correo: "ana.perez@estud.usfq.edu.ec",
      nombre: "Ana Pérez",
      semestre: 5,
      creado_en: "2026-11-30T10:00:00Z",
    },
    {
      id: "id-3",
      correo: "maria@estud.usfq.edu.ec",
      nombre: "María Vega",
      semestre: 8,
      creado_en: "2026-11-29T10:00:00Z",
    },
    {
      id: "id-sin-correo",
      correo: null,
      nombre: null,
      semestre: null,
      creado_en: "2026-12-01T10:00:00Z",
    },
  ];

  test("CA-04.7: solo los estudiantes, el más reciente primero, con sus campos", async () => {
    const doble = crearSupabaseFalso({ perfiles: PERFILES });
    const base = await levantar(doble);

    const r = await pedir(base, "GET", "token-admin");

    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, [
      {
        id: "id-2",
        correo: "ana.perez@estud.usfq.edu.ec",
        nombre: "Ana Pérez",
        semestre: 5,
        creadoEn: "2026-11-30T10:00:00Z",
        estado: "activa",
        carrera: null,
        nivel: null,
      },
      {
        id: "id-3",
        correo: "maria@estud.usfq.edu.ec",
        nombre: "María Vega",
        semestre: 8,
        creadoEn: "2026-11-29T10:00:00Z",
        estado: "activa",
        carrera: null,
        nivel: null,
      },
      {
        id: "id-1",
        correo: "luis@estud.usfq.edu.ec",
        nombre: "Luis Andrade",
        semestre: 3,
        creadoEn: "2026-11-28T10:00:00Z",
        estado: "activa",
        carrera: null,
        nivel: null,
      },
    ]);
  });

  test("CA-04.5: un estudiante recibe 403 y no se lee la lista", async () => {
    const doble = crearSupabaseFalso({ perfiles: PERFILES });
    const base = await levantar(doble);

    const r = await pedir(base, "GET", "token-ana");

    assert.equal(r.status, 403);
    assert.deepEqual(r.cuerpo, { error: MSG.admin });
    assert.ok(
      doble.llamadas.consultas.every((c) =>
        c.filtros.every(([tipo]) => tipo !== "like"),
      ),
    );
  });

  test("si falla la lectura, responde 500 genérico", async () => {
    // getUser y la lectura del perfil de requerirSesion usan maybeSingle; la lista falla.
    const doble = crearSupabaseFalso({ perfiles: PERFILES });
    const base = await levantar(doble);
    const original = doble.supabase.from;
    doble.supabase.from = (nombre) => {
      const c = original(nombre);
      const order = c.order;
      c.order = (...args) => {
        order(...args);
        return {
          then: (res) => res({ data: null, error: { message: "falló" } }),
        };
      };
      return c;
    };
    const consola = console.error;
    console.error = () => {};
    let r;
    try {
      r = await pedir(base, "GET", "token-admin");
    } finally {
      console.error = consola;
    }

    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
  });
});

// Spec 28 (HU-1.6; RN-47, S56): carrera y nivel, aparte de `perfiles`.
describe("Spec 28 · carrera y nivel", () => {
  const TORRES = {
    correo: "ana.torres@estud.usfq.edu.ec",
    nombre: "Ana Torres",
    semestre: 3,
  };
  const NIVEL = "Elige el nivel: 1, 2 o 3.";

  test("CA-28.1: periodismo responde 201 con nivel null, guarda la fila y la lista la trae", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);

    const r = await pedir(base, "POST", "token-admin", {
      ...TORRES,
      carrera: "periodismo",
    });

    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo, {
      id: "id-invitado-1",
      correo: "ana.torres@estud.usfq.edu.ec",
      nombre: "Ana Torres",
      semestre: 3,
      carrera: "periodismo",
      nivel: null,
    });
    assert.deepEqual(doble.llamadas.academicos, [
      { perfil_id: "id-invitado-1", carrera: "periodismo", nivel: null },
    ]);
    // La carrera no va en `perfiles` (CA-1.6.4).
    assert.ok(!("carrera" in doble.llamadas.escrituras[0]));

    const lista = await pedir(base, "GET", "token-admin");
    assert.equal(lista.cuerpo[0].carrera, "periodismo");
    assert.equal(lista.cuerpo[0].nivel, null);
  });

  test("CA-28.2: cine con nivel 2 responde 201 con el nivel; sin nivel, 400 y no invita ni guarda", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await pedir(base, "POST", "token-admin", {
      ...TORRES,
      carrera: "cine",
      nivel: 2,
    });
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.carrera, "cine");
    assert.equal(r.cuerpo.nivel, 2);

    const otro = crearSupabaseFalso();
    const base2 = await levantar(otro);
    const sin = await pedir(base2, "POST", "token-admin", {
      ...TORRES,
      carrera: "cine",
    });
    assert.equal(sin.status, 400);
    assert.deepEqual(sin.cuerpo, {
      error: MSG.revisa,
      detalles: { nivel: NIVEL },
    });
    assert.deepEqual(otro.llamadas.invitar, []);
    assert.deepEqual(otro.llamadas.escrituras, []);
    assert.deepEqual(otro.llamadas.academicos, []);
  });

  test("CA-28.3: carrera fuera de la lista, nivel no válido o nivel en otra carrera: 400 en su campo", async () => {
    const casos = [
      [
        { carrera: "arquitectura" },
        { carrera: "Elige una carrera de la lista." },
      ],
      [{ carrera: "cine", nivel: 4 }, { nivel: NIVEL }],
      [{ carrera: "cine", nivel: "2" }, { nivel: NIVEL }],
      [
        { carrera: "periodismo", nivel: 1 },
        { nivel: "Solo Cine tiene nivel." },
      ],
      [{}, { carrera: "Elige la carrera." }],
    ];
    for (const [extra, detalles] of casos) {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await pedir(base, "POST", "token-admin", {
        ...TORRES,
        ...extra,
      });
      assert.equal(r.status, 400, JSON.stringify(extra));
      assert.deepEqual(r.cuerpo.detalles, detalles, JSON.stringify(extra));
      assert.deepEqual(doble.llamadas.invitar, []);
    }
  });

  test("CA-44.3: Diseño de Modas responde 201 y guarda diseno_modas sin nivel", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await pedir(base, "POST", "token-admin", {
      ...TORRES,
      carrera: "diseno_modas",
    });
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.carrera, "diseno_modas");
    assert.equal(r.cuerpo.nivel, null);
    assert.deepEqual(doble.llamadas.academicos, [
      { perfil_id: "id-invitado-1", carrera: "diseno_modas", nivel: null },
    ]);
  });

  test("CA-44.5: «otra» u otro código fuera de la lista: 400 y no crea nada", async () => {
    for (const carrera of ["otra", "arquitectura"]) {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await pedir(base, "POST", "token-admin", {
        ...TORRES,
        carrera,
      });
      assert.equal(r.status, 400, carrera);
      assert.deepEqual(r.cuerpo.detalles, {
        carrera: "Elige una carrera de la lista.",
      });
      assert.deepEqual(doble.llamadas.invitar, []);
      assert.deepEqual(doble.llamadas.escrituras, []);
      assert.deepEqual(doble.llamadas.academicos, []);
    }
  });

  test("CA-28.4: si falla guardar la carrera, borra el perfil y el usuario invitado y responde 500", async () => {
    const doble = crearSupabaseFalso({ fallaAcademico: true });
    const base = await levantar(doble);
    const consola = console.error;
    console.error = () => {};
    let r;
    try {
      r = await pedir(base, "POST", "token-admin", {
        ...TORRES,
        carrera: "cine",
        nivel: 2,
      });
    } finally {
      console.error = consola;
    }

    assert.equal(r.status, 500);
    assert.deepEqual(r.cuerpo, { error: MSG.inesperado });
    assert.equal(
      doble.tabla.some((f) => f.correo === TORRES.correo),
      false,
      "el perfil se borró",
    );
    assert.deepEqual(doble.llamadas.borrar, ["id-invitado-1"]);
  });

  test("CA-28.5: el estudiante no recibe carrera ni nivel en /api/sesion y sigue con 403 en Cuentas", async () => {
    const doble = crearSupabaseFalso({
      perfiles: [
        {
          id: "id-ana",
          correo: "ana.perez@estud.usfq.edu.ec",
          nombre: "Ana Pérez",
          semestre: 5,
          creado_en: "2026-11-30T10:00:00Z",
        },
      ],
      academicos: [{ perfil_id: "id-ana", carrera: "cine", nivel: 2 }],
    });
    const base = await levantar(doble);

    const r = await fetch(`${base}/api/sesion`, {
      headers: { authorization: "Bearer token-ana" },
    });
    const cuerpo = await r.json();
    assert.equal(r.status, 200);
    const json = JSON.stringify(cuerpo);
    assert.ok(!json.includes("carrera") && !json.includes("nivel"), json);
    assert.ok(
      doble.llamadas.consultas.every((c) => c.tabla !== "perfiles_academicos"),
      "ninguna ruta del estudiante lee perfiles_academicos",
    );
    assert.equal((await pedir(base, "GET", "token-ana")).status, 403);
  });

  test("CA-28.6: una cuenta sin fila académica viene con carrera y nivel null; las demás, con las suyas", async () => {
    const doble = crearSupabaseFalso({
      perfiles: [
        {
          id: "id-carla",
          correo: "carla@estud.usfq.edu.ec",
          nombre: "Carla Mena",
          semestre: 6,
          creado_en: "2026-11-01T10:00:00Z",
        },
        {
          id: "id-bruno",
          correo: "bruno@estud.usfq.edu.ec",
          nombre: "Bruno Andrade",
          semestre: 4,
          creado_en: "2026-12-01T10:00:00Z",
        },
      ],
      academicos: [{ perfil_id: "id-bruno", carrera: "cine", nivel: 3 }],
    });
    const base = await levantar(doble);

    const r = await pedir(base, "GET", "token-admin");
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.map((c) => [c.id, c.carrera, c.nivel]),
      [
        ["id-bruno", "cine", 3],
        ["id-carla", null, null],
      ],
    );
    const leida = doble.llamadas.consultas.find(
      (c) => c.tabla === "perfiles_academicos",
    );
    assert.deepEqual(leida.filtros, [
      ["in", "perfil_id", ["id-bruno", "id-carla"]],
    ]);
  });
});

// Perfil del estudiante y su semestre (Spec 30, HU-4.6).
//   GET   /api/admin/cuentas/:id
//   PATCH /api/admin/cuentas/:id/semestre

const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const JUE_10_DIC = new Date(ec("2026-12-10T09:30"));
const ID_ANA = "11111111-1111-4111-8111-111111111111";
const ID_BRUNO = "22222222-2222-4222-8222-222222222222";
const ID_CARLA = "33333333-3333-4333-8333-333333333333";
const ID_ADMIN = "44444444-4444-4444-8444-444444444444";
const ID_NADIE = "55555555-5555-4555-8555-555555555555";

const USUARIOS_PERFIL = {
  "token-admin": { id: ID_ADMIN, email: "santiago@usfq.edu.ec" },
  "token-ana": { id: ID_ANA, email: "ana.torres@estud.usfq.edu.ec" },
};

function tablasPerfil() {
  return {
    perfiles: [
      {
        id: ID_ANA,
        correo: "ana.torres@estud.usfq.edu.ec",
        nombre: "Ana Torres",
        semestre: 3,
        creado_en: "2026-08-10T14:00:00Z",
        semestre_actualizado_en: "2026-08-10T14:00:00Z",
        bloqueado_hasta: null,
        dado_de_baja_en: null,
      },
      {
        id: ID_BRUNO,
        correo: "bruno.andrade@estud.usfq.edu.ec",
        nombre: "Bruno Andrade",
        semestre: 5,
        creado_en: "2026-09-01T14:00:00Z",
        semestre_actualizado_en: null,
        bloqueado_hasta: "2026-12-14",
        dado_de_baja_en: null,
      },
      {
        id: ID_CARLA,
        correo: "carla.mena@estud.usfq.edu.ec",
        nombre: "Carla Mena",
        semestre: 7,
        creado_en: "2026-08-20T14:00:00Z",
        semestre_actualizado_en: "2026-08-20T14:00:00Z",
        bloqueado_hasta: null,
        dado_de_baja_en: "2026-11-30T15:00:00Z",
      },
      {
        id: ID_ADMIN,
        correo: "santiago@usfq.edu.ec",
        nombre: "Santiago",
        semestre: null,
        creado_en: "2026-08-01T14:00:00Z",
        semestre_actualizado_en: null,
        bloqueado_hasta: null,
        dado_de_baja_en: null,
      },
    ],
    perfiles_academicos: [{ perfil_id: ID_ANA, carrera: "cine", nivel: 2 }],
    // Desordenadas a propósito.
    reservas: [
      {
        id: 30,
        estudiante_id: ID_ANA,
        estado: "rechazada",
        inicio: ec("2026-11-23T10:00"),
        fin: ec("2026-11-23T12:00"),
      },
      {
        id: 41,
        estudiante_id: ID_ANA,
        estado: "pendiente",
        inicio: ec("2026-12-15T09:00"),
        fin: ec("2026-12-15T12:00"),
      },
      {
        id: 35,
        estudiante_id: ID_ANA,
        estado: "devuelta",
        inicio: ec("2026-11-26T09:00"),
        fin: ec("2026-11-26T13:00"),
      },
      {
        id: 38,
        estudiante_id: ID_ANA,
        estado: "aprobada",
        inicio: ec("2026-12-03T10:00"),
        fin: ec("2026-12-03T13:00"),
      },
      {
        id: 50,
        estudiante_id: ID_BRUNO,
        estado: "aprobada",
        inicio: ec("2026-12-02T09:00"),
        fin: ec("2026-12-02T12:00"),
      },
    ],
    reserva_items: [
      { id: 101, reserva_id: 41, tipo: "kit", kit_id: 4, cantidad: 1 },
      { id: 102, reserva_id: 41, tipo: "espacio", space_id: 2, cantidad: 1 },
      { id: 90, reserva_id: 30, tipo: "unidad", asset_id: 51, cantidad: 1 },
      { id: 95, reserva_id: 35, tipo: "unidad", asset_id: 302, cantidad: 1 },
      { id: 96, reserva_id: 38, tipo: "unidad", asset_id: 302, cantidad: 1 },
      { id: 97, reserva_id: 38, tipo: "unidad", asset_id: 51, cantidad: 1 },
      { id: 120, reserva_id: 50, tipo: "unidad", asset_id: 302, cantidad: 1 },
    ],
    products: [
      { id: 30, name: "Sony FS5" },
      { id: 12, name: "Grabadora portátil Tascam DR-05" },
    ],
    v_unidades_estudiante: [
      { id: 302, product_id: 30, unit_number: 2, space_id: null },
      { id: 51, product_id: 12, unit_number: 1, space_id: null },
    ],
    kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
    spaces: [{ id: 2, name: "Estudio de fotografía" }],
    incidencias: [],
  };
}

// Doble de Supabase para el perfil: Auth y tablas en memoria con select, eq,
// in, is, order, maybeSingle, single, update e insert. `escrituras` son los
// update; `inserciones`, los insert (Spec 35). `choque` hace que el insert de
// una incidencia responda 23505, como el índice único de anula_id.
function crearDoblePerfil({
  falla = null,
  incidencias = [],
  choque = false,
} = {}) {
  const tablas = tablasPerfil();
  tablas.incidencias.push(...incidencias.map((i) => ({ ...i })));
  const llamadas = { escrituras: [], tablas: [], inserciones: [] };
  let siguienteId = 900;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let orden = null;
    let cambios = null;
    let nueva = null;
    const ejecutar = () => {
      llamadas.tablas.push(nombre);
      if (falla === nombre) {
        return { data: null, error: { message: `${nombre} falló` } };
      }
      if (nueva) {
        llamadas.inserciones.push({ tabla: nombre, fila: nueva });
        if (choque)
          return { data: null, error: { code: "23505", message: "dup" } };
        const fila = {
          id: siguienteId++,
          registrada_en: JUE_10_DIC.toISOString(),
          dias_retraso: null,
          bloqueado_hasta: null,
          ...nueva,
        };
        tablas[nombre].push(fila);
        return { data: [{ ...fila }], error: null };
      }
      const filas = tablas[nombre].filter((f) => filtros.every((c) => c(f)));
      if (cambios) {
        llamadas.escrituras.push({ tabla: nombre, cambios });
        for (const f of filas) Object.assign(f, cambios);
      }
      const copia = filas.map((f) => ({ ...f }));
      if (orden) {
        const [col, { ascending = true } = {}] = orden;
        copia.sort((a, b) => {
          const d =
            col === "inicio"
              ? new Date(a[col]) - new Date(b[col])
              : a[col] - b[col];
          return ascending ? d : -d;
        });
      }
      return { data: copia, error: null };
    };
    const c = {
      select: () => c,
      update(valores) {
        cambios = valores;
        return c;
      },
      insert(fila) {
        nueva = fila;
        return c;
      },
      eq(col, valor) {
        filtros.push((f) => f[col] === valor);
        return c;
      },
      in(col, valores) {
        filtros.push((f) => valores.includes(f[col]));
        return c;
      },
      is(col, valor) {
        filtros.push((f) => (f[col] ?? null) === valor);
        return c;
      },
      order(col, opciones) {
        orden = [col, opciones];
        return c;
      },
      maybeSingle: async () => {
        const r = ejecutar();
        return r.error ? r : { data: r.data[0] ?? null, error: null };
      },
      single: async () => {
        const r = ejecutar();
        return r.error ? r : { data: r.data[0], error: null };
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
        const user = USUARIOS_PERFIL[token];
        if (!user) {
          return {
            data: { user: null },
            error: { status: 403, message: "invalid JWT" },
          };
        }
        return { data: { user }, error: null };
      },
    },
    from,
  };
  return { supabase, tablas, llamadas };
}

async function levantarPerfil(doble) {
  const app = crearApp({
    supabase: doble.supabase,
    reloj: () => JUE_10_DIC,
    urlCliente: URL_CLIENTE,
  });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  return `http://127.0.0.1:${servidor.address().port}`;
}

async function pedirPerfil(base, metodo, ruta, token, cuerpo) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) headers["content-type"] = "application/json";
  const r = await fetch(`${base}/api/admin/cuentas/${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

const MSG_PERFIL = {
  noEncontrada: "No encontramos esa cuenta.",
  deBaja: "Esta cuenta está dada de baja.",
  vacio: "Escribe el semestre.",
  entero: "Escribe el semestre como un número entero, por ejemplo 5.",
};

describe("GET /api/admin/cuentas/:id (Spec 30)", () => {
  test("CA-30.1: datos, carrera, semestre con su fecha y las reservas de la más tardía a la más temprana", async () => {
    const base = await levantarPerfil(crearDoblePerfil());
    const r = await pedirPerfil(base, "GET", ID_ANA, "token-admin");

    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      id: ID_ANA,
      correo: "ana.torres@estud.usfq.edu.ec",
      nombre: "Ana Torres",
      semestre: 3,
      semestreActualizadoEn: "2026-08-10T14:00:00Z",
      carrera: "cine",
      nivel: 2,
      estado: "activa",
      bloqueadoHasta: null,
      reservas: [
        {
          id: 41,
          estado: "pendiente",
          inicio: "2026-12-15T14:00:00.000Z",
          fin: "2026-12-15T17:00:00.000Z",
          items: ["KIT Sony PXW-Z90V #1", "Estudio de fotografía"],
        },
        {
          id: 38,
          estado: "aprobada",
          inicio: "2026-12-03T15:00:00.000Z",
          fin: "2026-12-03T18:00:00.000Z",
          items: ["Sony FS5 #2", "Grabadora portátil Tascam DR-05 #1"],
        },
        {
          id: 35,
          estado: "devuelta",
          inicio: "2026-11-26T14:00:00.000Z",
          fin: "2026-11-26T18:00:00.000Z",
          items: ["Sony FS5 #2"],
        },
        {
          id: 30,
          estado: "rechazada",
          inicio: "2026-11-23T15:00:00.000Z",
          fin: "2026-11-23T17:00:00.000Z",
          items: ["Grabadora portátil Tascam DR-05 #1"],
        },
      ],
      incidencias: [],
      score: { score: 100, restan: [], noRestan: [] },
    });
  });

  test("CA-30.2: cuenta bloqueada, sin fila académica y sin fecha de semestre → creado_en", async () => {
    const base = await levantarPerfil(crearDoblePerfil());
    const r = await pedirPerfil(base, "GET", ID_BRUNO, "token-admin");

    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.carrera, null);
    assert.equal(r.cuerpo.nivel, null);
    assert.equal(r.cuerpo.estado, "bloqueada");
    assert.equal(r.cuerpo.bloqueadoHasta, "2026-12-14");
    assert.equal(r.cuerpo.semestreActualizadoEn, "2026-09-01T14:00:00Z");
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [50],
    );
  });

  test("CA-30.2: cuenta dada de baja y sin reservas → 200 con reservas: []", async () => {
    const base = await levantarPerfil(crearDoblePerfil());
    const r = await pedirPerfil(base, "GET", ID_CARLA, "token-admin");

    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.estado, "baja");
    assert.deepEqual(r.cuerpo.reservas, []);
  });

  for (const [caso, id] of [
    ["un id que no es UUID", "id-ana"],
    ["un id que no existe", ID_NADIE],
    ["el id de un admin", ID_ADMIN],
  ]) {
    test(`CA-30.2: ${caso} → 404`, async () => {
      const base = await levantarPerfil(crearDoblePerfil());
      const r = await pedirPerfil(base, "GET", id, "token-admin");
      assert.equal(r.status, 404);
      assert.equal(r.cuerpo.error, MSG_PERFIL.noEncontrada);
    });
  }
});

describe("PATCH /api/admin/cuentas/:id/semestre (Spec 30)", () => {
  for (const semestre of [4, "4"]) {
    test(`CA-30.3: con ${JSON.stringify(semestre)} guarda el semestre y la fecha del reloj`, async () => {
      const doble = crearDoblePerfil();
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(
        base,
        "PATCH",
        `${ID_ANA}/semestre`,
        "token-admin",
        { semestre },
      );

      assert.equal(r.status, 200);
      assert.deepEqual(r.cuerpo, {
        semestre: 4,
        semestreActualizadoEn: JUE_10_DIC.toISOString(),
      });
      const ana = doble.tablas.perfiles.find((p) => p.id === ID_ANA);
      assert.equal(ana.semestre, 4);
      assert.equal(ana.semestre_actualizado_en, JUE_10_DIC.toISOString());
    });
  }

  test("CA-30.3: el mismo semestre solo cambia la fecha", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "PATCH",
      `${ID_ANA}/semestre`,
      "token-admin",
      { semestre: 3 },
    );

    assert.equal(r.status, 200);
    assert.deepEqual(doble.llamadas.escrituras, [
      {
        tabla: "perfiles",
        cambios: {
          semestre: 3,
          semestre_actualizado_en: JUE_10_DIC.toISOString(),
        },
      },
    ]);
  });

  for (const [semestre, mensaje] of [
    ["", MSG_PERFIL.vacio],
    [0, MSG_PERFIL.entero],
    [5.5, MSG_PERFIL.entero],
    ["cuarto", MSG_PERFIL.entero],
  ]) {
    test(`CA-30.4: con ${JSON.stringify(semestre)} → 400 y no escribe`, async () => {
      const doble = crearDoblePerfil();
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(
        base,
        "PATCH",
        `${ID_ANA}/semestre`,
        "token-admin",
        { semestre },
      );

      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.detalles.semestre, mensaje);
      assert.deepEqual(doble.llamadas.escrituras, []);
    });
  }

  test("CA-30.4: una cuenta dada de baja → 409 y no escribe", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "PATCH",
      `${ID_CARLA}/semestre`,
      "token-admin",
      { semestre: 8 },
    );

    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG_PERFIL.deBaja);
    assert.deepEqual(doble.llamadas.escrituras, []);
  });
});

describe("Perfil: acceso (Spec 30, CA-30.5)", () => {
  for (const [metodo, ruta, cuerpo] of [
    ["GET", ID_ANA, undefined],
    ["GET", ID_BRUNO, undefined],
    ["PATCH", `${ID_ANA}/semestre`, { semestre: 9 }],
    ["PATCH", `${ID_BRUNO}/semestre`, { semestre: 9 }],
  ]) {
    test(`un estudiante con ${metodo} ${ruta} → 403 sin leer ni escribir`, async () => {
      const doble = crearDoblePerfil();
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(base, metodo, ruta, "token-ana", cuerpo);

      assert.equal(r.status, 403);
      // Solo la lectura de su propia sesión (requerirSesion).
      assert.deepEqual(doble.llamadas.tablas, ["perfiles"]);
      assert.deepEqual(doble.llamadas.escrituras, []);
    });

    test(`sin sesión, ${metodo} ${ruta} → 401`, async () => {
      const doble = crearDoblePerfil();
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(base, metodo, ruta, null, cuerpo);
      assert.equal(r.status, 401);
      assert.deepEqual(doble.llamadas.tablas, []);
    });
  }
});

// Incidencias del estudiante (Spec 35, HU-4.7).
//   GET  /api/admin/cuentas/:id           → incidencias
//   POST /api/admin/cuentas/:id/incidencias

const ID_LUIS_DANIEL = "66666666-6666-4666-8666-666666666666";
const DANO = {
  tipo: "dano",
  fecha: "2026-12-09",
  reservaId: 38,
  nota: "Devolvió el trípode Manfrotto con el plato roto.",
};

// Las incidencias de los wireframes, desordenadas. 72 y 73 son del mismo día:
// manda registrada_en. La 80 es de Bruno.
function incidenciasDeAna() {
  return [
    {
      id: 71,
      perfil_id: ID_ANA,
      tipo: "no_retiro",
      fecha: "2026-11-30",
      reserva_id: 35,
      nota: null,
      dias_retraso: null,
      bloqueado_hasta: null,
      registrada_por: ID_ADMIN,
      registrada_en: "2026-11-30T20:00:00Z",
      anula_id: null,
    },
    {
      id: 73,
      perfil_id: ID_ANA,
      tipo: "bloqueo",
      fecha: "2026-12-04",
      reserva_id: null,
      nota: null,
      dias_retraso: null,
      bloqueado_hasta: "2027-01-01",
      registrada_por: ID_ADMIN,
      registrada_en: "2026-12-04T16:05:00Z",
      anula_id: null,
    },
    {
      id: 75,
      perfil_id: ID_ANA,
      tipo: "otra",
      fecha: "2026-12-10",
      reserva_id: null,
      nota: "El plato ya venía roto.",
      dias_retraso: null,
      bloqueado_hasta: null,
      registrada_por: ID_ADMIN,
      registrada_en: "2026-12-10T14:00:00Z",
      anula_id: 74,
    },
    {
      id: 72,
      perfil_id: ID_ANA,
      tipo: "entrega_tardia",
      fecha: "2026-12-04",
      reserva_id: 38,
      nota: null,
      dias_retraso: 2,
      bloqueado_hasta: null,
      registrada_por: ID_ADMIN,
      registrada_en: "2026-12-04T16:00:00Z",
      anula_id: null,
    },
    {
      id: 74,
      perfil_id: ID_ANA,
      tipo: "dano",
      fecha: "2026-12-09",
      reserva_id: 38,
      nota: "Devolvió el trípode con el plato roto.",
      dias_retraso: null,
      bloqueado_hasta: null,
      // Un admin sin perfil: su nombre llega como null.
      registrada_por: ID_LUIS_DANIEL,
      registrada_en: "2026-12-09T18:00:00Z",
      anula_id: null,
    },
    {
      id: 80,
      perfil_id: ID_BRUNO,
      tipo: "multa",
      fecha: "2026-12-08",
      reserva_id: 50,
      nota: "Multa de Bruno.",
      dias_retraso: null,
      bloqueado_hasta: null,
      registrada_por: ID_ADMIN,
      registrada_en: "2026-12-08T18:00:00Z",
      anula_id: null,
    },
  ];
}

describe("Incidencias en el perfil (Spec 35)", () => {
  test("CA-35.4 y CA-35.9: vienen por fecha y, el mismo día, por registrada_en, con autor, reserva y anulación", async () => {
    const base = await levantarPerfil(
      crearDoblePerfil({ incidencias: incidenciasDeAna() }),
    );
    const r = await pedirPerfil(base, "GET", ID_ANA, "token-admin");

    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.incidencias.map((i) => i.id),
      [75, 74, 73, 72, 71],
    );
    const [otra, dano, bloqueo, tardia, noRetiro] = r.cuerpo.incidencias;
    assert.deepEqual(otra, {
      id: 75,
      tipo: "otra",
      fecha: "2026-12-10",
      reserva: null,
      nota: "El plato ya venía roto.",
      diasRetraso: null,
      bloqueadoHasta: null,
      registradaPor: "Santiago",
      registradaEn: "2026-12-10T14:00:00Z",
      anula: { id: 74, tipo: "dano", fecha: "2026-12-09" },
      anuladaPor: null,
    });
    assert.deepEqual(dano.anuladaPor, { id: 75, fecha: "2026-12-10" });
    assert.equal(dano.registradaPor, null);
    assert.deepEqual(dano.reserva, {
      id: 38,
      inicio: "2026-12-03T15:00:00.000Z",
      fin: "2026-12-03T18:00:00.000Z",
    });
    assert.equal(bloqueo.bloqueadoHasta, "2027-01-01");
    assert.equal(tardia.diasRetraso, 2);
    assert.equal(noRetiro.tipo, "no_retiro");
  });

  test("CA-35.4: sin incidencias → incidencias: []", async () => {
    const base = await levantarPerfil(
      crearDoblePerfil({ incidencias: incidenciasDeAna() }),
    );
    const r = await pedirPerfil(base, "GET", ID_CARLA, "token-admin");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.incidencias, []);
  });
});

describe("Score en el perfil (Spec 36)", () => {
  test("CA-36.5: el score es el de calcularScore con las incidencias que devuelve", async () => {
    const base = await levantarPerfil(
      crearDoblePerfil({ incidencias: incidenciasDeAna() }),
    );
    const r = await pedirPerfil(base, "GET", ID_ANA, "token-admin");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.score, {
      score: 80,
      restan: [
        { tipo: "entrega_tardia", cantidad: 1, puntos: 10 },
        { tipo: "no_retiro", cantidad: 1, puntos: 10 },
      ],
      noRestan: [
        { motivo: "bloqueo_por_retraso", tipo: "bloqueo", cantidad: 1 },
        { motivo: "anulada", tipo: "dano", cantidad: 1 },
        { motivo: "otra", tipo: "otra", cantidad: 1 },
      ],
    });
  });

  test("CA-36.5: sin incidencias, 100", async () => {
    const base = await levantarPerfil(
      crearDoblePerfil({ incidencias: incidenciasDeAna() }),
    );
    const r = await pedirPerfil(base, "GET", ID_CARLA, "token-admin");
    assert.deepEqual(r.cuerpo.score, { score: 100, restan: [], noRestan: [] });
  });

  test("CA-36.7: un estudiante recibe 403 y no ve el score", async () => {
    const base = await levantarPerfil(
      crearDoblePerfil({ incidencias: incidenciasDeAna() }),
    );
    const r = await pedirPerfil(base, "GET", ID_ANA, "token-ana");
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.score, undefined);
  });
});

describe("POST /api/admin/cuentas/:id/incidencias (Spec 35)", () => {
  test("CA-35.2: registra el daño con su autor y GET lo trae primero", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-admin",
      DANO,
    );

    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo, {
      id: 900,
      tipo: "dano",
      fecha: "2026-12-09",
      reserva: {
        id: 38,
        inicio: "2026-12-03T15:00:00.000Z",
        fin: "2026-12-03T18:00:00.000Z",
      },
      nota: "Devolvió el trípode Manfrotto con el plato roto.",
      diasRetraso: null,
      bloqueadoHasta: null,
      registradaPor: "Santiago",
      registradaEn: JUE_10_DIC.toISOString(),
      anula: null,
      anuladaPor: null,
    });
    assert.deepEqual(doble.llamadas.inserciones, [
      {
        tabla: "incidencias",
        fila: {
          perfil_id: ID_ANA,
          tipo: "dano",
          fecha: "2026-12-09",
          reserva_id: 38,
          anula_id: null,
          nota: "Devolvió el trípode Manfrotto con el plato roto.",
          registrada_por: ID_ADMIN,
        },
      },
    ]);

    const perfil = await pedirPerfil(base, "GET", ID_ANA, "token-admin");
    assert.equal(perfil.cuerpo.incidencias[0].id, 900);
  });

  test("CA-35.2: con la reserva de otro estudiante → 400 y no inserta", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-admin",
      { ...DANO, reservaId: 50 },
    );
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, {
      reservaId: "Elige una de sus reservas.",
    });
    assert.deepEqual(doble.llamadas.inserciones, []);
  });

  test("CA-35.2: sin reserva y en una cuenta dada de baja también registra", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_CARLA}/incidencias`,
      "token-admin",
      { tipo: "multa", fecha: "2026-12-10", nota: "Multa por pérdida." },
    );
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.reserva, null);
  });

  test("CA-35.1: datos inválidos → 400 con todos los detalles y no inserta", async () => {
    const doble = crearDoblePerfil();
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-admin",
      { tipo: "", fecha: "2026-12-11", nota: "  " },
    );
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, {
      tipo: "Elige el tipo.",
      fecha: "La fecha no puede ser posterior a hoy.",
      nota: "Escribe qué pasó.",
    });
    assert.deepEqual(doble.llamadas.inserciones, []);
  });

  test("CA-35.9: una «Otra» que anula el daño → 201; GET trae las dos enlazadas", async () => {
    const doble = crearDoblePerfil({
      incidencias: incidenciasDeAna().filter((i) => i.id !== 75),
    });
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-admin",
      {
        tipo: "otra",
        fecha: "2026-12-10",
        anulaId: 74,
        nota: "El plato ya venía roto.",
      },
    );
    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo.anula, {
      id: 74,
      tipo: "dano",
      fecha: "2026-12-09",
    });
    const perfil = await pedirPerfil(base, "GET", ID_ANA, "token-admin");
    const dano = perfil.cuerpo.incidencias.find((i) => i.id === 74);
    assert.deepEqual(dano.anuladaPor, { id: r.cuerpo.id, fecha: "2026-12-10" });
  });

  const ANULA = "Elige una incidencia de este estudiante que no esté anulada.";
  for (const [caso, cuerpo, mensaje] of [
    ["anularla otra vez", { tipo: "otra", anulaId: 74 }, { anulaId: ANULA }],
    [
      "anular una incidencia de otro estudiante",
      { tipo: "otra", anulaId: 80 },
      { anulaId: ANULA },
    ],
    [
      "anulaId con «Daño»",
      { tipo: "dano", anulaId: 72 },
      { anulaId: "Solo una incidencia «Otra» anula a otra." },
    ],
  ]) {
    test(`CA-35.9: ${caso} → 400 y no inserta`, async () => {
      const doble = crearDoblePerfil({ incidencias: incidenciasDeAna() });
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(
        base,
        "POST",
        `${ID_ANA}/incidencias`,
        "token-admin",
        { fecha: "2026-12-10", nota: "Corrección.", ...cuerpo },
      );
      assert.equal(r.status, 400);
      assert.deepEqual(r.cuerpo.detalles, mensaje);
      assert.deepEqual(doble.llamadas.inserciones, []);
    });
  }

  test("CA-35.9: dos admins anulan la misma a la vez (23505) → 400", async () => {
    const doble = crearDoblePerfil({
      incidencias: incidenciasDeAna().filter((i) => i.id !== 75),
      choque: true,
    });
    const base = await levantarPerfil(doble);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-admin",
      { tipo: "otra", fecha: "2026-12-10", anulaId: 74, nota: "Corrección." },
    );
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, { anulaId: ANULA });
  });

  test("CA-35.5: un estudiante pide el perfil o registra → 403 y no inserta", async () => {
    const doble = crearDoblePerfil({ incidencias: incidenciasDeAna() });
    const base = await levantarPerfil(doble);
    const perfil = await pedirPerfil(base, "GET", ID_ANA, "token-ana");
    assert.equal(perfil.status, 403);
    const r = await pedirPerfil(
      base,
      "POST",
      `${ID_ANA}/incidencias`,
      "token-ana",
      DANO,
    );
    assert.equal(r.status, 403);
    assert.deepEqual(doble.llamadas.inserciones, []);
  });

  for (const metodo of ["PATCH", "DELETE"]) {
    test(`CA-35.5: ${metodo} de una incidencia → 404 y no cambia nada`, async () => {
      const doble = crearDoblePerfil({ incidencias: incidenciasDeAna() });
      const base = await levantarPerfil(doble);
      const r = await pedirPerfil(
        base,
        metodo,
        `${ID_ANA}/incidencias/74`,
        "token-admin",
        metodo === "PATCH" ? { nota: "editada" } : undefined,
      );
      assert.equal(r.status, 404);
      assert.deepEqual(doble.llamadas.escrituras, []);
      assert.deepEqual(doble.llamadas.inserciones, []);
    });
  }
});
