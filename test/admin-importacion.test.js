const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { crearApp } = require("../src/app");
const { hojasEjemplo, escribirXlsx } = require("../scripts/catalogo-ejemplo");

// Importar el catálogo: /api/admin/importacion/revision y /api/admin/importacion
// (Spec 34, CA-34.2 a CA-34.5), con un doble de Supabase (rpc) sin red.

const TIPO_XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ARCHIVO = "Sube un Excel (.xlsx) de hasta 5 MB.";
const EJEMPLO = fs.readFileSync(
  path.join(
    __dirname,
    "..",
    "docs",
    "specs",
    "34-importar-catalogo",
    "catalogo-ejemplo.xlsx",
  ),
);

const USUARIOS = {
  "token-admin": { id: "id-admin", email: "santiago@usfq.edu.ec" },
  "token-ana": { id: "id-ana", email: "ana.perez@estud.usfq.edu.ec" },
};

const RESUMEN = {
  categorias: { nuevos: 0, actualizados: 13 },
  productos: { nuevos: 12, actualizados: 30 },
  unidades: { nuevos: 41, actualizados: 96, bajas: 3 },
  items: { nuevos: 2, actualizados: 10 },
  kits: { nuevos: 70, actualizados: 5 },
};
const BAJAS = [
  { id: 31, nombre: "Sony VPLL - Converter #1" },
  { id: 32, nombre: "Tascam DR-40 #9" },
  { id: 33, nombre: "Luz Led individual #12" },
];

// `respuesta(params)` es lo que devuelve importar_catalogo.
function crearSupabaseFalso(
  respuesta = () => ({ ok: true, resumen: RESUMEN, bajas: BAJAS }),
) {
  const llamadas = { rpc: [] };
  return {
    llamadas,
    auth: {
      async getUser(token) {
        const user = USUARIOS[token];
        if (!user)
          return { data: { user: null }, error: { status: 403, message: "x" } };
        return { data: { user }, error: null };
      },
    },
    from(tabla) {
      assert.equal(tabla, "perfiles");
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return q;
    },
    async rpc(nombre, params) {
      assert.equal(nombre, "importar_catalogo");
      llamadas.rpc.push(params);
      return { data: respuesta(params), error: null };
    },
  };
}

async function subir(
  supabase,
  ruta,
  cuerpo,
  { token = "token-admin", tipo = TIPO_XLSX } = {},
) {
  const app = crearApp({ supabase });
  const servidor = app.listen(0);
  try {
    const { port } = servidor.address();
    const r = await fetch(
      `http://127.0.0.1:${port}/api/admin/importacion${ruta}`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": tipo },
        body: cuerpo,
      },
    );
    return { status: r.status, cuerpo: await r.json() };
  } finally {
    servidor.close();
  }
}

let conErrores;
before(async () => {
  const hojas = hojasEjemplo();
  const unidades = hojas.find((h) => h.sheet === "Unidades").data;
  unidades.push([...unidades[1]]); // repite el legacy_id de la fila 2
  hojas.find((h) => h.sheet === "Productos").data[3][1] = null; // fila 4 sin nombre
  conErrores = await escribirXlsx(hojas);
});

describe("CA-34.2 · revisar el archivo", () => {
  test("200 con el resumen y las bajas; la función se llama sin aplicar", async () => {
    const sb = crearSupabaseFalso();
    const r = await subir(sb, "/revision", EJEMPLO);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, { resumen: RESUMEN, bajas: BAJAS });
    assert.equal(sb.llamadas.rpc.length, 1);
    assert.equal(sb.llamadas.rpc[0].p_aplicar, false);
    const { p_datos: datos } = sb.llamadas.rpc[0];
    assert.equal(datos.productos.length, 30);
    assert.equal(datos.unidades.length, 100);
    assert.deepEqual(Object.keys(datos), [
      "categorias",
      "productos",
      "unidades",
      "items",
      "kits",
      "contenido",
    ]);
  });
});

describe("CA-34.3 · errores del archivo", () => {
  for (const ruta of ["/revision", ""]) {
    test(`${ruta || "/"}: con errores, 422 con cada fila y sin llamar a la función`, async () => {
      const sb = crearSupabaseFalso();
      const r = await subir(sb, ruta, conErrores);
      assert.equal(r.status, 422);
      assert.deepEqual(r.cuerpo, {
        error: "No se puede importar: 2 filas tienen errores.",
        errores: [
          { hoja: "Productos", filas: [4], mensaje: "Falta el nombre." },
          {
            hoja: "Unidades",
            filas: [2, 102],
            mensaje: `El legacy_id ${hojasEjemplo()[2].data[1][0]} está repetido.`,
          },
        ],
      });
      assert.equal(sb.llamadas.rpc.length, 0);
    });

    test(`${ruta || "/"}: otro tipo o un archivo que no es .xlsx, 400`, async () => {
      const sb = crearSupabaseFalso();
      for (const [cuerpo, tipo] of [
        [EJEMPLO, "text/csv"],
        [Buffer.from("slug,name\n"), TIPO_XLSX],
        [Buffer.alloc(0), TIPO_XLSX],
      ]) {
        const r = await subir(sb, ruta, cuerpo, { tipo });
        assert.equal(r.status, 400, tipo);
        assert.deepEqual(r.cuerpo, { error: ARCHIVO });
      }
      assert.equal(sb.llamadas.rpc.length, 0);
    });

    test(`${ruta || "/"}: más de 5 MB, 413`, async () => {
      const sb = crearSupabaseFalso();
      const r = await subir(sb, ruta, Buffer.alloc(5 * 1024 * 1024 + 1));
      assert.equal(r.status, 413);
      assert.deepEqual(r.cuerpo, { error: ARCHIVO });
      assert.equal(sb.llamadas.rpc.length, 0);
    });
  }

  test("más de 50 errores: los primeros 50 y cuántos más", async () => {
    const hojas = hojasEjemplo();
    for (const fila of hojas
      .find((h) => h.sheet === "Unidades")
      .data.slice(1, 61)) {
      fila[1] = "no-existe";
    }
    const sb = crearSupabaseFalso();
    const r = await subir(sb, "/revision", await escribirXlsx(hojas));
    assert.equal(r.status, 422);
    assert.equal(
      r.cuerpo.error,
      "No se puede importar: 60 filas tienen errores.",
    );
    assert.equal(r.cuerpo.errores.length, 50);
    assert.equal(r.cuerpo.masErrores, 10);
  });
});

const OCUPADA = {
  ok: false,
  motivo: "baja_con_reserva",
  unidades: [
    {
      id: 32,
      nombre: "Tascam DR-40 #9",
      reserva_id: 57,
      inicio: "2026-12-17T14:00:00+00:00",
      estudiante_nombre: "Ana Pérez",
    },
  ],
};
const TEXTO_OCUPADA =
  "No se puede importar. La Tascam DR-40 #9 no está en el archivo, pero está en la reserva de Ana del jue 17 dic. Cámbiala en esa reserva o agrégala al Excel, y vuelve a subirlo.";

describe("CA-34.4 · importar", () => {
  test("200 con el mensaje de resumirImportacion; la función aplica", async () => {
    const sb = crearSupabaseFalso();
    const r = await subir(sb, "", EJEMPLO);
    assert.equal(r.status, 200);
    assert.deepEqual(r.cuerpo, {
      resumen: RESUMEN,
      mensaje:
        "Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.",
    });
    assert.equal(sb.llamadas.rpc.length, 1);
    assert.equal(sb.llamadas.rpc[0].p_aplicar, true);
  });

  for (const ruta of ["/revision", ""]) {
    test(`${ruta || "/"}: una baja con reserva, 409 con el texto y la reserva`, async () => {
      const sb = crearSupabaseFalso(() => OCUPADA);
      const r = await subir(sb, ruta, EJEMPLO);
      assert.equal(r.status, 409);
      assert.deepEqual(r.cuerpo, {
        error: TEXTO_OCUPADA,
        codigo: "baja_con_reserva",
        reservaId: 57,
        unidad: "Tascam DR-40 #9",
        estudiante: "Ana",
        inicio: "2026-12-17T14:00:00+00:00",
      });
    });
  }
});

describe("CA-34.5 · solo el admin", () => {
  for (const ruta of ["/revision", ""]) {
    test(`${ruta || "/"}: un estudiante recibe 403 y no se llama a la función`, async () => {
      const sb = crearSupabaseFalso();
      const r = await subir(sb, ruta, EJEMPLO, { token: "token-ana" });
      assert.equal(r.status, 403);
      assert.equal(r.cuerpo.error, "No tienes acceso al panel de la bodega.");
      assert.equal(sb.llamadas.rpc.length, 0);
    });

    test(`${ruta || "/"}: sin sesión, 401`, async () => {
      const sb = crearSupabaseFalso();
      const r = await subir(sb, ruta, EJEMPLO, { token: "token-nadie" });
      assert.equal(r.status, 401);
      assert.equal(sb.llamadas.rpc.length, 0);
    });
  }
});
