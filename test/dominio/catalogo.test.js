const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { armarCatalogo } = require("../../src/dominio/catalogo");

// Filas como las devuelven las vistas del estudiante, `spaces` y `ocupacion`.
const producto = (fila) => ({
  description: null,
  grupo: "otros",
  tipo: "unidad",
  cantidad_total: 0,
  image_url: null,
  image_url_2: null,
  ...fila,
});

const base = () => ({
  productos: [
    producto({
      id: 18,
      name: "Oculus quest",
      description: "Viene con visor",
      image_url: "https://f/oculus-1.jpg",
      image_url_2: "https://f/oculus-2.jpg",
    }),
    producto({
      id: 5,
      name: "Avenger Steel Baby Stand",
      grupo: "luces",
      tipo: "cantidad",
      cantidad_total: 18,
      image_url: "https://f/avenger.jpg",
    }),
    producto({ id: 24, name: "Sony PXW-Z90V", grupo: "camaras" }),
    producto({ id: 7, name: "Boya lavalier", grupo: "otros" }),
  ],
  unidades: [
    {
      id: 102,
      product_id: 18,
      unit_number: 2,
      etiqueta: "#2",
      status: "disponible",
    },
    {
      id: 101,
      product_id: 18,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
    },
    {
      id: 201,
      product_id: 24,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
    },
    {
      id: 202,
      product_id: 24,
      unit_number: 2,
      etiqueta: "#2",
      status: "mantenimiento",
    },
    {
      id: 301,
      product_id: 7,
      unit_number: 1,
      etiqueta: "#1",
      status: "disponible",
    },
  ],
  kits: [
    {
      id: 3,
      name: "KIT ikan Onyx-Periodismo",
      description: null,
      image_url: null,
      items: [
        { product_id: 13, product: "ikan NP-F750", quantity: 6 },
        { product_id: 19, product: "Onyx Half x 1", quantity: 1 },
        { product_id: 19, product: "Onyx Half x 1", quantity: 1 },
        { product_id: 19, product: "Onyx Half x 1", quantity: 1 },
      ],
    },
    {
      id: 1,
      name: "KIT Sony PXW-Z90V #1",
      description: "Cámara y trípode",
      image_url: "https://f/kit.jpg",
      items: [{ product_id: 24, product: "Sony PXW-Z90V", quantity: 1 }],
    },
  ],
  espacios: [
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
    {
      id: 3,
      name: "H104",
      description: null,
      status: "baja",
      solo_profesores_admin: false,
    },
    {
      id: 4,
      name: "Sala de sonido",
      description: null,
      status: "mantenimiento",
      solo_profesores_admin: false,
    },
  ],
  ocupacion: [],
});

describe("armarCatalogo", () => {
  test("arma las seis pestañas, cada una ordenada por nombre (CA-2.1.1)", () => {
    const { camaras, audio, luces, otros, kits, espacios } =
      armarCatalogo(base());
    assert.deepEqual(
      otros.map((p) => p.nombre),
      ["Boya lavalier", "Oculus quest"],
    );
    assert.deepEqual(
      camaras.map((p) => p.nombre),
      ["Sony PXW-Z90V"],
    );
    assert.deepEqual(audio, []);
    assert.deepEqual(
      luces.map((p) => p.nombre),
      ["Avenger Steel Baby Stand"],
    );
    assert.deepEqual(
      kits.map((k) => k.nombre),
      ["KIT ikan Onyx-Periodismo", "KIT Sony PXW-Z90V #1"],
    );
    assert.deepEqual(
      espacios.map((e) => e.nombre),
      ["Estudio Podcast", "Sala de sonido"],
    );
  });

  test("producto por unidad: forma exacta, unidades por número y sin datos internos", () => {
    const oculus = armarCatalogo(base()).otros.find((p) => p.id === 18);
    assert.deepEqual(oculus, {
      id: 18,
      nombre: "Oculus quest",
      nombreEn: null,
      descripcion: "Viene con visor",
      descripcionEn: null,
      fotos: ["https://f/oculus-1.jpg", "https://f/oculus-2.jpg"],
      tipo: "unidad",
      unidades: [
        { id: 101, etiqueta: "#1", estado: "disponible" },
        { id: 102, etiqueta: "#2", estado: "disponible" },
      ],
    });
  });

  test("una unidad ocupada en el rango viene «en uso»; una pendiente no llega (CA-08.3)", () => {
    const datos = base();
    datos.ocupacion = [
      {
        tipo: "unidad",
        asset_id: 102,
        product_id: null,
        kit_id: null,
        space_id: null,
        cantidad: 1,
      },
    ];
    const oculus = armarCatalogo(datos).otros.find((p) => p.id === 18);
    assert.deepEqual(
      oculus.unidades.map((u) => [u.etiqueta, u.estado]),
      [
        ["#1", "disponible"],
        ["#2", "en uso"],
      ],
    );
  });

  test("la unidad en mantenimiento viene así, aunque además esté ocupada (CA-08.4)", () => {
    const datos = base();
    datos.ocupacion = [{ tipo: "unidad", asset_id: 202, cantidad: 1 }];
    const sony = armarCatalogo(datos).camaras[0];
    assert.deepEqual(
      sony.unidades.map((u) => [u.etiqueta, u.estado]),
      [
        ["#1", "disponible"],
        ["#2", "mantenimiento"],
      ],
    );
  });

  test("un producto por unidad sin unidades visibles no aparece (CA-08.4)", () => {
    // Sin filas de Oculus quest en v_unidades_estudiante.
    const datos = base();
    datos.unidades = datos.unidades.filter((u) => u.product_id !== 18);
    const { otros } = armarCatalogo(datos);
    assert.deepEqual(
      otros.map((p) => p.nombre),
      ["Boya lavalier"],
    );
  });

  test("ítem por cantidad: libres = total − ocupado, nunca negativo (CA-08.5)", () => {
    const datos = base();
    datos.ocupacion = [{ tipo: "cantidad", product_id: 5, cantidad: 5 }];
    assert.deepEqual(armarCatalogo(datos).luces[0], {
      id: 5,
      nombre: "Avenger Steel Baby Stand",
      nombreEn: null,
      descripcion: null,
      descripcionEn: null,
      fotos: ["https://f/avenger.jpg"],
      tipo: "cantidad",
      libres: 13,
    });

    datos.ocupacion = [
      { tipo: "cantidad", product_id: 5, cantidad: 15 },
      { tipo: "cantidad", product_id: 5, cantidad: 9 },
    ];
    assert.equal(armarCatalogo(datos).luces[0].libres, 0);
  });

  test("fotos: como máximo dos, sin null; [] si no hay (RN-34)", () => {
    const { camaras } = armarCatalogo(base());
    assert.deepEqual(camaras[0].fotos, []);
  });

  test("kit: contenido sumado por producto y «en uso» si el mismo kit está ocupado (CA-08.6)", () => {
    const datos = base();
    datos.ocupacion = [{ tipo: "kit", kit_id: 1, cantidad: 1 }];
    // Spec 25: cada línea trae sus libres (6 baterías y 3 Onyx).
    datos.productos.push(
      producto({
        id: 13,
        name: "ikan NP-F750",
        tipo: "cantidad",
        cantidad_total: 6,
      }),
      producto({ id: 19, name: "Onyx Half x 1" }),
    );
    for (const n of [1, 2, 3]) {
      datos.unidades.push({
        id: 190 + n,
        product_id: 19,
        unit_number: n,
        etiqueta: `#${n}`,
        status: "disponible",
      });
    }
    const [onyx, sony] = armarCatalogo(datos).kits;
    assert.deepEqual(onyx, {
      id: 3,
      nombre: "KIT ikan Onyx-Periodismo",
      descripcion: null,
      descripcionEn: null,
      foto: null,
      contenido: [
        { producto: "ikan NP-F750", productoEn: null, cantidad: 6, libres: 6 },
        { producto: "Onyx Half x 1", productoEn: null, cantidad: 3, libres: 3 },
      ],
      estado: "disponible",
    });
    assert.equal(sony.estado, "en uso");
    assert.equal(sony.foto, "https://f/kit.jpg");
  });

  test("espacios: sin solo_profesores_admin ni baja; estado propio o «en uso» (CA-08.6)", () => {
    const datos = base();
    datos.ocupacion = [{ tipo: "espacio", space_id: 2, cantidad: 1 }];
    assert.deepEqual(armarCatalogo(datos).espacios, [
      {
        id: 2,
        nombre: "Estudio Podcast",
        nombreEn: null,
        descripcion: null,
        descripcionEn: null,
        foto: null,
        estaciones: [],
        estado: "en uso",
      },
      {
        id: 4,
        nombre: "Sala de sonido",
        nombreEn: null,
        descripcion: null,
        descripcionEn: null,
        foto: null,
        estaciones: [],
        estado: "mantenimiento",
      },
    ]);
  });

  test("no devuelve costo, serie, AIN ni notas aunque las filas los traigan (CA-08.7)", () => {
    const datos = base();
    datos.productos[0] = { ...datos.productos[0], cost_price: 500, notes: "x" };
    datos.unidades[0] = {
      ...datos.unidades[0],
      serial_number: "S1",
      ain: "A1",
      notes: "n",
    };
    const json = JSON.stringify(armarCatalogo(datos));
    for (const campo of ["cost_price", "serial_number", "ain", "notes"]) {
      assert.equal(json.includes(campo), false, campo);
    }
  });

  test("una unidad dañada que llegara por error no se muestra (CA-08.4)", () => {
    const datos = base();
    datos.unidades.push({
      id: 103,
      product_id: 18,
      unit_number: 3,
      etiqueta: "#3",
      status: "dañado",
    });
    const oculus = armarCatalogo(datos).otros.find((p) => p.id === 18);
    assert.deepEqual(
      oculus.unidades.map((u) => u.etiqueta),
      ["#1", "#2"],
    );
  });
});

describe("armarCatalogo con permitirSoloProfesores (Spec 29, CA-29.4)", () => {
  test("incluye el Estudio de TV con soloProfesores: true; sin la opción, no", () => {
    const admin = armarCatalogo({ ...base(), permitirSoloProfesores: true });
    const tv = admin.espacios.find((e) => e.nombre === "Estudio de TV");
    assert.equal(tv.soloProfesores, true);
    assert.equal(tv.estado, "disponible");
    const podcast = admin.espacios.find((e) => e.nombre === "Estudio Podcast");
    assert.equal(podcast.soloProfesores, undefined);
    const estudiante = armarCatalogo(base());
    assert.equal(
      estudiante.espacios.some((e) => e.nombre === "Estudio de TV"),
      false,
    );
    assert.deepEqual(
      admin.espacios.filter((e) => e.nombre !== "Estudio de TV"),
      estudiante.espacios,
    );
  });
});
