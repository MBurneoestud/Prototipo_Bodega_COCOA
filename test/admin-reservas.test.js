const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Bandeja del admin: /api/admin/reservas (Spec 10, CA-10.1 a CA-10.7; Spec 13,
// CA-13.1 a CA-13.4).

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  estado: "Ese estado no está en la bandeja.",
  noExiste: "No encontramos esa reserva.",
  yaNoPendiente: "Esta solicitud ya no está pendiente.",
  choque:
    "No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
  retirada: "Esta reserva no se puede marcar como retirada.",
  devuelta: "Esta reserva no se puede marcar como devuelta.",
  noRetirada: "Esta reserva no se puede marcar como no retirada.",
  anaCanceloRetirada:
    "Ana canceló esta reserva. Ya no se puede marcar como retirada.",
  anaCanceloNoRetirada:
    "Ana canceló esta reserva. Ya no se puede marcar como no retirada.",
};

// RN-16: las transiciones que permite cambiar_estado_reserva (Spec 07).
const TRANSICIONES = {
  pendiente: ["aprobada", "rechazada", "cancelada"],
  aprobada: ["retirada", "no retirada", "cancelada"],
  retirada: ["devuelta"],
};

const AHORA = new Date("2026-12-01T15:00:00Z"); // mar 1 dic, 10:00 en Ecuador
const ec = (fechaHora) => `${fechaHora}:00-05:00`;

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
      {
        id: "id-bruno",
        nombre: "Bruno Andrade",
        correo: "bruno.andrade@estud.usfq.edu.ec",
        semestre: 4,
      },
      {
        id: "id-carla",
        nombre: "Carla Mena",
        correo: "carla.mena@estud.usfq.edu.ec",
        semestre: 7,
      },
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
    // Desordenadas a propósito: la API las pide por inicio.
    reservas: [
      {
        id: 43,
        estudiante_id: "id-bruno",
        estado: "pendiente",
        inicio: ec("2026-12-07T10:00"),
        fin: ec("2026-12-07T12:30"),
        nota: null,
      },
      {
        id: 41,
        estudiante_id: "id-bruno",
        estado: "pendiente",
        inicio: ec("2026-12-03T09:00"),
        fin: ec("2026-12-03T13:00"),
        nota: "Para el corto de Cine II",
      },
      {
        id: 7,
        estudiante_id: "id-ana",
        estado: "aprobada",
        inicio: ec("2026-12-03T13:00"),
        fin: ec("2026-12-03T15:00"),
        nota: null,
      },
      {
        id: 42,
        estudiante_id: "id-carla",
        estado: "pendiente",
        inicio: ec("2026-12-03T14:00"),
        fin: ec("2026-12-04T17:00"),
        nota: null,
      },
    ],
    reserva_items: [
      { id: 101, reserva_id: 41, tipo: "unidad", asset_id: 182, cantidad: 1 },
      { id: 102, reserva_id: 41, tipo: "cantidad", product_id: 5, cantidad: 3 },
      { id: 103, reserva_id: 42, tipo: "kit", kit_id: 4, cantidad: 1 },
      { id: 104, reserva_id: 42, tipo: "espacio", space_id: 2, cantidad: 1 },
      { id: 105, reserva_id: 43, tipo: "unidad", asset_id: 302, cantidad: 1 },
      { id: 70, reserva_id: 7, tipo: "unidad", asset_id: 182, cantidad: 1 },
    ],
    reserva_eventos: [],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select().eq().in().gt().order()
// .maybeSingle()) y las RPC `conflictos_reserva` (las filas configuradas por
// reserva) y `cambiar_estado_reserva` (aplica la transición si RN-16 la
// permite o devuelve el resultado configurado).
function crearSupabaseFalso({
  conflictos = {},
  cambio = null,
  falla = null,
  tablas = tablasBase(),
} = {}) {
  const llamadas = { rpc: [], tablas: [] };

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let orden = null;
    let columnas = null;
    const ejecutar = (unica) => {
      llamadas.tablas.push({ nombre, columnas, filtros: [...filtros], orden });
      if (falla === nombre)
        return { data: null, error: { message: `${nombre} falló` } };
      let filas = tablas[nombre]
        .filter((f) => filtros.every((cumple) => cumple(f)))
        .map((f) => ({ ...f }));
      if (orden) {
        filas.sort(
          (a, b) =>
            (Date.parse(a[orden]) || a[orden]) -
            (Date.parse(b[orden]) || b[orden]),
        );
      }
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select(cols) {
        columnas = cols;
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
      gt(col, valor) {
        filtros.push((f) => Date.parse(f[col]) > Date.parse(valor));
        return c;
      },
      order(col) {
        orden = col;
        return c;
      },
      maybeSingle: async () => ejecutar(true),
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar(false)).then(resolver, rechazar);
      },
    };
    return c;
  }

  async function rpc(nombre, args) {
    llamadas.rpc.push({ nombre, args });
    if (falla === nombre)
      return { data: null, error: { message: `${nombre} falló` } };
    if (nombre === "conflictos_reserva") {
      return { data: conflictos[args.p_reserva_id] ?? [], error: null };
    }
    assert.equal(nombre, "cambiar_estado_reserva");
    if (cambio) return { data: cambio, error: null };
    const fila = tablas.reservas.find((r) => r.id === args.p_reserva_id);
    if (!fila) return { data: { ok: false, motivo: "no_existe" }, error: null };
    if (!(TRANSICIONES[fila.estado] ?? []).includes(args.p_nuevo)) {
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

async function pedir(supabase, metodo, ruta, token = "token-admin") {
  const app = crearApp({ supabase, reloj: () => AHORA });
  const servidor = app.listen(0);
  try {
    const { port } = servidor.address();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(`http://127.0.0.1:${port}/api${ruta}`, {
      method: metodo,
      headers,
    });
    return { status: r.status, cuerpo: await r.json() };
  } finally {
    servidor.close();
  }
}

const bandeja = (supabase, token) =>
  pedir(supabase, "GET", "/admin/reservas?estado=pendiente", token);

describe("GET /api/admin/reservas?estado=pendiente", () => {
  test("CA-10.1: tres pendientes por inicio, con estudiante, ítems y fechas", async () => {
    const supabase = crearSupabaseFalso();
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.contadores, {
      pendientes: 3,
      hoy: 0,
      retiradas: 0,
      atrasadas: 0,
    });
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [41, 42, 43],
    );
    assert.deepEqual(r.cuerpo.reservas[0], {
      id: 41,
      estado: "pendiente",
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-03T18:00:00.000Z",
      nota: "Para el corto de Cine II",
      vencida: false,
      atrasada: false,
      estudiante: {
        nombre: "Bruno Andrade",
        correo: "bruno.andrade@estud.usfq.edu.ec",
        semestre: 4,
      },
      items: [
        { tipo: "unidad", etiqueta: "Oculus quest #2", cantidad: 1 },
        {
          tipo: "cantidad",
          etiqueta: "3 × Avenger Steel Baby Stand",
          cantidad: 3,
        },
      ],
      conflictos: [],
    });
    assert.deepEqual(r.cuerpo.reservas[1].items, [
      { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
      { tipo: "espacio", etiqueta: "Estudio Podcast", cantidad: 1 },
    ]);
    assert.equal(r.cuerpo.reservas[1].estudiante.semestre, 7);

    // Pide solo las pendientes, ordenadas por inicio.
    const consulta = supabase.llamadas.tablas.find(
      (t) => t.nombre === "reservas" && t.orden,
    );
    assert.equal(consulta.filtros.length, 1);
    assert.equal(consulta.orden, "inicio");
    // Nunca columnas de más del perfil (bloqueos, aviso de privacidad).
    const perfiles = supabase.llamadas.tablas.filter(
      (t) => t.nombre === "perfiles" && t.columnas.includes("nombre"),
    );
    assert.equal(perfiles.length, 1);
    assert.equal(perfiles[0].columnas, "id, nombre, correo, semestre");
  });

  test("CA-10.2: la pendiente que choca trae la etiqueta y el primer nombre", async () => {
    const supabase = crearSupabaseFalso({
      conflictos: {
        41: [{ item_id: 101, reserva_id: 7, estudiante_nombre: "Ana Pérez" }],
      },
    });
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.reservas[0].conflictos, [
      { etiqueta: "Oculus quest #2", reservaId: 7, estudiante: "Ana" },
    ]);
    assert.deepEqual(r.cuerpo.reservas[1].conflictos, []);
    // Una consulta de choques por pendiente.
    const pedidas = supabase.llamadas.rpc
      .filter((c) => c.nombre === "conflictos_reserva")
      .map((c) => c.args.p_reserva_id)
      .sort();
    assert.deepEqual(pedidas, [41, 42, 43]);
  });

  test("CA-10.3: una pendiente cuyo inicio ya pasó viene vencida y sigue pendiente", async () => {
    const tablas = tablasBase();
    tablas.reservas.push({
      id: 40,
      estudiante_id: "id-carla",
      estado: "pendiente",
      inicio: ec("2026-12-01T09:00"),
      fin: ec("2026-12-01T12:00"),
      nota: null,
    });
    const r = await bandeja(crearSupabaseFalso({ tablas }));
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.contadores.pendientes, 4);
    const [primera, segunda] = r.cuerpo.reservas;
    assert.equal(primera.id, 40);
    assert.equal(primera.vencida, true);
    assert.equal(primera.estado, "pendiente");
    assert.equal(segunda.vencida, false);
  });

  test("sin pendientes, responde una lista vacía sin consultar más", async () => {
    const tablas = tablasBase();
    tablas.reservas = tablas.reservas.filter((x) => x.estado !== "pendiente");
    const supabase = crearSupabaseFalso({ tablas });
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      contadores: { pendientes: 0, hoy: 0, retiradas: 0, atrasadas: 0 },
      reservas: [],
    });
    assert.equal(supabase.llamadas.rpc.length, 0);
  });

  test("un estado fuera de la bandeja, o que falta, responde 400", async () => {
    for (const ruta of [
      "/admin/reservas?estado=devuelta",
      "/admin/reservas?estado=no%20retirada",
      "/admin/reservas",
      "/admin/reservas?estado=pendiente&estado=aprobada",
    ]) {
      const r = await pedir(crearSupabaseFalso(), "GET", ruta);
      assert.equal(r.status, 400, ruta);
      assert.equal(r.cuerpo.error, MSG.estado);
    }
  });

  test("si Supabase falla, responde 500 con el mensaje genérico", async () => {
    const original = console.error;
    console.error = () => {};
    try {
      for (const falla of ["reservas", "conflictos_reserva", "products"]) {
        const r = await bandeja(crearSupabaseFalso({ falla }));
        assert.equal(r.status, 500, falla);
        assert.equal(r.cuerpo.error, MSG.inesperado);
      }
    } finally {
      console.error = original;
    }
  });
});

describe("POST /api/admin/reservas/:id/aprobar y /rechazar", () => {
  for (const [accion, estado] of [
    ["aprobar", "aprobada"],
    ["rechazar", "rechazada"],
  ]) {
    test(`CA-10.4: ${accion} llama a cambiar_estado_reserva con ${estado} y el id del admin`, async () => {
      const supabase = crearSupabaseFalso();
      const r = await pedir(supabase, "POST", `/admin/reservas/41/${accion}`);
      assert.equal(r.status, 200);
      const llamada = supabase.llamadas.rpc.find(
        (c) => c.nombre === "cambiar_estado_reserva",
      );
      assert.deepEqual(llamada.args, {
        p_reserva_id: 41,
        p_nuevo: estado,
        p_por: "id-admin",
      });
      assert.equal(r.cuerpo.reserva.id, 41);
      assert.equal(r.cuerpo.reserva.estado, estado);
      assert.equal(r.cuerpo.reserva.estudiante.nombre, "Bruno Andrade");
      assert.deepEqual(
        r.cuerpo.reserva.items.map((i) => i.etiqueta),
        ["Oculus quest #2", "3 × Avenger Steel Baby Stand"],
      );
    });
  }

  test("RN-21: rechazar no lee ni guarda un motivo", async () => {
    const supabase = crearSupabaseFalso();
    const app = crearApp({ supabase, reloj: () => AHORA });
    const servidor = app.listen(0);
    try {
      const { port } = servidor.address();
      const r = await fetch(
        `http://127.0.0.1:${port}/api/admin/reservas/41/rechazar`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer token-admin",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ motivo: "No hay equipos" }),
        },
      );
      assert.equal(r.status, 200);
    } finally {
      servidor.close();
    }
    const llamada = supabase.llamadas.rpc.find(
      (c) => c.nombre === "cambiar_estado_reserva",
    );
    assert.deepEqual(Object.keys(llamada.args).sort(), [
      "p_nuevo",
      "p_por",
      "p_reserva_id",
    ]);
  });

  test("CA-10.5: con conflicto, aprobar responde 409 con el mensaje del choque y detalles por ítem", async () => {
    const supabase = crearSupabaseFalso({
      cambio: {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          { item_id: 101, reserva_id: 7, estudiante_nombre: "Ana Pérez" },
        ],
      },
    });
    const r = await pedir(supabase, "POST", "/admin/reservas/41/aprobar");
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.choque);
    assert.deepEqual(r.cuerpo.detalles, {
      "unidad-182": "Oculus quest #2 choca con la reserva de Ana.",
    });
  });

  for (const accion of ["aprobar", "rechazar"]) {
    test(`CA-10.6: ${accion} una reserva que ya no está pendiente responde 409`, async () => {
      const r = await pedir(
        crearSupabaseFalso(),
        "POST",
        `/admin/reservas/7/${accion}`,
      );
      assert.equal(r.status, 409);
      assert.equal(r.cuerpo.error, MSG.yaNoPendiente);
    });

    test(`CA-10.6: ${accion} con un id inexistente o que no es entero responde 404`, async () => {
      for (const id of ["999", "abc", "0", "1.5"]) {
        const supabase = crearSupabaseFalso();
        const r = await pedir(
          supabase,
          "POST",
          `/admin/reservas/${id}/${accion}`,
        );
        assert.equal(r.status, 404, id);
        assert.equal(r.cuerpo.error, MSG.noExiste);
        if (id !== "999") {
          assert.equal(supabase.llamadas.rpc.length, 0, id);
        }
      }
    });
  }
});

// Spec 13: son las 10:00 del mar 1 dic (AHORA). Ana debía devolver el lun 30
// nov a las 13:00 (atrasada); Carla devuelve hoy a las 17:00; Bruno retira hoy
// a las 14:00 y Diego, el jue 3 dic (la reserva 7 de Ana).
function tablasRetiro() {
  const tablas = tablasBase();
  tablas.reservas.push(
    {
      id: 52,
      estudiante_id: "id-carla",
      estado: "retirada",
      inicio: ec("2026-12-01T08:30"),
      fin: ec("2026-12-01T17:00"),
      nota: null,
    },
    {
      id: 50,
      estudiante_id: "id-ana",
      estado: "retirada",
      inicio: ec("2026-11-30T09:00"),
      fin: ec("2026-11-30T13:00"),
      nota: null,
    },
    {
      id: 51,
      estudiante_id: "id-bruno",
      estado: "aprobada",
      inicio: ec("2026-12-01T14:00"),
      fin: ec("2026-12-01T17:00"),
      nota: null,
    },
    {
      id: 60,
      estudiante_id: "id-ana",
      estado: "devuelta",
      inicio: ec("2026-12-01T08:00"),
      fin: ec("2026-12-01T09:00"),
      nota: null,
    },
    {
      id: 61,
      estudiante_id: "id-ana",
      estado: "cancelada",
      inicio: ec("2026-12-01T11:00"),
      fin: ec("2026-12-01T12:00"),
      nota: null,
    },
  );
  tablas.reserva_items.push(
    { id: 520, reserva_id: 52, tipo: "unidad", asset_id: 182, cantidad: 1 },
    { id: 500, reserva_id: 50, tipo: "kit", kit_id: 4, cantidad: 1 },
    { id: 510, reserva_id: 51, tipo: "unidad", asset_id: 302, cantidad: 1 },
  );
  return tablas;
}

const consultaEstado = (supabase) =>
  supabase.llamadas.tablas.find((t) => t.nombre === "reservas" && t.orden);

describe("GET /api/admin/reservas?estado=aprobada y retirada (Spec 13)", () => {
  test("CA-13.4: contadores hoy, retiradas y atrasadas; la vencida viene atrasada", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=retirada");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.contadores, {
      pendientes: 3,
      hoy: 1,
      retiradas: 2,
      atrasadas: 1,
    });
    // La que vence antes primero: las atrasadas quedan arriba.
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => [x.id, x.estado, x.atrasada]),
      [
        [50, "retirada", true],
        [52, "retirada", false],
      ],
    );
    assert.equal(consultaEstado(supabase).orden, "fin");
    assert.equal(r.cuerpo.reservas[0].estudiante.nombre, "Ana Pérez");
    assert.deepEqual(r.cuerpo.reservas[0].items, [
      { tipo: "kit", etiqueta: "KIT Sony PXW-Z90V #1", cantidad: 1 },
    ]);
    // Sin choques: ni el campo ni la consulta.
    assert.equal("conflictos" in r.cuerpo.reservas[0], false);
    assert.equal(supabase.llamadas.rpc.length, 0);
  });

  test("CA-13.4: los mismos contadores en las tres listas", async () => {
    for (const estado of ["pendiente", "aprobada", "retirada"]) {
      const r = await pedir(
        crearSupabaseFalso({ tablas: tablasRetiro() }),
        "GET",
        `/admin/reservas?estado=${estado}`,
      );
      assert.equal(r.status, 200, estado);
      assert.deepEqual(
        r.cuerpo.contadores,
        { pendientes: 3, hoy: 1, retiradas: 2, atrasadas: 1 },
        estado,
      );
    }
  });

  test("las aprobadas, la que empieza antes primero, sin choques ni atrasada", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=aprobada");
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [51, 7],
    );
    assert.equal(consultaEstado(supabase).orden, "inicio");
    assert.equal(r.cuerpo.reservas[0].atrasada, false);
    assert.equal(r.cuerpo.reservas[0].vencida, false);
    assert.deepEqual(
      r.cuerpo.reservas[0].items.map((i) => i.etiqueta),
      ["Sony FS5 #2"],
    );
    assert.equal("conflictos" in r.cuerpo.reservas[0], false);
    assert.equal(supabase.llamadas.rpc.length, 0);
  });

  test("S36: «hoy» es el día en Ecuador, no en UTC", async () => {
    const tablas = tablasBase();
    tablas.reservas = [
      // mar 1 dic, 23:30 en Ecuador (ya es mié 2 dic en UTC): cuenta.
      {
        id: 1,
        estudiante_id: "id-ana",
        estado: "aprobada",
        inicio: ec("2026-12-01T23:30"),
        fin: ec("2026-12-02T09:00"),
        nota: null,
      },
      // mié 2 dic, 00:00 en Ecuador: no cuenta.
      {
        id: 2,
        estudiante_id: "id-ana",
        estado: "aprobada",
        inicio: ec("2026-12-02T00:00"),
        fin: ec("2026-12-02T09:00"),
        nota: null,
      },
      // mar 1 dic, 08:00: ya empezó, pero sigue siendo de hoy.
      {
        id: 3,
        estudiante_id: "id-ana",
        estado: "aprobada",
        inicio: ec("2026-12-01T08:00"),
        fin: ec("2026-12-01T09:00"),
        nota: null,
      },
      // Pendiente de hoy: no cuenta en «Hoy».
      {
        id: 4,
        estudiante_id: "id-ana",
        estado: "pendiente",
        inicio: ec("2026-12-01T12:00"),
        fin: ec("2026-12-01T13:00"),
        nota: null,
      },
    ];
    tablas.reserva_items = [];
    const r = await pedir(
      crearSupabaseFalso({ tablas }),
      "GET",
      "/admin/reservas?estado=aprobada",
    );
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.contadores, {
      pendientes: 1,
      hoy: 2,
      retiradas: 0,
      atrasadas: 0,
    });
  });

  test("una retirada cuyo fin es justo ahora todavía no está atrasada", async () => {
    const tablas = tablasBase();
    tablas.reservas = [
      {
        id: 1,
        estudiante_id: "id-ana",
        estado: "retirada",
        inicio: ec("2026-12-01T08:00"),
        fin: ec("2026-12-01T10:00"),
        nota: null,
      },
    ];
    tablas.reserva_items = [];
    const r = await pedir(
      crearSupabaseFalso({ tablas }),
      "GET",
      "/admin/reservas?estado=retirada",
    );
    assert.equal(r.cuerpo.reservas[0].atrasada, false);
    assert.equal(r.cuerpo.contadores.atrasadas, 0);
  });
});

describe("POST /api/admin/reservas/:id/retirada, /devuelta y /no-retirada (Spec 13)", () => {
  const nuevoDe = (supabase) =>
    supabase.llamadas.rpc
      .filter((c) => c.nombre === "cambiar_estado_reserva")
      .map((c) => c.args);

  test("CA-13.1: una aprobada se marca retirada y después devuelta", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    const retirada = await pedir(
      supabase,
      "POST",
      "/admin/reservas/51/retirada",
    );
    assert.equal(retirada.status, 200);
    assert.equal(retirada.cuerpo.reserva.id, 51);
    assert.equal(retirada.cuerpo.reserva.estado, "retirada");
    assert.equal(retirada.cuerpo.reserva.estudiante.nombre, "Bruno Andrade");

    const devuelta = await pedir(
      supabase,
      "POST",
      "/admin/reservas/51/devuelta",
    );
    assert.equal(devuelta.status, 200);
    assert.equal(devuelta.cuerpo.reserva.estado, "devuelta");

    assert.deepEqual(nuevoDe(supabase), [
      { p_reserva_id: 51, p_nuevo: "retirada", p_por: "id-admin" },
      { p_reserva_id: 51, p_nuevo: "devuelta", p_por: "id-admin" },
    ]);
  });

  test("CA-13.2: una aprobada se marca no retirada", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    const r = await pedir(supabase, "POST", "/admin/reservas/51/no-retirada");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.estado, "no retirada");
    assert.deepEqual(nuevoDe(supabase), [
      { p_reserva_id: 51, p_nuevo: "no retirada", p_por: "id-admin" },
    ]);
    assert.equal(
      supabase.tablas.reservas.find((x) => x.id === 51).estado,
      "no retirada",
    );
  });

  test("CA-13.3: pendiente, devuelta o cancelada no se marcan retirada ni devuelta (409)", async () => {
    // 41 pendiente, 60 devuelta, 61 cancelada (de Ana: la Spec 19 cambia su
    // mensaje al marcarla retirada).
    for (const id of [41, 60, 61]) {
      for (const [ruta, mensaje] of [
        ["retirada", id === 61 ? MSG.anaCanceloRetirada : MSG.retirada],
        ["devuelta", MSG.devuelta],
      ]) {
        const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
        const r = await pedir(
          supabase,
          "POST",
          `/admin/reservas/${id}/${ruta}`,
        );
        assert.equal(r.status, 409, `${id} ${ruta}`);
        assert.equal(r.cuerpo.error, mensaje, `${id} ${ruta}`);
      }
    }
  });

  test("RN-16: una aprobada no se marca devuelta y una retirada no se marca no retirada", async () => {
    const devolver = await pedir(
      crearSupabaseFalso({ tablas: tablasRetiro() }),
      "POST",
      "/admin/reservas/51/devuelta",
    );
    assert.equal(devolver.status, 409);
    assert.equal(devolver.cuerpo.error, MSG.devuelta);

    const noRetirar = await pedir(
      crearSupabaseFalso({ tablas: tablasRetiro() }),
      "POST",
      "/admin/reservas/52/no-retirada",
    );
    assert.equal(noRetirar.status, 409);
    assert.equal(noRetirar.cuerpo.error, MSG.noRetirada);
  });

  for (const ruta of ["retirada", "devuelta", "no-retirada"]) {
    test(`${ruta} con un id inexistente o que no es entero responde 404`, async () => {
      for (const id of ["999", "abc", "0", "-3"]) {
        const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
        const r = await pedir(
          supabase,
          "POST",
          `/admin/reservas/${id}/${ruta}`,
        );
        assert.equal(r.status, 404, id);
        assert.equal(r.cuerpo.error, MSG.noExiste);
        if (id !== "999") assert.equal(supabase.llamadas.rpc.length, 0, id);
      }
    });
  }

  test("RN-23: pedir la bandeja nunca cambia el estado de una reserva", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    for (const estado of ["pendiente", "aprobada", "retirada"]) {
      await pedir(supabase, "GET", `/admin/reservas?estado=${estado}`);
    }
    assert.deepEqual(nuevoDe(supabase), []);
  });
});

// Spec 19: son las 10:00 del mar 1 dic (AHORA). Ana canceló a las 09:40 su
// aprobada del jue 3 dic · 10:00 (70) y la de hoy a las 15:00 (73); Bruno
// canceló una pendiente (71); la 72 era aprobada pero su inicio ya pasó.
function tablasCanceladas() {
  const tablas = tablasRetiro();
  const cancelada = (id, estudiante, inicio, fin, nota = null) => ({
    id,
    estudiante_id: estudiante,
    estado: "cancelada",
    inicio: ec(inicio),
    fin: ec(fin),
    nota,
  });
  tablas.reservas.push(
    cancelada(70, "id-ana", "2026-12-03T10:00", "2026-12-03T13:00", "Rodaje"),
    cancelada(71, "id-bruno", "2026-12-04T09:00", "2026-12-04T13:00"),
    cancelada(72, "id-carla", "2026-11-30T09:00", "2026-11-30T12:00"),
    cancelada(73, "id-ana", "2026-12-01T15:00", "2026-12-01T17:00"),
  );
  tablas.reserva_items.push(
    { id: 700, reserva_id: 70, tipo: "unidad", asset_id: 302, cantidad: 1 },
    { id: 701, reserva_id: 70, tipo: "unidad", asset_id: 182, cantidad: 1 },
    { id: 730, reserva_id: 73, tipo: "espacio", space_id: 2, cantidad: 1 },
  );
  const evento = (reservaId, anterior, nuevo, hechoEn, por = "id-ana") => ({
    id: tablas.reserva_eventos.length + 1,
    reserva_id: reservaId,
    estado_anterior: anterior,
    estado_nuevo: nuevo,
    hecho_por: por,
    hecho_en: ec(hechoEn),
  });
  tablas.reserva_eventos.push(
    evento(70, "pendiente", "aprobada", "2026-11-30T11:00", "id-admin"),
    evento(70, "aprobada", "cancelada", "2026-12-01T09:40"),
    evento(71, "pendiente", "cancelada", "2026-11-30T16:00", "id-bruno"),
    evento(72, "aprobada", "cancelada", "2026-11-29T10:00", "id-carla"),
    evento(73, "aprobada", "cancelada", "2026-12-01T08:15"),
  );
  return tablas;
}

describe("GET /api/admin/reservas?estado=cancelada (Spec 19)", () => {
  test("CA-19.2: la aprobada que Ana canceló, con estudiante, ítems, fechas y canceladaEn", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasCanceladas() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=cancelada");
    assert.equal(r.status, 200);
    // Ni la pendiente cancelada (71) ni la que ya empezó (72); por inicio.
    assert.deepEqual(
      r.cuerpo.reservas.map((x) => x.id),
      [73, 70],
    );
    const ana = r.cuerpo.reservas[1];
    assert.equal(ana.estado, "cancelada");
    assert.equal(ana.inicio, new Date(ec("2026-12-03T10:00")).toISOString());
    assert.equal(ana.fin, new Date(ec("2026-12-03T13:00")).toISOString());
    assert.equal(
      ana.canceladaEn,
      new Date(ec("2026-12-01T09:40")).toISOString(),
    );
    assert.equal(ana.nota, "Rodaje");
    assert.equal(ana.estudiante.nombre, "Ana Pérez");
    assert.equal(ana.estudiante.semestre, 5);
    assert.deepEqual(ana.items, [
      { tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 },
      { tipo: "unidad", etiqueta: "Oculus quest #2", cantidad: 1 },
    ]);
    assert.equal("conflictos" in ana, false);
    assert.equal(supabase.llamadas.rpc.length, 0);
    assert.ok(
      supabase.llamadas.tablas.some((t) => t.nombre === "reserva_eventos"),
    );
  });

  test("sin canceladas visibles, lista vacía sin leer ítems ni estudiantes", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasRetiro() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=cancelada");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.reservas, []);
    assert.equal(
      supabase.llamadas.tablas.some((t) => t.nombre === "reserva_items"),
      false,
    );
  });

  test("CA-19.3: los contadores no cuentan las canceladas, igual en las cuatro listas", async () => {
    for (const estado of ["pendiente", "aprobada", "retirada", "cancelada"]) {
      const r = await pedir(
        crearSupabaseFalso({ tablas: tablasCanceladas() }),
        "GET",
        `/admin/reservas?estado=${estado}`,
      );
      assert.equal(r.status, 200, estado);
      assert.deepEqual(
        r.cuerpo.contadores,
        { pendientes: 3, hoy: 1, retiradas: 2, atrasadas: 1 },
        estado,
      );
    }
  });

  test("si reserva_eventos falla, responde 500", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasCanceladas(),
      falla: "reserva_eventos",
    });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=cancelada");
    assert.equal(r.status, 500);
    assert.equal(r.cuerpo.error, MSG.inesperado);
  });
});

describe("POST retirada y no-retirada de una cancelada (Spec 19)", () => {
  for (const [ruta, mensaje] of [
    ["retirada", MSG.anaCanceloRetirada],
    ["no-retirada", MSG.anaCanceloNoRetirada],
  ]) {
    test(`CA-19.4: ${ruta} de la que Ana canceló responde 409 con su nombre`, async () => {
      const supabase = crearSupabaseFalso({ tablas: tablasCanceladas() });
      const r = await pedir(supabase, "POST", `/admin/reservas/70/${ruta}`);
      assert.equal(r.status, 409);
      assert.equal(r.cuerpo.error, mensaje);
      assert.equal(
        supabase.tablas.reservas.find((x) => x.id === 70).estado,
        "cancelada",
      );
    });
  }

  test("CA-19.4: si no se puede leer la reserva, el mensaje de la Spec 13", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasCanceladas(),
      cambio: { ok: false, motivo: "transicion", estado: "cancelada" },
    });
    supabase.tablas.reservas = supabase.tablas.reservas.filter(
      (x) => x.id !== 70,
    );
    const r = await pedir(supabase, "POST", "/admin/reservas/70/retirada");
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.retirada);
  });

  test("CA-19.4: con otro estado, el 409 de la Spec 13 no cambia", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasCanceladas() });
    const r = await pedir(supabase, "POST", "/admin/reservas/52/no-retirada");
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.noRetirada);
  });

  test("devuelta de una cancelada conserva el mensaje de la Spec 13", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasCanceladas() });
    const r = await pedir(supabase, "POST", "/admin/reservas/70/devuelta");
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.devuelta);
  });
});

describe("solo el admin", () => {
  const rutas = [
    ["GET", "/admin/reservas?estado=pendiente"],
    ["GET", "/admin/reservas?estado=aprobada"],
    ["GET", "/admin/reservas?estado=retirada"],
    ["GET", "/admin/reservas?estado=cancelada"],
    ["POST", "/admin/reservas/41/aprobar"],
    ["POST", "/admin/reservas/41/rechazar"],
    ["POST", "/admin/reservas/7/retirada"],
    ["POST", "/admin/reservas/7/devuelta"],
    ["POST", "/admin/reservas/7/no-retirada"],
  ];

  test("CA-10.7: un estudiante con sesión recibe 403 en la bandeja, aprobar y rechazar", async () => {
    for (const [metodo, ruta] of rutas) {
      const supabase = crearSupabaseFalso();
      const r = await pedir(supabase, metodo, ruta, "token-ana");
      assert.equal(r.status, 403, ruta);
      assert.equal(r.cuerpo.error, MSG.admin);
      assert.equal(supabase.llamadas.rpc.length, 0, ruta);
    }
  });

  test("sin sesión, 401", async () => {
    for (const [metodo, ruta] of rutas) {
      const r = await pedir(crearSupabaseFalso(), metodo, ruta, null);
      assert.equal(r.status, 401, ruta);
      assert.equal(r.cuerpo.error, MSG.sesion);
    }
  });
});
