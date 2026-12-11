const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("../src/app");

// Espacios del panel: /api/admin/espacios (Spec 23, CA-23.1 a CA-23.4,
// CA-23.7 y CA-23.8).

const MSG = {
  admin: "No tienes acceso al panel de la bodega.",
  revisa: "Revisa los datos marcados.",
  noEspacio: "No encontramos ese espacio.",
  nombre: "Escribe el nombre del espacio.",
  repetido: "Ya hay un espacio con ese nombre.",
  tipoFoto: "Sube una foto JPG o PNG.",
  rutaFoto: "Esa foto no es de este espacio.",
};

const UUID = "0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

const espacio = (id, name, extra = {}) => ({
  id,
  name,
  name_en: null,
  description: null,
  description_en: null,
  solo_profesores_admin: false,
  status: "disponible",
  image_path: null,
  ...extra,
});

function tablasBase() {
  return {
    perfiles: [],
    categories: [{ id: 3, name: "Cámaras", grupo: "camaras" }],
    products: [
      {
        id: 24,
        name: "Sony PXW-Z90V",
        category_id: 3,
        nivel: null,
        space_id: null,
      },
      {
        id: 40,
        name: "Onyx Half x 1",
        category_id: null,
        nivel: null,
        space_id: null,
      },
    ],
    stock_items: [],
    horarios_especiales: [],
    product_images: [],
    assets: [
      {
        id: 1,
        product_id: 24,
        unit_number: 1,
        serial_number: "S1",
        status: "disponible",
        space_id: null,
      },
      {
        id: 2,
        product_id: 40,
        unit_number: 1,
        serial_number: null,
        status: "disponible",
        space_id: null,
      },
    ],
    reserva_items: [],
    reserva_kit_piezas: [],
    reservas: [],
    spaces: [
      espacio(1, "Estudio de TV"),
      espacio(2, "Estudio Podcast"),
      espacio(3, "H104"),
      espacio(4, "Laboratorio MS-204"),
      espacio(5, "Sala de sonido"),
      espacio(6, "Sala vieja", { status: "baja" }),
    ],
  };
}

// Doble de Supabase: Auth, tablas en memoria (select, insert y update con
// eq/in/order/maybeSingle/single; spaces.name es único → 23505), la RPC
// agregar_estacion (con la lógica de la migración 012) y Storage.
function crearSupabaseFalso({
  tablas = tablasBase(),
  choqueUnaVez = false,
} = {}) {
  const llamadas = { rpc: [], subidas: [], borrados: [], updates: [] };
  let siguienteId = 100;
  let chocar = choqueUnaVez;

  function from(nombre) {
    assert.ok(nombre in tablas, `tabla inesperada: ${nombre}`);
    const filtros = [];
    let operacion = "select";
    let datosOp = null;
    const c = {
      select() {
        return c;
      },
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
      eq(col, valor) {
        filtros.push((f) => f[col] === valor);
        return c;
      },
      in(col, valores) {
        filtros.push((f) => valores.includes(f[col]));
        return c;
      },
      order() {
        return c;
      },
      ejecutar() {
        const nombreRepetido = (fila, propia) =>
          nombre === "spaces" &&
          "name" in fila &&
          tablas.spaces.some((s) => s !== propia && s.name === fila.name);
        if (operacion === "insert") {
          if (nombreRepetido(datosOp, null))
            return {
              data: null,
              error: { code: "23505", message: "spaces_name_key" },
            };
          const fila = {
            ...(nombre === "spaces"
              ? espacio(siguienteId++, "")
              : { id: siguienteId++ }),
            ...datosOp,
          };
          tablas[nombre].push(fila);
          return { data: [{ ...fila }], error: null };
        }
        const filas = tablas[nombre].filter((f) =>
          filtros.every((fn) => fn(f)),
        );
        if (operacion === "update") {
          llamadas.updates.push({ tabla: nombre, cambios: datosOp });
          if (filas.some((f) => nombreRepetido(datosOp, f)))
            return {
              data: null,
              error: { code: "23505", message: "spaces_name_key" },
            };
          for (const f of filas) Object.assign(f, datosOp);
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
    agregar_estacion({ p_space_id, p_serie }) {
      const e = tablas.spaces.find(
        (s) => s.id === p_space_id && s.status !== "baja",
      );
      if (!e) return { ok: false, motivo: "no_existe" };
      let p = tablas.products.find((x) => x.space_id === p_space_id);
      if (!p) {
        p = {
          id: siguienteId++,
          name: `Estación · ${e.name}`,
          category_id: null,
          nivel: null,
          space_id: p_space_id,
        };
        tablas.products.push(p);
      }
      const numero =
        Math.max(
          0,
          ...tablas.assets
            .filter((a) => a.product_id === p.id)
            .map((a) => a.unit_number),
        ) + 1;
      const fila = {
        id: siguienteId++,
        product_id: p.id,
        unit_number: numero,
        serial_number: p_serie,
        status: "disponible",
        space_id: p_space_id,
      };
      tablas.assets.push(fila);
      return { ok: true, id: fila.id, numero };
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
      if (chocar) {
        chocar = false;
        return {
          data: null,
          error: { code: "23505", message: "assets_producto_numero_uk" },
        };
      }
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
  const app = crearApp({
    supabase,
    reloj: () => new Date("2026-12-04T15:00:00Z"),
  });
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

describe("CA-23.1 · crear y editar un espacio", () => {
  test("POST 201 y la lista lo trae con «Sin estaciones», sin los de baja", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/espacios", {
      cuerpo: {
        nombre: "Sala de edición",
        descripcion: "Dos islas de edición",
        soloProfesoresAdmin: false,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.cuerpo.nombre, "Sala de edición");
    assert.deepEqual(r.cuerpo.estaciones, []);
    assert.equal(r.cuerpo.siguienteNumero, 1);

    const lista = await pedir(sb, "GET", "/espacios");
    assert.equal(lista.status, 200);
    assert.deepEqual(
      lista.cuerpo.espacios.map((e) => e.nombre),
      [
        "Estudio de TV",
        "Estudio Podcast",
        "H104",
        "Laboratorio MS-204",
        "Sala de edición",
        "Sala de sonido",
      ],
    );
    assert.deepEqual(
      lista.cuerpo.espacios.find((e) => e.id === r.cuerpo.id),
      {
        id: r.cuerpo.id,
        nombre: "Sala de edición",
        foto: null,
        soloProfesoresAdmin: false,
        estaciones: 0,
        resumen: "Sin estaciones",
      },
    );
  });

  test("PATCH 200 y el detalle trae los datos nuevos", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/espacios/1", {
      cuerpo: {
        nombre: "Estudio de TV",
        nombreEn: "TV Studio",
        descripcion: "Set con tres cámaras",
      },
    });
    assert.equal(r.status, 200);
    const d = await pedir(sb, "GET", "/espacios/1");
    assert.deepEqual(d.cuerpo, {
      id: 1,
      nombre: "Estudio de TV",
      nombreEn: "TV Studio",
      descripcion: "Set con tres cámaras",
      descripcionEn: null,
      foto: null,
      soloProfesoresAdmin: false,
      estaciones: [],
      bajas: [],
      siguienteNumero: 1,
      tramos: [],
    });
    // No toca el estado del espacio.
    assert.ok(sb.llamadas.updates.every((u) => !("status" in u.cambios)));
  });

  test("al renombrar, el producto de las estaciones se renombra también", async () => {
    const sb = crearSupabaseFalso();
    await pedir(sb, "POST", "/espacios/4/estaciones", { cuerpo: {} });
    await pedir(sb, "PATCH", "/espacios/4", {
      cuerpo: { nombre: "Laboratorio MS-205" },
    });
    assert.equal(
      sb.tablas.products.find((p) => p.space_id === 4).name,
      "Estación · Laboratorio MS-205",
    );
  });

  test("404 con un espacio que no existe, de baja o con un id que no es entero", async () => {
    const sb = crearSupabaseFalso();
    for (const id of ["999", "6", "abc", "1.5"]) {
      const r = await pedir(sb, "GET", `/espacios/${id}`);
      assert.equal(r.status, 404, id);
      assert.equal(r.cuerpo.error, MSG.noEspacio);
    }
    const p = await pedir(sb, "PATCH", "/espacios/6", {
      cuerpo: { nombre: "Sala vieja" },
    });
    assert.equal(p.status, 404);
  });
});

describe("CA-23.2 · validación", () => {
  test("sin nombre: 400 con el mensaje del nombre", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/espacios", {
      cuerpo: { nombre: "  " },
    });
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.detalles.nombre, MSG.nombre);
  });

  test("nombre repetido (H104): 400 al crear y al editar", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/espacios", {
      cuerpo: { nombre: "H104" },
    });
    assert.equal(r.status, 400);
    assert.deepEqual(r.cuerpo.detalles, { nombre: MSG.repetido });
    const p = await pedir(sb, "PATCH", "/espacios/1", {
      cuerpo: { nombre: "H104" },
    });
    assert.equal(p.status, 400);
    assert.deepEqual(p.cuerpo.detalles, { nombre: MSG.repetido });
  });

  test("un nombreEn vacío se guarda como null", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.spaces[0].name_en = "TV Studio";
    await pedir(sb, "PATCH", "/espacios/1", {
      cuerpo: { nombre: "Estudio de TV", nombreEn: "" },
    });
    assert.equal(sb.tablas.spaces[0].name_en, null);
  });
});

describe("CA-23.3 · solo profesores y admin (panel)", () => {
  test("PATCH con soloProfesoresAdmin: true y la lista lo sigue trayendo", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "PATCH", "/espacios/1", {
      cuerpo: { nombre: "Estudio de TV", soloProfesoresAdmin: true },
    });
    assert.equal(r.status, 200);
    assert.equal(r.cuerpo.soloProfesoresAdmin, true);
    const lista = await pedir(sb, "GET", "/espacios");
    assert.equal(
      lista.cuerpo.espacios.find((e) => e.id === 1).soloProfesoresAdmin,
      true,
    );
  });
});

describe("CA-23.4 · estaciones en el panel", () => {
  test("tres estaciones: 1, 2 y 3, siguienteNumero 4, y el producto no sale en /productos", async () => {
    const sb = crearSupabaseFalso();
    const numeros = [];
    for (const serie of ["SN-1", "", undefined]) {
      const r = await pedir(sb, "POST", "/espacios/4/estaciones", {
        cuerpo: { serie },
      });
      assert.equal(r.status, 201);
      assert.equal(r.cuerpo.estado, "disponible");
      numeros.push(r.cuerpo.numero);
    }
    assert.deepEqual(numeros, [1, 2, 3]);
    assert.deepEqual(
      sb.llamadas.rpc.map((l) => l.params.p_serie),
      ["SN-1", null, null],
    );

    const d = await pedir(sb, "GET", "/espacios/4");
    assert.equal(d.cuerpo.siguienteNumero, 4);
    assert.deepEqual(
      d.cuerpo.estaciones.map((e) => [e.numero, e.serie, e.estado]),
      [
        [1, "SN-1", "disponible"],
        [2, null, "disponible"],
        [3, null, "disponible"],
      ],
    );

    const lista = await pedir(sb, "GET", "/espacios");
    assert.equal(
      lista.cuerpo.espacios.find((e) => e.id === 4).resumen,
      "3 estaciones",
    );

    const otros = await pedir(sb, "GET", "/productos?grupo=otros");
    assert.deepEqual(
      otros.cuerpo.productos.map((p) => p.nombre),
      ["Onyx Half x 1"],
    );
  });

  test("las de baja no se listan, pero cuentan para el número (S53)", async () => {
    const sb = crearSupabaseFalso();
    await pedir(sb, "POST", "/espacios/4/estaciones", { cuerpo: {} });
    const dos = await pedir(sb, "POST", "/espacios/4/estaciones", {
      cuerpo: {},
    });
    sb.tablas.assets.find((a) => a.id === dos.cuerpo.id).status = "baja";
    const d = await pedir(sb, "GET", "/espacios/4");
    assert.deepEqual(
      d.cuerpo.estaciones.map((e) => e.numero),
      [1],
    );
    assert.deepEqual(d.cuerpo.bajas, [2]);
    assert.equal(d.cuerpo.siguienteNumero, 3);
    const lista = await pedir(sb, "GET", "/espacios");
    assert.equal(
      lista.cuerpo.espacios.find((e) => e.id === 4).resumen,
      "1 estación",
    );
  });

  test("si choca el índice único, se reintenta una vez", async () => {
    const sb = crearSupabaseFalso({ choqueUnaVez: true });
    const r = await pedir(sb, "POST", "/espacios/4/estaciones", { cuerpo: {} });
    assert.equal(r.status, 201);
    assert.equal(sb.llamadas.rpc.length, 2);
  });

  test("serie de más de 60 caracteres: 400; espacio de baja: 404", async () => {
    const sb = crearSupabaseFalso();
    const larga = await pedir(sb, "POST", "/espacios/4/estaciones", {
      cuerpo: { serie: "x".repeat(61) },
    });
    assert.equal(larga.status, 400);
    const baja = await pedir(sb, "POST", "/espacios/6/estaciones", {
      cuerpo: {},
    });
    assert.equal(baja.status, 404);
    assert.equal(baja.cuerpo.error, MSG.noEspacio);
  });

  test("la pantalla de unidad de una estación trae su espacio", async () => {
    const sb = crearSupabaseFalso();
    const r = await pedir(sb, "POST", "/espacios/4/estaciones", { cuerpo: {} });
    const u = await pedir(sb, "GET", `/unidades/${r.cuerpo.id}`);
    assert.equal(u.status, 200);
    assert.deepEqual(u.cuerpo.espacio, { id: 4, nombre: "Laboratorio MS-204" });
    const suelta = await pedir(sb, "GET", "/unidades/1");
    assert.equal(suelta.cuerpo.espacio, undefined);
  });
});

describe("CA-23.7 · foto del espacio", () => {
  test("sube, guarda image_path y la lista trae su URL pública", async () => {
    const sb = crearSupabaseFalso();
    const s = await pedir(sb, "POST", "/espacios/1/foto/subida", {
      cuerpo: { tipo: "image/png" },
    });
    assert.equal(s.status, 200);
    assert.match(s.cuerpo.ruta, /^espacios\/1\/[0-9a-f-]{36}\.png$/);
    const ruta = `espacios/1/${UUID}.jpg`;
    const f = await pedir(sb, "POST", "/espacios/1/foto", { cuerpo: { ruta } });
    assert.equal(f.status, 200);
    assert.equal(f.cuerpo.foto, `https://x/public/catalogo/${ruta}`);
    assert.equal(sb.tablas.spaces[0].image_path, ruta);
    const lista = await pedir(sb, "GET", "/espacios");
    assert.equal(
      lista.cuerpo.espacios.find((e) => e.id === 1).foto,
      `https://x/public/catalogo/${ruta}`,
    );
  });

  test("image/gif: 400; una ruta de otro espacio: 400", async () => {
    const sb = crearSupabaseFalso();
    const gif = await pedir(sb, "POST", "/espacios/1/foto/subida", {
      cuerpo: { tipo: "image/gif" },
    });
    assert.equal(gif.status, 400);
    assert.equal(gif.cuerpo.error, MSG.tipoFoto);
    const ajena = await pedir(sb, "POST", "/espacios/1/foto", {
      cuerpo: { ruta: `espacios/2/${UUID}.jpg` },
    });
    assert.equal(ajena.status, 400);
    assert.equal(ajena.cuerpo.error, MSG.rutaFoto);
  });

  test("al cambiar o quitar, borra la anterior solo si la subió el panel", async () => {
    const sb = crearSupabaseFalso();
    sb.tablas.spaces[0].image_path = "otra/compartida.jpg";
    await pedir(sb, "POST", "/espacios/1/foto", {
      cuerpo: { ruta: `espacios/1/${UUID}.jpg` },
    });
    assert.deepEqual(sb.llamadas.borrados, []);
    const q = await pedir(sb, "DELETE", "/espacios/1/foto");
    assert.equal(q.status, 200);
    assert.deepEqual(sb.llamadas.borrados, [`espacios/1/${UUID}.jpg`]);
    assert.equal(sb.tablas.spaces[0].image_path, null);
  });
});

describe("CA-23.8 · solo el admin (S54)", () => {
  test("un estudiante recibe 403 en todas las rutas de espacios", async () => {
    const sb = crearSupabaseFalso();
    const rutas = [
      ["GET", "/espacios"],
      ["GET", "/espacios/1"],
      ["POST", "/espacios", { nombre: "X" }],
      ["PATCH", "/espacios/1", { nombre: "X" }],
      ["POST", "/espacios/4/estaciones", {}],
      ["POST", "/espacios/1/foto/subida", { tipo: "image/png" }],
      ["POST", "/espacios/1/foto", { ruta: `espacios/1/${UUID}.jpg` }],
      ["DELETE", "/espacios/1/foto"],
    ];
    for (const [metodo, ruta, cuerpo] of rutas) {
      const r = await pedir(sb, metodo, ruta, { token: "token-ana", cuerpo });
      assert.equal(r.status, 403, `${metodo} ${ruta}`);
      assert.equal(r.cuerpo.error, MSG.admin);
    }
    assert.equal(sb.llamadas.rpc.length, 0);
    assert.equal(sb.llamadas.updates.length, 0);
  });
});
