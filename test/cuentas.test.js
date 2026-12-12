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

  test("si la invitación falla por otro motivo, responde 500 genérico y no guarda perfil", async () => {
    const doble = crearSupabaseFalso({
      invitar: () => ({
        data: { user: null },
        error: { status: 500, message: "Error sending invite email" },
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
