const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");
const { crearCorreo, leerConfigCorreo } = require("../src/correo");

// Correos de la solicitud, la aprobación y el rechazo (Spec 11, CA-11.1 a CA-11.4).
// Las rutas reciben un doble de Supabase y un doble de correo; los correos se
// envían en segundo plano, así que cada test espera a `correosEnCurso`.

const AHORA = new Date("2026-12-01T15:00:00Z"); // mar 1 dic, 10:00 en Ecuador
const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const CLAVE = "3f0c9a52-6d1e-4c7a-9b8e-2a1d4e5f6a7b";
const URL_CLIENTE = "https://bodega.example.com";
const ADMINS = ["santiago@usfq.edu.ec", "maria@usfq.edu.ec"];
const SEGURIDAD = "seguridad@usfq.edu.ec";

const USUARIOS = {
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [
      {
        id: "id-ana",
        nombre: "Ana Pérez",
        correo: "ana.perez@estud.usfq.edu.ec",
        semestre: 5,
        bloqueado_hasta: null,
        dado_de_baja_en: null,
      },
    ],
    feriados: [{ fecha: "2026-12-25" }],
    // Spec 39: el resumen del jue 3 dic ya salió, para que no se mezcle con los
    // otros correos; los tests del resumen lo ponen en null.
    configuracion_bodega: [
      { id: 1, fin_semestre: "2026-12-18", ultimo_resumen: "2026-12-03" },
    ],
    horarios_especiales: [],
    v_catalogo_estudiante: [
      { id: 18, name: "Oculus quest", tipo: "unidad", cantidad_total: 0 },
    ],
    v_unidades_estudiante: [
      {
        id: 182,
        product_id: 18,
        unit_number: 2,
        etiqueta: "#2",
        status: "disponible",
      },
    ],
    products: [{ id: 18, name: "Oculus quest" }],
    v_kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
    kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
    spaces: [
      {
        id: 2,
        name: "Estudio Podcast",
        status: "disponible",
        solo_profesores_admin: false,
      },
    ],
    reservas: [
      {
        id: 41,
        estudiante_id: "id-ana",
        estado: "pendiente",
        inicio: ec("2026-12-03T09:00"),
        fin: ec("2026-12-04T17:00"),
        nota: "Para el corto de Cine II",
      },
    ],
    reserva_items: [
      { id: 101, reserva_id: 41, tipo: "unidad", asset_id: 182, cantidad: 1 },
      { id: 102, reserva_id: 41, tipo: "kit", kit_id: 4, cantidad: 1 },
      { id: 103, reserva_id: 41, tipo: "espacio", space_id: 2, cantidad: 1 },
    ],
    // La bandeja lee los eventos para `modificada` (Spec 20).
    reserva_eventos: [],
    // Spec 25: piezas de los kits y estaciones de otras reservas.
    reserva_kit_piezas: [],
    assets: [],
    // Spec 27: la cola de correos que fallaron.
    correos_pendientes: [],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select, insert, update y delete
// con eq e is) y las RPC que usan POST /api/reservas, la bandeja del admin y
// los reintentos (Spec 27). `fallaCola` hace fallar el insert en la cola.
function crearSupabaseFalso({
  cambio = null,
  fallaCola = false,
  avisos = [],
  fallaResumen = false,
} = {}) {
  const tablas = tablasBase();
  const llamadasResumen = [];
  let siguienteId = 50;
  let siguienteCorreo = 1;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let accion = { tipo: "select" };
    const ejecutar = (unica) => {
      const elegidas = tablas[nombre].filter((f) =>
        filtros.every((cumple) => cumple(f)),
      );
      if (accion.tipo === "insert") {
        if (fallaCola && nombre === "correos_pendientes") {
          return { data: null, error: { code: "PGRST301", message: "no" } };
        }
        for (const fila of [accion.filas].flat()) {
          tablas[nombre].push({ id: siguienteCorreo++, ...fila });
        }
        return { data: null, error: null };
      }
      if (accion.tipo === "update") {
        for (const f of elegidas) Object.assign(f, accion.cambios);
        return { data: null, error: null };
      }
      if (accion.tipo === "delete") {
        tablas[nombre] = tablas[nombre].filter((f) => !elegidas.includes(f));
        return { data: null, error: null };
      }
      const filas = elegidas.map((f) => ({ ...f }));
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select: () => c,
      insert(filas) {
        accion = { tipo: "insert", filas };
        return c;
      },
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
      order: () => c,
      maybeSingle: async () => ejecutar(true),
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar(false)).then(resolver, rechazar);
      },
    };
    return c;
  }

  async function rpc(nombre, args) {
    if (nombre === "tomar_correos_para_reintentar") {
      // Como la 015: los vencidos, por siguiente_intento, corridos 10 min.
      const ahora = Date.parse(args.p_ahora);
      const vencidos = tablas.correos_pendientes
        .filter(
          (f) =>
            f.siguiente_intento && Date.parse(f.siguiente_intento) <= ahora,
        )
        .sort(
          (a, b) =>
            Date.parse(a.siguiente_intento) - Date.parse(b.siguiente_intento),
        )
        .slice(0, args.p_limite);
      for (const f of vencidos) {
        f.siguiente_intento = new Date(ahora + 10 * 60_000).toISOString();
      }
      return { data: vencidos.map((f) => ({ ...f })), error: null };
    }
    // Spec 38: lo que toca avisar, configurado por el test.
    if (nombre === "tomar_avisos") return { data: avisos, error: null };
    // Spec 39: como la 023, un solo true por día.
    if (nombre === "tomar_resumen") {
      const config = tablas.configuracion_bodega[0];
      llamadasResumen.push(args.p_hoy);
      if (fallaResumen) {
        return { data: null, error: { code: "PGRST202", message: "no" } };
      }
      if (config.ultimo_resumen === args.p_hoy)
        return { data: false, error: null };
      config.ultimo_resumen = args.p_hoy;
      return { data: true, error: null };
    }
    if (nombre === "ocupacion") return { data: [], error: null };
    if (nombre === "conflictos_reserva") return { data: [], error: null };
    if (nombre === "crear_reserva") {
      const previa = tablas.reservas.find(
        (r) =>
          r.estudiante_id === args.p_estudiante &&
          r.clave_envio === args.p_clave,
      );
      if (previa) return { data: previa.id, error: null };
      const id = siguienteId++;
      tablas.reservas.push({
        id,
        estudiante_id: args.p_estudiante,
        inicio: args.p_inicio,
        fin: args.p_fin,
        nota: args.p_nota,
        estado: "pendiente",
        clave_envio: args.p_clave,
      });
      for (const it of args.p_items) {
        tablas.reserva_items.push({
          reserva_id: id,
          tipo: it.tipo,
          asset_id: it.tipo === "unidad" ? it.id : null,
          kit_id: it.tipo === "kit" ? it.id : null,
          space_id: it.tipo === "espacio" ? it.id : null,
          cantidad: it.cantidad,
        });
      }
      return { data: id, error: null };
    }
    assert.equal(nombre, "cambiar_estado_reserva");
    if (cambio) return { data: cambio, error: null };
    const fila = tablas.reservas.find((r) => r.id === args.p_reserva_id);
    if (!fila) return { data: { ok: false, motivo: "no_existe" }, error: null };
    // Spec 37: el estudiante también cancela una aprobada.
    const cancelaAprobada =
      fila.estado === "aprobada" && args.p_nuevo === "cancelada";
    if (fila.estado !== "pendiente" && !cancelaAprobada) {
      return { data: { ok: false, motivo: "transicion" }, error: null };
    }
    fila.estado = args.p_nuevo;
    return { data: { ok: true, estado: args.p_nuevo }, error: null };
  }

  return {
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        return user
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { status: 401, message: "no" } };
      },
    },
    tablas,
    llamadasResumen,
    from,
    rpc,
  };
}

// Doble de correo: registra lo enviado; `falla` hace que `enviar` lance
// ("lanza") o devuelva una promesa rechazada ("rechaza"). `falla` se puede
// cambiar después, para que el correo «vuelva» (Spec 27).
function crearCorreoFalso({ falla = null } = {}) {
  const enviados = [];
  const correo = {
    enviados,
    falla,
    intentos: 0,
    enviar(mensaje) {
      correo.intentos += 1;
      if (correo.falla === "lanza") throw new Error("SMTP caído");
      if (correo.falla === "rechaza") {
        const error = new Error("SMTP caído");
        error.code = "ECONNREFUSED";
        return Promise.reject(error);
      }
      enviados.push(mensaje);
      return Promise.resolve();
    },
  };
  return correo;
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

// `reloj` (Spec 27) es un objeto { ahora } que el test puede adelantar.
async function levantar({
  supabase,
  correo,
  reloj = { ahora: AHORA },
  claveTareas,
}) {
  const app = crearApp({
    supabase,
    correo,
    correosAdmin: ADMINS,
    correoSeguridad: SEGURIDAD,
    reloj: () => reloj.ahora,
    urlCliente: URL_CLIENTE,
    claveTareas,
  });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  return {
    async pedir(metodo, ruta, { token, cuerpo, cabeceras = {} } = {}) {
      const headers = { authorization: `Bearer ${token}`, ...cabeceras };
      if (cuerpo) headers["content-type"] = "application/json";
      const r = await fetch(`${base}${ruta}`, {
        method: metodo,
        headers,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const respuesta = { status: r.status, cuerpo: await r.json() };
      // Espera a que terminen los correos en segundo plano.
      await Promise.all([...app.locals.correosEnCurso]);
      return respuesta;
    },
  };
}

const SOLICITUD = {
  inicio: ec("2026-12-03T09:00"),
  fin: ec("2026-12-04T17:00"),
  nota: "Para el corto de Cine II",
  clave: CLAVE,
  items: [
    { tipo: "unidad", id: 182, cantidad: 1 },
    { tipo: "kit", id: 4, cantidad: 1 },
    { tipo: "espacio", id: 2, cantidad: 1 },
  ],
};

const enviarSolicitud = (api) =>
  api.pedir("POST", "/reservas", { token: "token-ana", cuerpo: SOLICITUD });

describe("Nueva solicitud (POST /api/reservas)", () => {
  test("CA-11.1: correo a CORREOS_ADMIN con estudiante, rango, ítems, nota y enlace", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const r = await enviarSolicitud(api);
    assert.equal(r.status, 201);
    assert.equal(correo.enviados.length, 1);
    const [m] = correo.enviados;
    assert.deepEqual(m.para, ADMINS);
    assert.equal(
      m.asunto,
      "Nueva solicitud de Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
    for (const parte of [
      "Ana Pérez",
      "ana.perez@estud.usfq.edu.ec",
      "Semestre: 5",
      "jue 3 dic · 09:00 – vie 4 dic · 17:00",
      "- Oculus quest #2",
      "- KIT Sony PXW-Z90V #1",
      "- Estudio Podcast",
      "Para el corto de Cine II",
      `${URL_CLIENTE}/admin/solicitudes`,
    ]) {
      assert.ok(m.texto.includes(parte), `falta «${parte}»`);
    }
  });

  test("con una clave repetida no se envía otro correo", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    assert.equal((await enviarSolicitud(api)).status, 201);
    assert.equal((await enviarSolicitud(api)).status, 200);
    assert.equal(correo.enviados.length, 1);
  });

  for (const falla of ["lanza", "rechaza"]) {
    test(`CA-11.2: si el correo ${falla} un error, responde 201 igual`, async () => {
      const correo = crearCorreoFalso({ falla });
      const api = await levantar({ supabase: crearSupabaseFalso(), correo });
      const errores = [];
      const original = console.error;
      console.error = (...args) => errores.push(args.join(" "));
      try {
        const r = await enviarSolicitud(api);
        assert.equal(r.status, 201);
        assert.equal(r.cuerpo.reserva.estado, "pendiente");
      } finally {
        console.error = original;
      }
      // Se registra el fallo, sin datos personales.
      assert.equal(errores.length, 1);
      for (const dato of ["Ana", "ana.perez", "usfq", "Cine II"]) {
        assert.ok(!errores[0].includes(dato), errores[0]);
      }
    });
  }

  test("sin correo configurado, la solicitud funciona igual", async () => {
    const api = await levantar({ supabase: crearSupabaseFalso() });
    assert.equal((await enviarSolicitud(api)).status, 201);
  });
});

describe("Aprobar y rechazar (POST /api/admin/reservas/:id/…)", () => {
  test("CA-11.3: al aprobar, correo al estudiante, a los admins y a seguridad", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const r = await api.pedir("POST", "/admin/reservas/41/aprobar", {
      token: "token-admin",
    });
    assert.equal(r.status, 200);

    const alEstudiante = correo.enviados.filter(
      (m) => m.para === "ana.perez@estud.usfq.edu.ec",
    );
    assert.equal(alEstudiante.length, 1);
    assert.equal(alEstudiante[0].asunto, "Tu reserva está aprobada");
    assert.ok(
      alEstudiante[0].texto.startsWith(
        "Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.",
      ),
    );

    const asuntoAdmin =
      "Reserva aprobada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00";
    const aAdmins = correo.enviados.filter(
      (m) => JSON.stringify(m.para) === JSON.stringify(ADMINS),
    );
    const aSeguridad = correo.enviados.filter((m) => m.para === SEGURIDAD);
    assert.equal(aAdmins.length, 1);
    assert.equal(aSeguridad.length, 1);
    assert.equal(aAdmins[0].asunto, asuntoAdmin);
    assert.equal(aSeguridad[0].asunto, asuntoAdmin);
    assert.equal(correo.enviados.length, 3);
  });

  test("si falla el correo del estudiante, los demás se envían y responde 200", async () => {
    const enviados = [];
    const correo = {
      async enviar(m) {
        if (typeof m.para === "string" && m.para.endsWith("@estud.usfq.edu.ec"))
          throw new Error("SMTP caído");
        enviados.push(m);
      },
    };
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const original = console.error;
    console.error = () => {};
    try {
      const r = await api.pedir("POST", "/admin/reservas/41/aprobar", {
        token: "token-admin",
      });
      assert.equal(r.status, 200);
    } finally {
      console.error = original;
    }
    assert.equal(enviados.length, 2);
  });

  test("CA-11.4: al rechazar, el estudiante recibe «Tu solicitud no fue aprobada», sin motivo", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const r = await api.pedir("POST", "/admin/reservas/41/rechazar", {
      token: "token-admin",
    });
    assert.equal(r.status, 200);
    assert.equal(correo.enviados.length, 1);
    const [m] = correo.enviados;
    assert.equal(m.para, "ana.perez@estud.usfq.edu.ec");
    assert.equal(m.asunto, "Tu solicitud no fue aprobada");
    assert.equal(
      m.texto,
      "Tu solicitud de reserva del jueves 3 de diciembre desde las 09:00 no fue aprobada. Si tienes dudas, habla con la bodega.",
    );
  });

  for (const [caso, cambio] of [
    ["transición", { ok: false, motivo: "transicion" }],
    [
      "choque",
      {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          {
            item_id: 101,
            reserva_id: 7,
            estudiante_nombre: "Bruno",
          },
        ],
      },
    ],
  ]) {
    test(`CA-11.4: con un 409 (${caso}) no se envía nada`, async () => {
      const correo = crearCorreoFalso();
      const api = await levantar({
        supabase: crearSupabaseFalso({ cambio }),
        correo,
      });
      for (const accion of ["aprobar", "rechazar"]) {
        const r = await api.pedir("POST", `/admin/reservas/41/${accion}`, {
          token: "token-admin",
        });
        assert.equal(r.status, 409);
      }
      assert.equal(correo.enviados.length, 0);
    });
  }

  test("con un 404 no se envía nada", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const r = await api.pedir("POST", "/admin/reservas/999/aprobar", {
      token: "token-admin",
    });
    assert.equal(r.status, 404);
    assert.equal(correo.enviados.length, 0);
  });
});

// Spec 27 (CA-5.1.3, S30, DD-24): la cola de correos que fallaron.
const mas = (min) => new Date(AHORA.getTime() + min * 60_000);
const enSilencio = async (hacer) => {
  const original = console.error;
  const errores = [];
  console.error = (...args) => errores.push(args.join(" "));
  try {
    await hacer();
  } finally {
    console.error = original;
  }
  return errores;
};

describe("Spec 27 · correos que fallan", () => {
  test("CA-27.1: la nueva solicitud que falla queda en la cola, a 1 min, y responde 201", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const api = await levantar({ supabase, correo });
    let r;
    await enSilencio(async () => {
      r = await enviarSolicitud(api);
    });
    assert.equal(r.status, 201);
    const [fila, ...resto] = supabase.tablas.correos_pendientes;
    assert.equal(resto.length, 0);
    assert.equal(fila.tipo, "nueva solicitud");
    assert.equal(fila.destino, "admins");
    assert.equal(fila.reserva_id, r.cuerpo.reserva.id);
    assert.equal(fila.estudiante_nombre, "Ana Pérez");
    assert.deepEqual(fila.para, ADMINS);
    assert.ok(fila.asunto.startsWith("Nueva solicitud de Ana Pérez"));
    assert.ok(fila.texto.includes("Para el corto de Cine II"));
    assert.equal(fila.intentos, 1);
    assert.equal(fila.ultimo_intento, AHORA.toISOString());
    assert.equal(fila.siguiente_intento, mas(1).toISOString());
    assert.equal(fila.ultimo_error, "ECONNREFUSED");
  });

  test("CA-27.1: al aprobar con el correo caído, tres filas: estudiante, admins y seguridad", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "lanza" });
    const api = await levantar({ supabase, correo });
    await enSilencio(async () => {
      const r = await api.pedir("POST", "/admin/reservas/41/aprobar", {
        token: "token-admin",
      });
      assert.equal(r.status, 200);
    });
    const filas = supabase.tablas.correos_pendientes;
    assert.deepEqual(
      filas.map((f) => [f.tipo, f.destino, f.reserva_id, f.estudiante_nombre]),
      [
        ["aprobación", "estudiante", 41, "Ana Pérez"],
        ["aprobación", "admins", 41, "Ana Pérez"],
        ["aprobación", "seguridad", 41, "Ana Pérez"],
      ],
    );
    assert.deepEqual(
      filas.map((f) => f.para),
      [["ana.perez@estud.usfq.edu.ec"], ADMINS, [SEGURIDAD]],
    );
    // «lanza» no tiene code: se guarda el nombre del error.
    assert.equal(filas[0].ultimo_error, "Error");
  });

  test("un correo que sale no entra en la cola", async () => {
    const supabase = crearSupabaseFalso();
    const api = await levantar({ supabase, correo: crearCorreoFalso() });
    await api.pedir("POST", "/admin/reservas/41/rechazar", {
      token: "token-admin",
    });
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
  });

  test("si guardar en la cola también falla, se avisa en la consola sin datos personales", async () => {
    const supabase = crearSupabaseFalso({ fallaCola: true });
    const api = await levantar({
      supabase,
      correo: crearCorreoFalso({ falla: "rechaza" }),
    });
    let r;
    const errores = await enSilencio(async () => {
      r = await enviarSolicitud(api);
    });
    assert.equal(r.status, 201);
    assert.ok(
      errores.includes(
        "No se pudo guardar el correo de nueva solicitud para reintentarlo (PGRST301).",
      ),
      errores.join("\n"),
    );
    for (const e of errores) {
      for (const dato of ["Ana", "ana.perez", "usfq", "Cine II"]) {
        assert.ok(!e.includes(dato), e);
      }
    }
  });

  test("CA-27.2: se reintenta a 1, 5 y 30 min y, tras el cuarto intento, queda en el panel", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: AHORA };
    const api = await levantar({ supabase, correo, reloj });
    await enSilencio(() => enviarSolicitud(api));
    const fila = () => supabase.tablas.correos_pendientes[0];
    assert.equal(correo.intentos, 1);

    // Antes de 1 min no se reintenta.
    reloj.ahora = new Date(AHORA.getTime() + 59_000);
    await enSilencio(() => api.pedir("GET", "/salud"));
    assert.equal(correo.intentos, 1);

    const pasos = [
      [1, 2, mas(1 + 5)],
      [1 + 5, 3, mas(1 + 5 + 30)],
      [1 + 5 + 30, 4, null],
    ];
    for (const [minuto, intentos, siguiente] of pasos) {
      reloj.ahora = mas(minuto);
      await enSilencio(() => api.pedir("GET", "/salud"));
      assert.equal(fila().intentos, intentos);
      assert.equal(fila().ultimo_intento, mas(minuto).toISOString());
      assert.equal(fila().siguiente_intento, siguiente?.toISOString() ?? null);
    }
    assert.equal(correo.intentos, 4);

    // Ya no se reintenta solo, aunque pase un día.
    reloj.ahora = mas(24 * 60);
    await enSilencio(() => api.pedir("GET", "/salud"));
    assert.equal(correo.intentos, 4);
    assert.equal(fila().intentos, 4);
  });

  test("CA-27.2: si el reintento sale, la fila se borra con el mismo asunto y texto", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: AHORA };
    const api = await levantar({ supabase, correo, reloj });
    await enSilencio(() => enviarSolicitud(api));
    const { asunto, texto } = supabase.tablas.correos_pendientes[0];

    correo.falla = null;
    reloj.ahora = mas(1);
    await api.pedir("GET", "/salud");
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
    assert.deepEqual(correo.enviados, [{ para: ADMINS, asunto, texto }]);
  });

  test("CA-27.3: dos peticiones en el mismo minuto lanzan un solo reintento", async () => {
    const supabase = crearSupabaseFalso();
    const llamadas = [];
    const rpc = supabase.rpc;
    supabase.rpc = (nombre, args) => {
      if (nombre === "tomar_correos_para_reintentar")
        llamadas.push(args.p_ahora);
      return rpc(nombre, args);
    };
    const reloj = { ahora: AHORA };
    const api = await levantar({ supabase, correo: crearCorreoFalso(), reloj });
    await api.pedir("GET", "/salud");
    reloj.ahora = new Date(AHORA.getTime() + 30_000);
    await api.pedir("GET", "/salud");
    assert.equal(llamadas.length, 1);
    reloj.ahora = mas(1);
    await api.pedir("GET", "/salud");
    assert.equal(llamadas.length, 2);
  });

  test("CA-27.3: la respuesta no espera al reintento", async () => {
    const supabase = crearSupabaseFalso();
    let soltar;
    const freno = new Promise((r) => {
      soltar = r;
    });
    supabase.rpc = async (nombre) => {
      assert.equal(nombre, "tomar_correos_para_reintentar");
      await freno;
      return { data: [], error: null };
    };
    const app = crearApp({
      supabase,
      correo: crearCorreoFalso(),
      reloj: () => AHORA,
    });
    const servidor = app.listen(0);
    servidores.push(servidor);
    await new Promise((r) => servidor.once("listening", r));
    const r = await fetch(
      `http://127.0.0.1:${servidor.address().port}/api/salud`,
    );
    assert.equal(r.status, 200);
    // El reintento sigue en curso mientras la respuesta ya llegó.
    assert.equal(app.locals.correosEnCurso.size, 1);
    soltar();
    await Promise.all([...app.locals.correosEnCurso]);
  });

  test("sin correo configurado no se reintenta nada", async () => {
    const supabase = crearSupabaseFalso();
    supabase.rpc = () => assert.fail("no debía reintentar");
    const api = await levantar({ supabase, correo: null });
    assert.equal((await api.pedir("GET", "/salud")).status, 200);
  });
});

// ------------------------------------------------------------ Spec 38
// Recordatorio y aviso de retraso por POST /api/tareas/avisos (CA-38.1,
// CA-38.4 a CA-38.6). La reserva 41 empieza el jue 3 dic a las 09:00.
const CLAVE_TAREAS = "clave-de-prueba-0123456789abcdef";
const INICIO_41 = new Date(ec("2026-12-03T09:00")).toISOString();
const tarea = (api) =>
  api.pedir("POST", "/tareas/avisos", {
    cabeceras: { "x-clave-tarea": CLAVE_TAREAS },
  });

describe("Spec 38 · recordatorio y aviso de retraso", () => {
  test("CA-38.1: a las 08:52, el recordatorio sale a Ana con el texto de CA-5.4.1", async () => {
    const supabase = crearSupabaseFalso({
      avisos: [{ reserva_id: 41, tipo: "recordatorio" }],
    });
    const correo = crearCorreoFalso();
    const api = await levantar({
      supabase,
      correo,
      reloj: { ahora: new Date("2026-12-03T13:52:00Z") },
      claveTareas: CLAVE_TAREAS,
    });
    const r = await tarea(api);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      recordatorios: 1,
      retrasos: 0,
      resumen: false,
    });
    assert.deepEqual(
      correo.enviados.map(({ para, asunto, texto }) => ({
        para,
        asunto,
        texto,
      })),
      [
        {
          para: "ana.perez@estud.usfq.edu.ec",
          asunto: "Tu reserva empieza a las 09:00",
          texto:
            "Tu reserva de Oculus quest #2 y 2 ítems más empieza hoy a las 09:00. Retírala en la bodega.",
        },
      ],
    );
    assert.equal(correo.enviados[0].destino, "estudiante");
  });

  test("CA-38.4: el aviso de retraso sale a Ana", async () => {
    const supabase = crearSupabaseFalso({
      avisos: [{ reserva_id: 41, tipo: "retraso" }],
    });
    const correo = crearCorreoFalso();
    const api = await levantar({
      supabase,
      correo,
      reloj: { ahora: new Date("2026-12-04T22:32:00Z") }, // vie 4 dic, 17:32
      claveTareas: CLAVE_TAREAS,
    });
    const r = await tarea(api);
    assert.deepEqual(r.cuerpo, {
      recordatorios: 0,
      retrasos: 1,
      resumen: false,
    });
    assert.equal(correo.enviados.length, 1);
    assert.equal(correo.enviados[0].asunto, "Tu reserva venció a las 17:00");
    assert.equal(
      correo.enviados[0].texto,
      "Tu reserva de Oculus quest #2 y 2 ítems más venció hoy a las 17:00. Devuélvela en la bodega lo antes posible.",
    );
  });

  test("CA-38.6: con el correo caído, el retraso queda en la cola, sin vencimiento", async () => {
    const supabase = crearSupabaseFalso({
      avisos: [{ reserva_id: 41, tipo: "retraso" }],
    });
    const api = await levantar({
      supabase,
      correo: crearCorreoFalso({ falla: "rechaza" }),
      reloj: { ahora: new Date("2026-12-04T22:32:00Z") },
      claveTareas: CLAVE_TAREAS,
    });
    const errores = await enSilencio(() => tarea(api));
    const [fila, ...resto] = supabase.tablas.correos_pendientes;
    assert.equal(resto.length, 0);
    assert.equal(fila.tipo, "retraso");
    assert.equal(fila.destino, "estudiante");
    assert.equal(fila.reserva_id, 41);
    assert.equal(fila.vence_en, null);
    // Sin datos personales en la consola.
    for (const e of errores) {
      for (const dato of ["Ana", "ana.perez", CLAVE_TAREAS]) {
        assert.ok(!e.includes(dato), e);
      }
    }
  });

  test("CA-38.6: el recordatorio que falla vence al inicio y, pasado el inicio, se borra sin enviarse", async () => {
    const supabase = crearSupabaseFalso({
      avisos: [{ reserva_id: 41, tipo: "recordatorio" }],
    });
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: new Date("2026-12-03T13:52:00Z") };
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });
    await enSilencio(() => tarea(api));
    const [fila] = supabase.tablas.correos_pendientes;
    assert.equal(fila.tipo, "recordatorio");
    assert.equal(fila.vence_en, INICIO_41);
    assert.equal(correo.intentos, 1);

    // El reintento a 1 min (08:53) todavía sirve: se intenta.
    reloj.ahora = new Date("2026-12-03T13:53:00Z");
    await enSilencio(() => api.pedir("GET", "/salud"));
    assert.equal(correo.intentos, 2);
    assert.equal(supabase.tablas.correos_pendientes.length, 1);

    // El de 5 min después cae a las 08:58; el de 30 min, después del inicio.
    reloj.ahora = new Date("2026-12-03T13:58:00Z");
    await enSilencio(() => api.pedir("GET", "/salud"));
    assert.equal(correo.intentos, 3);
    correo.falla = null;
    reloj.ahora = new Date("2026-12-03T14:28:00Z"); // 09:28
    await api.pedir("GET", "/salud");
    assert.equal(correo.intentos, 3, "no debía enviarse");
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
  });

  test("CA-38.5: la tarea también hace avanzar la cola de la Spec 27", async () => {
    const supabase = crearSupabaseFalso();
    // Spec 39: el resumen del mar 1 dic ya salió; aquí solo cuenta la cola.
    supabase.tablas.configuracion_bodega[0].ultimo_resumen = "2026-12-01";
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: AHORA };
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });
    await enSilencio(() => enviarSolicitud(api));
    assert.equal(supabase.tablas.correos_pendientes.length, 1);
    correo.falla = null;
    reloj.ahora = mas(1);
    const r = await tarea(api);
    assert.deepEqual(r.cuerpo, {
      recordatorios: 0,
      retrasos: 0,
      resumen: false,
    });
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
  });
});

describe("crearCorreo", () => {
  test("envía con el transporte, desde el remitente", async () => {
    const llamadas = [];
    const correo = crearCorreo({
      transporte: { sendMail: async (o) => llamadas.push(o) },
      remitente: "Bodega COCOA <bodega@example.com>",
    });
    await correo.enviar({
      para: ["a@usfq.edu.ec", "b@usfq.edu.ec"],
      asunto: "Asunto",
      texto: "Texto",
    });
    assert.deepEqual(llamadas, [
      {
        from: "Bodega COCOA <bodega@example.com>",
        to: "a@usfq.edu.ec, b@usfq.edu.ec",
        subject: "Asunto",
        text: "Texto",
      },
    ]);
  });

  test("Spec 37: los adjuntos pasan a `attachments` de nodemailer", async () => {
    const llamadas = [];
    const correo = crearCorreo({
      transporte: { sendMail: async (o) => llamadas.push(o) },
      remitente: "bodega@example.com",
    });
    const pdf = Buffer.from("%PDF-1.3");
    await correo.enviar({
      para: "seguridad@usfq.edu.ec",
      asunto: "A",
      texto: "T",
      adjuntos: [{ nombre: "reserva-128.pdf", contenido: pdf }],
    });
    assert.deepEqual(llamadas[0].attachments, [
      { filename: "reserva-128.pdf", content: pdf },
    ]);
  });
});

describe("leerConfigCorreo", () => {
  const COMPLETO = {
    SMTP_HOST: "smtp.example.com",
    SMTP_PORT: "587",
    SMTP_USUARIO: "usuario",
    SMTP_CLAVE: "clave-secreta",
    CORREO_REMITENTE: "Bodega COCOA <bodega@example.com>",
    CORREOS_ADMIN: " santiago@usfq.edu.ec , maria@usfq.edu.ec ,",
    CORREO_SEGURIDAD: "seguridad@usfq.edu.ec",
  };

  test("con todas las variables, arma el SMTP con 10 s de conexión y los destinatarios", () => {
    const { faltantes, config } = leerConfigCorreo(COMPLETO);
    assert.deepEqual(faltantes, []);
    assert.equal(config.smtp.host, "smtp.example.com");
    assert.equal(config.smtp.port, 587);
    assert.equal(config.smtp.connectionTimeout, 10000);
    assert.deepEqual(config.correosAdmin, ADMINS);
    assert.equal(config.correoSeguridad, SEGURIDAD);
  });

  test("si falta alguna, la nombra y no hay configuración", () => {
    const { SMTP_CLAVE, CORREO_SEGURIDAD, ...resto } = COMPLETO;
    const { faltantes, config } = leerConfigCorreo(resto);
    assert.deepEqual(faltantes, ["SMTP_CLAVE", "CORREO_SEGURIDAD"]);
    assert.equal(config, null);
  });
});

// ---------------------------------------------------------------- Spec 39
// El resumen diario sale con la misma tarea de la Spec 38 (CA-39.1 a CA-39.6).
describe("Spec 39: resumen diario al admin", () => {
  const JUE_0732 = new Date("2026-12-03T12:32:00Z"); // jue 3 dic, 07:32 en Ecuador
  const resumenes = (correo) =>
    correo.enviados.filter((m) => m.asunto.startsWith("Resumen de la bodega"));

  // Nada enviado todavía hoy, la Sony PXW-Z90V #3 y el Estudio Podcast en
  // mantenimiento, y la reserva 41 (pendiente) de siempre.
  function supabaseResumen() {
    const s = crearSupabaseFalso();
    Object.assign(s.tablas.configuracion_bodega[0], {
      ultimo_resumen: null,
      dias: [1, 2, 3, 4, 5],
    });
    s.tablas.products.push({ id: 26, name: "Sony PXW-Z90V" });
    s.tablas.assets.push({
      id: 300,
      product_id: 26,
      unit_number: 3,
      space_id: null,
      status: "mantenimiento",
    });
    s.tablas.spaces[0].status = "mantenimiento";
    return s;
  }

  test("CA-39.1: a las 07:25 no; a las 07:32 sale uno solo a los dos admins, aunque lleguen dos llamadas; a las 07:37 no", async () => {
    const supabase = supabaseResumen();
    const correo = crearCorreoFalso();
    const reloj = { ahora: new Date("2026-12-03T12:25:00Z") };
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });

    let r = await tarea(api);
    assert.deepEqual(r.cuerpo, {
      recordatorios: 0,
      retrasos: 0,
      resumen: false,
    });
    assert.deepEqual(supabase.llamadasResumen, [], "no debía tomar el resumen");

    reloj.ahora = JUE_0732;
    const dos = await Promise.all([tarea(api), tarea(api)]);
    assert.deepEqual(dos.map((x) => x.cuerpo.resumen).sort(), [false, true]);
    assert.deepEqual(supabase.llamadasResumen, ["2026-12-03", "2026-12-03"]);

    reloj.ahora = new Date("2026-12-03T12:37:00Z");
    r = await tarea(api);
    assert.equal(r.cuerpo.resumen, false);

    const [unico, ...resto] = resumenes(correo);
    assert.equal(resto.length, 0);
    assert.deepEqual(unico.para, ADMINS);
    assert.equal(unico.destino, "admins");
    assert.equal(unico.asunto, "Resumen de la bodega · jue 3 dic");
  });

  test("CA-39.2: las líneas salen de la bandeja, y el estudiante y seguridad no lo reciben", async () => {
    const supabase = supabaseResumen();
    const correo = crearCorreoFalso();
    const api = await levantar({
      supabase,
      correo,
      reloj: { ahora: JUE_0732 },
      claveTareas: CLAVE_TAREAS,
    });
    await tarea(api);
    const [m] = resumenes(correo);
    assert.equal(
      m.texto,
      [
        "Por aprobar (1)",
        "- Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00 · Oculus quest #2 y 2 ítems más",
        "",
        "En mantenimiento (2)",
        "- Sony PXW-Z90V #3",
        "- Estudio Podcast",
        "Siguen en mantenimiento hasta que los marques como disponibles.",
        "",
        `Revisa las solicitudes en el panel: ${URL_CLIENTE}/admin/solicitudes`,
      ].join("\n"),
    );
    const destinatarios = correo.enviados.flatMap((x) => [x.para].flat());
    assert.ok(!destinatarios.includes(SEGURIDAD));
    assert.ok(!destinatarios.includes("ana.perez@estud.usfq.edu.ec"));
  });

  test("CA-39.3: el mantenimiento sale dos días seguidos y deja de salir cuando vuelve a disponible", async () => {
    const supabase = supabaseResumen();
    const correo = crearCorreoFalso();
    const reloj = { ahora: JUE_0732 };
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });

    await tarea(api);
    reloj.ahora = new Date("2026-12-04T12:32:00Z"); // vie 4 dic
    await tarea(api);
    supabase.tablas.assets[0].status = "disponible";
    supabase.tablas.spaces[0].status = "disponible";
    reloj.ahora = new Date("2026-12-07T12:32:00Z"); // lun 7 dic
    await tarea(api);

    const [jue, vie, lun] = resumenes(correo);
    for (const m of [jue, vie]) {
      assert.ok(
        m.texto.includes(
          "En mantenimiento (2)\n- Sony PXW-Z90V #3\n- Estudio Podcast",
        ),
        m.texto,
      );
    }
    assert.equal(vie.asunto, "Resumen de la bodega · vie 4 dic");
    assert.ok(!lun.texto.includes("En mantenimiento"), lun.texto);
  });

  test("CA-39.5: el sábado no sale; el lunes trae la pendiente y la atrasada del fin de semana", async () => {
    const supabase = supabaseResumen();
    supabase.tablas.assets.length = 0;
    supabase.tablas.spaces[0].status = "disponible";
    supabase.tablas.reservas.push({
      id: 42,
      estudiante_id: "id-ana",
      estado: "retirada",
      inicio: ec("2026-12-04T09:00"),
      fin: ec("2026-12-04T17:00"),
      nota: null,
    });
    supabase.tablas.reserva_items.push({
      id: 104,
      reserva_id: 42,
      tipo: "unidad",
      asset_id: 182,
      cantidad: 1,
    });
    const correo = crearCorreoFalso();
    const reloj = { ahora: new Date("2026-12-05T12:32:00Z") }; // sáb 5 dic, 07:32
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });

    const r = await tarea(api);
    assert.equal(r.cuerpo.resumen, false);
    assert.deepEqual(supabase.llamadasResumen, []);

    reloj.ahora = new Date("2026-12-07T12:32:00Z"); // lun 7 dic, 07:32
    await tarea(api);
    const [lun, ...resto] = resumenes(correo);
    assert.equal(resto.length, 0);
    assert.equal(
      lun.texto,
      [
        "Por aprobar (1)",
        "- Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00 · Oculus quest #2 y 2 ítems más",
        "",
        "Atrasadas (1)",
        "- Ana Pérez · venció el vie 4 dic · 17:00 · Oculus quest #2",
        "",
        `Revisa las solicitudes en el panel: ${URL_CLIENTE}/admin/solicitudes`,
      ].join("\n"),
    );
  });

  test("CA-39.6: con el correo caído queda en la cola hasta las 17:20 y después se borra sin enviarse", async () => {
    const supabase = supabaseResumen();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: JUE_0732 };
    const api = await levantar({
      supabase,
      correo,
      reloj,
      claveTareas: CLAVE_TAREAS,
    });

    const errores = await enSilencio(() => tarea(api));
    const [fila, ...resto] = supabase.tablas.correos_pendientes;
    assert.equal(resto.length, 0);
    assert.equal(fila.tipo, "resumen");
    assert.equal(fila.destino, "admins");
    assert.deepEqual(fila.para, ADMINS);
    assert.equal(fila.reserva_id, null);
    assert.equal(fila.vence_en, "2026-12-03T22:20:00.000Z"); // 17:20 en Ecuador
    for (const e of errores) {
      for (const dato of ["santiago", "maria", "Ana", CLAVE_TAREAS]) {
        assert.ok(!e.includes(dato), e);
      }
    }

    const intentos = correo.intentos;
    correo.falla = null;
    reloj.ahora = new Date("2026-12-03T22:21:00Z"); // 17:21
    await api.pedir("GET", "/salud");
    assert.equal(correo.intentos, intentos, "no debía enviarse");
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
  });
});

// Revisión adversarial de la Spec 39: si el resumen falla, los avisos de la
// Spec 38 ya marcados salen igual.
describe("Spec 39: un resumen que falla no frena los avisos", () => {
  test("con tomar_resumen en error: 200, resumen false y el recordatorio sale", async () => {
    const supabase = crearSupabaseFalso({
      avisos: [{ reserva_id: 41, tipo: "recordatorio" }],
      fallaResumen: true,
    });
    supabase.tablas.configuracion_bodega[0].ultimo_resumen = null;
    const correo = crearCorreoFalso();
    const api = await levantar({
      supabase,
      correo,
      reloj: { ahora: new Date("2026-12-03T13:52:00Z") }, // jue 3 dic, 08:52
      claveTareas: CLAVE_TAREAS,
    });
    let r;
    const errores = await enSilencio(async () => {
      r = await tarea(api);
    });
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      recordatorios: 1,
      retrasos: 0,
      resumen: false,
    });
    assert.deepEqual(supabase.llamadasResumen, ["2026-12-03"]);
    assert.deepEqual(
      correo.enviados.map((m) => m.asunto),
      ["Tu reserva empieza a las 09:00"],
    );
    assert.ok(
      errores.some((e) => e.includes("resumen") && e.includes("PGRST202")),
      errores.join("\n"),
    );
  });
});
describe("Spec 37: el PDF y el Excel para seguridad", () => {
  const nombres = (m) => m.adjuntos?.map((a) => a.nombre);
  const aprobar = (api) =>
    api.pedir("POST", "/admin/reservas/41/aprobar", { token: "token-admin" });

  test("CA-37.1: al aprobar, seguridad y los admins reciben reserva-41.pdf y .xlsx; Ana, sin adjuntos", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    assert.equal((await aprobar(api)).status, 200);
    const por = (destino) => correo.enviados.find((m) => m.destino === destino);
    assert.equal(por("estudiante").adjuntos, undefined);
    for (const destino of ["admins", "seguridad"]) {
      assert.deepEqual(nombres(por(destino)), [
        "reserva-41.pdf",
        "reserva-41.xlsx",
      ]);
      const [pdf, xlsx] = por(destino).adjuntos.map((a) => a.contenido);
      assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
      assert.equal(xlsx.subarray(0, 2).toString(), "PK");
    }
  });

  test("CA-37.6: si crearPdf falla, aprueba igual y los dos correos con adjuntos quedan en la cola, sin datos personales", async (t) => {
    const adjuntos = require("../src/correos/adjuntos");
    t.mock.method(adjuntos, "crearPdf", async () => {
      throw new Error("pdfkit roto: Ana Pérez");
    });
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase, correo });
    let r;
    const errores = await enSilencio(async () => {
      r = await aprobar(api);
    });
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.estado, "aprobada");
    assert.equal(supabase.tablas.reservas[0].estado, "aprobada");
    // El del estudiante salió; los otros dos, a la cola (DD-24).
    assert.deepEqual(
      correo.enviados.map((m) => m.destino),
      ["estudiante"],
    );
    assert.deepEqual(
      supabase.tablas.correos_pendientes.map((f) => [f.tipo, f.destino]),
      [
        ["aprobación", "admins"],
        ["aprobación", "seguridad"],
      ],
    );
    assert.ok(errores.length > 0);
    for (const e of errores) {
      for (const dato of ["Ana", "ana.perez", "pdfkit"]) {
        assert.ok(!e.includes(dato), e);
      }
    }
  });

  test("CA-37.6: con el transporte caído, aprueba igual; al reintentar, el correo a seguridad vuelve a llevar los adjuntos", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: AHORA };
    const api = await levantar({ supabase, correo, reloj });
    let r;
    await enSilencio(async () => {
      r = await aprobar(api);
    });
    assert.equal(r.status, 200);
    assert.equal(supabase.tablas.correos_pendientes.length, 3);
    // La cola no guarda los adjuntos.
    for (const f of supabase.tablas.correos_pendientes) {
      assert.equal(f.adjuntos, undefined);
    }

    correo.falla = null;
    reloj.ahora = mas(1);
    await api.pedir("GET", "/salud");
    assert.equal(supabase.tablas.correos_pendientes.length, 0);
    const aSeguridad = correo.enviados.find((m) => m.para[0] === SEGURIDAD);
    assert.deepEqual(nombres(aSeguridad), [
      "reserva-41.pdf",
      "reserva-41.xlsx",
    ]);
    const alEstudiante = correo.enviados.find(
      (m) => m.para[0] === "ana.perez@estud.usfq.edu.ec",
    );
    assert.equal(alEstudiante.adjuntos, undefined);
  });

  test("CA-37.6: si la reserva ya no está aprobada, el reintento no manda un PDF viejo", async () => {
    const supabase = crearSupabaseFalso();
    const correo = crearCorreoFalso({ falla: "rechaza" });
    const reloj = { ahora: AHORA };
    const api = await levantar({ supabase, correo, reloj });
    await enSilencio(() => aprobar(api));
    supabase.tablas.reservas[0].estado = "cancelada";

    correo.falla = null;
    reloj.ahora = mas(1);
    await enSilencio(() => api.pedir("GET", "/salud"));
    // Solo sale el del estudiante; los otros suman un intento.
    assert.deepEqual(
      correo.enviados.map((m) => m.para[0]),
      ["ana.perez@estud.usfq.edu.ec"],
    );
    assert.deepEqual(
      supabase.tablas.correos_pendientes.map((f) => [
        f.destino,
        f.intentos,
        f.ultimo_error,
      ]),
      [
        ["admins", 2, "RESERVA_NO_APROBADA"],
        ["seguridad", 2, "RESERVA_NO_APROBADA"],
      ],
    );
  });

  test("CA-37.5: Ana cancela una aprobada: seguridad y los admins reciben «Reserva cancelada», sin adjuntos", async () => {
    const supabase = crearSupabaseFalso();
    supabase.tablas.reservas[0].estado = "aprobada";
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase, correo });
    const r = await api.pedir("POST", "/reservas/41/cancelar", {
      token: "token-ana",
    });
    assert.equal(r.status, 200);
    assert.deepEqual(
      correo.enviados.map((m) => [m.para, m.destino, m.adjuntos]),
      [
        [ADMINS, "admins", undefined],
        [SEGURIDAD, "seguridad", undefined],
      ],
    );
    const [m] = correo.enviados;
    assert.equal(
      m.asunto,
      "Reserva cancelada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00",
    );
    // CA-37.7: fechas en hora de Ecuador, con los ítems.
    for (const parte of [
      "Estudiante: Ana Pérez",
      "ana.perez@estud.usfq.edu.ec",
      "Fechas: jue 3 dic · 09:00 – vie 4 dic · 17:00",
      "- Oculus quest #2",
    ]) {
      assert.ok(m.texto.includes(parte), `falta «${parte}»`);
    }
  });

  test("CA-37.5: cancelar una pendiente no avisa a nadie", async () => {
    const correo = crearCorreoFalso();
    const api = await levantar({ supabase: crearSupabaseFalso(), correo });
    const r = await api.pedir("POST", "/reservas/41/cancelar", {
      token: "token-ana",
    });
    assert.equal(r.status, 200);
    assert.equal(correo.enviados.length, 0);
  });
});
