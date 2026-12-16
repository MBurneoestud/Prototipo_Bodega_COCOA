const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
const { crearApp } = require("../src/app");

// Spec 40 (CA-40.3 a CA-40.5; HU-5.6, RN-41, S51, S67): el reporte de uso en
// JSON y en Excel, con un doble de Supabase en memoria.

const MAX_FILAS = 1000; // el límite de filas por defecto de Supabase

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [],
    categories: [{ id: 1, name: "Cámaras", name_en: "Cameras" }],
    products: [
      {
        id: 10,
        name: "Sony PXW-Z90V",
        name_en: null,
        category_id: 1,
        space_id: null,
      },
      {
        id: 11,
        name: "Tascam DR-40",
        name_en: "Tascam DR-40 recorder",
        category_id: null,
        space_id: null,
      },
    ],
    assets: [
      { id: 100, product_id: 10 },
      { id: 101, product_id: 10 },
    ],
    kits: [{ id: 20, name: "KIT Sony PXW-Z90V #1", name_en: null }],
    spaces: [
      {
        id: 4,
        name: "Estudio Podcast",
        name_en: "Podcast Studio",
        status: "disponible",
      },
    ],
    reservas: [
      { id: 1, estado: "devuelta", inicio: "2026-12-01T15:00:00Z" },
      { id: 2, estado: "retirada", inicio: "2026-12-11T04:30:00Z" }, // 23:30 del 10 en Ecuador
      { id: 3, estado: "aprobada", inicio: "2026-12-01T15:00:00Z" },
      { id: 4, estado: "devuelta", inicio: "2026-05-01T15:00:00Z" }, // fuera del rango
    ],
    reserva_items: [
      { reserva_id: 1, tipo: "unidad", asset_id: 100 },
      { reserva_id: 1, tipo: "unidad", asset_id: 101 },
      { reserva_id: 1, tipo: "kit", kit_id: 20 },
      { reserva_id: 2, tipo: "unidad", asset_id: 100 },
      { reserva_id: 3, tipo: "espacio", space_id: 4 },
      { reserva_id: 4, tipo: "espacio", space_id: 4 },
    ],
  };
}

function crearSupabaseFalso(tablas = tablasBase()) {
  const consultas = [];
  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let orden = null;
    let rango = null;
    const c = {
      select(columnas) {
        consultas.push({ tabla: nombre, columnas });
        return c;
      },
      eq(col, v) {
        filtros.push((f) => f[col] === v);
        return c;
      },
      in(col, vs) {
        consultas.push({ tabla: nombre, enLista: vs.length });
        filtros.push((f) => vs.includes(f[col]));
        return c;
      },
      gte(col, v) {
        filtros.push((f) => new Date(f[col]) >= new Date(v));
        return c;
      },
      lt(col, v) {
        filtros.push((f) => new Date(f[col]) < new Date(v));
        return c;
      },
      maybeSingle: async () => ({
        data: tablas[nombre].find((f) => filtros.every((x) => x(f))) ?? null,
        error: null,
      }),
      order(col) {
        orden = col;
        return c;
      },
      range(desde, hasta) {
        rango = [desde, hasta];
        return c;
      },
      // Como PostgREST: sin `range`, corta en MAX_FILAS sin avisar.
      then(resolver, rechazar) {
        const filas = tablas[nombre].filter((f) => filtros.every((x) => x(f)));
        if (orden) filas.sort((a, b) => a[orden] - b[orden]);
        const [desde, hasta] = rango ?? [0, MAX_FILAS - 1];
        const data = filas
          .slice(desde, Math.min(hasta + 1, desde + MAX_FILAS))
          .map((f) => ({ ...f }));
        return Promise.resolve({ data, error: null }).then(resolver, rechazar);
      },
    };
    return c;
  }
  return {
    consultas,
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        return user
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { status: 401, message: "no" } };
      },
    },
    from,
    rpc: async () => ({ data: [], error: null }),
  };
}

const servidores = [];
after(() => servidores.forEach((s) => s.close()));

async function levantar(supabase = crearSupabaseFalso()) {
  const app = crearApp({
    supabase,
    reloj: () => new Date("2026-12-10T16:00:00Z"),
  });
  const servidor = app.listen(0);
  servidores.push(servidor);
  await new Promise((r) => servidor.once("listening", r));
  const base = `http://127.0.0.1:${servidor.address().port}/api/admin/reporte`;
  return (ruta, token = "token-admin") =>
    fetch(`${base}${ruta}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
}

const RANGO = "?desde=2026-06-10&hasta=2026-12-10";

describe("GET /api/admin/reporte", () => {
  test("arma el reporte con todos los ítems, también los de 0", async () => {
    const supabase = crearSupabaseFalso();
    const pedir = await levantar(supabase);
    const r = await pedir(RANGO);
    assert.equal(r.status, 200);
    const cuerpo = await r.json();
    assert.equal(cuerpo.desde, "2026-06-10");
    assert.equal(cuerpo.hasta, "2026-12-10");
    assert.deepEqual(
      cuerpo.items.map((f) => [
        f.puesto,
        f.nombre,
        f.tipo,
        f.categoria,
        f.reservas,
      ]),
      [
        [1, "Sony PXW-Z90V", "producto", "Cámaras", 2],
        [2, "KIT Sony PXW-Z90V #1", "kit", null, 1],
        [3, "Estudio Podcast", "espacio", null, 0],
        [4, "Tascam DR-40", "producto", null, 0],
      ],
    );
    // De las unidades solo se leen id y product_id (S51).
    assert.deepEqual(
      supabase.consultas
        .filter((q) => q.tabla === "assets")
        .map((q) => q.columnas),
      ["id, product_id"],
    );
  });

  test("CA-40.3: fechas que no valen → 400 con detalles", async () => {
    const pedir = await levantar();
    const r = await pedir("?desde=2026-12-15&hasta=2026-12-10");
    assert.equal(r.status, 400);
    const cuerpo = await r.json();
    assert.equal(cuerpo.error, "El reporte no se armó. Revisa las fechas.");
    assert.deepEqual(cuerpo.detalles, {
      desde: "La fecha «Desde» tiene que ser anterior a «Hasta».",
    });
    const vacia = await pedir("?desde=&hasta=2026-12-10");
    assert.equal(vacia.status, 400);
    assert.deepEqual((await vacia.json()).detalles, {
      desde: "Elige una fecha.",
    });
    const excel = await pedir("/excel?hasta=2026-12-10");
    assert.equal(excel.status, 400);
  });
});

async function leerExcel(r) {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(Buffer.from(await r.arrayBuffer()));
  const hoja = libro.worksheets[0];
  const filas = [];
  hoja.eachRow((fila) =>
    filas.push(Array.from(fila.values.slice(1), (v) => v ?? null)),
  );
  return { hoja, filas };
}

describe("GET /api/admin/reporte/excel (CA-40.4)", () => {
  test("en español: nombre del archivo, columnas, tipos y todos los ítems", async () => {
    const pedir = await levantar();
    const r = await pedir(`/excel${RANGO}&idioma=es`);
    assert.equal(r.status, 200);
    assert.equal(
      r.headers.get("content-disposition"),
      'attachment; filename="reporte-de-uso-2026-06-10-a-2026-12-10.xlsx"',
    );
    const { hoja, filas } = await leerExcel(r);
    assert.equal(hoja.getRow(1).font.bold, true);
    assert.deepEqual(filas, [
      ["Puesto", "Ítem", "Tipo", "Categoría", "Reservas"],
      [1, "Sony PXW-Z90V", "Producto", "Cámaras", 2],
      [2, "KIT Sony PXW-Z90V #1", "Kit", null, 1],
      [3, "Estudio Podcast", "Espacio", null, 0],
      [4, "Tascam DR-40", "Producto", null, 0],
    ]);
  });

  test("en inglés: columnas, tipos y nombres en inglés (CA-5.6.8)", async () => {
    const pedir = await levantar();
    const r = await pedir(`/excel${RANGO}&idioma=en`);
    const { filas } = await leerExcel(r);
    // Sin nombre en inglés, el ítem va con el de español.
    assert.deepEqual(filas, [
      ["Rank", "Item", "Type", "Category", "Reservations"],
      [1, "Sony PXW-Z90V", "Product", "Cameras", 2],
      [2, "KIT Sony PXW-Z90V #1", "Kit", null, 1],
      [3, "Podcast Studio", "Space", null, 0],
      [4, "Tascam DR-40 recorder", "Product", null, 0],
    ]);
  });
});

describe("Solo el admin (CA-40.5)", () => {
  for (const ruta of [RANGO, `/excel${RANGO}`]) {
    test(`${ruta}: 403 al estudiante y 401 sin sesión`, async () => {
      const pedir = await levantar();
      assert.equal((await pedir(ruta, "token-ana")).status, 403);
      assert.equal((await pedir(ruta, null)).status, 401);
    });
  }
});

// Revisión adversarial de la Spec 40: Supabase corta cada lectura en 1000
// filas sin avisar. Con 1500 unidades y 1100 reservas, todas cuentan.
describe("Más de 1000 filas", () => {
  test("lee por páginas y en lotes: las 1100 reservas suman", async () => {
    const tablas = tablasBase();
    tablas.assets = Array.from({ length: 1500 }, (_, i) => ({
      id: 1000 + i,
      product_id: i < 1450 ? 11 : 10,
    }));
    tablas.reservas = Array.from({ length: 1100 }, (_, i) => ({
      id: i + 1,
      estado: "devuelta",
      inicio: "2026-12-01T15:00:00Z",
    }));
    // La última unidad de la lista (después de la fila 1000) es de la Sony.
    tablas.reserva_items = tablas.reservas.map((r, i) => ({
      id: i + 1,
      reserva_id: r.id,
      tipo: "unidad",
      asset_id: i < 1000 ? 1000 + i : 2499,
    }));
    const supabase = crearSupabaseFalso(tablas);
    const pedir = await levantar(supabase);
    const r = await pedir(RANGO);
    assert.equal(r.status, 200);
    const { items } = await r.json();
    const de = (nombre) => items.find((f) => f.nombre === nombre).reservas;
    assert.equal(de("Tascam DR-40"), 1000);
    assert.equal(de("Sony PXW-Z90V"), 100);
    // Ninguna lista de ids pasa de 200 en la URL.
    const listas = supabase.consultas.filter((q) => q.enLista !== undefined);
    assert.ok(
      listas.every((q) => q.enLista <= 200),
      JSON.stringify(listas),
    );
  });
});
