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
    configuracion_bodega: [{ id: 1, fin_semestre: "2026-12-18" }],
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
  };
}

// Doble de Supabase: Auth, tablas en memoria y las RPC que usan
// POST /api/reservas y la bandeja del admin.
function crearSupabaseFalso({ cambio = null } = {}) {
  const tablas = tablasBase();
  let siguienteId = 50;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    const ejecutar = (unica) => {
      const filas = tablas[nombre]
        .filter((f) => filtros.every((cumple) => cumple(f)))
        .map((f) => ({ ...f }));
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select: () => c,
      eq(col, valor) {
        filtros.push((f) => f[col] === valor);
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
    if (fila.estado !== "pendiente") {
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
    from,
    rpc,
  };
}

// Doble de correo: registra lo enviado; `falla` hace que `enviar` lance
// ("lanza") o devuelva una promesa rechazada ("rechaza").
function crearCorreoFalso({ falla = null } = {}) {
  const enviados = [];
  return {
    enviados,
    enviar(mensaje) {
      if (falla === "lanza") throw new Error("SMTP caído");
      enviados.push(mensaje);
      if (falla === "rechaza") return Promise.reject(new Error("SMTP caído"));
      return Promise.resolve();
    },
  };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar({ supabase, correo }) {
  const app = crearApp({
    supabase,
    correo,
    correosAdmin: ADMINS,
    correoSeguridad: SEGURIDAD,
    reloj: () => AHORA,
    urlCliente: URL_CLIENTE,
  });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  return {
    async pedir(metodo, ruta, { token, cuerpo } = {}) {
      const headers = { authorization: `Bearer ${token}` };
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
