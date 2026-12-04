const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Kits del panel: /api/admin/kits (Spec 22, CA-22.1 a CA-22.7).

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  noKit: "No encontramos ese kit.",
  nombre: "Escribe el nombre del kit.",
  componentes: "Agrega al menos un componente.",
  repetido: "Ya hay un kit con ese nombre. Cambia el número o el modelo.",
  invalido: "Elige productos del catálogo, con entre 1 y 50 piezas cada uno.",
  fijas:
    "Este kit tiene unidades asignadas y todavía no se edita desde el panel.",
  tipoFoto: "Sube una foto JPG o PNG.",
  rutaFoto: "Esa foto no es de este kit.",
};

const UUID = "0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

function tablasBase() {
  return {
    perfiles: [],
    categories: [
      { id: 3, name: "Cámaras" },
      { id: 9, name: "Trípodes" },
      { id: 11, name: "Óptica" },
    ],
    products: [
      { id: 24, name: "Sony PXW-Z90V", category_id: 3 },
      { id: 28, name: "Trípode Manfrotto MVH500A", category_id: 9 },
      { id: 30, name: "Sony VPLL - Converter", category_id: 11 },
      { id: 40, name: "Onyx Half x 1 Bi-Color LED", category_id: null },
    ],
    kits: [
      {
        id: 1,
        name: "KIT Sony PXW-Z90V #1",
        description: "Cámara y trípode",
        description_en: null,
        image_path: "478365.jpg",
        image_url: "https://x/public/catalogo/478365.jpg",
      },
      {
        id: 5,
        name: "Kit ikan",
        description: null,
        description_en: null,
        image_path: null,
        image_url: null,
      },
    ],
    kit_items: [
      { id: 1, kit_id: 1, product_id: 24, asset_id: null, quantity: 1 },
      { id: 2, kit_id: 1, product_id: 28, asset_id: null, quantity: 1 },
      { id: 3, kit_id: 1, product_id: 30, asset_id: null, quantity: 1 },
      { id: 4, kit_id: 5, product_id: 40, asset_id: null, quantity: 1 },
      { id: 5, kit_id: 5, product_id: 40, asset_id: null, quantity: 1 },
      { id: 6, kit_id: 5, product_id: 40, asset_id: null, quantity: 1 },
    ],
  };
}

// Doble de Supabase: Auth, lecturas en memoria (select con eq/in/maybeSingle),
// las RPC guardar_kit y cambiar_foto_kit (con la misma lógica que la
// migración, salvo que `motivo` la fuerce) y Storage.
function crearSupabaseFalso({ tablas = tablasBase(), motivo = null } = {}) {
  const llamadas = { rpc: [], subidas: [], borrados: [] };
  let siguienteId = 100;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    const c = {
      select() {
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
      // Las filas ya están en orden de id: el orden del kit se conserva.
      order() {
        return c;
      },
      ejecutar() {
        return tablas[nombre]
          .filter((f) => filtros.every((fn) => fn(f)))
          .map((f) => ({ ...f }));
      },
      maybeSingle() {
        return Promise.resolve({ data: c.ejecutar()[0] ?? null, error: null });
      },
      then(resolver, rechazar) {
        return Promise.resolve({ data: c.ejecutar(), error: null }).then(
          resolver,
          rechazar,
        );
      },
    };
    return c;
  }

  const rpcs = {
    guardar_kit(p) {
      if (motivo) return { ok: false, motivo };
      let kit = null;
      if (p.p_kit_id !== null) {
        kit = tablas.kits.find((k) => k.id === p.p_kit_id);
        if (!kit) return { ok: false, motivo: "no_existe" };
      }
      const nombre = (p.p_nombre ?? "").trim();
      if (!nombre || p.p_componentes.length === 0)
        return { ok: false, motivo: "incompleto" };
      if (
        tablas.kits.some(
          (k) =>
            k.id !== kit?.id &&
            k.name.trim().toLowerCase() === nombre.toLowerCase(),
        )
      )
        return { ok: false, motivo: "nombre_repetido" };
      if (
        p.p_componentes.some(
          (c) =>
            !tablas.products.some((x) => x.id === c.producto_id) ||
            c.cantidad < 1 ||
            c.cantidad > 50,
        )
      )
        return { ok: false, motivo: "componente_invalido" };
      if (
        kit &&
        tablas.kit_items.some((i) => i.kit_id === kit.id && i.asset_id)
      )
        return { ok: false, motivo: "unidades_fijas" };
      if (!kit) {
        kit = { id: siguienteId++, image_path: null, image_url: null };
        tablas.kits.push(kit);
      }
      Object.assign(kit, {
        name: nombre,
        description: p.p_descripcion,
        description_en: p.p_descripcion_en,
      });
      const antes = new Set(
        tablas.kit_items
          .filter((i) => i.kit_id === kit.id)
          .map((i) => i.product_id),
      );
      tablas.kit_items = tablas.kit_items.filter((i) => i.kit_id !== kit.id);
      for (const c of p.p_componentes) {
        antes.delete(c.producto_id);
        tablas.kit_items.push({
          id: siguienteId++,
          kit_id: kit.id,
          product_id: c.producto_id,
          asset_id: null,
          quantity: c.cantidad,
        });
      }
      const quitados = [...antes].map(
        (id) => tablas.products.find((x) => x.id === id).name,
      );
      return { ok: true, id: kit.id, quitados };
    },
    cambiar_foto_kit({ p_kit_id, p_ruta, p_url }) {
      const kit = tablas.kits.find((k) => k.id === p_kit_id);
      const anterior = kit.image_path;
      kit.image_path = p_ruta;
      kit.image_url = p_ruta === null ? null : p_url;
      return anterior;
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
      from(bucket) {
        assert.equal(bucket, "catalogo");
        return {
          async createSignedUploadUrl(ruta) {
            llamadas.subidas.push(ruta);
            return { data: { path: ruta, token: "tok-123" }, error: null };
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
}

async function pedir(
  supabase,
  metodo,
  ruta,
  { token = "token-admin", cuerpo } = {},
) {
  const app = crearApp({ supabase, reloj: () => new Date() });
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

const z90v3 = {
  nombre: "KIT Sony PXW-Z90V #3",
  componentes: [
    { productoId: 24, cantidad: 1 },
    { productoId: 28, cantidad: 1 },
  ],
};

describe("CA-22.1 · crear un kit", () => {
  test("201, llama a guardar_kit y aparece en la lista con su contenido", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/kits", { cuerpo: z90v3 });
    assert.equal(r.status, 201);
    assert.deepEqual(sb.llamadas.rpc[0], {
      nombre: "guardar_kit",
      params: {
        p_kit_id: null,
        p_nombre: "KIT Sony PXW-Z90V #3",
        p_descripcion: null,
        p_descripcion_en: null,
        p_componentes: [
          { producto_id: 24, cantidad: 1 },
          { producto_id: 28, cantidad: 1 },
        ],
      },
    });
    assert.equal(r.cuerpo.nombre, "KIT Sony PXW-Z90V #3");
    assert.deepEqual(r.cuerpo.quitados, []);

    const lista = await pedir(sb, "GET", "/kits");
    assert.equal(lista.status, 200);
    assert.deepEqual(
      lista.cuerpo.kits.map((k) => k.nombre),
      ["Kit ikan", "KIT Sony PXW-Z90V #1", "KIT Sony PXW-Z90V #3"],
    );
    const nuevo = lista.cuerpo.kits.find((k) => k.id === r.cuerpo.id);
    assert.deepEqual(nuevo, {
      id: r.cuerpo.id,
      nombre: "KIT Sony PXW-Z90V #3",
      foto: null,
      contenido: [
        { productoId: 24, producto: "Sony PXW-Z90V", cantidad: 1 },
        { productoId: 28, producto: "Trípode Manfrotto MVH500A", cantidad: 1 },
      ],
      resumen: "2 productos · 2 piezas",
    });
  });

  test("las filas repetidas del demo se muestran sumadas", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/kits");
    const ikan = r.cuerpo.kits.find((k) => k.id === 5);
    assert.deepEqual(ikan.contenido, [
      { productoId: 40, producto: "Onyx Half x 1 Bi-Color LED", cantidad: 3 },
    ]);
    assert.equal(ikan.resumen, "1 producto · 3 piezas");
  });
});

describe("CA-22.2 · sin nombre o sin componentes", () => {
  test("POST sin los dos: 400 con los dos mensajes y sin llamar a guardar_kit", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/kits", {
      cuerpo: { nombre: "", componentes: [] },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo, {
      error: "Falta el nombre y al menos un componente. El kit no se creó.",
      detalles: { nombre: MSG.nombre, componentes: MSG.componentes },
    });
    assert.equal(sb.llamadas.rpc.length, 0);
  });

  test("solo sin nombre: «Falta el nombre.»", async () => {
    const r = await pedir(crearSupabaseFalso(), "POST", "/kits", {
      cuerpo: { ...z90v3, nombre: "  " },
    });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.error, "Falta el nombre.");
  });

  test("PATCH valida lo mismo", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/kits/1", {
      cuerpo: { nombre: "", componentes: [] },
    });
    assert.equal(r.status, 400);
    assert.equal(
      r.cuerpo.error,
      "Falta el nombre y al menos un componente. El kit no se creó.",
    );
    assert.equal(sb.llamadas.rpc.length, 0);
  });

  test("si la función responde incompleto, 400 con el mismo formato", async () => {
    const r = await pedir(
      crearSupabaseFalso({ motivo: "incompleto" }),
      "POST",
      "/kits",
      {
        cuerpo: z90v3,
      },
    );
    assert.equal(r.status, 400);
    assert.equal(
      r.cuerpo.error,
      "Falta el nombre y al menos un componente. El kit no se creó.",
    );
  });
});

describe("CA-22.3 · separar un kit", () => {
  test("200 con quitados y el detalle sin el lente", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/kits/1", {
      cuerpo: {
        nombre: "KIT Sony PXW-Z90V #1",
        descripcion: "Cámara y trípode",
        componentes: [
          { productoId: 24, cantidad: 1 },
          { productoId: 28, cantidad: 1 },
        ],
      },
    });
    assert.equal(r.status, 200);
    assert.equal(sb.llamadas.rpc[0].params.p_kit_id, 1);
    assert.deepEqual(r.cuerpo.quitados, ["Sony VPLL - Converter"]);

    const kit = await pedir(sb, "GET", "/kits/1");
    assert.equal(kit.status, 200);
    assert.deepEqual(kit.cuerpo, {
      id: 1,
      nombre: "KIT Sony PXW-Z90V #1",
      descripcion: "Cámara y trípode",
      descripcionEn: null,
      foto: "https://x/public/catalogo/478365.jpg",
      contenido: [
        {
          productoId: 24,
          producto: "Sony PXW-Z90V",
          categoria: "Cámaras",
          cantidad: 1,
        },
        {
          productoId: 28,
          producto: "Trípode Manfrotto MVH500A",
          categoria: "Trípodes",
          cantidad: 1,
        },
      ],
    });
  });

  test("un kit que no existe o un id no entero: 404", async () => {
    const sb = crearSupabaseFalso();
    for (const id of ["999", "abc", "0"]) {
      const r = await pedir(sb, "GET", `/kits/${id}`);
      assert.equal(r.status, 404);
      assert.equal(r.cuerpo.error, MSG.noKit);
    }
    const p = await pedir(sb, "PATCH", "/kits/999", { cuerpo: z90v3 });
    assert.equal(p.status, 404);
    assert.equal(p.cuerpo.error, MSG.noKit);
  });
});

describe("CA-22.4 · validación", () => {
  test("nombre repetido (sin distinguir mayúsculas): 400 en detalles.nombre", async () => {
    const r = await pedir(crearSupabaseFalso(), "POST", "/kits", {
      cuerpo: { ...z90v3, nombre: "kit sony pxw-z90v #1" },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, { nombre: MSG.repetido });
  });

  test("producto que no existe: 400 en detalles.componentes", async () => {
    const r = await pedir(crearSupabaseFalso(), "POST", "/kits", {
      cuerpo: { ...z90v3, componentes: [{ productoId: 999, cantidad: 1 }] },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, { componentes: MSG.invalido });
  });

  test("cantidad 0: 400 sin llamar a guardar_kit", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/kits", {
      cuerpo: { ...z90v3, componentes: [{ productoId: 24, cantidad: 0 }] },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, {
      componentes: "Cada componente lleva entre 1 y 50 piezas.",
    });
    assert.equal(sb.llamadas.rpc.length, 0);
  });

  test("un producto repetido se envía sumado", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/kits", {
      cuerpo: {
        nombre: "KIT Doble",
        componentes: [
          { productoId: 24, cantidad: 1 },
          { productoId: 24, cantidad: 2 },
        ],
      },
    });
    assert.equal(r.status, 201);
    assert.deepEqual(sb.llamadas.rpc[0].params.p_componentes, [
      { producto_id: 24, cantidad: 3 },
    ]);
  });
});

describe("CA-22.5 · unidades fijas", () => {
  test("409 con su mensaje", async () => {
    const r = await pedir(
      crearSupabaseFalso({ motivo: "unidades_fijas" }),
      "PATCH",
      "/kits/1",
      {
        cuerpo: z90v3,
      },
    );
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.error, MSG.fijas);
  });
});

describe("CA-22.6 · foto", () => {
  test("sube una foto nueva sin borrar la del demo", async () => {
    const sb = crearSupabaseFalso();
    const s = await pedir(sb, "POST", "/kits/1/foto/subida", {
      cuerpo: { tipo: "image/jpeg" },
    });
    assert.equal(s.status, 200);
    assert.match(s.cuerpo.ruta, /^kits\/1\/[0-9a-f-]{36}\.jpg$/);
    assert.equal(s.cuerpo.token, "tok-123");

    const r = await pedir(sb, "POST", "/kits/1/foto", {
      cuerpo: { ruta: s.cuerpo.ruta },
    });
    assert.equal(r.status, 200);
    assert.equal(sb.tablas.kits[0].image_path, s.cuerpo.ruta);
    assert.equal(r.cuerpo.foto, `https://x/public/catalogo/${s.cuerpo.ruta}`);
    assert.deepEqual(sb.llamadas.borrados, []);
  });

  test("al cambiar una foto propia, se borra la anterior", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.kits[0].image_path = `kits/1/${UUID}.png`;
    const nueva = "kits/1/11111111-2222-4333-8444-555555555555.jpg";
    await pedir(sb, "POST", "/kits/1/foto", { cuerpo: { ruta: nueva } });
    assert.deepEqual(sb.llamadas.borrados, [`kits/1/${UUID}.png`]);
  });

  test("quitar: pone la foto en nulo y solo borra archivos del kit", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "DELETE", "/kits/1/foto");
    assert.equal(r.status, 200);
    assert.equal(sb.tablas.kits[0].image_path, null);
    assert.equal(sb.tablas.kits[0].image_url, null);
    assert.deepEqual(sb.llamadas.borrados, []);

    sb.tablas.kits[0].image_path = `kits/1/${UUID}.jpg`;
    await pedir(sb, "DELETE", "/kits/1/foto");
    assert.deepEqual(sb.llamadas.borrados, [`kits/1/${UUID}.jpg`]);
  });

  test("GIF: 400; ruta de otro kit: 400; kit que no existe: 404", async () => {
    const sb = crearSupabaseFalso();
    const gif = await pedir(sb, "POST", "/kits/1/foto/subida", {
      cuerpo: { tipo: "image/gif" },
    });
    assert.equal(gif.status, 400);
    assert.equal(gif.cuerpo.error, MSG.tipoFoto);
    for (const ruta of [
      `kits/5/${UUID}.jpg`,
      "478365.jpg",
      `kits/1/${UUID}.gif`,
      7,
    ]) {
      const r = await pedir(sb, "POST", "/kits/1/foto", { cuerpo: { ruta } });
      assert.equal(r.status, 400);
      assert.equal(r.cuerpo.error, MSG.rutaFoto);
    }
    const no = await pedir(sb, "POST", "/kits/999/foto/subida", {
      cuerpo: { tipo: "image/png" },
    });
    assert.equal(no.status, 404);
    assert.equal(sb.llamadas.rpc.length, 0);
  });
});

describe("GET /kits/productos", () => {
  test("todos los productos en orden alfabético, con su categoría", async () => {
    const r = await pedir(crearSupabaseFalso(), "GET", "/kits/productos");
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo.productos, [
      { id: 40, nombre: "Onyx Half x 1 Bi-Color LED", categoria: null },
      { id: 24, nombre: "Sony PXW-Z90V", categoria: "Cámaras" },
      { id: 30, nombre: "Sony VPLL - Converter", categoria: "Óptica" },
      { id: 28, nombre: "Trípode Manfrotto MVH500A", categoria: "Trípodes" },
    ]);
  });
});

describe("CA-22.7 · solo el admin (S54)", () => {
  test("un estudiante recibe 403 en todas las rutas", async () => {
    const sb = crearSupabaseFalso();
    const rutas = [
      ["GET", "/kits"],
      ["GET", "/kits/productos"],
      ["GET", "/kits/1"],
      ["POST", "/kits", z90v3],
      ["PATCH", "/kits/1", z90v3],
      ["POST", "/kits/1/foto/subida", { tipo: "image/jpeg" }],
      ["POST", "/kits/1/foto", { ruta: `kits/1/${UUID}.jpg` }],
      ["DELETE", "/kits/1/foto"],
    ];
    for (const [metodo, ruta, cuerpo] of rutas) {
      const r = await pedir(sb, metodo, ruta, { token: "token-ana", cuerpo });
      assert.equal(r.status, 403, `${metodo} ${ruta}`);
      assert.equal(r.cuerpo.error, MSG.admin);
    }
    assert.equal(sb.llamadas.rpc.length, 0);
  });
});

describe("orden del contenido", () => {
  test("se lista en el orden del kit (kit_items.id), no en orden alfabético", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "GET", "/kits/1");
    assert.deepEqual(
      r.cuerpo.contenido.map((c) => c.producto),
      ["Sony PXW-Z90V", "Trípode Manfrotto MVH500A", "Sony VPLL - Converter"],
    );
  });
});
