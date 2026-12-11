const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Horario, feriados, fin de semestre y horarios especiales (Spec 24,
// CA-24.1 a CA-24.9) con un doble de Supabase.

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  hora: "Usa una hora en punto o y media: 08:30.",
  dias: "Marca al menos un día.",
  orden: "Pon un fin después del inicio.",
  general: "El horario general no se guardó.",
  feriado: "La bodega no atiende ese día porque es feriado.",
  repetido: "Ese día ya es feriado.",
  finde: "La bodega no atiende los fines de semana.",
};

const UUID = "0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
// mié 2 dic 2026, 10:00 en Ecuador.
const AHORA = new Date("2026-12-02T15:00:00Z");
const ec = (fechaHora) => `${fechaHora}:00-05:00`;

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

const espacio = (id, name, extra = {}) => ({
  id,
  name,
  name_en: null,
  description: null,
  status: "disponible",
  solo_profesores_admin: false,
  image_path: null,
  ...extra,
});

function tablasBase() {
  return {
    perfiles: [],
    configuracion_bodega: [
      {
        id: 1,
        fin_semestre: "2026-12-18",
        dias: [1, 2, 3, 4, 5],
        desde: "08:30",
        hasta: "17:00",
      },
    ],
    feriados: [
      { fecha: "2026-11-02", nombre: "Difuntos" },
      { fecha: "2027-01-01", nombre: "Año Nuevo" },
    ],
    horarios_especiales: [],
    v_catalogo_estudiante: [
      {
        id: 30,
        name: "Tascam DR-40",
        description: null,
        grupo: "audio",
        tipo: "unidad",
        cantidad_total: 0,
        image_url: null,
        image_url_2: null,
      },
    ],
    v_unidades_estudiante: [
      {
        id: 302,
        product_id: 30,
        unit_number: 2,
        etiqueta: "#2",
        status: "disponible",
        space_id: null,
      },
    ],
    v_kits: [
      {
        id: 1,
        name: "KIT Sony",
        description: null,
        image_url: null,
        items: [],
      },
    ],
    products: [{ id: 30, name: "Tascam DR-40", space_id: null }],
    spaces: [
      espacio(1, "Estudio de TV", { solo_profesores_admin: true }),
      espacio(2, "Estudio Podcast"),
      espacio(5, "Sala de sonido"),
      espacio(6, "Sala vieja", { status: "baja" }),
    ],
    reservas: [],
  };
}

// Doble de Supabase: tablas en memoria (select, insert, update y delete con
// eq/order/maybeSingle/single; feriados.fecha es la clave → 23505) y las RPC
// ocupacion, crear_reserva y guardar_horario_especial (lógica de la 013).
function crearSupabaseFalso(tablas = tablasBase()) {
  const llamadas = { rpc: [] };
  let siguienteId = 100;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let operacion = "select";
    let datosOp = null;
    const c = {
      select: () => c,
      order: () => c,
      insert(fila) {
        operacion = "insert";
        datosOp = fila;
        return c;
      },
      update(cambios) {
        operacion = "update";
        datosOp = cambios;
        return c;
      },
      delete() {
        operacion = "delete";
        return c;
      },
      eq(col, valor) {
        filtros.push((f) => f[col] === valor);
        return c;
      },
      ejecutar() {
        if (operacion === "insert") {
          if (
            nombre === "feriados" &&
            tablas.feriados.some((f) => f.fecha === datosOp.fecha)
          ) {
            return { data: null, error: { code: "23505", message: "pk" } };
          }
          tablas[nombre].push({ ...datosOp });
          return { data: [{ ...datosOp }], error: null };
        }
        const filas = tablas[nombre].filter((f) =>
          filtros.every((fn) => fn(f)),
        );
        if (operacion === "update")
          for (const f of filas) Object.assign(f, datosOp);
        if (operacion === "delete") {
          tablas[nombre] = tablas[nombre].filter((f) => !filas.includes(f));
        }
        return { data: filas.map((f) => ({ ...f })), error: null };
      },
      maybeSingle() {
        const r = c.ejecutar();
        return Promise.resolve(
          r.error ? r : { data: r.data[0] ?? null, error: null },
        );
      },
      single() {
        return c.maybeSingle();
      },
      then(resolver, rechazar) {
        return Promise.resolve(c.ejecutar()).then(resolver, rechazar);
      },
    };
    return c;
  }

  const rpcs = {
    ocupacion: () => [],
    crear_reserva: () => 77,
    guardar_horario_especial({ p_product_id, p_space_id, p_tramos }) {
      const existe =
        p_product_id != null
          ? tablas.products.some(
              (p) => p.id === p_product_id && p.space_id == null,
            )
          : tablas.spaces.some(
              (s) => s.id === p_space_id && s.status !== "baja",
            );
      if (!existe) return { ok: false, motivo: "no_existe" };
      tablas.horarios_especiales = tablas.horarios_especiales.filter(
        (t) => !(t.product_id === p_product_id && t.space_id === p_space_id),
      );
      for (const t of p_tramos) {
        tablas.horarios_especiales.push({
          id: siguienteId++,
          product_id: p_product_id,
          space_id: p_space_id,
          ...t,
        });
      }
      return { ok: true };
    },
  };

  return {
    tablas,
    llamadas,
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        if (!user)
          return { data: { user: null }, error: { status: 403, message: "x" } };
        return { data: { user }, error: null };
      },
    },
    from,
    async rpc(nombre, params) {
      llamadas.rpc.push({ nombre, params });
      assert.ok(nombre in rpcs, `rpc inesperada: ${nombre}`);
      return { data: rpcs[nombre](params), error: null };
    },
    storage: {
      from: () => ({
        getPublicUrl: (r) => ({ data: { publicUrl: `https://x/${r}` } }),
      }),
    },
  };
}

async function pedir(
  supabase,
  metodo,
  ruta,
  { token = "token-admin", cuerpo } = {},
) {
  const app = crearApp({ supabase, reloj: () => AHORA });
  const servidor = app.listen(0);
  try {
    await new Promise((r) => servidor.once("listening", r));
    const { port } = servidor.address();
    const r = await fetch(`http://127.0.0.1:${port}/api${ruta}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${token}`,
        ...(cuerpo !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
    const textoCuerpo = await r.text();
    return {
      status: r.status,
      cuerpo: textoCuerpo ? JSON.parse(textoCuerpo) : null,
    };
  } finally {
    servidor.close();
  }
}

const catalogo = (sb, inicio, fin) =>
  pedir(
    sb,
    "GET",
    `/catalogo?inicio=${encodeURIComponent(inicio)}&fin=${encodeURIComponent(fin)}`,
    { token: "token-ana" },
  );

const reservar = (sb, inicio, fin, items) =>
  pedir(sb, "POST", "/reservas", {
    token: "token-ana",
    cuerpo: { inicio, fin, items, clave: UUID },
  });

const PODCAST = [
  { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
  { dias: [6], desde: "09:00", hasta: "13:00" },
];
const SALA = [{ dias: [1, 2, 3, 4, 5], desde: "14:00", hasta: "17:00" }];

describe("CA-24.1 · horario por defecto", () => {
  const HORARIO = { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" };

  test("GET /api/horario y GET /api/admin/horario traen el general de la base", async () => {
    const sb = crearSupabaseFalso();
    const est = await pedir(sb, "GET", "/horario", { token: "token-ana" });
    assert.equal(est.status, 200);
    assert.deepEqual(est.cuerpo.horario, HORARIO);
    assert.deepEqual(est.cuerpo.especiales, []);

    const adm = await pedir(sb, "GET", "/admin/horario");
    assert.equal(adm.status, 200);
    assert.deepEqual(adm.cuerpo, {
      horario: HORARIO,
      finSemestre: "2026-12-18",
      // Solo los que vienen, por fecha.
      feriados: [{ fecha: "2027-01-01", nombre: "Año Nuevo" }],
    });
  });

  test("un retiro el jue 3 dic · 08:30 sigue siendo válido", async () => {
    const r = await catalogo(
      crearSupabaseFalso(),
      ec("2026-12-03T08:30"),
      ec("2026-12-03T10:00"),
    );
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.soloEspacios, undefined);
  });
});

describe("CA-24.2 · horario general", () => {
  const casos = [
    [{ dias: [1], desde: "08:45", hasta: "17:00" }, "desde", MSG.hora],
    [{ dias: [], desde: "08:30", hasta: "17:00" }, "dias", MSG.dias],
    [{ dias: [1], desde: "09:00", hasta: "08:00" }, "hasta", MSG.orden],
  ];
  for (const [cuerpo, campo, mensaje] of casos) {
    test(`400 en detalles.${campo} y no guarda nada`, async () => {
      const sb = crearSupabaseFalso();
      const r = await pedir(sb, "PUT", "/admin/horario/general", { cuerpo });
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.error, MSG.general);
      assert.equal(r.cuerpo.detalles[campo], mensaje);
      assert.equal(sb.tablas.configuracion_bodega[0].desde, "08:30");
      assert.deepEqual(sb.tablas.configuracion_bodega[0].dias, [1, 2, 3, 4, 5]);
    });
  }

  test("con hasta 16:00 responde 200 y un retiro a las 16:30 da el horario nuevo", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PUT", "/admin/horario/general", {
      cuerpo: { dias: [5, 1, 2, 3, 4], desde: "08:30", hasta: "16:00" },
    });
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.horario, {
      dias: [1, 2, 3, 4, 5],
      desde: "08:30",
      hasta: "16:00",
    });
    const c = await catalogo(
      sb,
      ec("2026-12-03T16:30"),
      ec("2026-12-04T10:00"),
    );
    assert.equal(c.status, 400);
    assert.equal(
      c.cuerpo.detalles.inicio,
      "La bodega atiende de 08:30 a 16:00.",
    );
  });
});

describe("CA-24.3 · feriados", () => {
  test("agregar, rechazar el día, repetir, quitar y volver a abrir", async () => {
    const t = tablasBase();
    t.configuracion_bodega[0].fin_semestre = "2027-01-08";
    const sb = crearSupabaseFalso(t);
    const nuevo = await pedir(sb, "POST", "/admin/feriados", {
      cuerpo: { fecha: "2026-12-25", nombre: "  Navidad " },
    });
    assert.equal(nuevo.status, 201);
    assert.deepEqual(nuevo.cuerpo.feriado, {
      fecha: "2026-12-25",
      nombre: "Navidad",
    });

    const c = await catalogo(
      sb,
      ec("2026-12-24T09:00"),
      ec("2026-12-25T10:00"),
    );
    assert.equal(c.status, 400);
    assert.equal(c.cuerpo.detalles.fin, MSG.feriado);

    const r = await reservar(
      sb,
      ec("2026-12-25T09:00"),
      ec("2026-12-28T10:00"),
      [{ tipo: "unidad", id: 302 }],
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.inicio, MSG.feriado);

    const otra = await pedir(sb, "POST", "/admin/feriados", {
      cuerpo: { fecha: "2026-12-25", nombre: "Navidad" },
    });
    assert.equal(otra.status, 400);
    assert.equal(otra.cuerpo.detalles.fecha, MSG.repetido);

    const quitar = await pedir(sb, "DELETE", "/admin/feriados/2026-12-25");
    assert.equal(quitar.status, 204);
    const abierto = await catalogo(
      sb,
      ec("2026-12-24T09:00"),
      ec("2026-12-25T10:00"),
    );
    assert.equal(abierto.status, 200);

    const de_nuevo = await pedir(sb, "DELETE", "/admin/feriados/2026-12-25");
    assert.equal(de_nuevo.status, 404);
    assert.equal(de_nuevo.cuerpo.error, "No encontramos ese feriado.");
  });

  test("sin nombre, con nombre largo o con fecha que no existe: 400", async () => {
    const sb = crearSupabaseFalso();
    const sinNombre = await pedir(sb, "POST", "/admin/feriados", {
      cuerpo: { fecha: "2026-12-24", nombre: "  " },
    });
    assert.equal(
      sinNombre.cuerpo.detalles.nombre,
      "Escribe el nombre del feriado.",
    );
    const largo = await pedir(sb, "POST", "/admin/feriados", {
      cuerpo: { fecha: "2026-12-24", nombre: "x".repeat(81) },
    });
    assert.equal(largo.status, 400);
    assert.ok(largo.cuerpo.detalles.nombre);
    const mala = await pedir(sb, "POST", "/admin/feriados", {
      cuerpo: { fecha: "2026-02-30", nombre: "X" },
    });
    assert.equal(mala.cuerpo.detalles.fecha, "Elige una fecha válida.");
    assert.equal(sb.tablas.feriados.length, 2);
  });
});

describe("CA-24.4 · fin de semestre", () => {
  test("guardar el 8 ene: el vie 8 vale y el lun 11 no", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PUT", "/admin/horario/semestre", {
      cuerpo: { finSemestre: "2027-01-08" },
    });
    assert.equal(r.status, 200);
    assert.equal(sb.tablas.configuracion_bodega[0].fin_semestre, "2027-01-08");

    const ok = await catalogo(
      sb,
      ec("2027-01-07T09:00"),
      ec("2027-01-08T10:00"),
    );
    assert.equal(ok.status, 200);
    const tarde = await catalogo(
      sb,
      ec("2027-01-07T09:00"),
      ec("2027-01-11T10:00"),
    );
    assert.equal(tarde.status, 400);
    assert.equal(
      tarde.cuerpo.detalles.rango,
      "Puedes reservar hasta el viernes 8 de enero.",
    );
  });

  test("una fecha pasada o que no existe: 400", async () => {
    const sb = crearSupabaseFalso();
    const pasada = await pedir(sb, "PUT", "/admin/horario/semestre", {
      cuerpo: { finSemestre: "2026-12-01" },
    });
    assert.equal(pasada.status, 400);
    assert.equal(
      pasada.cuerpo.detalles.finSemestre,
      "Elige una fecha que todavía no haya pasado.",
    );
    const mala = await pedir(sb, "PUT", "/admin/horario/semestre", {
      cuerpo: { finSemestre: "8 de enero" },
    });
    assert.equal(mala.cuerpo.detalles.finSemestre, "Elige una fecha válida.");
    assert.equal(sb.tablas.configuracion_bodega[0].fin_semestre, "2026-12-18");
  });
});

describe("CA-24.5 · horario especial con errores", () => {
  test("400 que nombra el tramo 2 y no guarda nada", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PUT", "/admin/espacios/2/horario", {
      cuerpo: {
        tramos: [
          { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
          { dias: [6, 5], desde: "09:15", hasta: "09:00" },
        ],
      },
    });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, "El horario no se guardó. Revisa el tramo 2.");
    assert.equal(
      r.cuerpo.detalles["tramo2.dias"],
      "El vie ya está en el tramo 1.",
    );
    assert.equal(r.cuerpo.detalles["tramo2.desde"], MSG.hora);
    assert.equal(r.cuerpo.detalles["tramo2.hasta"], MSG.orden);
    assert.deepEqual(sb.tablas.horarios_especiales, []);
    assert.equal(sb.llamadas.rpc.length, 0);
  });

  test("CA-24.5: con desde válido, también nombra tramo2.hasta", async () => {
    const r = await pedir(
      crearSupabaseFalso(),
      "PUT",
      "/admin/espacios/2/horario",
      {
        cuerpo: {
          tramos: [
            { dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00" },
            { dias: [6, 5], desde: "09:30", hasta: "09:00" },
          ],
        },
      },
    );
    assert.equal(r.cuerpo.detalles["tramo2.hasta"], MSG.orden);
  });
});

describe("Horario especial del panel (GET, PUT, DELETE)", () => {
  test("guardar, leer en el detalle y volver al general", async () => {
    const sb = crearSupabaseFalso();
    const put = await pedir(sb, "PUT", "/admin/espacios/2/horario", {
      cuerpo: { tramos: PODCAST },
    });
    assert.equal(put.status, 200);
    const get = await pedir(sb, "GET", "/admin/espacios/2/horario");
    assert.deepEqual(
      get.cuerpo.tramos.map(({ dias, desde, hasta }) => ({
        dias,
        desde,
        hasta,
      })),
      PODCAST,
    );

    const del = await pedir(sb, "DELETE", "/admin/espacios/2/horario");
    assert.equal(del.status, 204);
    assert.deepEqual(sb.tablas.horarios_especiales, []);
  });

  test("un producto: PUT llama a la función con p_product_id", async () => {
    const sb = crearSupabaseFalso();
    const put = await pedir(sb, "PUT", "/admin/productos/30/horario", {
      cuerpo: { tramos: SALA },
    });
    assert.equal(put.status, 200);
    assert.deepEqual(sb.llamadas.rpc[0], {
      nombre: "guardar_horario_especial",
      params: { p_product_id: 30, p_space_id: null, p_tramos: SALA },
    });
  });

  test("con no_existe responde 404 con el mensaje del ítem", async () => {
    const sb = crearSupabaseFalso();
    const baja = await pedir(sb, "PUT", "/admin/espacios/6/horario", {
      cuerpo: { tramos: SALA },
    });
    assert.equal(baja.status, 404);
    assert.equal(baja.cuerpo.error, "No encontramos ese espacio.");
    const prod = await pedir(sb, "DELETE", "/admin/productos/999/horario");
    assert.equal(prod.status, 404);
    assert.equal(prod.cuerpo.error, "No encontramos ese producto.");
  });
});

describe("CA-24.6 · ítem fuera de su horario especial", () => {
  const conSala = () => {
    const t = tablasBase();
    t.horarios_especiales = SALA.map((x, i) => ({
      id: i + 1,
      product_id: null,
      space_id: 5,
      ...x,
    }));
    return t;
  };

  test("el catálogo trae la sala con horario y fueraDeHorario", async () => {
    const r = await catalogo(
      crearSupabaseFalso(conSala()),
      ec("2026-12-03T09:00"),
      ec("2026-12-03T13:00"),
    );
    assert.equal(r.status, 200);
    const sala = r.cuerpo.pestanas.espacios.find((e) => e.id === 5);
    assert.deepEqual(sala.horario, SALA);
    assert.equal(sala.fueraDeHorario, true);
    // El Tascam, sin horario especial, usa el general.
    assert.equal(r.cuerpo.pestanas.audio[0].horario, undefined);
  });

  test("POST /api/reservas con la sala responde 400 con su horario", async () => {
    const r = await reservar(
      crearSupabaseFalso(conSala()),
      ec("2026-12-03T09:00"),
      ec("2026-12-03T13:00"),
      [{ tipo: "espacio", id: 5 }],
    );
    assert.equal(r.status, 400);
    assert.equal(
      r.cuerpo.error,
      "Sala de sonido se retira y devuelve lun a vie · 14:00 – 17:00. Cambia las fechas o quítala de la reserva.",
    );
  });

  test("de 14:00 a 17:00 se puede reservar", async () => {
    const r = await reservar(
      crearSupabaseFalso(conSala()),
      ec("2026-12-03T14:00"),
      ec("2026-12-03T17:00"),
      [{ tipo: "espacio", id: 5 }],
    );
    assert.equal(r.status, 201);
  });
});

describe("CA-24.7 y CA-24.8 · sábado de solo espacios", () => {
  const conPodcast = () => {
    const t = tablasBase();
    t.horarios_especiales = PODCAST.map((x, i) => ({
      id: i + 1,
      product_id: null,
      space_id: 2,
      ...x,
    }));
    // El tramo de un espacio solo para profesores no se publica (S51).
    t.horarios_especiales.push({
      id: 9,
      product_id: null,
      space_id: 1,
      dias: [7],
      desde: "10:00",
      hasta: "12:00",
    });
    return t;
  };

  test("el sábado solo trae la pestaña Espacios con el Podcast", async () => {
    const r = await catalogo(
      crearSupabaseFalso(conPodcast()),
      ec("2026-12-05T09:00"),
      ec("2026-12-05T13:00"),
    );
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.soloEspacios, true);
    assert.deepEqual(Object.keys(r.cuerpo.pestanas), ["espacios"]);
    assert.deepEqual(
      r.cuerpo.pestanas.espacios
        .filter((e) => !e.fueraDeHorario)
        .map((e) => e.nombre),
      ["Estudio Podcast"],
    );
  });

  test("GET /api/horario trae el tramo con tipo espacio, sin ids", async () => {
    const r = await pedir(crearSupabaseFalso(conPodcast()), "GET", "/horario", {
      token: "token-ana",
    });
    assert.deepEqual(r.cuerpo.especiales, [
      {
        tipo: "espacio",
        dias: [1, 2, 3, 4, 5],
        desde: "08:30",
        hasta: "17:00",
      },
      { tipo: "espacio", dias: [6], desde: "09:00", hasta: "13:00" },
    ]);
  });

  test("sin tramos el sábado, el mismo rango da fin de semana", async () => {
    const r = await catalogo(
      crearSupabaseFalso(),
      ec("2026-12-05T09:00"),
      ec("2026-12-05T13:00"),
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.inicio, MSG.finde);
  });

  test("CA-24.8: el sáb 26 dic feriado responde 400 con el mensaje de feriado", async () => {
    const t = conPodcast();
    t.feriados.push({ fecha: "2026-12-26", nombre: "Prueba" });
    const r = await catalogo(
      crearSupabaseFalso(t),
      ec("2026-12-26T09:00"),
      ec("2026-12-26T13:00"),
    );
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.inicio, MSG.feriado);
  });
});

describe("CA-24.9 · solo el admin (S54)", () => {
  const rutas = [
    ["GET", "/admin/horario"],
    [
      "PUT",
      "/admin/horario/general",
      { dias: [1], desde: "08:30", hasta: "17:00" },
    ],
    ["PUT", "/admin/horario/semestre", { finSemestre: "2027-01-08" }],
    ["POST", "/admin/feriados", { fecha: "2026-12-29", nombre: "X" }],
    ["DELETE", "/admin/feriados/2027-01-01"],
    ["GET", "/admin/espacios/2/horario"],
    ["PUT", "/admin/espacios/2/horario", { tramos: PODCAST }],
    ["DELETE", "/admin/productos/30/horario"],
  ];
  for (const [metodo, ruta, cuerpo] of rutas) {
    test(`${metodo} ${ruta} responde 403 a un estudiante`, async () => {
      const sb = crearSupabaseFalso();
      const r = await pedir(sb, metodo, ruta, { token: "token-ana", cuerpo });
      assert.equal(r.status, 403);
      assert.equal(r.cuerpo.error, MSG.admin);
      assert.equal(sb.llamadas.rpc.length, 0);
      assert.equal(sb.tablas.feriados.length, 2);
    });
  }
});
