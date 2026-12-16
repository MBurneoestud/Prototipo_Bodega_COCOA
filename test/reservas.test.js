const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// POST /api/reservas (Spec 09, CA-09.1 a CA-09.7).

const MSG = {
  revisa: "Revisa tu reserva.",
  admin: "Solo los estudiantes envían solicitudes.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  soloProfesores: "Ese espacio no se puede reservar desde tu cuenta.",
  ocupada:
    "La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.",
  mantenimiento: "La Oculus quest #3 está en mantenimiento. Elige otra unidad.",
  cantidad: "Solo quedan 13 Avenger Steel Baby Stand libres en tus fechas.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
};

const AHORA = new Date("2026-12-01T15:00:00Z"); // mar 1 dic, 10:00 en Ecuador
const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const CLAVE = "3f0c9a52-6d1e-4c7a-9b8e-2a1d4e5f6a7b";

const USUARIOS = {
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [{ id: "id-ana", bloqueado_hasta: null, dado_de_baja_en: null }],
    feriados: [{ fecha: "2026-12-25" }],
    configuracion_bodega: [{ id: 1, fin_semestre: "2026-12-18" }],
    horarios_especiales: [],
    v_catalogo_estudiante: [
      { id: 18, name: "Oculus quest", tipo: "unidad", cantidad_total: 0 },
      {
        id: 5,
        name: "Avenger Steel Baby Stand",
        tipo: "cantidad",
        cantidad_total: 18,
      },
    ],
    v_unidades_estudiante: [
      {
        id: 181,
        product_id: 18,
        unit_number: 1,
        etiqueta: "#1",
        status: "disponible",
      },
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
        status: "mantenimiento",
      },
    ],
    v_kits: [{ id: 4, name: "KIT Sony PXW-Z90V #1" }],
    spaces: [
      {
        id: 1,
        name: "Estudio de TV",
        status: "disponible",
        solo_profesores_admin: true,
      },
      {
        id: 2,
        name: "Estudio Podcast",
        status: "disponible",
        solo_profesores_admin: false,
      },
    ],
    reservas: [],
    reserva_items: [],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select().eq().order().maybeSingle())
// y las RPC `ocupacion` (devuelve las filas configuradas) y `crear_reserva`
// (crea la reserva y sus ítems; con una clave repetida devuelve la existente).
function crearSupabaseFalso({ ocupacion = [], falla = null } = {}) {
  const tablas = tablasBase();
  const llamadas = { rpc: [], tablas: [] };
  let siguienteId = 41;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let columnas = null;
    const ejecutar = (unica) => {
      llamadas.tablas.push({ nombre, columnas });
      if (falla === nombre)
        return { data: null, error: { message: `${nombre} falló` } };
      const filas = tablas[nombre]
        .filter((f) => filtros.every(([col, v]) => f[col] === v))
        .map((f) => ({ ...f }));
      return { data: unica ? (filas[0] ?? null) : filas, error: null };
    };
    const c = {
      select(cols) {
        columnas = cols;
        return c;
      },
      eq(col, valor) {
        filtros.push([col, valor]);
        return c;
      },
      order() {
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
    if (nombre === "ocupacion") return { data: ocupacion, error: null };
    assert.equal(nombre, "crear_reserva");
    const previa = tablas.reservas.find(
      (r) =>
        r.estudiante_id === args.p_estudiante && r.clave_envio === args.p_clave,
    );
    if (previa) return { data: previa.id, error: null };
    const id = siguienteId++;
    tablas.reservas.push({
      id,
      estudiante_id: args.p_estudiante,
      inicio: args.p_inicio.replace(".000Z", "+00:00"),
      fin: args.p_fin.replace(".000Z", "+00:00"),
      nota: args.p_nota,
      estado: "pendiente",
      clave_envio: args.p_clave,
    });
    for (const it of args.p_items) {
      tablas.reserva_items.push({
        reserva_id: id,
        tipo: it.tipo,
        asset_id: it.tipo === "unidad" ? it.id : null,
        product_id: it.tipo === "cantidad" ? it.id : null,
        kit_id: it.tipo === "kit" ? it.id : null,
        space_id: it.tipo === "espacio" ? it.id : null,
        cantidad: it.cantidad,
      });
    }
    return { data: id, error: null };
  }

  const supabase = {
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        if (!user)
          return {
            data: { user: null },
            error: { status: 403, message: "invalid JWT" },
          };
        return { data: { user }, error: null };
      },
    },
    from,
    rpc,
  };
  return { supabase, tablas, llamadas };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(doble) {
  const app = crearApp({ supabase: doble.supabase, reloj: () => AHORA });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  return `http://127.0.0.1:${servidor.address().port}`;
}

async function enviar(base, cuerpo, token = "token-ana") {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await fetch(`${base}/api/reservas`, {
    method: "POST",
    headers,
    body: JSON.stringify(cuerpo),
  });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

const solicitud = (cambios = {}) => ({
  inicio: ec("2026-12-03T09:00"),
  fin: ec("2026-12-04T17:00"),
  nota: "Para el corto de Cine II",
  clave: CLAVE,
  items: [
    { tipo: "unidad", id: 182 },
    { tipo: "kit", id: 4 },
    { tipo: "espacio", id: 2 },
  ],
  ...cambios,
});

const llamadasA = (doble, nombre) =>
  doble.llamadas.rpc.filter((l) => l.nombre === nombre);

describe("POST /api/reservas · envío correcto (CA-09.1)", () => {
  test("tres ítems libres con nota: 201, crear_reserva con esos ítems y pendiente", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(base, solicitud());
    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo, {
      reserva: {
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
      },
    });
    assert.deepEqual(llamadasA(doble, "crear_reserva"), [
      {
        nombre: "crear_reserva",
        args: {
          p_estudiante: "id-ana",
          p_inicio: "2026-12-03T14:00:00.000Z",
          p_fin: "2026-12-04T22:00:00.000Z",
          p_nota: "Para el corto de Cine II",
          p_items: [
            { tipo: "unidad", id: 182, cantidad: 1 },
            { tipo: "kit", id: 4, cantidad: 1 },
            { tipo: "espacio", id: 2, cantidad: 1 },
          ],
          p_clave: CLAVE,
        },
      },
    ]);
    // Revisa la ocupación del mismo rango antes de crear (S5).
    assert.deepEqual(llamadasA(doble, "ocupacion")[0].args, {
      p_inicio: "2026-12-03T14:00:00.000Z",
      p_fin: "2026-12-04T22:00:00.000Z",
    });
  });

  test("sin nota: 201 y la nota va null (CA-3.4.2)", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(base, solicitud({ nota: undefined }));
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.reserva.nota, null);
    assert.equal(llamadasA(doble, "crear_reserva")[0].args.p_nota, null);
  });

  test("un ítem por cantidad sale con su etiqueta «3 × …»", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "cantidad", id: 5, cantidad: 3 }] }),
    );
    assert.equal(r.status, 201);
    assert.deepEqual(r.cuerpo.reserva.items, [
      {
        tipo: "cantidad",
        etiqueta: "3 × Avenger Steel Baby Stand",
        cantidad: 3,
      },
    ]);
  });
});

describe("POST /api/reservas · disponibilidad (CA-09.2, CA-09.6)", () => {
  const ocupacionDe = (fila) => ({
    tipo: "unidad",
    asset_id: null,
    product_id: null,
    kit_id: null,
    space_id: null,
    cantidad: 1,
    reserva_id: 90,
    reserva_inicio: "2026-12-03T15:00:00+00:00",
    reserva_fin: "2026-12-03T18:00:00+00:00",
    estudiante_nombre: "Ana",
    ...fila,
  });

  test("la #2 ocupada por una aprobada: 409 con su mensaje y sin crear nada", async () => {
    const doble = crearSupabaseFalso({
      ocupacion: [ocupacionDe({ asset_id: 182 })],
    });
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({
        inicio: ec("2026-12-03T11:00"),
        fin: ec("2026-12-03T12:00"),
      }),
    );
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.ocupada);
    assert.deepEqual(r.cuerpo.detalles, { "unidad-182": MSG.ocupada });
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("una unidad en mantenimiento: 409", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "unidad", id: 183 }] }),
    );
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.mantenimiento);
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("14 Avenger con 13 libres: 409", async () => {
    const doble = crearSupabaseFalso({
      ocupacion: [
        ocupacionDe({ tipo: "cantidad", product_id: 5, cantidad: 5 }),
      ],
    });
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "cantidad", id: 5, cantidad: 14 }] }),
    );
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.cantidad);
  });

  test("varios ítems que fallan: el error es el primero y detalles los trae todos", async () => {
    const doble = crearSupabaseFalso({
      ocupacion: [ocupacionDe({ asset_id: 182 })],
    });
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({
        items: [
          { tipo: "unidad", id: 183 },
          { tipo: "unidad", id: 182 },
        ],
      }),
    );
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.mantenimiento);
    assert.deepEqual(Object.keys(r.cuerpo.detalles), [
      "unidad-183",
      "unidad-182",
    ]);
  });
});

describe("POST /api/reservas · kit sin piezas (Spec 25, CA-25.1)", () => {
  // El kit 4 lleva una Oculus; la #1 es pieza de otro kit aprobado y la #2 está
  // suelta en otra aprobada (la #3, en mantenimiento).
  const ocupada = (asset_id, kit_id = null) => ({
    tipo: "unidad",
    asset_id,
    product_id: null,
    kit_id,
    space_id: null,
    cantidad: 1,
    reserva_id: 90,
    reserva_inicio: "2026-12-03T15:00:00+00:00",
    reserva_fin: "2026-12-03T18:00:00+00:00",
    estudiante_nombre: "Ana",
  });
  const conPiezas = (doble) => {
    doble.tablas.v_kits[0].items = [
      { product_id: 18, product: "Oculus quest", quantity: 1 },
    ];
    return doble;
  };

  test("sin una Oculus libre: 409 con el componente que falta", async () => {
    const doble = conPiezas(
      crearSupabaseFalso({ ocupacion: [ocupada(181, 7), ocupada(182)] }),
    );
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "kit", id: 4 }] }),
    );
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "Al KIT Sony PXW-Z90V #1 le falta un Oculus quest libre en tus fechas. Elige otro kit o cambia las fechas.",
    );
    assert.deepEqual(Object.keys(r.cuerpo.detalles), ["kit-4"]);
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("con una Oculus libre: 201", async () => {
    const doble = conPiezas(
      crearSupabaseFalso({ ocupacion: [ocupada(181, 7)] }),
    );
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "kit", id: 4 }] }),
    );
    assert.equal(r.status, 201);
  });
});

describe("POST /api/reservas · envío doble (CA-09.3)", () => {
  test("dos POST con la misma clave: 201 y luego 200 con el mismo id", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const primero = await enviar(base, solicitud());
    const segundo = await enviar(base, solicitud());
    assert.equal(primero.status, 201);
    assert.equal(segundo.status, 200);
    assert.equal(segundo.cuerpo.reserva.id, primero.cuerpo.reserva.id);
    assert.deepEqual(segundo.cuerpo, primero.cuerpo);
    assert.equal(doble.tablas.reservas.length, 1);
    assert.equal(llamadasA(doble, "crear_reserva").length, 1);
  });
});

describe("POST /api/reservas · cuerpo no válido (CA-09.4)", () => {
  const casos = [
    ["items vacío", { items: [] }, "items"],
    [
      "la misma unidad dos veces",
      {
        items: [
          { tipo: "unidad", id: 182 },
          { tipo: "unidad", id: 182 },
        ],
      },
      "items",
    ],
    [
      "cantidad 0",
      { items: [{ tipo: "cantidad", id: 5, cantidad: 0 }] },
      "items",
    ],
    ["una nota de 501 caracteres", { nota: "a".repeat(501) }, "nota"],
    ["una clave que no es uuid", { clave: "doble" }, "clave"],
    ["un inicio a las 09:15", { inicio: ec("2026-12-03T09:15") }, "inicio"],
  ];
  for (const [nombre, cambios, campo] of casos) {
    test(`${nombre}: 400 con detalles.${campo} y sin crear nada`, async () => {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await enviar(base, solicitud(cambios));
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.error, MSG.revisa);
      assert.ok(r.cuerpo.detalles[campo], JSON.stringify(r.cuerpo));
      assert.equal(llamadasA(doble, "crear_reserva").length, 0);
    });
  }

  test("un ítem que no existe: 400 sin crear nada", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "kit", id: 77 }] }),
    );
    assert.equal(r.status, 400);
    assert.ok(r.cuerpo.detalles["kit-77"]);
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });
});

describe("POST /api/reservas · permisos", () => {
  test("un espacio solo para profesores y admin: 400 (CA-09.5, CA-2.4.3)", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "espacio", id: 1 }] }),
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, MSG.soloProfesores);
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("un admin: 403 (CA-09.7)", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await enviar(base, solicitud(), "token-admin");
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.error, MSG.admin);
    assert.equal(doble.llamadas.rpc.length, 0);
  });

  test("sin sesión: 401", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await enviar(base, solicitud(), null);
    assert.equal(r.status, 401);
    assert.equal(r.cuerpo.error, MSG.sesion);
  });

  test("si crear_reserva falla: 500 con el mensaje genérico", async (t) => {
    t.mock.method(console, "error", () => {});
    const base = await levantar(crearSupabaseFalso({ falla: "crear_reserva" }));
    const r = await enviar(base, solicitud());
    assert.equal(r.status, 500);
    assert.equal(r.cuerpo.error, MSG.inesperado);
  });
});

describe("POST /api/reservas · estaciones (Spec 23, CA-23.5)", () => {
  function conLaboratorio(doble) {
    doble.tablas.v_catalogo_estudiante.push({
      id: 90,
      name: "Estación · Laboratorio MS-204",
      tipo: "unidad",
      cantidad_total: 0,
    });
    doble.tablas.v_unidades_estudiante.push({
      id: 902,
      product_id: 90,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
      space_id: 4,
    });
    doble.tablas.spaces.push({
      id: 4,
      name: "Laboratorio MS-204",
      status: "disponible",
      solo_profesores_admin: false,
    });
    return doble;
  }

  test("la estación 2 y el espacio completo, en solicitudes aparte: 201 las dos", async () => {
    const doble = conLaboratorio(crearSupabaseFalso());
    const base = await levantar(doble);
    const estacion = await enviar(
      base,
      solicitud({ items: [{ tipo: "unidad", id: 902 }] }),
    );
    assert.equal(estacion.status, 201);
    assert.deepEqual(estacion.cuerpo.reserva.items, [
      {
        tipo: "unidad",
        etiqueta: "Laboratorio MS-204 · estación 2",
        cantidad: 1,
      },
    ]);
    const completo = await enviar(
      base,
      solicitud({
        clave: "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d",
        items: [{ tipo: "espacio", id: 4 }],
      }),
    );
    assert.equal(completo.status, 201);
    assert.deepEqual(completo.cuerpo.reserva.items, [
      // Spec 25 (CA-25.8): un espacio con estaciones se nombra «(completo)».
      {
        tipo: "espacio",
        etiqueta: "Laboratorio MS-204 (completo)",
        cantidad: 1,
      },
    ]);
  });

  // Spec 25 (CA-25.5, CA-25.6): la ruta cruza la estación con su espacio.
  const ocupaDe = (fila) => ({
    asset_id: null,
    product_id: null,
    kit_id: null,
    space_id: null,
    cantidad: 1,
    reserva_id: 90,
    reserva_inicio: "2026-12-03T15:00:00+00:00",
    reserva_fin: "2026-12-03T18:00:00+00:00",
    estudiante_nombre: "Ana",
    ...fila,
  });

  test("la estación con el laboratorio aprobado completo: 409 (CA-25.5)", async () => {
    const doble = conLaboratorio(
      crearSupabaseFalso({
        ocupacion: [ocupaDe({ tipo: "espacio", space_id: 4 })],
      }),
    );
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "unidad", id: 902 }] }),
    );
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "Laboratorio MS-204 · estación 2 ya no está libre de 10:00 a 13:00: el laboratorio está reservado completo. Elige otra estación o cambia las fechas.",
    );
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("el laboratorio completo con una estación aprobada: 409 (CA-25.6)", async () => {
    const doble = conLaboratorio(
      crearSupabaseFalso({
        ocupacion: [ocupaDe({ tipo: "unidad", asset_id: 902 })],
      }),
    );
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "espacio", id: 4 }] }),
    );
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "Laboratorio MS-204 completo ya no está libre de 10:00 a 13:00: una de sus estaciones está reservada. Elige una estación libre o cambia las fechas.",
    );
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("una estación de un espacio solo para profesores: 400", async () => {
    const doble = conLaboratorio(crearSupabaseFalso());
    doble.tablas.spaces.find((e) => e.id === 4).solo_profesores_admin = true;
    const base = await levantar(doble);
    const r = await enviar(
      base,
      solicitud({ items: [{ tipo: "unidad", id: 902 }] }),
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles["unidad-902"], MSG.soloProfesores);
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });
});

describe("Spec 42 · enviar una solicitud en inglés (CA-42.13)", () => {
  async function enviarEn(base, cuerpo) {
    const r = await fetch(`${base}/api/reservas`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer token-ana",
        "X-Idioma": "en",
      },
      body: JSON.stringify(cuerpo),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  }
  const conNombreEn = () => {
    const doble = crearSupabaseFalso({
      ocupacion: [
        {
          tipo: "unidad",
          asset_id: 182,
          product_id: null,
          kit_id: null,
          space_id: null,
          cantidad: 1,
          reserva_id: 90,
          reserva_inicio: "2026-12-03T15:00:00+00:00",
          reserva_fin: "2026-12-04T18:00:00+00:00",
        },
      ],
    });
    doble.tablas.v_catalogo_estudiante[0].name_en = "Oculus Quest headset";
    return doble;
  };

  test("un ítem que ya no está libre: 409 en inglés, con su nombre en inglés y fechas en inglés", async () => {
    const doble = conNombreEn();
    const base = await levantar(doble);
    const r = await enviarEn(base, solicitud());
    assert.equal(r.status, 409);
    const mensaje =
      "The Oculus Quest headset #2 is no longer free from Thu Dec 3 · 10:00 to Fri Dec 4 · 13:00. Choose another unit or change the dates.";
    assert.equal(r.cuerpo.error, mensaje);
    assert.deepEqual(r.cuerpo.detalles, { "unidad-182": mensaje });
    assert.equal(llamadasA(doble, "crear_reserva").length, 0);
  });

  test("en español, el mismo caso da el mensaje de hoy", async () => {
    const base = await levantar(conNombreEn());
    const r = await enviar(base, solicitud());
    assert.equal(
      r.cuerpo.error,
      "La Oculus quest #2 ya no está libre del jue 3 dic · 10:00 al vie 4 dic · 13:00. Elige otra unidad o cambia las fechas.",
    );
  });

  test("un cuerpo no válido: 400 con cada mensaje de campo en inglés", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await enviarEn(
      base,
      solicitud({ items: [], clave: "x", fin: ec("2026-12-21T17:00") }),
    );
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo, {
      error: "Check your booking.",
      detalles: {
        rango: "You can book until Friday, December 18.",
        items: "Add at least one item to your booking.",
        clave: "Open “Review and send” again and try again.",
      },
    });
  });

  test("201: la respuesta trae los nombres en inglés; el kit, su nombre propio", async () => {
    const doble = crearSupabaseFalso();
    doble.tablas.v_catalogo_estudiante[0].name_en = "Oculus Quest headset";
    const base = await levantar(doble);
    const r = await enviarEn(base, solicitud());
    assert.equal(r.status, 201);
    assert.deepEqual(
      r.cuerpo.reserva.items.map((i) => i.etiqueta),
      ["Oculus Quest headset #2", "KIT Sony PXW-Z90V #1", "Estudio Podcast"],
    );
  });

  test("los mensajes en es y en tienen las mismas claves", () => {
    const { MENSAJES, MENSAJES_MIAS } = require("../src/routes/reservas");
    const solicitudes = require("../src/dominio/solicitud");
    const horario = require("../src/dominio/horario");
    const catalogo = require("../src/routes/catalogo");
    const errores = require("../src/errores");
    for (const grupo of [
      MENSAJES,
      MENSAJES_MIAS,
      solicitudes.MENSAJES_IDIOMA,
      solicitudes.AVISOS,
      horario.MENSAJES,
      catalogo.MENSAJES,
      errores.MENSAJES,
    ]) {
      assert.deepEqual(
        Object.keys(grupo.en).sort(),
        Object.keys(grupo.es).sort(),
      );
    }
  });
});
