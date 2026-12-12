const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Catálogo del panel: /api/admin/categorias, /productos y /unidades
// (Spec 21, CA-21.1 a CA-21.8).

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  revisa: "Revisa los datos marcados.",
  noProducto: "No encontramos ese producto.",
  noUnidad: "No encontramos esa unidad.",
  fotos:
    "Cada producto tiene como máximo dos fotos. Quita una para agregar otra.",
  baja: "Esta unidad está dada de baja y ya no se modifica.",
  estado: "Elige un estado: Disponible, Mantenimiento, Dañado o Extraviado.",
};

const AHORA = new Date("2026-12-01T15:00:00Z");
const UUID = "0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [
      {
        id: "id-ana",
        nombre: "Ana Pérez",
        correo: "ana.perez@estud.usfq.edu.ec",
      },
    ],
    categories: [
      { id: 5, name: "Grabadoras y Mezcladoras", grupo: "audio" },
      { id: 3, name: "Cámaras", grupo: "camaras" },
      { id: 7, name: "Luces y Accesorios", grupo: "luces" },
    ],
    products: [
      {
        id: 27,
        name: "Tascam DR-40",
        name_en: null,
        description: "Grabadora",
        description_en: null,
        category_id: 5,
        nivel: null,
      },
      {
        id: 26,
        name: "Grabadora portátil Tascam DR-05",
        name_en: null,
        description: "Grabadora",
        description_en: null,
        category_id: 5,
        nivel: 1,
      },
      {
        id: 5,
        name: "Avenger Steel Baby Stand",
        name_en: null,
        description: "Soporte",
        description_en: null,
        category_id: 7,
        nivel: null,
      },
    ],
    assets: [
      {
        id: 261,
        product_id: 26,
        unit_number: 1,
        serial_number: "A1",
        status: "disponible",
        cost_price: 300,
      },
      {
        id: 262,
        product_id: 26,
        unit_number: 2,
        serial_number: null,
        status: "disponible",
        cost_price: 300,
      },
      {
        id: 263,
        product_id: 26,
        unit_number: 3,
        serial_number: "A3",
        status: "mantenimiento",
        cost_price: 300,
      },
      {
        id: 271,
        product_id: 27,
        unit_number: 1,
        serial_number: "B1",
        status: "disponible",
        cost_price: 200,
      },
      {
        id: 272,
        product_id: 27,
        unit_number: 2,
        serial_number: "B2",
        status: "disponible",
        cost_price: 200,
      },
    ],
    stock_items: [{ id: 1, product_id: 5, quantity: 18 }],
    horarios_especiales: [],
    product_images: [
      {
        id: 2,
        product_id: 26,
        storage_path: "b.jpg",
        url: "https://x/b.jpg",
        is_primary: false,
        sort_order: 1,
      },
      {
        id: 1,
        product_id: 26,
        storage_path: "a.jpg",
        url: "https://x/a.jpg",
        is_primary: true,
        sort_order: 0,
      },
    ],
    reservas: [
      {
        id: 7,
        estudiante_id: "id-ana",
        estado: "retirada",
        inicio: "2026-11-30T14:00:00Z",
        fin: "2026-12-02T22:00:00Z",
      },
      {
        id: 8,
        estudiante_id: "id-ana",
        estado: "aprobada",
        inicio: "2026-12-03T14:00:00Z",
        fin: "2026-12-03T16:00:00Z",
      },
      {
        id: 9,
        estudiante_id: "id-ana",
        estado: "devuelta",
        inicio: "2026-11-02T14:00:00Z",
        fin: "2026-11-02T16:00:00Z",
      },
      {
        id: 10,
        estudiante_id: "id-ana",
        estado: "cancelada",
        inicio: "2026-11-05T14:00:00Z",
        fin: "2026-11-05T16:00:00Z",
      },
    ],
    reserva_items: [
      { id: 70, reserva_id: 7, tipo: "unidad", asset_id: 262 },
      { id: 80, reserva_id: 8, tipo: "unidad", asset_id: 272 },
      { id: 90, reserva_id: 9, tipo: "unidad", asset_id: 272 },
      { id: 91, reserva_id: 10, tipo: "unidad", asset_id: 272 },
    ],
    reserva_kit_piezas: [],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select, insert, update, delete
// con eq/neq/in/order/maybeSingle/single), las RPC crear_producto y
// dar_de_baja_unidad, y Storage (createSignedUploadUrl, getPublicUrl, remove).
function crearSupabaseFalso({
  tablas = tablasBase(),
  baja = null,
  chocaNumero = 0,
  trigger = true,
} = {}) {
  const llamadas = {
    rpc: [],
    escrituras: [],
    subidas: [],
    borrados: [],
    columnas: [],
  };
  let siguienteId = 1000;

  const insertarAsset = (fila) => {
    const maximo = Math.max(
      0,
      ...tablas.assets
        .filter((a) => a.product_id === fila.product_id)
        .map((a) => a.unit_number),
    );
    const nueva = { id: siguienteId++, unit_number: maximo + 1, ...fila };
    tablas.assets.push(nueva);
    return nueva;
  };

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let orden = null;
    let operacion = "select";
    let datos = null;
    let columnas = null;
    let invalido = false;

    const ejecutar = () => {
      if (invalido) {
        return {
          data: null,
          error: { code: "22P02", message: "invalid input syntax: null" },
        };
      }
      if (columnas) llamadas.columnas.push({ nombre, columnas });
      const cumple = (f) => filtros.every((fn) => fn(f));
      if (operacion === "insert") {
        llamadas.escrituras.push({ nombre, operacion, datos });
        if (nombre === "assets") {
          if (chocaNumero > 0) {
            chocaNumero--;
            return {
              data: null,
              error: { code: "23505", message: "assets_producto_numero_uk" },
            };
          }
          return { data: [insertarAsset(datos)], error: null };
        }
        if (nombre === "product_images" && trigger) {
          const n = tablas.product_images.filter(
            (i) => i.product_id === datos.product_id,
          ).length;
          if (n >= 2)
            return {
              data: null,
              error: { code: "23514", message: "máximo dos fotos" },
            };
        }
        const nueva = { id: siguienteId++, ...datos };
        tablas[nombre].push(nueva);
        return { data: [nueva], error: null };
      }
      if (operacion === "update") {
        const filas = tablas[nombre].filter(cumple);
        llamadas.escrituras.push({
          nombre,
          operacion,
          datos,
          ids: filas.map((f) => f.id),
        });
        for (const f of filas) Object.assign(f, datos);
        return { data: filas.map((f) => ({ ...f })), error: null };
      }
      if (operacion === "delete") {
        const quedan = tablas[nombre].filter((f) => !cumple(f));
        llamadas.escrituras.push({
          nombre,
          operacion,
          borradas: tablas[nombre].length - quedan.length,
        });
        tablas[nombre] = quedan;
        return { data: null, error: null };
      }
      let filas = tablas[nombre].filter(cumple).map((f) => ({ ...f }));
      if (orden) {
        const [col, asc] = orden;
        filas.sort(
          (a, b) =>
            (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (asc ? 1 : -1),
        );
      }
      return { data: filas, error: null };
    };

    const c = {
      select(cols) {
        columnas = cols;
        return c;
      },
      insert(fila) {
        operacion = "insert";
        datos = fila;
        return c;
      },
      update(cambios) {
        operacion = "update";
        datos = cambios;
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
      neq(col, valor) {
        filtros.push((f) => f[col] !== valor);
        return c;
      },
      in(col, valores) {
        // Como PostgREST en una columna uuid o entera: `in.(null)` es un error (22P02).
        if (valores.includes(null)) invalido = true;
        filtros.push((f) => valores.includes(f[col]));
        return c;
      },
      order(col, opciones = {}) {
        orden = [col, opciones.ascending !== false];
        return c;
      },
      maybeSingle() {
        const r = ejecutar();
        return Promise.resolve(
          r.error ? r : { data: r.data?.[0] ?? null, error: null },
        );
      },
      single() {
        const r = ejecutar();
        if (r.error) return Promise.resolve(r);
        if (r.data?.length !== 1)
          return Promise.resolve({
            data: null,
            error: { code: "PGRST116", message: "no single" },
          });
        return Promise.resolve({ data: r.data[0], error: null });
      },
      then(resolver, rechazar) {
        return Promise.resolve(ejecutar()).then(resolver, rechazar);
      },
    };
    return c;
  }

  const rpcs = {
    crear_producto(p) {
      const id = siguienteId++;
      tablas.products.push({
        id,
        name: p.p_nombre,
        name_en: p.p_nombre_en,
        description: p.p_descripcion,
        description_en: p.p_descripcion_en,
        category_id: p.p_categoria,
        nivel: p.p_nivel,
      });
      for (let i = 0; i < p.p_unidades; i++) {
        insertarAsset({
          product_id: id,
          name: p.p_nombre,
          serial_number: null,
          status: "disponible",
        });
      }
      return id;
    },
    dar_de_baja_unidad({ p_asset_id }) {
      if (baja) return baja;
      const a = tablas.assets.find((x) => x.id === p_asset_id);
      if (!a) return { ok: false, motivo: "no_existe" };
      if (a.status === "baja") return { ok: false, motivo: "ya_baja" };
      a.status = "baja";
      return { ok: true };
    },
  };

  const supabase = {
    tablas,
    llamadas,
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        if (!user)
          return {
            data: { user: null },
            error: { status: 403, message: "invalid" },
          };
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
      from(bucket) {
        assert.equal(bucket, "catalogo");
        return {
          async createSignedUploadUrl(ruta) {
            llamadas.subidas.push(ruta);
            return {
              data: {
                path: ruta,
                token: "tok-123",
                signedUrl: "https://x/firmada",
              },
              error: null,
            };
          },
          getPublicUrl(ruta) {
            return { data: { publicUrl: `https://x/public/catalogo/${ruta}` } };
          },
          async remove(rutas) {
            llamadas.borrados.push(...rutas);
            return { data: [], error: null };
          },
        };
      },
    },
  };
  return supabase;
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
    const { port } = servidor.address();
    const r = await fetch(`http://127.0.0.1:${port}/api/admin${ruta}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${token}`,
        ...(cuerpo !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
    return { status: r.status, cuerpo: await r.json() };
  } finally {
    servidor.close();
  }
}

const zoom = {
  nombre: "Zoom H6",
  nombreEn: "",
  descripcion: "Grabadora de seis canales.",
  categoria: 5,
  nivel: 2,
  unidades: 4,
};

describe("CA-21.1 · crear un producto", () => {
  test("201, llama a crear_producto y aparece en Audio con nivel 2 y 4 unidades", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos", { cuerpo: zoom });
    assert.equal(r.status, 201);
    assert.deepEqual(sb.llamadas.rpc[0], {
      nombre: "crear_producto",
      params: {
        p_nombre: "Zoom H6",
        p_nombre_en: null,
        p_descripcion: "Grabadora de seis canales.",
        p_descripcion_en: null,
        p_categoria: 5,
        p_nivel: 2,
        p_unidades: 4,
      },
    });
    assert.equal(r.cuerpo.nombre, "Zoom H6");
    assert.deepEqual(
      r.cuerpo.unidades.map((u) => u.numero),
      [1, 2, 3, 4],
    );

    const lista = await pedir(sb, "GET", "/productos?grupo=audio");
    assert.equal(lista.status, 200);
    const nuevo = lista.cuerpo.productos.find((p) => p.nombre === "Zoom H6");
    assert.equal(nuevo.nivel, 2);
    assert.equal(nuevo.resumen, "4 unidades");
    assert.equal(nuevo.tipo, "unidad");
  });

  test("la categoría que no existe responde 400 en detalles", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos", {
      cuerpo: { ...zoom, categoria: 99 },
    });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.categoria, "Elige una categoría.");
    assert.equal(sb.llamadas.rpc.length, 0);
  });
});

describe("CA-21.2 · validación", () => {
  test("sin nombre, nivel 4 y 0 unidades: 400 con tres mensajes y sin RPC", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos", {
      cuerpo: { ...zoom, nombre: "", nivel: 4, unidades: 0 },
    });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, MSG.revisa);
    assert.deepEqual(r.cuerpo.detalles, {
      nombre: "Escribe el nombre del producto.",
      nivel: "Elige un nivel de 1 a 3 o «Sin nivel».",
      unidades: "Indica entre 1 y 50 unidades.",
    });
    assert.equal(sb.llamadas.rpc.length, 0);
  });
});

describe("listas y detalle", () => {
  test("GET /categorias, ordenadas por nombre", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/categorias");
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.cuerpo.categorias.map((c) => c.nombre),
      ["Cámaras", "Grabadoras y Mezcladoras", "Luces y Accesorios"],
    );
    assert.deepEqual(r.cuerpo.categorias[0], {
      id: 3,
      nombre: "Cámaras",
      grupo: "camaras",
    });
  });

  test("GET /productos: orden alfabético, foto principal y resumen", async () => {
    const r = await pedir(
      crearSupabaseFalso(),
      "GET",
      "/productos?grupo=audio",
    );
    assert.deepEqual(r.cuerpo.productos, [
      {
        id: 26,
        nombre: "Grabadora portátil Tascam DR-05",
        categoria: "Grabadoras y Mezcladoras",
        grupo: "audio",
        nivel: 1,
        foto: "https://x/a.jpg",
        tipo: "unidad",
        resumen: "3 unidades · 1 en mantenimiento",
      },
      {
        id: 27,
        nombre: "Tascam DR-40",
        categoria: "Grabadoras y Mezcladoras",
        grupo: "audio",
        nivel: null,
        foto: null,
        tipo: "unidad",
        resumen: "2 unidades",
      },
    ]);
  });

  test("productos por cantidad: «Por cantidad · 18»", async () => {
    const r = await pedir(
      crearSupabaseFalso(),
      "GET",
      "/productos?grupo=luces",
    );
    assert.equal(r.cuerpo.productos[0].tipo, "cantidad");
    assert.equal(r.cuerpo.productos[0].resumen, "Por cantidad · 18");
  });

  test("un grupo que no existe responde 400", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/productos?grupo=kits");
    assert.equal(r.status, 400);
  });

  test("GET /productos/:id trae fotos, unidades con enUsoPor, bajas y siguienteNumero", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.assets.find((a) => a.id === 263).status = "baja";
    const r = await pedir(sb, "GET", "/productos/26");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.fotos, [
      { id: 1, url: "https://x/a.jpg" },
      { id: 2, url: "https://x/b.jpg" },
    ]);
    assert.deepEqual(r.cuerpo.unidades, [
      { id: 261, numero: 1, serie: "A1", estado: "disponible", enUsoPor: null },
      {
        id: 262,
        numero: 2,
        serie: null,
        estado: "disponible",
        enUsoPor: "Ana",
      },
    ]);
    assert.deepEqual(r.cuerpo.bajas, [3]);
    assert.equal(r.cuerpo.siguienteNumero, 4);
    assert.equal(r.cuerpo.categoria, "Grabadoras y Mezcladoras");
    assert.equal(r.cuerpo.categoriaId, 5);
    assert.equal(r.cuerpo.grupo, "audio");
  });

  test("producto que no existe o id no entero: 404", async () => {
    for (const id of ["999", "abc", "2.5"]) {
      const r = await pedir(crearSupabaseFalso(), "GET", `/productos/${id}`);
      assert.equal(r.status, 404);
      assert.equal(r.cuerpo.error, MSG.noProducto);
    }
  });

  test("nunca pide el costo, el AIN ni las notas de las unidades", async () => {
    const sb = crearSupabaseFalso();
    await pedir(sb, "GET", "/productos/26");
    await pedir(sb, "GET", "/productos?grupo=audio");
    await pedir(sb, "GET", "/unidades/262");
    for (const { nombre, columnas } of sb.llamadas.columnas) {
      if (nombre !== "assets") continue;
      assert.doesNotMatch(columnas, /\*|cost|ain|notes/);
    }
  });
});

describe("CA-21.3 · agregar una unidad", () => {
  test("201 con numero 4 y disponible", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos/26/unidades", {
      cuerpo: { serie: "18A0021" },
    });
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.numero, 4);
    assert.equal(r.cuerpo.estado, "disponible");
    assert.equal(r.cuerpo.serie, "18A0021");
    const esc = sb.llamadas.escrituras.find((e) => e.nombre === "assets");
    assert.deepEqual(esc.datos, {
      product_id: 26,
      name: "Grabadora portátil Tascam DR-05",
      serial_number: "18A0021",
      status: "disponible",
    });
  });

  test("con la #3 de baja, la nueva sigue siendo la #4", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.assets.find((a) => a.id === 263).status = "baja";
    const r = await pedir(sb, "POST", "/productos/26/unidades", { cuerpo: {} });
    assert.equal(r.cuerpo.numero, 4);
    assert.equal(r.cuerpo.serie, null);
  });

  test("si choca el número, reintenta una vez", async () => {
    const sb = crearSupabaseFalso({ chocaNumero: 1 });
    const r = await pedir(sb, "POST", "/productos/26/unidades", { cuerpo: {} });
    assert.equal(r.status, 201);
    assert.equal(
      sb.llamadas.escrituras.filter((e) => e.nombre === "assets").length,
      2,
    );
  });

  test("serie de más de 60 caracteres: 400; producto que no existe: 404", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos/26/unidades", {
      cuerpo: { serie: "x".repeat(61) },
    });
    assert.equal(r.status, 400);
    assert.ok(r.cuerpo.detalles.serie);
    const r2 = await pedir(sb, "POST", "/productos/999/unidades", {
      cuerpo: {},
    });
    assert.equal(r2.status, 404);
  });
});

describe("CA-21.4 · cambiar el estado", () => {
  test("disponible → mantenimiento → dañado → extraviado → disponible", async () => {
    const sb = crearSupabaseFalso();
    for (const estado of [
      "mantenimiento",
      "dañado",
      "extraviado",
      "disponible",
    ]) {
      const r = await pedir(sb, "PATCH", "/unidades/261", {
        cuerpo: { serie: "A1", estado },
      });
      assert.equal(r.status, 200, estado);
      assert.equal(r.cuerpo.estado, estado);
      assert.equal(sb.tablas.assets.find((a) => a.id === 261).status, estado);
    }
  });

  test("en uso o baja: 400 con el mensaje de validarUnidad", async () => {
    const sb = crearSupabaseFalso();
    for (const estado of ["en uso", "baja"]) {
      const r = await pedir(sb, "PATCH", "/unidades/261", {
        cuerpo: { estado },
      });
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.detalles.estado, MSG.estado);
    }
    assert.equal(
      sb.tablas.assets.find((a) => a.id === 261).status,
      "disponible",
    );
  });

  test("una unidad de baja: 409; una que no existe: 404", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.assets.find((a) => a.id === 263).status = "baja";
    const r = await pedir(sb, "PATCH", "/unidades/263", {
      cuerpo: { estado: "disponible" },
    });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.baja);
    const r2 = await pedir(sb, "PATCH", "/unidades/999", {
      cuerpo: { estado: "disponible" },
    });
    assert.equal(r2.status, 404);
    assert.equal(r2.cuerpo.error, MSG.noUnidad);
  });

  test("GET /unidades/:id: producto y reservas por estado", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/unidades/272");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      id: 272,
      numero: 2,
      serie: "B2",
      estado: "disponible",
      producto: { id: 27, nombre: "Tascam DR-40" },
      reservas: {
        total: 2,
        pendiente: 0,
        aprobada: 1,
        retirada: 0,
        pasadas: 1,
      },
    });
  });
});

describe("Spec 25 · unidad que es pieza de un kit", () => {
  // La #1 de la Tascam DR-05 es pieza del kit de la reserva 7, retirada.
  const conPieza = () => {
    const sb = crearSupabaseFalso();
    sb.tablas.reserva_items.push({
      id: 71,
      reserva_id: 7,
      tipo: "kit",
      kit_id: 1,
    });
    sb.tablas.reserva_kit_piezas.push({
      id: 1,
      reserva_item_id: 71,
      asset_id: 261,
    });
    return sb;
  };

  test("GET /productos/:id: la pieza de un kit retirado sale en uso (RN-27)", async () => {
    const r = await pedir(conPieza(), "GET", "/productos/26");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.unidades.find((u) => u.id === 261).enUsoPor, "Ana");
  });

  test("GET /unidades/:id: cuenta la reserva retirada del kit", async () => {
    const r = await pedir(conPieza(), "GET", "/unidades/261");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.reservas.total, 1);
    assert.equal(r.cuerpo.reservas.retirada, 1);
  });
});

describe("CA-21.5 · dar de baja", () => {
  test("ok: 200, sale de unidades y entra en bajas", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/unidades/263/baja");
    assert.equal(r.status, 200);
    assert.deepEqual(sb.llamadas.rpc[0], {
      nombre: "dar_de_baja_unidad",
      params: { p_asset_id: 263 },
    });
    const p = await pedir(sb, "GET", "/productos/26");
    assert.deepEqual(
      p.cuerpo.unidades.map((u) => u.numero),
      [1, 2],
    );
    assert.deepEqual(p.cuerpo.bajas, [3]);
  });

  test("en_reserva: 409 con el mensaje que nombra la reserva", async () => {
    const sb = crearSupabaseFalso({
      baja: {
        ok: false,
        motivo: "en_reserva",
        reserva_id: 8,
        inicio: "2026-12-03T14:00:00+00:00",
        estudiante_nombre: "Ana Pérez",
      },
    });
    const r = await pedir(sb, "POST", "/unidades/263/baja");
    assert.equal(r.status, 409);
    assert.equal(
      r.cuerpo.error,
      "La #3 está en la reserva de Ana del jue 3 dic. Cámbiala en esa reserva antes de darla de baja.",
    );
  });

  test("ya_baja: 409; no_existe: 404", async () => {
    const sb = crearSupabaseFalso({ baja: { ok: false, motivo: "ya_baja" } });
    assert.equal((await pedir(sb, "POST", "/unidades/263/baja")).status, 409);
    const sb2 = crearSupabaseFalso({
      baja: { ok: false, motivo: "no_existe" },
    });
    assert.equal((await pedir(sb2, "POST", "/unidades/263/baja")).status, 404);
    assert.equal(
      (await pedir(crearSupabaseFalso(), "POST", "/unidades/999/baja")).status,
      404,
    );
  });
});

describe("CA-21.6 · fotos", () => {
  test("con dos fotos, pedir la tercera: 409 y no pide URL firmada", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos/26/fotos/subida", {
      cuerpo: { tipo: "image/jpeg" },
    });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.fotos);
    assert.equal(sb.llamadas.subidas.length, 0);
  });

  test("URL firmada en productos/<id>/<uuid>.<ext>; tipo no permitido: 400", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos/27/fotos/subida", {
      cuerpo: { tipo: "image/png" },
    });
    assert.equal(r.status, 200);
    assert.match(r.cuerpo.ruta, /^productos\/27\/[0-9a-f-]{36}\.png$/);
    assert.equal(r.cuerpo.token, "tok-123");
    const r2 = await pedir(sb, "POST", "/productos/27/fotos/subida", {
      cuerpo: { tipo: "image/gif" },
    });
    assert.equal(r2.status, 400);
  });

  test("registrar: la primera es la principal, con URL pública y sort_order", async () => {
    const sb = crearSupabaseFalso();
    const ruta = `productos/27/${UUID}.jpg`;
    const r = await pedir(sb, "POST", "/productos/27/fotos", {
      cuerpo: { ruta },
    });
    assert.equal(r.status, 201);
    const fila = sb.tablas.product_images.find((i) => i.storage_path === ruta);
    assert.equal(fila.is_primary, true);
    assert.equal(fila.sort_order, 0);
    assert.equal(fila.url, `https://x/public/catalogo/${ruta}`);
    const ruta2 = `productos/27/${UUID.replace("0b", "1c")}.png`;
    await pedir(sb, "POST", "/productos/27/fotos", { cuerpo: { ruta: ruta2 } });
    const fila2 = sb.tablas.product_images.find(
      (i) => i.storage_path === ruta2,
    );
    assert.equal(fila2.is_primary, false);
    assert.equal(fila2.sort_order, 1);
  });

  test("ruta de otro producto: 400; el trigger la rechaza: 409 y borra el archivo", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/productos/27/fotos", {
      cuerpo: { ruta: `productos/26/${UUID}.jpg` },
    });
    assert.equal(r.status, 400);
    const ruta = `productos/26/${UUID}.jpg`;
    const r2 = await pedir(sb, "POST", "/productos/26/fotos", {
      cuerpo: { ruta },
    });
    assert.equal(r2.status, 409);
    assert.equal(r2.cuerpo.error, MSG.fotos);
    assert.deepEqual(sb.llamadas.borrados, [ruta]);
  });

  test("borrar la principal: la otra pasa a principal", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.product_images.find((i) => i.id === 1).storage_path =
      `productos/26/${UUID}.jpg`;
    const r = await pedir(sb, "DELETE", "/productos/26/fotos/1");
    assert.equal(r.status, 200);
    assert.deepEqual(
      sb.tablas.product_images.map((i) => [i.id, i.is_primary]),
      [[2, true]],
    );
    assert.deepEqual(sb.llamadas.borrados, [`productos/26/${UUID}.jpg`]);
  });

  test("borrar una foto del demo no borra su archivo (lo pueden usar los kits)", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "DELETE", "/productos/26/fotos/2");
    assert.equal(r.status, 200);
    assert.deepEqual(sb.llamadas.borrados, []);
    const r2 = await pedir(sb, "DELETE", "/productos/27/fotos/1");
    assert.equal(r2.status, 404);
  });
});

describe("CA-21.7 · editar producto o unidad", () => {
  test("PATCH del producto cambia solo esa fila y nunca sus unidades", async () => {
    const sb = crearSupabaseFalso();
    const antes = JSON.stringify([sb.tablas.assets, sb.tablas.reserva_items]);
    const r = await pedir(sb, "PATCH", "/productos/27", {
      cuerpo: {
        nombre: "Tascam DR-40X",
        descripcion: "Nueva",
        categoria: 3,
        nivel: 3,
        unidades: 9,
      },
    });
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.nombre, "Tascam DR-40X");
    const esc = sb.llamadas.escrituras;
    assert.equal(esc.length, 1);
    assert.deepEqual(esc[0], {
      nombre: "products",
      operacion: "update",
      datos: {
        name: "Tascam DR-40X",
        name_en: null,
        description: "Nueva",
        description_en: null,
        category_id: 3,
        nivel: 3,
      },
      ids: [27],
    });
    assert.equal(
      JSON.stringify([sb.tablas.assets, sb.tablas.reserva_items]),
      antes,
    );
  });

  test("PATCH de la serie de la #2 no toca el id ni las reservas", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/unidades/272", {
      cuerpo: { serie: "NUEVA", estado: "disponible" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.id, 272);
    assert.equal(r.cuerpo.serie, "NUEVA");
    const esc = sb.llamadas.escrituras;
    assert.deepEqual(
      esc.map((e) => [e.nombre, e.ids]),
      [["assets", [272]]],
    );
    assert.deepEqual(esc[0].datos, {
      serial_number: "NUEVA",
      status: "disponible",
    });
  });

  test("PATCH con datos no válidos: 400; producto que no existe: 404", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/productos/27", {
      cuerpo: { nombre: "" },
    });
    assert.equal(r.status, 400);
    assert.ok(r.cuerpo.detalles.nombre);
    const r2 = await pedir(sb, "PATCH", "/productos/999", { cuerpo: zoom });
    assert.equal(r2.status, 404);
    assert.equal(sb.llamadas.escrituras.length, 0);
  });
});

describe("CA-21.8 · solo el admin", () => {
  const rutas = [
    ["GET", "/categorias"],
    ["GET", "/productos?grupo=audio"],
    ["GET", "/productos/26"],
    ["POST", "/productos"],
    ["PATCH", "/productos/26"],
    ["POST", "/productos/26/unidades"],
    ["POST", "/productos/26/fotos/subida"],
    ["POST", "/productos/26/fotos"],
    ["DELETE", "/productos/26/fotos/1"],
    ["GET", "/unidades/261"],
    ["PATCH", "/unidades/261"],
    ["POST", "/unidades/261/baja"],
  ];
  for (const [metodo, ruta] of rutas) {
    test(`${metodo} ${ruta}: 403 al estudiante`, async () => {
      const sb = crearSupabaseFalso();
      const r = await pedir(sb, metodo, ruta, {
        token: "token-ana",
        cuerpo: metodo === "GET" ? undefined : {},
      });
      assert.equal(r.status, 403);
      assert.equal(r.cuerpo.error, MSG.admin);
      assert.equal(sb.llamadas.rpc.length + sb.llamadas.escrituras.length, 0);
    });
  }
});

// ---------------------------------------------------------------- Spec 32
// GET /api/admin/busqueda (HU-4.10, S60, DD-29): CA-32.3 a CA-32.5.

function tablasBusqueda() {
  const t = tablasBase();
  t.categories.push({ id: 9, name: "Varios", grupo: null });
  t.products.push(
    { id: 30, name: "Sony PXW-Z90V", category_id: 3, nivel: 2 },
    { id: 40, name: "Canon C70", category_id: 3, nivel: 3 },
    { id: 50, name: "Claqueta", category_id: 9, nivel: null },
    // El producto de las estaciones del laboratorio (Spec 23).
    {
      id: 60,
      name: "Estación · Laboratorio MS-204",
      category_id: null,
      space_id: 1,
    },
  );
  t.assets.push(
    // #3 de la Tascam DR-40, en uso por Ana (reserva 7, retirada).
    {
      id: 273,
      product_id: 27,
      unit_number: 3,
      serial_number: null,
      status: "disponible",
    },
    {
      id: 303,
      product_id: 30,
      unit_number: 3,
      serial_number: null,
      status: "dañado",
    },
    {
      id: 403,
      product_id: 40,
      unit_number: 3,
      serial_number: null,
      status: "extraviado",
    },
    {
      id: 503,
      product_id: 50,
      unit_number: 3,
      serial_number: null,
      status: "baja",
    },
    {
      id: 603,
      product_id: 60,
      unit_number: 3,
      serial_number: null,
      status: "disponible",
      space_id: 1,
    },
    {
      id: 604,
      product_id: 60,
      unit_number: 4,
      serial_number: null,
      status: "disponible",
      space_id: 1,
    },
  );
  t.reserva_items.push(
    { id: 71, reserva_id: 7, tipo: "unidad", asset_id: 273 },
    // Retirada pero en mantenimiento: la pantalla de producto dice «Mantenimiento».
    { id: 72, reserva_id: 7, tipo: "unidad", asset_id: 263 },
  );
  t.kits = [
    { id: 4, name: "KIT Sony PXW-Z90V #1", image_url: null },
    { id: 5, name: "KIT FICCIÓN Nro. 1", image_url: null },
  ];
  t.kit_items = [
    { id: 1, kit_id: 4, product_id: 30, quantity: 1 },
    { id: 2, kit_id: 5, product_id: 40, quantity: 1 },
  ];
  t.spaces = [
    {
      id: 1,
      name: "Laboratorio MS-204",
      name_en: null,
      description: "Sony en la descripción no cuenta",
      description_en: null,
      solo_profesores_admin: false,
      status: "disponible",
      image_path: null,
    },
    {
      id: 2,
      name: "Set Tascam dado de baja",
      name_en: null,
      description: "",
      description_en: null,
      solo_profesores_admin: false,
      status: "baja",
      image_path: null,
    },
  ];
  return t;
}

const buscar = (texto, opciones) =>
  pedir(
    crearSupabaseFalso({ tablas: tablasBusqueda() }),
    "GET",
    `/busqueda?texto=${encodeURIComponent(texto)}`,
    opciones,
  );

describe("CA-32.3 · buscar por nombre", () => {
  test("«tascam»: las dos Tascam con grupo y resumen, sin kits ni espacios", async () => {
    const r = await buscar("tascam");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.tipo, "nombre");
    assert.deepEqual(
      r.cuerpo.productos.map((p) => [p.nombre, p.grupo, p.resumen]),
      [
        [
          "Grabadora portátil Tascam DR-05",
          "audio",
          "3 unidades · 1 en mantenimiento",
        ],
        ["Tascam DR-40", "audio", "3 unidades"],
      ],
    );
    assert.equal(r.cuerpo.productos[0].foto, "https://x/a.jpg");
    assert.deepEqual(r.cuerpo.kits, []);
    // El espacio dado de baja no aparece.
    assert.deepEqual(r.cuerpo.espacios, []);
  });

  test("«SONY»: la cámara y el kit, con la forma de /kits; no busca en descripciones", async () => {
    const r = await buscar(" SONY ");
    assert.deepEqual(
      r.cuerpo.productos.map((p) => [p.nombre, p.grupo]),
      [["Sony PXW-Z90V", "camaras"]],
    );
    assert.deepEqual(r.cuerpo.kits, [
      {
        id: 4,
        nombre: "KIT Sony PXW-Z90V #1",
        foto: null,
        contenido: [{ productoId: 30, producto: "Sony PXW-Z90V", cantidad: 1 }],
        resumen: r.cuerpo.kits[0].resumen,
      },
    ]);
    assert.deepEqual(r.cuerpo.espacios, []);
  });

  test("«ficcion» sin tilde encuentra el kit; «laboratorio», el espacio y no su producto de estaciones", async () => {
    const kit = await buscar("ficcion");
    assert.deepEqual(
      kit.cuerpo.kits.map((k) => k.nombre),
      ["KIT FICCIÓN Nro. 1"],
    );
    const lab = await buscar("laboratorio");
    assert.deepEqual(lab.cuerpo.productos, []);
    assert.deepEqual(
      lab.cuerpo.espacios.map((e) => [e.nombre, e.estaciones, e.resumen]),
      [["Laboratorio MS-204", 2, lab.cuerpo.espacios[0].resumen]],
    );
  });

  test("las rutas de siempre dan lo mismo que la búsqueda", async () => {
    const sb = crearSupabaseFalso({ tablas: tablasBusqueda() });
    const lista = await pedir(sb, "GET", "/productos?grupo=audio");
    const r = await pedir(sb, "GET", "/busqueda?texto=tascam");
    assert.deepEqual(r.cuerpo.productos, lista.cuerpo.productos);
  });
});

describe("CA-32.4 · buscar por número", () => {
  test("«#3»: todas menos la de baja, con su estado, Ana y la estación", async () => {
    const r = await buscar("#3");
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.tipo, "unidad");
    assert.equal(r.cuerpo.numero, 3);
    assert.deepEqual(
      r.cuerpo.unidades.map((u) => [
        u.id,
        u.nombre,
        u.grupo,
        u.estado,
        u.retiradaPor,
      ]),
      [
        [403, "Canon C70 #3", "camaras", "extraviado", null],
        [303, "Sony PXW-Z90V #3", "camaras", "dañado", null],
        [
          263,
          "Grabadora portátil Tascam DR-05 #3",
          "audio",
          "mantenimiento",
          null,
        ],
        [273, "Tascam DR-40 #3", "audio", "en_uso", "Ana"],
        [
          603,
          "Laboratorio MS-204 · estación 3",
          "espacios",
          "disponible",
          null,
        ],
      ],
    );
  });

  test("una #3 retirada en una reserva de profesor (sin estudiante) no rompe la búsqueda", async () => {
    const tablas = tablasBusqueda();
    tablas.reservas.push({
      id: 20,
      estudiante_id: null,
      nota: "Prof. López · Cine II",
      estado: "retirada",
      inicio: "2026-11-30T14:00:00Z",
      fin: "2026-12-02T22:00:00Z",
    });
    tablas.reserva_items.push({
      id: 200,
      reserva_id: 20,
      tipo: "unidad",
      asset_id: 403,
    });
    tablas.assets.find((a) => a.id === 403).status = "disponible";
    const r = await pedir(
      crearSupabaseFalso({ tablas }),
      "GET",
      "/busqueda?texto=%233",
    );
    assert.equal(r.status, 200);
    const canon = r.cuerpo.unidades.find((u) => u.id === 403);
    // DT-84: en uso, pero sin nombre de estudiante.
    assert.deepEqual([canon.estado, canon.retiradaPor], ["en_uso", null]);
  });
  test("«# 03» es lo mismo que «#3»; «#99», ninguna", async () => {
    assert.equal((await buscar("# 03")).cuerpo.unidades.length, 5);
    assert.deepEqual((await buscar("#99")).cuerpo, {
      tipo: "unidad",
      numero: 99,
      unidades: [],
    });
  });

  test("«tascam #3» busca por nombre, no por número", async () => {
    const r = await buscar("tascam #3");
    assert.equal(r.cuerpo.tipo, "nombre");
    assert.deepEqual(r.cuerpo.productos, []);
  });
});

describe("CA-32.5 · seguridad y errores", () => {
  test("403 al estudiante", async () => {
    const r = await buscar("tascam", { token: "token-ana" });
    assert.equal(r.status, 403);
    assert.equal(r.cuerpo.error, MSG.admin);
  });

  for (const [caso, ruta] of [
    ["sin texto", "/busqueda"],
    ["vacío", "/busqueda?texto="],
    ["de solo espacios", "/busqueda?texto=%20%20"],
    ["de más de 100 caracteres", `/busqueda?texto=${"a".repeat(101)}`],
    ["repetido en la URL", "/busqueda?texto=a&texto=b"],
  ]) {
    test(`400 ${caso}`, async () => {
      const r = await pedir(
        crearSupabaseFalso({ tablas: tablasBusqueda() }),
        "GET",
        ruta,
      );
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.error, "Escribe qué buscar.");
    });
  }
});
