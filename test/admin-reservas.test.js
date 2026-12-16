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
    // Spec 25: piezas de los kits y estaciones de otras reservas.
    reserva_kit_piezas: [],
    assets: [],
    // Spec 27: la cola de correos; los de siguiente_intento nulo van al panel.
    correos_pendientes: [],
    // Spec 36: el score de la bandeja sale de aquí.
    incidencias: [],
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
  modificar = null,
  ocupacion = [],
  crearAdmin = null,
} = {}) {
  const llamadas = { rpc: [], tablas: [] };

  // crear_reserva_admin (Spec 29): el resultado configurado o, si no hay, crea
  // la reserva aprobada con sus ítems y su evento; con una clave ya usada por
  // ese admin, devuelve la suya.
  let siguienteReserva = 500;
  function crearAdminFalso(a) {
    if (crearAdmin) return { data: crearAdmin, error: null };
    const previa = tablas.reservas.find(
      (r) => r.creada_por === a.p_admin && r.clave_envio === a.p_clave,
    );
    if (previa) {
      return { data: { ok: true, id: previa.id, repetida: true }, error: null };
    }
    const id = siguienteReserva++;
    const columna = {
      unidad: "asset_id",
      cantidad: "product_id",
      kit: "kit_id",
      espacio: "space_id",
    };
    tablas.reservas.push({
      id,
      estudiante_id: a.p_estudiante,
      creada_por: a.p_admin,
      clave_envio: a.p_clave,
      estado: "aprobada",
      inicio: a.p_inicio,
      fin: a.p_fin,
      nota: a.p_nota,
    });
    a.p_items.forEach((it, i) =>
      tablas.reserva_items.push({
        id: id * 10 + i,
        reserva_id: id,
        tipo: it.tipo,
        [columna[it.tipo]]: it.id,
        cantidad: it.cantidad,
      }),
    );
    tablas.reserva_eventos.push({
      id: id * 10,
      reserva_id: id,
      estado_anterior: null,
      estado_nuevo: "aprobada",
      hecho_por: a.p_admin,
      hecho_en: AHORA.toISOString(),
      cambios: null,
    });
    return { data: { ok: true, id }, error: null };
  }

  // modificar_reserva (Spec 20): el resultado configurado o, si no hay,
  // reemplaza los ítems de la reserva (con ids nuevos), como la función.
  let siguienteItem = 900;
  function modificarFalso({ p_reserva_id, p_items }) {
    if (modificar) return { data: modificar, error: null };
    const fila = tablas.reservas.find((r) => r.id === p_reserva_id);
    if (!fila) return { data: { ok: false, motivo: "no_existe" }, error: null };
    const columna = {
      unidad: "asset_id",
      cantidad: "product_id",
      kit: "kit_id",
      espacio: "space_id",
    };
    tablas.reserva_items = tablas.reserva_items
      .filter((i) => i.reserva_id !== p_reserva_id)
      .concat(
        p_items.map((it) => ({
          id: siguienteItem++,
          reserva_id: p_reserva_id,
          tipo: it.tipo,
          [columna[it.tipo]]: it.id,
          cantidad: it.cantidad,
        })),
      );
    return { data: { ok: true }, error: null };
  }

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
      is(col, valor) {
        filtros.push((f) => (f[col] ?? null) === valor);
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
    if (nombre === "modificar_reserva") return modificarFalso(args);
    if (nombre === "ocupacion") return { data: ocupacion, error: null };
    if (nombre === "crear_reserva_admin") return crearAdminFalso(args);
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

async function pedir(supabase, metodo, ruta, token = "token-admin", cuerpo) {
  const app = crearApp({ supabase, reloj: () => AHORA });
  const servidor = app.listen(0);
  try {
    const { port } = servidor.address();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
    const r = await fetch(`http://127.0.0.1:${port}/api${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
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
      // Spec 29: la de un estudiante no es de profesor y se nombra con él.
      profesor: false,
      nombre: "Bruno Andrade",
      estudiante: {
        // Spec 36: el id (enlace al perfil) y el score.
        id: "id-bruno",
        nombre: "Bruno Andrade",
        correo: "bruno.andrade@estud.usfq.edu.ec",
        semestre: 4,
        score: 100,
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
      modificada: null,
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
      correosSinEnviar: 0,
      reservas: [],
    });
    assert.equal(supabase.llamadas.rpc.length, 0);
  });

  test("Spec 27 (CA-27.4): correosSinEnviar cuenta solo los de siguiente_intento nulo", async () => {
    const tablas = tablasBase();
    tablas.correos_pendientes = [
      { id: 1, siguiente_intento: null },
      { id: 2, siguiente_intento: null },
      { id: 3, siguiente_intento: "2026-12-01T15:05:00.000Z" },
    ];
    const supabase = crearSupabaseFalso({ tablas });
    for (const estado of ["pendiente", "aprobada", "retirada", "cancelada"]) {
      const r = await pedir(
        supabase,
        "GET",
        `/admin/reservas?estado=${estado}`,
      );
      assert.equal(r.status, 200);
      assert.equal(r.cuerpo.correosSinEnviar, 2);
    }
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
      // Spec 25: una retirada trae las piezas de su kit (ninguna en el doble).
      {
        tipo: "kit",
        etiqueta: "KIT Sony PXW-Z90V #1",
        cantidad: 1,
        piezas: [],
      },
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

// ------------------------------------------------------------ Spec 20
// Modificar los ítems de una reserva (HU-4.2, CA-20.1 a CA-20.6).

const MSG20 = {
  sinItems: "La reserva necesita al menos un ítem.",
  noExiste: "Ese ítem ya no está en el catálogo. Quítalo de tu reserva.",
  repetido: "Cada unidad, kit o espacio va una sola vez en tu reserva.",
  retirada:
    "Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».",
  noRetirada:
    "Solo se modifican las reservas pendientes o aprobadas. Esta está «No retirada».",
  choqueDiego:
    "No se guardaron los cambios: la Oculus quest #3 choca con la reserva de " +
    "Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.",
  mantenimiento: "La Oculus quest #4 está en mantenimiento. Elige otra unidad.",
};

// Las tablas de la bandeja más el catálogo del estudiante (Spec 08), un admin
// con perfil y una reserva de tres ítems.
function tablasEdicion() {
  const t = tablasBase();
  t.perfiles.push({
    id: "id-admin",
    nombre: "Santiago",
    correo: "santiago@usfq.edu.ec",
    semestre: null,
  });
  t.products.push({ id: 31, name: "Tascam DR-40" });
  t.v_catalogo_estudiante = [
    {
      id: 18,
      name: "Oculus quest",
      description: null,
      grupo: "otros",
      tipo: "unidad",
      cantidad_total: null,
      image_url: null,
      image_url_2: null,
    },
    {
      id: 5,
      name: "Avenger Steel Baby Stand",
      description: null,
      grupo: "luces",
      tipo: "cantidad",
      cantidad_total: 10,
      image_url: null,
      image_url_2: null,
    },
    {
      id: 30,
      name: "Sony FS5",
      description: null,
      grupo: "camaras",
      tipo: "unidad",
      cantidad_total: null,
      image_url: null,
      image_url_2: null,
    },
    {
      id: 31,
      name: "Tascam DR-40",
      description: null,
      grupo: "audio",
      tipo: "unidad",
      cantidad_total: null,
      image_url: null,
      image_url_2: null,
    },
  ];
  t.v_unidades_estudiante = [
    {
      id: 182,
      product_id: 18,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    },
    {
      id: 183,
      product_id: 18,
      unit_number: 3,
      etiqueta: "#3",
      status: "disponible",
    },
    {
      id: 184,
      product_id: 18,
      unit_number: 4,
      etiqueta: "#4",
      status: "mantenimiento",
    },
    {
      id: 302,
      product_id: 30,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    },
    {
      id: 314,
      product_id: 31,
      unit_number: 4,
      etiqueta: "#4",
      status: "disponible",
    },
  ];
  t.v_kits = [
    {
      id: 4,
      name: "KIT Sony PXW-Z90V #1",
      description: null,
      image_url: null,
      items: [],
    },
  ];
  t.spaces = [
    {
      id: 2,
      name: "Estudio Podcast",
      description: null,
      status: "disponible",
      solo_profesores_admin: false,
    },
    {
      id: 3,
      name: "Sala de profesores",
      description: null,
      status: "disponible",
      solo_profesores_admin: true,
    },
  ];
  t.reservas.push(
    {
      id: 44,
      estudiante_id: "id-carla",
      estado: "aprobada",
      inicio: ec("2026-12-05T09:00"),
      fin: ec("2026-12-05T12:00"),
      nota: null,
    },
    {
      id: 50,
      estudiante_id: "id-ana",
      estado: "devuelta",
      inicio: ec("2026-11-20T09:00"),
      fin: ec("2026-11-20T12:00"),
      nota: null,
    },
  );
  t.reserva_items.push(
    { id: 441, reserva_id: 44, tipo: "unidad", asset_id: 302, cantidad: 1 },
    { id: 442, reserva_id: 44, tipo: "cantidad", product_id: 5, cantidad: 2 },
    { id: 443, reserva_id: 44, tipo: "espacio", space_id: 2, cantidad: 1 },
    { id: 501, reserva_id: 50, tipo: "unidad", asset_id: 182, cantidad: 1 },
  );
  return t;
}

const guardar = (supabase, id, items, token = "token-admin") =>
  pedir(supabase, "PUT", `/admin/reservas/${id}/items`, token, { items });

const llamadasModificar = (supabase) =>
  supabase.llamadas.rpc.filter((c) => c.nombre === "modificar_reserva");

describe("PUT /api/admin/reservas/:id/items (Spec 20)", () => {
  test("CA-20.1: cambiar la #2 que choca por la #3 libre guarda y quita el choque", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      conflictos: {
        41: [{ item_id: 101, reserva_id: 7, estudiante_nombre: "Ana Pérez" }],
      },
    });
    const items = [
      { tipo: "unidad", id: 183 },
      { tipo: "cantidad", id: 5, cantidad: 3 },
    ];
    const r = await guardar(supabase, 41, items);
    assert.equal(r.status, 200);
    assert.deepEqual(
      llamadasModificar(supabase).map((c) => c.args),
      [
        {
          p_reserva_id: 41,
          p_items: [
            { tipo: "unidad", id: 183, cantidad: 1 },
            { tipo: "cantidad", id: 5, cantidad: 3 },
          ],
          p_por: "id-admin",
        },
      ],
    );
    assert.equal(r.cuerpo.reserva.id, 41);
    assert.equal(r.cuerpo.reserva.estado, "pendiente");
    assert.deepEqual(
      r.cuerpo.reserva.items.map((i) => i.etiqueta),
      ["Oculus quest #3", "3 × Avenger Steel Baby Stand"],
    );
    // La bandeja ya no trae el choque: el ítem 101 ya no está en la reserva.
    const b = await bandeja(supabase);
    assert.deepEqual(b.cuerpo.reservas.find((x) => x.id === 41).conflictos, []);
  });

  test("CA-20.2: con conflicto responde 409 con la reserva de Diego en hora de Ecuador", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      modificar: {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          {
            item_id: 999,
            reserva_id: 9,
            estudiante_nombre: "Diego Salas",
            tipo: "unidad",
            id: 183,
            reserva_inicio: "2026-12-03T16:00:00+00:00",
            reserva_fin: "2026-12-03T20:00:00+00:00",
          },
        ],
      },
    });
    const r = await guardar(supabase, 41, [
      { tipo: "unidad", id: 183 },
      { tipo: "cantidad", id: 5, cantidad: 3 },
    ]);
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG20.choqueDiego);
    assert.deepEqual(r.cuerpo.detalles, {
      "unidad-183":
        "Oculus quest #3 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00).",
    });
  });

  test("CA-20.3: quitar uno y agregar otro libre en una reserva de tres ítems", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await guardar(supabase, 44, [
      { tipo: "unidad", id: 302 },
      { tipo: "cantidad", id: 5, cantidad: 2 },
      { tipo: "unidad", id: 314 },
    ]);
    assert.equal(r.status, 200);
    assert.equal(llamadasModificar(supabase).length, 1);
    assert.deepEqual(
      r.cuerpo.reserva.items.map((i) => i.etiqueta),
      ["Sony FS5 #2", "2 × Avenger Steel Baby Stand", "Tascam DR-40 #4"],
    );
    // Modificar no cambia el estado.
    assert.equal(r.cuerpo.reserva.estado, "aprobada");
  });

  test("CA-20.3: una lista vacía responde 400 sin llamar a modificar_reserva", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await guardar(supabase, 44, []);
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, MSG20.sinItems);
    assert.equal(llamadasModificar(supabase).length, 0);
  });

  test("CA-20.3: sin_items de la base de datos también responde 400", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      modificar: { ok: false, motivo: "sin_items" },
    });
    const r = await guardar(supabase, 44, [{ tipo: "unidad", id: 302 }]);
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, MSG20.sinItems);
  });

  test("CA-20.3: un ítem que no está en el catálogo o repetido responde 400", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const fuera = await guardar(supabase, 44, [
      { tipo: "unidad", id: 302 },
      { tipo: "unidad", id: 9999 },
    ]);
    assert.equal(fuera.status, 400);
    assert.equal(fuera.cuerpo.error, MSG20.noExiste);
    assert.deepEqual(fuera.cuerpo.detalles, { "unidad-9999": MSG20.noExiste });

    const repetido = await guardar(supabase, 44, [
      { tipo: "unidad", id: 302 },
      { tipo: "unidad", id: 302 },
    ]);
    assert.equal(repetido.status, 400);
    assert.equal(repetido.cuerpo.error, MSG20.repetido);

    const profesores = await guardar(supabase, 44, [
      { tipo: "espacio", id: 3 },
    ]);
    assert.equal(profesores.status, 400);
    assert.equal(
      profesores.cuerpo.error,
      "Ese espacio no se puede reservar desde tu cuenta.",
    );

    const forma = await guardar(supabase, 44, [{ tipo: "unidad", id: "a" }]);
    assert.equal(forma.status, 400);

    const sinLista = await pedir(
      supabase,
      "PUT",
      "/admin/reservas/44/items",
      "token-admin",
      {},
    );
    assert.equal(sinLista.status, 400);
    assert.equal(llamadasModificar(supabase).length, 0);
  });

  test("una unidad en mantenimiento que se agrega responde 409", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await guardar(supabase, 41, [
      { tipo: "unidad", id: 184 },
      { tipo: "cantidad", id: 5, cantidad: 3 },
    ]);
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG20.mantenimiento);
    assert.equal(llamadasModificar(supabase).length, 0);
  });

  test("un ítem que ya estaba en la reserva no se vuelve a revisar contra el catálogo", async () => {
    const tablas = tablasEdicion();
    // La #4 pasó a mantenimiento después de que se pidió.
    tablas.reserva_items.push({
      id: 444,
      reserva_id: 44,
      tipo: "unidad",
      asset_id: 184,
      cantidad: 1,
    });
    const supabase = crearSupabaseFalso({ tablas });
    const r = await guardar(supabase, 44, [
      { tipo: "unidad", id: 302 },
      { tipo: "unidad", id: 184 },
    ]);
    assert.equal(r.status, 200);
  });

  test("CA-20.4: una reserva retirada o no retirada responde 409 con su estado", async () => {
    for (const [estado, mensaje] of [
      ["retirada", MSG20.retirada],
      ["no retirada", MSG20.noRetirada],
    ]) {
      const supabase = crearSupabaseFalso({
        tablas: tablasEdicion(),
        modificar: { ok: false, motivo: "estado", estado },
      });
      const r = await guardar(supabase, 44, [{ tipo: "unidad", id: 302 }]);
      assert.equal(r.status, 409);
      assert.equal(r.cuerpo.error, mensaje);
    }
  });

  test("sin cambios responde 200 con la reserva", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      modificar: { ok: true, sin_cambios: true },
    });
    const r = await guardar(supabase, 44, [
      { tipo: "unidad", id: 302 },
      { tipo: "cantidad", id: 5, cantidad: 2 },
      { tipo: "espacio", id: 2 },
    ]);
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.id, 44);
  });

  test("no_existe o un id que no es entero responde 404", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await guardar(supabase, 999, [{ tipo: "unidad", id: 302 }]);
    assert.equal(r.status, 404);
    assert.equal(r.cuerpo.error, MSG.noExiste);
    const abc = await guardar(supabase, "abc", [{ tipo: "unidad", id: 302 }]);
    assert.equal(abc.status, 404);
  });

  test("NO DEBE enviar correos ni cambiar estado, fechas o nota", async () => {
    const tablas = tablasEdicion();
    const supabase = crearSupabaseFalso({ tablas });
    const antes = { ...tablas.reservas.find((x) => x.id === 44) };
    const r = await guardar(supabase, 44, [{ tipo: "unidad", id: 302 }]);
    assert.equal(r.status, 200);
    assert.deepEqual(
      tablas.reservas.find((x) => x.id === 44),
      antes,
    );
    assert.deepEqual(
      supabase.llamadas.rpc
        .map((c) => c.nombre)
        .filter((n) => n === "cambiar_estado_reserva"),
      [],
    );
  });
});

describe("GET /api/admin/reservas/:id (Spec 20)", () => {
  function conEventos() {
    const t = tablasEdicion();
    t.reserva_eventos = [
      {
        id: 1,
        reserva_id: 7,
        estado_anterior: null,
        estado_nuevo: "pendiente",
        hecho_por: "id-ana",
        hecho_en: "2026-11-30T14:00:00+00:00",
        cambios: null,
      },
      {
        id: 2,
        reserva_id: 7,
        estado_anterior: "pendiente",
        estado_nuevo: "aprobada",
        hecho_por: "id-admin",
        hecho_en: "2026-11-30T16:00:00+00:00",
        cambios: null,
      },
      {
        id: 3,
        reserva_id: 7,
        estado_anterior: "aprobada",
        estado_nuevo: "aprobada",
        hecho_por: "id-admin",
        hecho_en: "2026-12-01T14:20:00+00:00",
        cambios: {
          quitados: [{ tipo: "unidad", id: 183, cantidad: 1 }],
          agregados: [{ tipo: "unidad", id: 182, cantidad: 1 }],
        },
      },
    ];
    return t;
  }

  test("CA-20.5: los tres cambios, del más nuevo al más viejo, con quién y cuándo", async () => {
    const supabase = crearSupabaseFalso({ tablas: conEventos() });
    const r = await pedir(supabase, "GET", "/admin/reservas/7");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.reserva.cambios, [
      {
        en: "2026-12-01T14:20:00.000Z",
        por: "Santiago",
        texto: "Cambió Oculus quest #3 por la #2.",
      },
      { en: "2026-11-30T16:00:00.000Z", por: "Santiago", texto: "La aprobó." },
      {
        en: "2026-11-30T14:00:00.000Z",
        por: "Ana Pérez",
        texto: "Envió la solicitud.",
      },
    ]);
    assert.deepEqual(r.cuerpo.reserva.modificada, {
      por: "Santiago",
      en: "2026-12-01T14:20:00.000Z",
    });
    assert.equal(r.cuerpo.reserva.editable, true);
    assert.equal(r.cuerpo.reserva.estudiante.nombre, "Ana Pérez");
  });

  test("CA-20.5: la bandeja trae modificada con el nombre del admin", async () => {
    const supabase = crearSupabaseFalso({ tablas: conEventos() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=aprobada");
    assert.equal(r.status, 200);
    const siete = r.cuerpo.reservas.find((x) => x.id === 7);
    assert.deepEqual(siete.modificada, {
      por: "Santiago",
      en: "2026-12-01T14:20:00.000Z",
    });
    assert.equal(r.cuerpo.reservas.find((x) => x.id === 44).modificada, null);
  });

  test("los ítems traen tipo, id, cantidad, etiqueta y con qué agruparlos", async () => {
    const t = tablasEdicion();
    t.reserva_items.push({
      id: 445,
      reserva_id: 44,
      tipo: "kit",
      kit_id: 4,
      cantidad: 1,
    });
    const supabase = crearSupabaseFalso({ tablas: t });
    const r = await pedir(supabase, "GET", "/admin/reservas/44");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.reserva.items, [
      {
        tipo: "unidad",
        id: 302,
        cantidad: 1,
        etiqueta: "Sony FS5 #2",
        productoId: 30,
        grupo: "Sony FS5",
        numero: 2,
      },
      {
        tipo: "cantidad",
        id: 5,
        cantidad: 2,
        etiqueta: "2 × Avenger Steel Baby Stand",
        productoId: 5,
        grupo: "Avenger Steel Baby Stand",
        numero: null,
      },
      {
        tipo: "espacio",
        id: 2,
        cantidad: 1,
        etiqueta: "Estudio Podcast",
        productoId: null,
        grupo: null,
        numero: null,
      },
      {
        tipo: "kit",
        id: 4,
        cantidad: 1,
        etiqueta: "KIT Sony PXW-Z90V #1",
        productoId: null,
        grupo: "KIT Sony PXW-Z90V",
        numero: 1,
        piezas: [], // Spec 25: aprobada, sin piezas en el doble
      },
    ]);
  });

  test("CA-20.4: una devuelta trae editable: false", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await pedir(supabase, "GET", "/admin/reservas/50");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.editable, false);
    assert.equal(r.cuerpo.reserva.estado, "devuelta");
  });

  test("una pendiente trae sus choques", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      conflictos: {
        41: [{ item_id: 101, reserva_id: 7, estudiante_nombre: "Ana Pérez" }],
      },
    });
    const r = await pedir(supabase, "GET", "/admin/reservas/41");
    assert.deepEqual(r.cuerpo.reserva.conflictos, [
      { etiqueta: "Oculus quest #2", reservaId: 7, estudiante: "Ana" },
    ]);
  });

  test("una reserva que no existe o un id que no es entero responde 404", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    for (const ruta of [
      "/admin/reservas/999",
      "/admin/reservas/abc",
      "/admin/reservas/1.5",
    ]) {
      const r = await pedir(supabase, "GET", ruta);
      assert.equal(r.status, 404, ruta);
      assert.equal(r.cuerpo.error, MSG.noExiste);
    }
  });
});

describe("GET /api/admin/reservas/:id/catalogo (Spec 20)", () => {
  test("el catálogo del rango de la reserva, sin chocar consigo misma y con quién ocupa", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      ocupacion: [
        {
          tipo: "unidad",
          asset_id: 182,
          reserva_id: 7,
          reserva_inicio: "2026-12-03T18:00:00+00:00",
          reserva_fin: "2026-12-03T20:00:00+00:00",
          estudiante_nombre: "Ana Pérez",
        },
        {
          tipo: "espacio",
          space_id: 2,
          reserva_id: 8,
          reserva_inicio: "2026-12-03T13:30:00+00:00",
          reserva_fin: "2026-12-03T17:00:00+00:00",
          estudiante_nombre: "Carla Mena",
        },
        {
          tipo: "cantidad",
          product_id: 5,
          cantidad: 4,
          reserva_id: 8,
          estudiante_nombre: "Carla Mena",
        },
      ],
    });
    const r = await pedir(supabase, "GET", "/admin/reservas/41/catalogo");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.rango, {
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-03T18:00:00.000Z",
    });
    assert.deepEqual(
      supabase.llamadas.rpc
        .filter((c) => c.nombre === "ocupacion")
        .map((c) => c.args),
      [
        {
          p_inicio: "2026-12-03T14:00:00.000Z",
          p_fin: "2026-12-03T18:00:00.000Z",
          p_excluir: 41,
        },
      ],
    );
    const oculus = r.cuerpo.pestanas.otros.find((p) => p.id === 18);
    assert.deepEqual(oculus.unidades, [
      {
        id: 182,
        etiqueta: "#2",
        estado: "en uso",
        quien: "Ana",
        rango: {
          inicio: "2026-12-03T18:00:00.000Z",
          fin: "2026-12-03T20:00:00.000Z",
        },
      },
      { id: 183, etiqueta: "#3", estado: "disponible" },
      { id: 184, etiqueta: "#4", estado: "mantenimiento" },
    ]);
    const estudio = r.cuerpo.pestanas.espacios.find((e) => e.id === 2);
    assert.equal(estudio.quien, "Carla");
    assert.equal(r.cuerpo.pestanas.luces.find((p) => p.id === 5).libres, 6);
  });

  test("no valida que el rango sea futuro: una reserva vencida también trae catálogo", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await pedir(supabase, "GET", "/admin/reservas/50/catalogo");
    assert.equal(r.status, 200);
  });

  test("una reserva que no existe responde 404", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await pedir(supabase, "GET", "/admin/reservas/999/catalogo");
    assert.equal(r.status, 404);
  });
});

describe("solo el admin modifica (Spec 20, CA-20.6)", () => {
  test("un estudiante recibe 403 en el detalle, el catálogo y el PUT", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    for (const [metodo, ruta, cuerpo] of [
      ["GET", "/admin/reservas/41", undefined],
      ["GET", "/admin/reservas/41/catalogo", undefined],
      [
        "PUT",
        "/admin/reservas/41/items",
        { items: [{ tipo: "unidad", id: 183 }] },
      ],
    ]) {
      const r = await pedir(supabase, metodo, ruta, "token-ana", cuerpo);
      assert.equal(r.status, 403, ruta);
      assert.equal(r.cuerpo.error, MSG.admin);
    }
    assert.equal(llamadasModificar(supabase).length, 0);
  });
});

describe("Spec 25: piezas de los kits y choques cruzados (CA-25.2, CA-25.3, CA-25.5 a CA-25.7)", () => {
  // Ana tiene aprobada la 7; Bruno y Carla piden cosas que chocan con ella.
  function tablasCruce() {
    const t = tablasBase();
    t.reserva_items.push(
      { id: 71, reserva_id: 7, tipo: "unidad", asset_id: 900, cantidad: 1 },
      { id: 72, reserva_id: 7, tipo: "kit", kit_id: 4, cantidad: 1 },
    );
    t.assets = [
      { id: 900, product_id: 99, unit_number: 2, space_id: 2 },
      { id: 30, product_id: 18, unit_number: 3, space_id: null },
      { id: 31, product_id: 18, unit_number: 1, space_id: null },
    ];
    t.reserva_kit_piezas = [
      { reserva_item_id: 72, asset_id: 30, product_id: null, cantidad: 1 },
      { reserva_item_id: 72, asset_id: null, product_id: 5, cantidad: 3 },
      { reserva_item_id: 72, asset_id: 31, product_id: null, cantidad: 1 },
    ];
    return t;
  }

  test("la bandeja trae con qué kit o estación choca cada ítem, y la pieza que falta", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasCruce(),
      conflictos: {
        41: [
          {
            item_id: 101,
            reserva_id: 7,
            estudiante_nombre: "Ana Pérez",
            kit_id: 4,
          },
        ],
        42: [
          {
            item_id: 104,
            reserva_id: 7,
            estudiante_nombre: "Ana Pérez",
            space_id: 2,
          },
          {
            item_id: 103,
            reserva_id: null,
            estudiante_nombre: null,
            falta_product_id: 5,
          },
        ],
      },
    });
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    const de = (id) => r.cuerpo.reservas.find((x) => x.id === id).conflictos;
    assert.deepEqual(de(41), [
      {
        etiqueta: "Oculus quest #2",
        reservaId: 7,
        estudiante: "Ana",
        con: { tipo: "kit", nombre: "KIT Sony PXW-Z90V #1" },
      },
    ]);
    assert.deepEqual(de(42), [
      {
        etiqueta: "Estudio Podcast",
        reservaId: 7,
        estudiante: "Ana",
        con: { tipo: "estacion", numero: 2, espacio: "Estudio Podcast" },
      },
      {
        etiqueta: "KIT Sony PXW-Z90V #1",
        reservaId: null,
        estudiante: null,
        falta: "Avenger Steel Baby Stand",
      },
    ]);
  });

  test("una aprobada trae las piezas de su kit, por nombre y número", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasCruce() });
    const r = await pedir(supabase, "GET", "/admin/reservas?estado=aprobada");
    assert.equal(r.status, 200);
    const kit = r.cuerpo.reservas[0].items.find((i) => i.tipo === "kit");
    assert.deepEqual(kit.piezas, [
      "3 × Avenger Steel Baby Stand",
      "Oculus quest #1",
      "Oculus quest #3",
    ]);
  });

  test("una pendiente no trae piezas ni lee reserva_kit_piezas", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasCruce() });
    const r = await bandeja(supabase);
    const kit = r.cuerpo.reservas
      .find((x) => x.id === 42)
      .items.find((i) => i.tipo === "kit");
    assert.equal("piezas" in kit, false);
    assert.equal(
      supabase.llamadas.tablas.some((t) => t.nombre === "reserva_kit_piezas"),
      false,
    );
  });

  test("aprobar una unidad que es pieza de un kit aprobado responde 409", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasCruce(),
      cambio: {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          {
            item_id: 101,
            reserva_id: 7,
            estudiante_nombre: "Ana Pérez",
            kit_id: 4,
          },
        ],
      },
    });
    const r = await pedir(supabase, "POST", "/admin/reservas/41/aprobar");
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "No se puede aprobar: la Oculus quest #2 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana.",
    );
    assert.deepEqual(r.cuerpo.detalles, {
      "unidad-182":
        "Oculus quest #2 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana.",
    });
  });

  test("guardar un kit sin piezas en «Editar la reserva» responde 409", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      modificar: {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          {
            item_id: 999,
            reserva_id: null,
            estudiante_nombre: null,
            falta_product_id: 5,
            tipo: "kit",
            id: 4,
          },
        ],
      },
    });
    const r = await guardar(supabase, 44, [{ tipo: "kit", id: 4 }]);
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "No se guardaron los cambios: al KIT Sony PXW-Z90V #1 le falta un Avenger Steel Baby Stand libre en esas fechas. Elige otro kit.",
    );
  });
});

// ------------------------------------------------------------ Spec 29
// Reserva hecha por el admin para un profesor o un estudiante (HU-4.5;
// CA-29.1 a CA-29.7).

const ANA_TORRES = "a0000000-0000-4000-8000-000000000001";
const ELENA = "a0000000-0000-4000-8000-000000000002";
const CLAVE_ADMIN = "3f0c9a52-6d1e-4c7a-9b8e-2a1d4e5f6a7b";

// Las de la edición, más el calendario (Spec 24), el Estudio de TV «Solo
// profesores y admin», Bruno bloqueado hasta el lun 14 dic, Carla dada de
// baja, Ana Torres activa y Elena bloqueada (las dos con id UUID).
function tablasNueva() {
  const t = tablasEdicion();
  t.feriados = [{ fecha: "2026-12-25" }];
  t.configuracion_bodega = [{ id: 1, fin_semestre: "2026-12-18" }];
  t.horarios_especiales = [];
  t.spaces.push({
    id: 1,
    name: "Estudio de TV",
    description: null,
    status: "disponible",
    solo_profesores_admin: true,
  });
  const bruno = t.perfiles.find((p) => p.id === "id-bruno");
  bruno.bloqueado_hasta = "2026-12-14";
  const carla = t.perfiles.find((p) => p.id === "id-carla");
  carla.dado_de_baja_en = "2026-11-30T15:00:00Z";
  t.perfiles.push(
    {
      id: ANA_TORRES,
      nombre: "Ana Torres",
      correo: "ana.torres@estud.usfq.edu.ec",
      semestre: 3,
      bloqueado_hasta: null,
      dado_de_baja_en: null,
    },
    {
      id: ELENA,
      nombre: "Elena Vega",
      correo: "elena.vega@estud.usfq.edu.ec",
      semestre: 6,
      bloqueado_hasta: "2026-12-14",
      dado_de_baja_en: null,
    },
  );
  return t;
}

const PROFESOR = {
  para: "profesor",
  nota: "Prof. López · Cine II",
  inicio: ec("2026-12-03T10:00"),
  fin: ec("2026-12-03T13:00"),
  clave: CLAVE_ADMIN,
  items: [{ tipo: "unidad", id: 302 }],
};
const PARA_ANA = {
  ...PROFESOR,
  para: "estudiante",
  estudianteId: ANA_TORRES,
  nota: "",
};

// Como `pedir`, con un doble de correo; espera los correos en segundo plano.
async function pedirConCorreo(supabase, metodo, ruta, cuerpo) {
  const enviados = [];
  const app = crearApp({
    supabase,
    reloj: () => AHORA,
    correo: { enviar: async (m) => enviados.push(m) },
    correosAdmin: ["santiago@usfq.edu.ec"],
    correoSeguridad: "seguridad@usfq.edu.ec",
  });
  const servidor = app.listen(0);
  try {
    const { port } = servidor.address();
    const r = await fetch(`http://127.0.0.1:${port}/api${ruta}`, {
      method: metodo,
      headers: {
        Authorization: "Bearer token-admin",
        "Content-Type": "application/json",
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const respuesta = { status: r.status, cuerpo: await r.json(), enviados };
    await Promise.all([...app.locals.correosEnCurso]);
    return respuesta;
  } finally {
    servidor.close();
  }
}

const crearLlamadas = (supabase) =>
  supabase.llamadas.rpc.filter((c) => c.nombre === "crear_reserva_admin");

describe("POST /api/admin/reservas (Spec 29)", () => {
  test("CA-29.1: la de un profesor queda aprobada, sin estudiante; solo seguridad y los admins reciben el PDF (Spec 37)", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const r = await pedirConCorreo(
      supabase,
      "POST",
      "/admin/reservas",
      PROFESOR,
    );
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.reserva.estado, "aprobada");
    assert.equal(r.cuerpo.reserva.profesor, true);
    assert.equal(r.cuerpo.reserva.estudiante, null);
    assert.equal(r.cuerpo.reserva.nombre, "Prof. López · Cine II");
    assert.deepEqual(r.cuerpo.reserva.items, [
      { tipo: "unidad", etiqueta: "Sony FS5 #2", cantidad: 1 },
    ]);
    assert.deepEqual(crearLlamadas(supabase)[0].args, {
      p_admin: "id-admin",
      p_estudiante: null,
      p_inicio: "2026-12-03T15:00:00.000Z",
      p_fin: "2026-12-03T18:00:00.000Z",
      p_nota: "Prof. López · Cine II",
      p_items: [{ tipo: "unidad", id: 302, cantidad: 1 }],
      p_clave: CLAVE_ADMIN,
    });
    // Spec 37 (RN-36): nace aprobada, así que seguridad y los admins reciben
    // el PDF y el Excel; ningún estudiante recibe nada.
    assert.deepEqual(
      r.enviados.map((m) => [
        m.para,
        m.asunto,
        m.adjuntos.map((a) => a.nombre),
      ]),
      [
        [
          ["santiago@usfq.edu.ec"],
          "Reserva aprobada · Prof. López · Cine II · jue 3 dic · 10:00 – jue 3 dic · 13:00",
          [
            `reserva-${r.cuerpo.reserva.id}.pdf`,
            `reserva-${r.cuerpo.reserva.id}.xlsx`,
          ],
        ],
        [
          "seguridad@usfq.edu.ec",
          "Reserva aprobada · Prof. López · Cine II · jue 3 dic · 10:00 – jue 3 dic · 13:00",
          [
            `reserva-${r.cuerpo.reserva.id}.pdf`,
            `reserva-${r.cuerpo.reserva.id}.xlsx`,
          ],
        ],
      ],
    );
    assert.ok(r.enviados[0].texto.includes("Profesor: Prof. López · Cine II"));

    // La bandeja la trae aprobada, con la nota como nombre.
    const aprobadas = await pedir(
      supabase,
      "GET",
      "/admin/reservas?estado=aprobada",
    );
    const suya = aprobadas.cuerpo.reservas.find(
      (x) => x.id === r.cuerpo.reserva.id,
    );
    assert.equal(suya.profesor, true);
    assert.equal(suya.nombre, "Prof. López · Cine II");
    assert.equal(
      aprobadas.cuerpo.reservas.find((x) => x.id === 7).profesor,
      false,
    );

    // «Cambios» dice que se creó ya aprobada.
    const detalle = await pedir(
      supabase,
      "GET",
      `/admin/reservas/${r.cuerpo.reserva.id}`,
    );
    assert.deepEqual(
      detalle.cuerpo.reserva.cambios.map((c) => [c.por, c.texto]),
      [["Santiago", "Creó la reserva ya aprobada."]],
    );
  });

  test("CA-29.2: mismas reglas de horario; con la unidad ocupada, 409, y no se crea nada", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasNueva(),
      ocupacion: [
        {
          tipo: "unidad",
          asset_id: 302,
          reserva_id: 7,
          reserva_inicio: "2026-12-03T15:00:00+00:00",
          reserva_fin: "2026-12-03T18:00:00+00:00",
          estudiante_nombre: "Ana Pérez",
        },
      ],
    });
    const domingo = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      {
        ...PROFESOR,
        inicio: ec("2026-12-06T10:00"),
        fin: ec("2026-12-06T13:00"),
      },
    );
    assert.equal(domingo.status, 400);
    assert.ok(domingo.cuerpo.detalles.inicio);
    const pasado = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      {
        ...PROFESOR,
        inicio: ec("2026-11-30T10:00"),
        fin: ec("2026-11-30T13:00"),
      },
    );
    assert.equal(pasado.status, 400);
    const choca = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      PROFESOR,
    );
    assert.equal(choca.status, 409);
    assert.equal(
      choca.cuerpo.error,
      "La Sony FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
    );
    assert.equal(crearLlamadas(supabase).length, 0);
  });

  test("CA-29.3: si la base ve un choque que la revisión no vio, 409 con el primero", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasNueva(),
      crearAdmin: {
        ok: false,
        motivo: "conflicto",
        conflictos: [
          {
            item_id: null,
            tipo: "unidad",
            id: 302,
            reserva_id: 9,
            estudiante_nombre: "Prof. Ruiz · Foto I",
            reserva_inicio: "2026-12-03T15:00:00+00:00",
            reserva_fin: "2026-12-03T18:00:00+00:00",
            kit_id: null,
            space_id: null,
            falta_product_id: null,
          },
        ],
      },
    });
    const r = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      PROFESOR,
    );
    const mensaje =
      "La Sony FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.";
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, mensaje);
    assert.deepEqual(r.cuerpo.detalles, { "unidad-302": mensaje });
  });

  test("CA-29.4: el Estudio de TV se incluye y el catálogo del admin lo trae", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const r = await pedir(supabase, "POST", "/admin/reservas", "token-admin", {
      ...PARA_ANA,
      items: [{ tipo: "espacio", id: 1 }],
    });
    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo.reserva.items, [
      { tipo: "espacio", etiqueta: "Estudio de TV", cantidad: 1 },
    ]);
    const catalogo = await pedir(
      supabase,
      "GET",
      `/admin/reservas/nueva/catalogo?inicio=${encodeURIComponent(ec("2026-12-03T10:00"))}&fin=${encodeURIComponent(ec("2026-12-03T13:00"))}`,
    );
    assert.equal(catalogo.status, 200);
    const tv = catalogo.cuerpo.pestanas.espacios.find((e) => e.id === 1);
    assert.equal(tv.soloProfesores, true);
    // El rango se valida como el del estudiante.
    const domingo = await pedir(
      supabase,
      "GET",
      `/admin/reservas/nueva/catalogo?inicio=${encodeURIComponent(ec("2026-12-06T10:00"))}&fin=${encodeURIComponent(ec("2026-12-06T13:00"))}`,
    );
    assert.equal(domingo.status, 400);
  });

  test("CA-29.5: la de un profesor sin nota, o sin «para», da 400 y no crea nada", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const sinNota = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      {
        ...PROFESOR,
        nota: "   ",
      },
    );
    assert.equal(sinNota.status, 400);
    assert.deepEqual(sinNota.cuerpo.detalles, {
      nota: "Escribe el profesor y la clase.",
    });
    const { para: _para, ...sinPara } = PROFESOR;
    const r = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      sinPara,
    );
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, {
      para: "Elige para quién es la reserva.",
    });
    assert.equal(crearLlamadas(supabase).length, 0);
  });

  test("CA-29.6: el correo del estudiante se comprueba con su mensaje exacto", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const destinatario = (correo) =>
      pedir(
        supabase,
        "GET",
        `/admin/reservas/nueva/destinatario?correo=${encodeURIComponent(correo)}`,
      );
    const casos = [
      [
        "santiago@usfq.edu.ec",
        "correo",
        "Ese correo no es de un estudiante. Usa uno que termina en @estud.usfq.edu.ec.",
      ],
      [
        "nadie@estud.usfq.edu.ec",
        "sin_cuenta",
        "No hay ninguna cuenta con ese correo.",
      ],
      [
        "bruno.andrade@estud.usfq.edu.ec",
        "bloqueada",
        "La cuenta de Bruno Andrade está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.",
      ],
      [
        "carla.mena@estud.usfq.edu.ec",
        "baja",
        "La cuenta de Carla Mena está dada de baja. No se le puede hacer una reserva.",
      ],
    ];
    for (const [correo, codigo, mensaje] of casos) {
      const r = await destinatario(correo);
      assert.equal(r.status, 422, correo);
      assert.equal(r.cuerpo.error, mensaje);
      assert.equal(r.cuerpo.codigo, codigo);
    }
    const ana = await destinatario("  ANA.TORRES@estud.usfq.edu.ec ");
    assert.equal(ana.status, 200);
    assert.deepEqual(ana.cuerpo, {
      id: ANA_TORRES,
      nombre: "Ana Torres",
      correo: "ana.torres@estud.usfq.edu.ec",
      semestre: 3,
    });

    const bloqueada = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-admin",
      {
        ...PARA_ANA,
        estudianteId: ELENA,
      },
    );
    assert.equal(bloqueada.status, 422);
    assert.equal(
      bloqueada.cuerpo.error,
      "La cuenta de Elena Vega está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.",
    );
    assert.equal(crearLlamadas(supabase).length, 0);
  });

  test("CA-29.7: la de Ana queda a su nombre y le llega «Tu reserva está aprobada»; la misma clave no repite", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const r = await pedirConCorreo(
      supabase,
      "POST",
      "/admin/reservas",
      PARA_ANA,
    );
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.reserva.estado, "aprobada");
    assert.equal(r.cuerpo.reserva.profesor, false);
    assert.deepEqual(r.cuerpo.reserva.estudiante, {
      id: ANA_TORRES,
      nombre: "Ana Torres",
      correo: "ana.torres@estud.usfq.edu.ec",
      semestre: 3,
    });
    assert.equal(crearLlamadas(supabase)[0].args.p_estudiante, ANA_TORRES);
    // Spec 37: también seguridad y los admins, con el PDF y el Excel; el de
    // Ana, sin adjuntos.
    assert.deepEqual(
      r.enviados.map((m) => [m.para, m.asunto.split(" · ")[0], !!m.adjuntos]),
      [
        ["ana.torres@estud.usfq.edu.ec", "Tu reserva está aprobada", false],
        [["santiago@usfq.edu.ec"], "Reserva aprobada", true],
        ["seguridad@usfq.edu.ec", "Reserva aprobada", true],
      ],
    );

    const otra = await pedirConCorreo(
      supabase,
      "POST",
      "/admin/reservas",
      PARA_ANA,
    );
    assert.equal(otra.status, 200);
    assert.equal(otra.cuerpo.reserva.id, r.cuerpo.reserva.id);
    assert.equal(otra.enviados.length, 0);
  });

  test("solo el admin crea reservas desde el panel", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasNueva() });
    const r = await pedir(
      supabase,
      "POST",
      "/admin/reservas",
      "token-ana",
      PROFESOR,
    );
    assert.equal(r.status, 403);
    const d = await pedir(
      supabase,
      "GET",
      "/admin/reservas/nueva/destinatario?correo=ana.torres%40estud.usfq.edu.ec",
      "token-ana",
    );
    assert.equal(d.status, 403);
  });
});

// ------------------------------------------------------------ Spec 36
// El score junto al semestre en la bandeja (CA-36.6, CA-36.7).

function tablasConScore() {
  const tablas = tablasBase();
  const inc = (id, perfil_id, tipo, fecha, extra = {}) => ({
    id,
    perfil_id,
    tipo,
    fecha,
    anula_id: null,
    ...extra,
  });
  tablas.incidencias = [
    // Ana, como en los wireframes: 80.
    inc(1, "id-ana", "no_retiro", "2026-11-20"),
    inc(2, "id-ana", "entrega_tardia", "2026-12-04"),
    inc(3, "id-ana", "bloqueo", "2026-12-04"),
    inc(4, "id-ana", "dano", "2026-12-09"),
    inc(5, "id-ana", "otra", "2026-12-10", { anula_id: 4 }),
    // Bruno: restan 135, así que 0.
    inc(6, "id-bruno", "dano", "2026-10-01"),
    inc(7, "id-bruno", "dano", "2026-10-02"),
    inc(8, "id-bruno", "extravio", "2026-10-03"),
    inc(9, "id-bruno", "multa", "2026-10-04"),
    inc(10, "id-bruno", "no_retiro", "2026-10-05"),
    inc(11, "id-bruno", "no_retiro", "2026-10-06"),
    inc(12, "id-bruno", "entrega_tardia", "2026-10-20"),
    inc(13, "id-bruno", "bloqueo", "2026-11-20"),
  ];
  tablas.reservas.push(
    {
      id: 44,
      estudiante_id: "id-ana",
      estado: "pendiente",
      inicio: ec("2026-12-08T09:00"),
      fin: ec("2026-12-08T11:00"),
      nota: null,
    },
    {
      id: 45,
      estudiante_id: null,
      creada_por: "id-admin",
      estado: "pendiente",
      inicio: ec("2026-12-09T09:00"),
      fin: ec("2026-12-09T11:00"),
      nota: "Prof. López · Cine II",
    },
  );
  tablas.reserva_items.push(
    { id: 106, reserva_id: 44, tipo: "unidad", asset_id: 302, cantidad: 1 },
    { id: 107, reserva_id: 45, tipo: "espacio", space_id: 2, cantidad: 1 },
  );
  return tablas;
}

describe("Score en la bandeja (Spec 36)", () => {
  test("CA-36.6: Ana y Bruno traen su id y su score; el profesor no; una sola lectura de incidencias", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasConScore() });
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    const porId = new Map(r.cuerpo.reservas.map((x) => [x.id, x]));
    assert.deepEqual(porId.get(44).estudiante, {
      id: "id-ana",
      nombre: "Ana Pérez",
      correo: "ana.perez@estud.usfq.edu.ec",
      semestre: 5,
      score: 80,
    });
    assert.equal(porId.get(41).estudiante.id, "id-bruno");
    assert.equal(porId.get(41).estudiante.score, 0);
    assert.equal(porId.get(43).estudiante.score, 0);
    // Carla no tiene incidencias.
    assert.equal(porId.get(42).estudiante.score, 100);
    assert.equal(porId.get(45).profesor, true);
    assert.equal(porId.get(45).estudiante, null);
    assert.equal(JSON.stringify(porId.get(45)).includes("score"), false);

    const lecturas = supabase.llamadas.tablas.filter(
      (t) => t.nombre === "incidencias",
    );
    assert.equal(lecturas.length, 1);
  });

  test("CA-36.6: también en aprobadas y canceladas", async () => {
    const tablas = tablasConScore();
    tablas.reservas.push({
      id: 46,
      estudiante_id: "id-ana",
      estado: "cancelada",
      inicio: ec("2026-12-10T09:00"),
      fin: ec("2026-12-10T11:00"),
      nota: null,
    });
    tablas.reserva_eventos.push(
      {
        id: 460,
        reserva_id: 46,
        estado_anterior: "pendiente",
        estado_nuevo: "aprobada",
        hecho_por: "id-admin",
        hecho_en: "2026-11-30T15:00:00Z",
        cambios: null,
      },
      {
        id: 461,
        reserva_id: 46,
        estado_anterior: "aprobada",
        estado_nuevo: "cancelada",
        hecho_por: "id-ana",
        hecho_en: "2026-11-30T16:00:00Z",
        cambios: null,
      },
    );
    for (const estado of ["aprobada", "cancelada"]) {
      const r = await pedir(
        crearSupabaseFalso({ tablas: structuredClone(tablas) }),
        "GET",
        `/admin/reservas?estado=${estado}`,
      );
      assert.equal(r.status, 200, estado);
      const ana = r.cuerpo.reservas.filter(
        (x) => x.estudiante?.id === "id-ana",
      );
      assert.ok(ana.length > 0, estado);
      for (const x of ana) assert.equal(x.estudiante.score, 80, estado);
    }
  });

  test("CA-36.6: sin reservas de estudiante, no lee incidencias", async () => {
    const tablas = tablasConScore();
    tablas.reservas = tablas.reservas.filter((x) => x.estudiante_id === null);
    const supabase = crearSupabaseFalso({ tablas });
    const r = await bandeja(supabase);
    assert.equal(r.status, 200);
    assert.equal(
      supabase.llamadas.tablas.filter((t) => t.nombre === "incidencias").length,
      0,
    );
  });

  test("CA-36.7: un estudiante recibe 403 y nada lee incidencias", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasConScore() });
    const r = await bandeja(supabase, "token-ana");
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.reservas, undefined);
    assert.equal(
      supabase.llamadas.tablas.filter((t) => t.nombre === "incidencias").length,
      0,
    );
  });
});

describe("Spec 37: correos al modificar una reserva aprobada (CA-37.4)", () => {
  test("CA-37.4: Carla recibe la reserva actualizada; seguridad y los admins, «Reserva modificada» con el PDF y el Excel", async () => {
    const tablas = tablasEdicion();
    tablas.reserva_eventos.push({
      id: 1,
      reserva_id: 44,
      estado_anterior: "pendiente",
      estado_nuevo: "aprobada",
      hecho_por: "id-admin",
      hecho_en: ec("2026-12-01T14:20"),
      cambios: null,
    });
    const supabase = crearSupabaseFalso({ tablas });
    const r = await pedirConCorreo(
      supabase,
      "PUT",
      "/admin/reservas/44/items",
      {
        items: [
          { tipo: "unidad", id: 302 },
          { tipo: "unidad", id: 314 },
        ],
      },
    );
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.enviados.map((m) => [m.destino, m.asunto.split(" · ")[0]]),
      [
        ["estudiante", "Tu reserva cambió"],
        ["admins", "Reserva modificada"],
        ["seguridad", "Reserva modificada"],
      ],
    );
    const [alumna, ...otros] = r.enviados;
    assert.equal(alumna.adjuntos, undefined);
    assert.ok(alumna.texto.includes("- Tascam DR-40 #4"), alumna.texto);
    for (const m of otros) {
      assert.deepEqual(
        m.adjuntos.map((a) => a.nombre),
        ["reserva-44.pdf", "reserva-44.xlsx"],
      );
      assert.equal(m.adjuntos[0].contenido.subarray(0, 4).toString(), "%PDF");
      assert.ok(m.texto.includes("reemplazan a los anteriores"));
    }
  });

  test("CA-37.4: guardar una aprobada sin cambios no envía ningún correo", async () => {
    const supabase = crearSupabaseFalso({
      tablas: tablasEdicion(),
      modificar: { ok: true, sin_cambios: true },
    });
    const r = await pedirConCorreo(
      supabase,
      "PUT",
      "/admin/reservas/44/items",
      {
        items: [
          { tipo: "unidad", id: 302 },
          { tipo: "cantidad", id: 5, cantidad: 2 },
          { tipo: "espacio", id: 2 },
        ],
      },
    );
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.estado, "aprobada");
    assert.equal(r.enviados.length, 0);
  });

  test("CA-37.4: modificar una pendiente no envía ningún correo", async () => {
    const supabase = crearSupabaseFalso({ tablas: tablasEdicion() });
    const r = await pedirConCorreo(
      supabase,
      "PUT",
      "/admin/reservas/41/items",
      {
        items: [{ tipo: "unidad", id: 183 }],
      },
    );
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reserva.estado, "pendiente");
    assert.equal(r.enviados.length, 0);
  });
});
