const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");
const { HORARIO_GENERAL } = require("../src/dominio/horario");

// Rutas GET /api/horario y GET /api/catalogo (Spec 08, CA-08.1 a CA-08.8).

const MSG = {
  revisa: "Revisa tus fechas.",
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  franja: "Elige una hora en punto o y media.",
  horario: "La bodega atiende de 08:30 a 17:00.",
  feriado: "La bodega no atiende ese día porque es feriado.",
  finSemestre: "Puedes reservar hasta el viernes 18 de diciembre.",
  inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
};

// mar 1 dic 2026, 10:00 en Ecuador.
const AHORA = new Date("2026-12-01T15:00:00Z");
const ec = (fechaHora) => `${fechaHora}:00-05:00`;
const INICIO = ec("2026-12-03T09:00");
const FIN = ec("2026-12-04T17:00");

const USUARIOS = {
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

// Filas que devuelve cada tabla o vista. Traen a propósito columnas internas
// (cost_price, serial_number, ain, notes) para comprobar que no se filtran.
function tablasBase() {
  return {
    perfiles: [{ id: "id-ana", bloqueado_hasta: null, dado_de_baja_en: null }],
    feriados: [
      { fecha: "2026-12-25", nombre: "Navidad" },
      { fecha: "2027-01-01", nombre: "Año Nuevo" },
    ],
    configuracion_bodega: [{ id: 1, fin_semestre: "2026-12-18" }],
    horarios_especiales: [],
    v_catalogo_estudiante: [
      {
        id: 18,
        name: "Oculus quest",
        description: "Viene con visor",
        grupo: "otros",
        tipo: "unidad",
        cantidad_total: 0,
        image_url: "https://f/oculus.jpg",
        image_url_2: null,
        cost_price: 400,
        notes: "interna",
      },
      {
        id: 5,
        name: "Avenger Steel Baby Stand",
        description: null,
        grupo: "luces",
        tipo: "cantidad",
        cantidad_total: 18,
        image_url: null,
        image_url_2: null,
      },
      {
        id: 24,
        name: "Sony PXW-Z90V",
        description: null,
        grupo: "camaras",
        tipo: "unidad",
        cantidad_total: 0,
        image_url: null,
        image_url_2: null,
      },
    ],
    v_unidades_estudiante: [
      {
        id: 101,
        product_id: 18,
        unit_number: 1,
        etiqueta: "#1",
        status: "disponible",
        serial_number: "S-1",
        ain: "A-1",
      },
      {
        id: 102,
        product_id: 18,
        unit_number: 2,
        etiqueta: "#2",
        status: "disponible",
      },
      {
        id: 201,
        product_id: 24,
        unit_number: 1,
        etiqueta: "#1",
        status: "mantenimiento",
      },
    ],
    v_kits: [
      {
        id: 1,
        name: "KIT Sony PXW-Z90V #1",
        description: null,
        image_url: null,
        items: [{ product_id: 24, product: "Sony PXW-Z90V", quantity: 1 }],
      },
      {
        id: 2,
        name: "KIT Sony PXW-Z90V #2",
        description: null,
        image_url: null,
        items: [{ product_id: 24, product: "Sony PXW-Z90V", quantity: 1 }],
      },
    ],
    spaces: [
      {
        id: 1,
        name: "Estudio de TV",
        description: null,
        status: "disponible",
        solo_profesores_admin: true,
      },
      {
        id: 2,
        name: "Estudio Podcast",
        description: null,
        status: "disponible",
        solo_profesores_admin: false,
      },
    ],
  };
}

// Doble de Supabase: Auth (getUser), tablas en memoria con select().eq().order()
// y maybeSingle(), y la RPC `ocupacion`, que devuelve las filas configuradas
// (la base ya filtra aprobadas y retiradas en el rango; Spec 07).
function crearSupabaseFalso({
  tablas = tablasBase(),
  ocupacion = [],
  falla = null,
} = {}) {
  const llamadas = { tablas: [], rpc: [] };

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let columnas = null;
    const ejecutar = (unica) => {
      llamadas.tablas.push({ nombre, columnas, filtros: [...filtros] });
      if (falla === nombre) {
        return { data: null, error: { message: `${nombre} falló` } };
      }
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
    },
    from,
    async rpc(nombre, args) {
      llamadas.rpc.push({ nombre, args });
      if (falla === "ocupacion")
        return { data: null, error: { message: "rpc falló" } };
      return { data: ocupacion, error: null };
    },
    // La foto de un espacio (Spec 23) es una ruta del bucket público.
    storage: {
      from: (bucket) => ({
        getPublicUrl: (ruta) => ({
          data: { publicUrl: `https://x/public/${bucket}/${ruta}` },
        }),
      }),
    },
  };
  return { supabase, llamadas };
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

async function pedir(base, ruta, token = "token-ana") {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  const r = await fetch(`${base}${ruta}`, { headers });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
}

const rutaCatalogo = (inicio, fin) =>
  `/api/catalogo?inicio=${encodeURIComponent(inicio)}&fin=${encodeURIComponent(fin)}`;

describe("GET /api/horario", () => {
  test("responde el horario general, los feriados y el fin de semestre", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, "/api/horario");
    assert.equal(r.status, 200);
    // Sin dias/desde/hasta en la fila, usa el general de la Spec 02.
    const { dias, desde, hasta } = HORARIO_GENERAL;
    assert.deepEqual(r.cuerpo, {
      horario: { dias: [...dias], desde, hasta },
      feriados: ["2026-12-25", "2027-01-01"],
      finSemestre: "2026-12-18",
      especiales: [],
    });
  });

  test("sin sesión responde 401 (CA-08.8)", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, "/api/horario", null);
    assert.equal(r.status, 401);
    assert.equal(r.cuerpo.error, MSG.sesion);
  });

  test("si la base no responde, 500 con el mensaje genérico", async (t) => {
    t.mock.method(console, "error", () => {});
    const base = await levantar(crearSupabaseFalso({ falla: "feriados" }));
    const r = await pedir(base, "/api/horario");
    assert.equal(r.status, 500);
    assert.equal(r.cuerpo.error, MSG.inesperado);
  });
});

describe("GET /api/catalogo · fechas (CA-08.1, CA-08.2)", () => {
  const casosInicio = [
    ["09:15", ec("2026-12-03T09:15"), MSG.franja],
    ["08:00", ec("2026-12-03T08:00"), MSG.horario],
    ["13:00 UTC (08:00 en Ecuador)", "2026-12-03T13:00:00Z", MSG.horario],
  ];
  for (const [nombre, inicio, mensaje] of casosInicio) {
    test(`un inicio a las ${nombre} responde 400 con detalles.inicio`, async () => {
      const doble = crearSupabaseFalso();
      const base = await levantar(doble);
      const r = await pedir(base, rutaCatalogo(inicio, FIN));
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.error, MSG.revisa);
      assert.equal(r.cuerpo.detalles.inicio, mensaje);
      assert.equal(doble.llamadas.rpc.length, 0, "no consulta la ocupación");
    });
  }

  test("jue 3 dic · 09:00 – vie 4 dic · 17:00 responde 200", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.rango, {
      inicio: "2026-12-03T14:00:00.000Z",
      fin: "2026-12-04T22:00:00.000Z",
    });
    assert.deepEqual(doble.llamadas.rpc, [
      {
        nombre: "ocupacion",
        args: {
          p_inicio: "2026-12-03T14:00:00.000Z",
          p_fin: "2026-12-04T22:00:00.000Z",
        },
      },
    ]);
  });

  test("un fin en feriado (vie 25 dic) responde 400 con el mensaje de feriado", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, ec("2026-12-25T17:00")));
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.fin, MSG.feriado);
  });

  test("un fin después del fin de semestre (lun 21 dic) responde 400 con hasta cuándo", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, ec("2026-12-21T17:00")));
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.rango, MSG.finSemestre);
  });

  test("sin inicio ni fin responde 400 con los dos campos", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, "/api/catalogo");
    assert.equal(r.status, 400);
    assert.ok(r.cuerpo.detalles.inicio);
    assert.ok(r.cuerpo.detalles.fin);
  });

  test("un parámetro repetido (?inicio=a&inicio=b) responde 400", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(
      base,
      `/api/catalogo?inicio=${encodeURIComponent(INICIO)}&inicio=${encodeURIComponent(INICIO)}&fin=${encodeURIComponent(FIN)}`,
    );
    assert.equal(r.status, 400);
    assert.ok(r.cuerpo.detalles.inicio);
  });
});

describe("GET /api/catalogo · disponibilidad", () => {
  test("la unidad de una aprobada viene «en uso» y la otra «disponible» (CA-08.3)", async () => {
    // La #1 está solo en una pendiente: `ocupacion` no la devuelve (RN-17).
    const doble = crearSupabaseFalso({
      ocupacion: [
        {
          tipo: "unidad",
          asset_id: 102,
          product_id: null,
          kit_id: null,
          space_id: null,
          cantidad: 1,
        },
      ],
    });
    const base = await levantar(doble);
    const r = await pedir(
      base,
      rutaCatalogo(ec("2026-12-03T11:00"), ec("2026-12-03T12:00")),
    );
    assert.equal(r.status, 200);
    const oculus = r.cuerpo.pestanas.otros.find(
      (p) => p.nombre === "Oculus quest",
    );
    assert.deepEqual(oculus.unidades, [
      { id: 101, etiqueta: "#1", estado: "disponible" },
      { id: 102, etiqueta: "#2", estado: "en uso" },
    ]);
  });

  test("la unidad en mantenimiento viene con su estado (CA-08.4)", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.deepEqual(r.cuerpo.pestanas.camaras[0].unidades, [
      { id: 201, etiqueta: "#1", estado: "mantenimiento" },
    ]);
  });

  test("18 Avenger con 5 ocupados vienen con libres: 13 (CA-08.5)", async () => {
    const doble = crearSupabaseFalso({
      ocupacion: [
        {
          tipo: "cantidad",
          asset_id: null,
          product_id: 5,
          kit_id: null,
          space_id: null,
          cantidad: 5,
        },
      ],
    });
    const base = await levantar(doble);
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    const avenger = r.cuerpo.pestanas.luces[0];
    assert.equal(avenger.tipo, "cantidad");
    assert.equal(avenger.libres, 13);
  });

  test("sin el «Estudio de TV» y con el kit ocupado «en uso» (CA-08.6)", async () => {
    const doble = crearSupabaseFalso({
      ocupacion: [
        {
          tipo: "kit",
          asset_id: null,
          product_id: null,
          kit_id: 2,
          space_id: null,
          cantidad: 1,
        },
      ],
    });
    const base = await levantar(doble);
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.deepEqual(
      r.cuerpo.pestanas.espacios.map((e) => e.nombre),
      ["Estudio Podcast"],
    );
    assert.deepEqual(
      r.cuerpo.pestanas.kits.map((k) => [k.nombre, k.estado]),
      [
        // Spec 25: su única Sony está en mantenimiento.
        ["KIT Sony PXW-Z90V #1", "faltan piezas"],
        ["KIT Sony PXW-Z90V #2", "en uso"],
      ],
    );
  });

  test("la respuesta no trae costo, serie, AIN ni notas (CA-08.7)", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    const json = JSON.stringify(r.cuerpo);
    for (const campo of ["cost_price", "serial_number", "ain", "notes"]) {
      assert.equal(json.includes(campo), false, campo);
    }
  });

  test("las seis pestañas vienen siempre, en el orden de DD-08", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.deepEqual(Object.keys(r.cuerpo.pestanas), [
      "camaras",
      "audio",
      "luces",
      "otros",
      "kits",
      "espacios",
    ]);
  });

  test("solo lee las vistas del estudiante, spaces, feriados y configuración (S51)", async () => {
    const doble = crearSupabaseFalso();
    const base = await levantar(doble);
    await pedir(base, rutaCatalogo(INICIO, FIN));
    const leidas = new Set(doble.llamadas.tablas.map((l) => l.nombre));
    assert.deepEqual([...leidas].sort(), [
      "configuracion_bodega",
      "feriados",
      "horarios_especiales",
      "perfiles",
      "spaces",
      "v_catalogo_estudiante",
      "v_kits",
      "v_unidades_estudiante",
    ]);
    for (const l of doble.llamadas.tablas) {
      assert.ok(
        l.columnas && l.columnas !== "*",
        `${l.nombre} pide columnas explícitas`,
      );
    }
  });

  test("sin sesión responde 401 (CA-08.8)", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedir(base, rutaCatalogo(INICIO, FIN), null);
    assert.equal(r.status, 401);
    assert.equal(r.cuerpo.error, MSG.sesion);
  });

  test("si la ocupación falla, 500 con el mensaje genérico", async (t) => {
    t.mock.method(console, "error", () => {});
    const base = await levantar(crearSupabaseFalso({ falla: "ocupacion" }));
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.equal(r.status, 500);
    assert.equal(r.cuerpo.error, MSG.inesperado);
  });
});

describe("GET /api/catalogo · piezas de los kits (Spec 25, CA-25.1, CA-25.3)", () => {
  // Una segunda Sony disponible (la #1 está en mantenimiento).
  function conSony2() {
    const tablas = tablasBase();
    tablas.v_unidades_estudiante.push({
      id: 202,
      product_id: 24,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    });
    return tablas;
  }
  const kit1 = (r) => r.cuerpo.pestanas.kits.find((k) => k.id === 1);

  test("con la Sony #2 libre, el kit trae libres: 1 y «disponible»", async () => {
    const base = await levantar(crearSupabaseFalso({ tablas: conSony2() }));
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.deepEqual(kit1(r).contenido, [
      { producto: "Sony PXW-Z90V", productoEn: null, cantidad: 1, libres: 1 },
    ]);
    assert.equal(kit1(r).estado, "disponible");
  });

  test("la Sony #2 como pieza del kit #2 aprobado: «en uso» y el kit #1 «faltan piezas»", async () => {
    const base = await levantar(
      crearSupabaseFalso({
        tablas: conSony2(),
        ocupacion: [
          { tipo: "kit", kit_id: 2, cantidad: 1 },
          { tipo: "unidad", asset_id: 202, kit_id: 2, cantidad: 1 },
        ],
      }),
    );
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    const sony = r.cuerpo.pestanas.camaras.find((p) => p.id === 24);
    assert.equal(sony.unidades.find((u) => u.id === 202).estado, "en uso");
    assert.equal(kit1(r).contenido[0].libres, 0);
    assert.equal(kit1(r).estado, "faltan piezas");
  });
});

describe("GET /api/catalogo · espacios y estaciones (Spec 23)", () => {
  // El laboratorio con tres estaciones (CA-23.5), la foto (CA-23.7) y el
  // Estudio de TV marcado como solo para profesores (CA-23.3).
  function conEstaciones() {
    const tablas = tablasBase();
    tablas.v_catalogo_estudiante.push({
      id: 90,
      name: "Estación · Laboratorio MS-204",
      description: null,
      grupo: "otros",
      tipo: "unidad",
      cantidad_total: 0,
      image_url: null,
      image_url_2: null,
    });
    for (const n of [1, 2, 3]) {
      tablas.v_unidades_estudiante.push({
        id: 900 + n,
        product_id: 90,
        unit_number: n,
        etiqueta: `#${n}`,
        status: n === 3 ? "mantenimiento" : "disponible",
        space_id: 4,
      });
    }
    tablas.spaces.push({
      id: 4,
      name: "Laboratorio MS-204",
      name_en: null,
      description: null,
      status: "disponible",
      solo_profesores_admin: false,
      image_path: "espacios/4/foto.jpg",
    });
    return tablas;
  }

  test("el laboratorio trae Est. 1 a Est. 3 con su estado y su foto; el producto no sale en equipos", async () => {
    const doble = crearSupabaseFalso({
      tablas: conEstaciones(),
      ocupacion: [{ tipo: "unidad", asset_id: 902, cantidad: 1 }],
    });
    const base = await levantar(doble);
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.equal(r.status, 200);
    const lab = r.cuerpo.pestanas.espacios.find((e) => e.id === 4);
    assert.deepEqual(lab.estaciones, [
      { id: 901, numero: 1, etiqueta: "Est. 1", estado: "disponible" },
      { id: 902, numero: 2, etiqueta: "Est. 2", estado: "en uso" },
      { id: 903, numero: 3, etiqueta: "Est. 3", estado: "mantenimiento" },
    ]);
    assert.equal(lab.foto, "https://x/public/catalogo/espacios/4/foto.jpg");
    for (const p of ["camaras", "audio", "luces", "otros"]) {
      assert.ok(!r.cuerpo.pestanas[p].some((x) => x.id === 90), p);
    }
    // Pide space_id de las unidades e image_path de los espacios, nunca assets (S51).
    const columnas = (n) =>
      doble.llamadas.tablas
        .filter((t) => t.nombre === n)
        .map((t) => t.columnas)
        .join(" | ");
    assert.match(columnas("v_unidades_estudiante"), /space_id/);
    assert.match(columnas("spaces"), /image_path/);
    assert.ok(!doble.llamadas.tablas.some((t) => t.nombre === "assets"));
  });

  test("una estación aprobada pone el laboratorio «en uso» (Spec 25, CA-25.6)", async () => {
    const base = await levantar(
      crearSupabaseFalso({
        tablas: conEstaciones(),
        ocupacion: [{ tipo: "unidad", asset_id: 902, cantidad: 1 }],
      }),
    );
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    const lab = r.cuerpo.pestanas.espacios.find((e) => e.id === 4);
    assert.equal(lab.estado, "en uso");
  });

  test("el laboratorio aprobado completo pone sus estaciones «en uso» (Spec 25, CA-25.5)", async () => {
    const base = await levantar(
      crearSupabaseFalso({
        tablas: conEstaciones(),
        ocupacion: [{ tipo: "espacio", space_id: 4, cantidad: 1 }],
      }),
    );
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    const lab = r.cuerpo.pestanas.espacios.find((e) => e.id === 4);
    assert.equal(lab.estado, "en uso");
    assert.deepEqual(
      lab.estaciones.map((e) => e.estado),
      ["en uso", "en uso", "mantenimiento"],
    );
  });

  test("un espacio solo para profesores no sale en espacios (CA-23.3)", async () => {
    const base = await levantar(
      crearSupabaseFalso({ tablas: conEstaciones() }),
    );
    const r = await pedir(base, rutaCatalogo(INICIO, FIN));
    assert.ok(
      !r.cuerpo.pestanas.espacios.some((e) => e.nombre === "Estudio de TV"),
    );
    assert.ok(
      r.cuerpo.pestanas.espacios.some((e) => e.nombre === "Laboratorio MS-204"),
    );
  });
});

describe("Spec 42 · catálogo en inglés", () => {
  async function pedirEn(base, ruta, idioma) {
    const headers = { authorization: "Bearer token-ana" };
    if (idioma) headers["X-Idioma"] = idioma;
    const r = await fetch(`${base}${ruta}`, { headers });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  }

  function conTraducciones() {
    const tablas = tablasBase();
    const oculus = tablas.v_catalogo_estudiante.find((p) => p.id === 18);
    oculus.name_en = "Oculus Quest headset";
    oculus.description_en = "Comes with a headset";
    tablas.v_kits[0].description_en = "Sony camera kit";
    tablas.v_kits[0].items = [
      {
        product_id: 24,
        product: "Sony PXW-Z90V",
        product_en: "Sony PXW-Z90V camera",
        quantity: 1,
      },
    ];
    tablas.spaces[1].description = "Sala con micrófonos";
    tablas.spaces[1].description_en = "Room with microphones";
    return tablas;
  }

  test("CA-42.7: pide name_en y description_en y los manda como nombreEn y descripcionEn, null si faltan", async () => {
    const doble = crearSupabaseFalso({ tablas: conTraducciones() });
    const base = await levantar(doble);
    const r = await pedirEn(base, rutaCatalogo(INICIO, FIN));
    assert.equal(r.status, 200);
    const todos = Object.values(r.cuerpo.pestanas).flat();
    const oculus = todos.find((p) => p.id === 18 && p.unidades);
    assert.equal(oculus.nombreEn, "Oculus Quest headset");
    assert.equal(oculus.descripcionEn, "Comes with a headset");
    const stand = todos.find((p) => p.id === 5);
    assert.equal(stand.nombreEn, null);
    assert.equal(stand.descripcionEn, null);
    const podcast = r.cuerpo.pestanas.espacios.find((e) => e.id === 2);
    assert.equal(podcast.descripcionEn, "Room with microphones");

    const columnas = (nombre) =>
      doble.llamadas.tablas.find((t) => t.nombre === nombre && t.columnas)
        .columnas;
    const productos = doble.llamadas.tablas.filter(
      (t) => t.nombre === "v_catalogo_estudiante",
    );
    assert.ok(
      productos.some((t) => /name_en.*description_en/.test(t.columnas)),
    );
    assert.match(columnas("v_kits"), /description_en/);
    assert.ok(
      doble.llamadas.tablas.some(
        (t) => t.nombre === "spaces" && /description_en/.test(t.columnas ?? ""),
      ),
    );
  });

  test("CA-42.12: el kit manda descripcionEn y productoEn en cada línea; sin traducción, null", async () => {
    const base = await levantar(
      crearSupabaseFalso({ tablas: conTraducciones() }),
    );
    const r = await pedirEn(base, rutaCatalogo(INICIO, FIN));
    const [kit1, kit2] = r.cuerpo.pestanas.kits;
    assert.equal(kit1.nombre, "KIT Sony PXW-Z90V #1");
    assert.equal(kit1.descripcionEn, "Sony camera kit");
    assert.equal(kit1.contenido[0].producto, "Sony PXW-Z90V");
    assert.equal(kit1.contenido[0].productoEn, "Sony PXW-Z90V camera");
    assert.equal(kit2.descripcionEn, null);
    assert.equal(kit2.contenido[0].productoEn, null);
  });

  test("CA-42.13: con X-Idioma: en, las fechas fuera del horario y del semestre responden en inglés", async () => {
    const base = await levantar(crearSupabaseFalso());
    const fuera = await pedirEn(
      base,
      rutaCatalogo(ec("2026-12-03T08:00"), FIN),
      "en",
    );
    assert.equal(fuera.status, 400);
    assert.equal(fuera.cuerpo.error, "Check your dates.");
    assert.equal(
      fuera.cuerpo.detalles.inicio,
      "The equipment room is open from 08:30 to 17:00.",
    );

    const semestre = await pedirEn(
      base,
      rutaCatalogo(INICIO, ec("2026-12-21T17:00")),
      "en",
    );
    assert.equal(
      semestre.cuerpo.detalles.rango,
      "You can book until Friday, December 18.",
    );

    const feriado = await pedirEn(
      base,
      rutaCatalogo(INICIO, ec("2026-12-25T17:00")),
      "en",
    );
    assert.equal(
      feriado.cuerpo.detalles.fin,
      "The equipment room is closed that day for a holiday.",
    );
  });

  test("CA-42.13: en español, los mismos casos dan los mensajes de hoy", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await pedirEn(
      base,
      rutaCatalogo(INICIO, ec("2026-12-21T17:00")),
      "es",
    );
    assert.equal(r.cuerpo.error, MSG.revisa);
    assert.equal(r.cuerpo.detalles.rango, MSG.finSemestre);
  });

  test("CA-42.13: sin sesión, con X-Idioma: en, el 401 sale en inglés", async () => {
    const base = await levantar(crearSupabaseFalso());
    const r = await fetch(`${base}/api/horario`, {
      headers: { "X-Idioma": "en" },
    });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, "Your session ended. Sign in again.");
  });
});
