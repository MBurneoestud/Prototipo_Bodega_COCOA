const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// «Mis reservas» y cancelar (Spec 12, CA-12.1 a CA-12.4).
//   GET  /api/reservas
//   POST /api/reservas/:id/cancelar

const MSG = {
  admin: "Solo los estudiantes tienen reservas.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  noExiste: "No encontramos esa reserva.",
  estado: "Esta reserva ya no se puede cancelar.",
  limite:
    "Ya no puedes cancelar esta reserva desde el sistema. Habla con la bodega.",
};

const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const AHORA = new Date(ec("2026-12-01T10:00")); // mar 1 dic, 10:00 en Ecuador

const USUARIOS = {
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
  "token-bruno": { id: "id-bruno", email: "bruno.andrade@estud.usfq.edu.ec" },
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [
      { id: "id-ana", bloqueado_hasta: null, dado_de_baja_en: null },
      { id: "id-bruno", bloqueado_hasta: null, dado_de_baja_en: null },
    ],
    products: [
      { id: 18, name: "Oculus quest" },
      { id: 5, name: "Avenger Steel Baby Stand" },
      { id: 30, name: "Sony FS5" },
    ],
    v_unidades_estudiante: [
      { id: 182, product_id: 18, unit_number: 2 },
      { id: 302, product_id: 30, unit_number: 2 },
    ],
    kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
    spaces: [{ id: 2, name: "Estudio Podcast" }],
    // Desordenadas a propósito.
    reservas: [
      {
        id: 30,
        estudiante_id: "id-ana",
        estado: "rechazada",
        inicio: ec("2026-11-23T10:00"),
        fin: ec("2026-11-23T12:00"),
        nota: null,
      },
      {
        id: 41,
        estudiante_id: "id-ana",
        estado: "pendiente",
        inicio: ec("2026-12-03T09:00"),
        fin: ec("2026-12-04T17:00"),
        nota: "Para el corto de Cine II",
      },
      {
        id: 35,
        estudiante_id: "id-ana",
        estado: "devuelta",
        inicio: ec("2026-11-26T09:00"),
        fin: ec("2026-11-26T13:00"),
        nota: null,
      },
      {
        id: 50,
        estudiante_id: "id-bruno",
        estado: "aprobada",
        inicio: ec("2026-12-02T09:00"),
        fin: ec("2026-12-02T12:00"),
        nota: null,
      },
    ],
    reserva_items: [
      { id: 101, reserva_id: 41, tipo: "unidad", asset_id: 182, cantidad: 1 },
      { id: 102, reserva_id: 41, tipo: "kit", kit_id: 4, cantidad: 1 },
      { id: 103, reserva_id: 41, tipo: "espacio", space_id: 2, cantidad: 1 },
      { id: 90, reserva_id: 30, tipo: "cantidad", product_id: 5, cantidad: 3 },
      { id: 95, reserva_id: 35, tipo: "unidad", asset_id: 302, cantidad: 1 },
      { id: 120, reserva_id: 50, tipo: "unidad", asset_id: 302, cantidad: 1 },
    ],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select().eq().in().order()
// .maybeSingle()) y `cambiar_estado_reserva` (aplica la transición de RN-16 o
// devuelve el resultado configurado).
function crearSupabaseFalso({ cambio = null, falla = null } = {}) {
  const tablas = tablasBase();
  const llamadas = { rpc: [], tablas: [] };

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    const registro = { nombre, filtros: [] };
    const ejecutar = (unica) => {
      llamadas.tablas.push(registro);
      if (falla === nombre)
        return { data: null, error: { message: `${nombre} falló` } };
      const filas = tablas[nombre]
        .filter((f) => filtros.every((cumple) => cumple(f)))
        .map((f) => ({ ...f }));
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select: () => c,
      eq(col, valor) {
        registro.filtros.push([col, valor]);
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

  const DESTINOS = {
    pendiente: ["aprobada", "rechazada", "cancelada"],
    aprobada: ["retirada", "no retirada", "cancelada"],
    retirada: ["devuelta"],
  };

  async function rpc(nombre, args) {
    llamadas.rpc.push({ nombre, args });
    assert.equal(nombre, "cambiar_estado_reserva");
    if (cambio) return { data: cambio, error: null };
    const fila = tablas.reservas.find((r) => r.id === args.p_reserva_id);
    if (!fila) return { data: { ok: false, motivo: "no_existe" }, error: null };
    if (!(DESTINOS[fila.estado] ?? []).includes(args.p_nuevo)) {
      return {
        data: { ok: false, motivo: "transicion", estado: fila.estado },
        error: null,
      };
    }
    fila.estado = args.p_nuevo;
    return { data: { ok: true, estado: args.p_nuevo }, error: null };
  }

  return {
    llamadas,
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
    rpc,
  };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function pedir(
  supabase,
  metodo,
  ruta,
  { token = "token-ana", ahora = AHORA, idioma } = {},
) {
  const app = crearApp({ supabase, reloj: () => ahora });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (idioma) headers["X-Idioma"] = idioma;
  const r = await fetch(
    `http://127.0.0.1:${servidor.address().port}/api${ruta}`,
    { method: metodo, headers },
  );
  return { status: r.status, cuerpo: await r.json() };
}

const cancelar = (supabase, id, opciones) =>
  pedir(supabase, "POST", `/reservas/${id}/cancelar`, opciones);

const cambios = (supabase) =>
  supabase.llamadas.rpc.filter((l) => l.nombre === "cambiar_estado_reserva");

describe("GET /api/reservas", () => {
  test("CA-12.4: la futura primero y después las pasadas, de la más reciente a la más antigua", async () => {
    const supabase = crearSupabaseFalso();
    const r = await pedir(supabase, "GET", "/reservas");
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [41, 35, 30],
    );
    assert.deepEqual(r.cuerpo.reservas[0], {
      id: 41,
      estado: "pendiente",
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-04T22:00:00.000Z",
      nota: "Para el corto de Cine II",
      items: [
        { tipo: "unidad", etiqueta: "Oculus quest #2", cantidad: 1 },
        { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
        { tipo: "espacio", etiqueta: "Estudio Podcast", cantidad: 1 },
      ],
      cancelable: true,
      cancelarHasta: "2026-12-03T13:00:00.000Z",
    });
    assert.deepEqual(r.cuerpo.reservas[2].items, [
      {
        tipo: "cantidad",
        etiqueta: "3 × Avenger Steel Baby Stand",
        cantidad: 3,
      },
    ]);
    for (const pasada of r.cuerpo.reservas.slice(1)) {
      assert.equal(pasada.cancelable, false);
      assert.equal(typeof pasada.cancelarHasta, "string");
    }
  });

  test("CA-12.3: solo trae las propias", async () => {
    const supabase = crearSupabaseFalso();
    const r = await pedir(supabase, "GET", "/reservas", {
      token: "token-bruno",
    });
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [50],
    );
    // La consulta filtra por el estudiante de la sesión.
    const consulta = supabase.llamadas.tablas.find(
      (t) => t.nombre === "reservas",
    );
    assert.deepEqual(consulta.filtros, [["estudiante_id", "id-bruno"]]);
  });

  test("una pendiente que ya pasó su límite no es cancelable", async () => {
    const supabase = crearSupabaseFalso();
    const r = await pedir(supabase, "GET", "/reservas", {
      ahora: new Date(ec("2026-12-03T08:01")),
    });
    assert.equal(r.cuerpo.reservas[0].id, 41);
    assert.equal(r.cuerpo.reservas[0].cancelable, false);
  });

  test("CA-23.6: una estación se etiqueta con el nombre de su espacio", async () => {
    const supabase = crearSupabaseFalso();
    supabase.tablas.products.push({
      id: 90,
      name: "Estación · Laboratorio MS-204",
    });
    supabase.tablas.v_unidades_estudiante.push({
      id: 902,
      product_id: 90,
      unit_number: 2,
      space_id: 4,
    });
    supabase.tablas.spaces.push({ id: 4, name: "Laboratorio MS-204" });
    supabase.tablas.reserva_items.push({
      id: 104,
      reserva_id: 41,
      tipo: "unidad",
      asset_id: 902,
      cantidad: 1,
    });
    const r = await pedir(supabase, "GET", "/reservas");
    assert.deepEqual(
      r.cuerpo.reservas[0].items.map((i) => i.etiqueta),
      [
        "Oculus quest #2",
        "KIT Sony PXW-Z90V #1",
        "Estudio Podcast",
        "Laboratorio MS-204 · estación 2",
      ],
    );
  });

  test("sin reservas responde una lista vacía", async () => {
    const supabase = crearSupabaseFalso();
    supabase.tablas.reservas.length = 0;
    const r = await pedir(supabase, "GET", "/reservas");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, { reservas: [] });
  });

  test("un admin recibe 403", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/reservas", {
      token: "token-admin",
    });
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.error, MSG.admin);
  });

  test("sin sesión responde 401", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/reservas", {
      token: null,
    });
    assert.equal(r.status, 401);
    assert.equal(r.cuerpo.error, MSG.sesion);
  });

  test("si falla la base de datos responde 500 con el mensaje general", async () => {
    const r = await pedir(
      crearSupabaseFalso({ falla: "reservas" }),
      "GET",
      "/reservas",
    );
    assert.equal(r.status, 500);
  });
});

describe("POST /api/reservas/:id/cancelar", () => {
  // Una aprobada de Ana que empieza el jue 3 dic a las 09:00.
  function conAprobada() {
    const supabase = crearSupabaseFalso();
    supabase.tablas.reservas.find((r) => r.id === 41).estado = "aprobada";
    return supabase;
  }

  for (const hora of ["07:59", "08:00"]) {
    test(`CA-12.1: a las ${hora} responde 200 y llama a cambiar_estado_reserva con cancelada`, async () => {
      const supabase = conAprobada();
      const r = await cancelar(supabase, 41, {
        ahora: new Date(ec(`2026-12-03T${hora}`)),
      });
      assert.equal(r.status, 200);
      assert.deepEqual(cambios(supabase), [
        {
          nombre: "cambiar_estado_reserva",
          args: { p_reserva_id: 41, p_nuevo: "cancelada", p_por: "id-ana" },
        },
      ]);
      assert.equal(r.cuerpo.reserva.id, 41);
      assert.equal(r.cuerpo.reserva.estado, "cancelada");
      assert.equal(r.cuerpo.reserva.cancelable, false);
      assert.equal(r.cuerpo.reserva.items.length, 3);
    });
  }

  test("CA-12.1: a las 08:01 responde 409 con el mensaje de S10", async () => {
    const supabase = conAprobada();
    const r = await cancelar(supabase, 41, {
      ahora: new Date(ec("2026-12-03T08:01")),
    });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.limite);
    assert.equal(cambios(supabase).length, 0);
  });

  test("una pendiente con tiempo también se cancela", async () => {
    const supabase = crearSupabaseFalso();
    const r = await cancelar(supabase, 41);
    assert.equal(r.status, 200);
    assert.equal(
      supabase.tablas.reservas.find((x) => x.id === 41).estado,
      "cancelada",
    );
  });

  for (const estado of [
    "retirada",
    "devuelta",
    "rechazada",
    "no retirada",
    "cancelada",
  ]) {
    test(`CA-12.2: una ${estado} responde 409 «ya no se puede cancelar»`, async () => {
      const supabase = crearSupabaseFalso();
      supabase.tablas.reservas.find((r) => r.id === 41).estado = estado;
      const r = await cancelar(supabase, 41);
      assert.equal(r.status, 409);
      assert.equal(r.cuerpo.error, MSG.estado);
      assert.equal(cambios(supabase).length, 0);
    });
  }

  test("CA-12.2: si la base de datos responde transición (cambió entre medio), 409", async () => {
    const supabase = crearSupabaseFalso({
      cambio: { ok: false, motivo: "transicion", estado: "aprobada" },
    });
    const r = await cancelar(supabase, 41);
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.estado);
  });

  test("CA-12.3: la reserva de otro estudiante responde 404", async () => {
    const supabase = crearSupabaseFalso();
    const r = await cancelar(supabase, 50);
    assert.equal(r.status, 404);
    assert.equal(r.cuerpo.error, MSG.noExiste);
    assert.equal(cambios(supabase).length, 0);
    assert.equal(
      supabase.tablas.reservas.find((x) => x.id === 50).estado,
      "aprobada",
    );
  });

  for (const id of ["999", "abc", "4.5", "0", "-3"]) {
    test(`un id «${id}» responde 404`, async () => {
      const supabase = crearSupabaseFalso();
      const r = await cancelar(supabase, id);
      assert.equal(r.status, 404);
      assert.equal(r.cuerpo.error, MSG.noExiste);
      assert.equal(cambios(supabase).length, 0);
    });
  }

  test("si la base de datos responde no_existe, 404", async () => {
    const supabase = crearSupabaseFalso({
      cambio: { ok: false, motivo: "no_existe" },
    });
    const r = await cancelar(supabase, 41);
    assert.equal(r.status, 404);
  });

  test("un admin recibe 403", async () => {
    const supabase = crearSupabaseFalso();
    const r = await cancelar(supabase, 41, { token: "token-admin" });
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.error, MSG.admin);
    assert.equal(cambios(supabase).length, 0);
  });
});

describe("Spec 29: la reserva que el admin creó para Ana (CA-29.7)", () => {
  // Aprobada, creada por el admin, el jue 3 dic de 14:00 a 16:00.
  const conLaDelAdmin = () => {
    const supabase = crearSupabaseFalso();
    supabase.tablas.reservas.push({
      id: 500,
      estudiante_id: "id-ana",
      creada_por: "id-admin",
      estado: "aprobada",
      inicio: ec("2026-12-03T14:00"),
      fin: ec("2026-12-03T16:00"),
      nota: null,
    });
    supabase.tablas.reserva_items.push({
      id: 5000,
      reserva_id: 500,
      tipo: "unidad",
      asset_id: 302,
      cantidad: 1,
    });
    return supabase;
  };

  test("Ana la ve como cualquier aprobada, sin ninguna marca", async () => {
    const r = await pedir(conLaDelAdmin(), "GET", "/reservas");
    const suya = r.cuerpo.reservas.find((x) => x.id === 500);
    assert.deepEqual(suya, {
      id: 500,
      estado: "aprobada",
      inicio: "2026-12-03T19:00:00.000Z",
      fin: "2026-12-03T21:00:00.000Z",
      nota: null,
      items: [{ tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 }],
      cancelable: true,
      cancelarHasta: "2026-12-03T18:00:00.000Z",
    });
  });

  test("la puede cancelar hasta 1 h antes (RN-22), y después ya no", async () => {
    const antes = await cancelar(conLaDelAdmin(), 500, {
      ahora: new Date(ec("2026-12-03T13:00")),
    });
    assert.equal(antes.status, 200);
    assert.equal(antes.cuerpo.reserva.estado, "cancelada");
    const tarde = await cancelar(conLaDelAdmin(), 500, {
      ahora: new Date(ec("2026-12-03T13:01")),
    });
    assert.equal(tarde.status, 409);
    assert.equal(tarde.cuerpo.error, MSG.limite);
  });
});

describe("Spec 42 · Mis reservas en inglés (CA-42.11, CA-42.13)", () => {
  // La Oculus con name_en; el Estudio Podcast con una estación (completo).
  function conTraducciones() {
    const supabase = crearSupabaseFalso();
    supabase.tablas.products[0].name_en = "Oculus Quest headset";
    supabase.tablas.v_unidades_estudiante.push({
      id: 900,
      product_id: 31,
      unit_number: 1,
      space_id: 2,
    });
    return supabase;
  }

  test("en inglés: la unidad con su nombre en inglés, el kit con el suyo y el espacio con su nombre y «(completo)»", async () => {
    const r = await pedir(conTraducciones(), "GET", "/reservas", {
      idioma: "en",
    });
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.reservas[0].items.map((i) => i.etiqueta),
      [
        "Oculus Quest headset #2",
        "KIT Sony PXW-Z90V #1",
        "Estudio Podcast (completo)",
      ],
    );
  });

  test("en español, todo sale como hoy", async () => {
    const r = await pedir(conTraducciones(), "GET", "/reservas");
    assert.deepEqual(
      r.cuerpo.reservas[0].items.map((i) => i.etiqueta),
      ["Oculus quest #2", "KIT Sony PXW-Z90V #1", "Estudio Podcast (completo)"],
    );
  });

  test("cancelar una que ya no se puede cancelar responde en inglés", async () => {
    const tarde = await cancelar(crearSupabaseFalso(), 41, {
      ahora: new Date(ec("2026-12-03T08:01")),
      idioma: "en",
    });
    assert.equal(tarde.status, 409);
    assert.equal(
      tarde.cuerpo.error,
      "You can no longer cancel this booking from the system. Talk to the equipment room.",
    );
    const rechazada = await cancelar(crearSupabaseFalso(), 30, {
      idioma: "en",
    });
    assert.equal(rechazada.status, 409);
    assert.equal(
      rechazada.cuerpo.error,
      "This booking can no longer be cancelled.",
    );
  });

  test("etiquetasDeItems sin la opción da las mismas etiquetas que hoy", () => {
    const { etiquetasDeItems } = require("../src/dominio/bandeja");
    const nombres = {
      productos: [{ id: 18, name: "Oculus quest", name_en: "Oculus headset" }],
      unidades: [{ id: 182, product_id: 18, unit_number: 2 }],
      kits: [],
      espacios: [{ id: 2, name: "Estudio Podcast", name_en: "Podcast Studio" }],
    };
    const items = [
      { tipo: "unidad", asset_id: 182 },
      { tipo: "espacio", space_id: 2 },
    ];
    assert.deepEqual(etiquetasDeItems(items, nombres), [
      "Oculus quest #2",
      "Estudio Podcast",
    ]);
    assert.deepEqual(etiquetasDeItems(items, nombres, { idioma: "en" }), [
      "Oculus headset #2",
      "Podcast Studio",
    ]);
  });
});
