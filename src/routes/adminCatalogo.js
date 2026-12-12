const express = require("express");
const { randomUUID } = require("node:crypto");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const {
  validarProducto,
  validarUnidad,
  resumenUnidades,
  MENSAJES: MENSAJES_PRODUCTO,
} = require("../dominio/productos");
const {
  validarKit,
  resumenKit,
  RESUMEN: RESUMEN_KIT,
} = require("../dominio/kits");
const {
  validarEspacio,
  resumenEstaciones,
  MENSAJES: MENSAJES_ESPACIO,
} = require("../dominio/espacios");
const { idValido, primerNombre } = require("../dominio/bandeja");
const { partesEcuador } = require("../dominio/solicitud");
const { validarHorarioEspecial } = require("../dominio/horario");
const { numeroDeUnidad, coincide } = require("../dominio/busqueda");

// Catálogo del panel (Spec 21; HU-2.2): /api/admin/categorias, /productos y
// /unidades. Solo el admin (S54). Escriben con la clave secreta; las unidades
// se leen sin costo, AIN ni notas.

const MSG = {
  revisa: "Revisa los datos marcados.",
  grupo: "Esa pestaña no está en el catálogo.",
  noProducto: "No encontramos ese producto.",
  noUnidad: "No encontramos esa unidad.",
  noFoto: "No encontramos esa foto.",
  fotos:
    "Cada producto tiene como máximo dos fotos. Quita una para agregar otra.",
  tipoFoto: "Sube una foto JPG o PNG.",
  rutaFoto: "Esa foto no es de este producto.",
  deBaja: "Esta unidad está dada de baja y ya no se modifica.",
  yaBaja: "Esta unidad ya está dada de baja.",
  noKit: "No encontramos ese kit.",
  rutaFotoKit: "Esa foto no es de este kit.",
  kitRepetido: "Ya hay un kit con ese nombre. Cambia el número o el modelo.",
  componenteInvalido:
    "Elige productos del catálogo, con entre 1 y 50 piezas cada uno.",
  unidadesFijas:
    "Este kit tiene unidades asignadas y todavía no se edita desde el panel.",
  noEspacio: "No encontramos ese espacio.",
  horarioNoGuardado: "El horario no se guardó.",
  rutaFotoEspacio: "Esa foto no es de este espacio.",
};
const enReserva = (numero, nombre, inicio) =>
  `La #${numero} está en la reserva de ${nombre} del ${partesEcuador(inicio).corta}. ` +
  "Cámbiala en esa reserva antes de darla de baja.";

const GRUPOS = new Set(["camaras", "audio", "luces", "otros"]);
const EXTENSION = { "image/jpeg": "jpg", "image/png": "png" };
const BUCKET = "catalogo";
const COLUMNAS_UNIDAD =
  "id, product_id, unit_number, serial_number, status, space_id";
const COLUMNAS_PRODUCTO =
  "id, name, name_en, description, description_en, category_id, nivel";

// Lanza un 500 con contexto si Supabase falla; si no, devuelve `data`.
function datos({ data, error }, que) {
  if (error) throw new Error(`No se pudo ${que}: ${error.message}`);
  return data;
}

const porFoto = (a, b) =>
  Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order;

const aUnidad = (a, enUsoPor = null) => ({
  id: a.id,
  numero: a.unit_number,
  serie: a.serial_number,
  estado: a.status,
  enUsoPor,
});

async function leerCategoria(supabase, id) {
  return datos(
    await supabase
      .from("categories")
      .select("id, name, grupo")
      .eq("id", id)
      .maybeSingle(),
    "leer la categoría",
  );
}

async function buscarProducto(supabase, texto) {
  const id = idValido(texto);
  if (id === null) throw new ErrorApi(404, MSG.noProducto);
  const fila = datos(
    await supabase
      .from("products")
      .select(COLUMNAS_PRODUCTO)
      .eq("id", id)
      .maybeSingle(),
    "leer el producto",
  );
  if (!fila) throw new ErrorApi(404, MSG.noProducto);
  return fila;
}

async function buscarUnidad(supabase, texto) {
  const id = idValido(texto);
  if (id === null) throw new ErrorApi(404, MSG.noUnidad);
  const fila = datos(
    await supabase
      .from("assets")
      .select(COLUMNAS_UNIDAD)
      .eq("id", id)
      .maybeSingle(),
    "leer la unidad",
  );
  if (!fila) throw new ErrorApi(404, MSG.noUnidad);
  return fila;
}

// { reserva_id, asset_id } de cada reserva de las unidades: pedidas sueltas o
// como pieza de un kit (Spec 25, DD-22).
async function reservasDeUnidades(supabase, ids) {
  const [sueltas, piezas] = await Promise.all([
    supabase
      .from("reserva_items")
      .select("reserva_id, asset_id")
      .in("asset_id", ids)
      .then((r) => datos(r, "leer las reservas de las unidades")),
    supabase
      .from("reserva_kit_piezas")
      .select("reserva_item_id, asset_id")
      .in("asset_id", ids)
      .then((r) => datos(r, "leer las piezas de los kits")),
  ]);
  if (piezas.length === 0) return sueltas;
  const kits = datos(
    await supabase
      .from("reserva_items")
      .select("id, reserva_id")
      .in("id", [...new Set(piezas.map((p) => p.reserva_item_id))]),
    "leer los kits de las piezas",
  );
  const reserva = new Map(kits.map((k) => [k.id, k.reserva_id]));
  return [
    ...sueltas,
    ...piezas.map((p) => ({
      reserva_id: reserva.get(p.reserva_item_id),
      asset_id: p.asset_id,
    })),
  ];
}

// Primer nombre de quien tiene retirada cada unidad (RN-27: «En uso»).
async function enUsoPor(supabase, ids) {
  const mapa = new Map();
  if (ids.length === 0) return mapa;
  const items = await reservasDeUnidades(supabase, ids);
  if (items.length === 0) return mapa;
  const retiradas = datos(
    await supabase
      .from("reservas")
      .select("id, estudiante_id")
      .eq("estado", "retirada")
      .in("id", [...new Set(items.map((i) => i.reserva_id))]),
    "leer las reservas retiradas",
  );
  if (retiradas.length === 0) return mapa;
  // Una reserva de profesor (Spec 29) no tiene estudiante: `in.(null)` sobre
  // un uuid es un error de PostgREST, así que no se pregunta por ella (DT-84).
  const idsEstudiantes = [
    ...new Set(retiradas.map((r) => r.estudiante_id).filter(Boolean)),
  ];
  const perfiles = idsEstudiantes.length
    ? datos(
        await supabase
          .from("perfiles")
          .select("id, nombre")
          .in("id", idsEstudiantes),
        "leer los estudiantes",
      )
    : [];
  const nombre = new Map(perfiles.map((p) => [p.id, primerNombre(p.nombre)]));
  const estudiante = new Map(retiradas.map((r) => [r.id, r.estudiante_id]));
  for (const i of items) {
    if (estudiante.has(i.reserva_id)) {
      mapa.set(i.asset_id, nombre.get(estudiante.get(i.reserva_id)) ?? null);
    }
  }
  return mapa;
}

// Tramos del horario especial de un producto o de un espacio (Spec 24); [] si
// usa el horario general.
async function leerTramos(supabase, campo, id) {
  return datos(
    await supabase
      .from("horarios_especiales")
      .select("dias, desde, hasta")
      .eq(campo, id)
      .order("id"),
    "leer el horario especial",
  );
}

// El producto con sus fotos, unidades, bajas, siguiente número y horario.
async function detalleProducto(supabase, p) {
  const [categoria, fotos, unidades, stock, tramos] = await Promise.all([
    p.category_id == null ? null : leerCategoria(supabase, p.category_id),
    supabase
      .from("product_images")
      .select("id, url, is_primary, sort_order")
      .eq("product_id", p.id)
      .then((r) => datos(r, "leer las fotos")),
    supabase
      .from("assets")
      .select(COLUMNAS_UNIDAD)
      .eq("product_id", p.id)
      .then((r) => datos(r, "leer las unidades")),
    supabase
      .from("stock_items")
      .select("quantity")
      .eq("product_id", p.id)
      .then((r) => datos(r, "leer las existencias")),
    leerTramos(supabase, "product_id", p.id),
  ]);
  unidades.sort((a, b) => a.unit_number - b.unit_number);
  const vivas = unidades.filter((u) => u.status !== "baja");
  const quien = await enUsoPor(
    supabase,
    vivas.map((u) => u.id),
  );
  return {
    id: p.id,
    nombre: p.name,
    nombreEn: p.name_en,
    descripcion: p.description,
    descripcionEn: p.description_en,
    categoriaId: p.category_id,
    categoria: categoria?.name ?? null,
    grupo: categoria?.grupo ?? "otros",
    nivel: p.nivel,
    tipo: stock.length > 0 ? "cantidad" : "unidad",
    cantidad: stock.reduce((s, x) => s + x.quantity, 0),
    // RN-34, S13: los del demo con tres fotos muestran las dos primeras.
    fotos: fotos
      .sort(porFoto)
      .slice(0, 2)
      .map((f) => ({ id: f.id, url: f.url })),
    unidades: vivas.map((u) => aUnidad(u, quien.get(u.id) ?? null)),
    bajas: unidades
      .filter((u) => u.status === "baja")
      .map((u) => u.unit_number),
    siguienteNumero: Math.max(0, ...unidades.map((u) => u.unit_number)) + 1,
    tramos,
  };
}

// 400 con los mensajes por campo, o si la categoría no existe.
async function validarCuerpoProducto(supabase, cuerpo, opciones) {
  const { datos: d, detalles } = validarProducto(cuerpo, opciones);
  if (detalles) throw new ErrorApi(400, MSG.revisa, detalles);
  if (!(await leerCategoria(supabase, d.categoria))) {
    throw new ErrorApi(400, MSG.revisa, {
      categoria: MENSAJES_PRODUCTO.categoria,
    });
  }
  return d;
}

// Cuántas reservas tiene la unidad, para «En 4 reservas (1 aprobada, 3 pasadas)».
// Las rechazadas y canceladas no cuentan.
function contarReservas(reservas, ahora) {
  const cuenta = {
    total: 0,
    pendiente: 0,
    aprobada: 0,
    retirada: 0,
    pasadas: 0,
  };
  for (const r of reservas) {
    if (r.estado === "rechazada" || r.estado === "cancelada") continue;
    cuenta.total++;
    const vigente =
      r.estado === "retirada" ||
      (["pendiente", "aprobada"].includes(r.estado) &&
        Date.parse(r.fin) > ahora);
    if (vigente) cuenta[r.estado]++;
    else cuenta.pasadas++;
  }
  return cuenta;
}

// Filas de la lista de productos (GET /productos y la búsqueda), por nombre.
// `cat`: Map de categorías por id.
async function armarProductos(supabase, productos, cat) {
  const ids = productos.map((p) => p.id);
  const [unidades, stock, fotos] = ids.length
    ? await Promise.all([
        supabase
          .from("assets")
          .select("product_id, status")
          .in("product_id", ids)
          .then((r) => datos(r, "leer las unidades")),
        supabase
          .from("stock_items")
          .select("product_id, quantity")
          .in("product_id", ids)
          .then((r) => datos(r, "leer las existencias")),
        supabase
          .from("product_images")
          .select("product_id, url, is_primary, sort_order")
          .in("product_id", ids)
          .then((r) => datos(r, "leer las fotos")),
      ])
    : [[], [], []];

  return productos
    .map((p) => {
      const piezas = stock.filter((s) => s.product_id === p.id);
      const tipo = piezas.length > 0 ? "cantidad" : "unidad";
      const [foto] = fotos.filter((f) => f.product_id === p.id).sort(porFoto);
      return {
        id: p.id,
        nombre: p.name,
        categoria: cat.get(p.category_id)?.name ?? null,
        grupo: grupoDe(cat, p),
        nivel: p.nivel,
        foto: foto?.url ?? null,
        tipo,
        resumen:
          tipo === "cantidad"
            ? `Por cantidad · ${piezas.reduce((s, x) => s + x.quantity, 0)}`
            : resumenUnidades(
                unidades
                  .filter((u) => u.product_id === p.id)
                  .map((u) => ({ estado: u.status })),
              ),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// Sin categoría, o con una sin grupo, va a «Otros», como en v_catalogo_estudiante.
const grupoDe = (cat, p) => cat.get(p.category_id)?.grupo ?? "otros";

const leerCategorias = (supabase) =>
  supabase
    .from("categories")
    .select("id, name, grupo")
    .then(
      (r) => new Map(datos(r, "leer las categorías").map((c) => [c.id, c])),
    );

const leerProductos = (supabase) =>
  supabase
    .from("products")
    .select("id, name, category_id, nivel, space_id")
    .then((r) => datos(r, "leer los productos"));

// DD-08: el orden de las pestañas, también el de los resultados por número.
const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];
const MSG_BUSQUEDA = "Escribe qué buscar.";

// Spec 32 (HU-4.10, S60, DD-29): unidades con ese número, menos las de baja,
// con el estado de la pantalla de producto (RN-27) y en el orden de las pestañas.
async function unidadesConNumero(supabase, numero) {
  const unidades = datos(
    await supabase
      .from("assets")
      .select("id, product_id, unit_number, status, space_id")
      .eq("unit_number", numero)
      .neq("status", "baja"),
    "leer las unidades",
  );
  if (unidades.length === 0) return [];
  const idsEspacios = [
    ...new Set(unidades.map((u) => u.space_id).filter((s) => s != null)),
  ];
  const [cat, productos, espacios, quien] = await Promise.all([
    leerCategorias(supabase),
    supabase
      .from("products")
      .select("id, name, category_id")
      .in("id", [...new Set(unidades.map((u) => u.product_id))])
      .then((r) => datos(r, "leer los productos")),
    idsEspacios.length
      ? supabase
          .from("spaces")
          .select("id, name")
          .in("id", idsEspacios)
          .then((r) => datos(r, "leer los espacios"))
      : [],
    enUsoPor(
      supabase,
      unidades.map((u) => u.id),
    ),
  ]);
  const producto = new Map(productos.map((p) => [p.id, p]));
  const espacio = new Map(espacios.map((e) => [e.id, e.name]));
  return unidades
    .map((u) => {
      const p = producto.get(u.product_id);
      const estacion = u.space_id != null;
      // Como estadoVisible del cliente: «En uso» solo si está disponible.
      const enUso = quien.has(u.id) && u.status === "disponible";
      return {
        id: u.id,
        // DD-20: «Laboratorio MS-204 · estación 3».
        nombre: estacion
          ? `${espacio.get(u.space_id) ?? ""} · estación ${u.unit_number}`
          : `${p?.name ?? ""} #${u.unit_number}`,
        grupo: estacion ? "espacios" : grupoDe(cat, p ?? {}),
        estado: enUso ? "en_uso" : u.status,
        retiradaPor: enUso ? (quien.get(u.id) ?? null) : null,
      };
    })
    .sort(
      (a, b) =>
        PESTANAS.indexOf(a.grupo) - PESTANAS.indexOf(b.grupo) ||
        a.nombre.localeCompare(b.nombre, "es"),
    );
}

function rutasAdminCatalogo() {
  const router = express.Router();
  router.use(
    [
      "/categorias",
      "/productos",
      "/unidades",
      "/kits",
      "/espacios",
      "/busqueda",
    ],
    requerirSesion,
    requerirAdmin,
  );

  // Spec 32: «#3» busca unidades por número; otro texto, por nombre en
  // productos, kits y espacios, con la forma de sus listas. Nunca en
  // descripciones ni series.
  router.get("/busqueda", async (req, res) => {
    const { supabase } = req.app.locals;
    const texto = req.query.texto;
    if (typeof texto !== "string" || !texto.trim() || texto.length > 100) {
      throw new ErrorApi(400, MSG_BUSQUEDA);
    }
    const numero = numeroDeUnidad(texto);
    if (numero !== null) {
      return res.json({
        tipo: "unidad",
        numero,
        unidades: await unidadesConNumero(supabase, numero),
      });
    }
    const [cat, productos, kits, espacios] = await Promise.all([
      leerCategorias(supabase),
      leerProductos(supabase),
      supabase
        .from("kits")
        .select("id, name, image_url")
        .then((r) => datos(r, "leer los kits")),
      supabase
        .from("spaces")
        .select(COLUMNAS_ESPACIO)
        .then((r) => datos(r, "leer los espacios")),
    ]);
    const [p, k, e] = await Promise.all([
      armarProductos(
        supabase,
        productos.filter((x) => x.space_id == null && coincide(x.name, texto)),
        cat,
      ),
      armarKits(
        supabase,
        kits.filter((x) => coincide(x.name, texto)),
      ),
      armarEspacios(
        supabase,
        espacios.filter((x) => x.status !== "baja" && coincide(x.name, texto)),
      ),
    ]);
    res.json({ tipo: "nombre", productos: p, kits: k, espacios: e });
  });

  router.get("/categorias", async (req, res) => {
    const filas = datos(
      await req.app.locals.supabase
        .from("categories")
        .select("id, name, grupo")
        .order("name"),
      "leer las categorías",
    );
    res.json({
      categorias: filas
        .map((c) => ({ id: c.id, nombre: c.name, grupo: c.grupo ?? "otros" }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    });
  });

  router.get("/productos", async (req, res) => {
    const { supabase } = req.app.locals;
    const grupo = req.query.grupo;
    if (!GRUPOS.has(grupo)) throw new ErrorApi(400, MSG.grupo);

    const [cat, productos] = await Promise.all([
      leerCategorias(supabase),
      leerProductos(supabase),
    ]);
    // El producto de las estaciones de un espacio no es un equipo (Spec 23).
    const delGrupo = productos.filter(
      (p) => p.space_id == null && grupoDe(cat, p) === grupo,
    );
    res.json({ productos: await armarProductos(supabase, delGrupo, cat) });
  });

  router.get("/productos/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const p = await buscarProducto(supabase, req.params.id);
    res.json(await detalleProducto(supabase, p));
  });

  router.post("/productos", async (req, res) => {
    const { supabase } = req.app.locals;
    const d = await validarCuerpoProducto(supabase, req.body, { crear: true });
    const id = datos(
      await supabase.rpc("crear_producto", {
        p_nombre: d.nombre,
        p_nombre_en: d.nombreEn,
        p_descripcion: d.descripcion,
        p_descripcion_en: d.descripcionEn,
        p_categoria: d.categoria,
        p_nivel: d.nivel,
        p_unidades: d.unidades,
      }),
      "crear el producto",
    );
    const p = await buscarProducto(supabase, String(id));
    res.status(201).json(await detalleProducto(supabase, p));
  });

  // Solo los datos del producto: nunca sus unidades (CA-2.2.7).
  router.patch("/productos/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const actual = await buscarProducto(supabase, req.params.id);
    const d = await validarCuerpoProducto(supabase, req.body, {});
    const p = datos(
      await supabase
        .from("products")
        .update({
          name: d.nombre,
          name_en: d.nombreEn,
          description: d.descripcion,
          description_en: d.descripcionEn,
          category_id: d.categoria,
          nivel: d.nivel,
        })
        .eq("id", actual.id)
        .select(COLUMNAS_PRODUCTO)
        .maybeSingle(),
      "guardar el producto",
    );
    if (!p) throw new ErrorApi(404, MSG.noProducto);
    res.json(await detalleProducto(supabase, p));
  });

  // Unidad nueva con el número siguiente (S53, lo pone el trigger). Si otro
  // admin agrega a la vez y choca el índice único, se reintenta una vez.
  router.post("/productos/:id/unidades", async (req, res) => {
    const { supabase } = req.app.locals;
    const p = await buscarProducto(supabase, req.params.id);
    const { datos: d, detalles } = validarUnidad({
      serie: req.body?.serie,
      estado: "disponible",
    });
    if (detalles) throw new ErrorApi(400, MSG.revisa, detalles);
    const insertar = () =>
      supabase
        .from("assets")
        .insert({
          product_id: p.id,
          name: p.name,
          serial_number: d.serie,
          status: "disponible",
        })
        .select(COLUMNAS_UNIDAD)
        .single();
    let r = await insertar();
    if (r.error?.code === "23505") r = await insertar();
    res.status(201).json(aUnidad(datos(r, "agregar la unidad")));
  });

  router.get("/unidades/:id", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const u = await buscarUnidad(supabase, req.params.id);
    const [producto, espacio, items] = await Promise.all([
      supabase
        .from("products")
        .select("id, name")
        .eq("id", u.product_id)
        .maybeSingle()
        .then((r) => datos(r, "leer el producto")),
      // Una estación (Spec 23) vuelve a su espacio.
      u.space_id == null
        ? null
        : supabase
            .from("spaces")
            .select("id, name")
            .eq("id", u.space_id)
            .maybeSingle()
            .then((r) => datos(r, "leer el espacio")),
      reservasDeUnidades(supabase, [u.id]),
    ]);
    const reservas = items.length
      ? datos(
          await supabase
            .from("reservas")
            .select("id, estado, fin")
            .in("id", [...new Set(items.map((i) => i.reserva_id))]),
          "leer las reservas",
        )
      : [];
    res.json({
      id: u.id,
      numero: u.unit_number,
      serie: u.serial_number,
      estado: u.status,
      producto: { id: producto.id, nombre: producto.name },
      ...(espacio && { espacio: { id: espacio.id, nombre: espacio.name } }),
      reservas: contarReservas(reservas, reloj().getTime()),
    });
  });

  router.patch("/unidades/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const u = await buscarUnidad(supabase, req.params.id);
    if (u.status === "baja") throw new ErrorApi(409, MSG.deBaja);
    const { datos: d, detalles } = validarUnidad(req.body);
    if (detalles) throw new ErrorApi(400, MSG.revisa, detalles);
    // Si la dieron de baja entre la lectura y la escritura, no se toca.
    const fila = datos(
      await supabase
        .from("assets")
        .update({ serial_number: d.serie, status: d.estado })
        .eq("id", u.id)
        .neq("status", "baja")
        .select(COLUMNAS_UNIDAD)
        .maybeSingle(),
      "guardar la unidad",
    );
    if (!fila) throw new ErrorApi(409, MSG.deBaja);
    res.json(aUnidad(fila));
  });

  router.post("/unidades/:id/baja", async (req, res) => {
    const { supabase } = req.app.locals;
    const u = await buscarUnidad(supabase, req.params.id);
    const r = datos(
      await supabase.rpc("dar_de_baja_unidad", { p_asset_id: u.id }),
      "dar de baja la unidad",
    );
    if (r?.ok) return res.json({ ok: true, numero: u.unit_number });
    if (r?.motivo === "en_reserva") {
      throw new ErrorApi(
        409,
        enReserva(
          u.unit_number,
          primerNombre(r.estudiante_nombre) ?? "un estudiante",
          r.inicio,
        ),
      );
    }
    if (r?.motivo === "ya_baja") throw new ErrorApi(409, MSG.yaBaja);
    if (r?.motivo === "no_existe") throw new ErrorApi(404, MSG.noUnidad);
    throw new Error(`dar_de_baja_unidad respondió ${JSON.stringify(r)}`);
  });

  // ---------------------------------------------------------------- fotos
  // La imagen no pasa por la API: el cliente la sube a una URL firmada.

  const fotosDe = async (supabase, productId) =>
    datos(
      await supabase
        .from("product_images")
        .select("id, storage_path, is_primary, sort_order")
        .eq("product_id", productId),
      "leer las fotos",
    );

  router.post("/productos/:id/fotos/subida", async (req, res) => {
    const { supabase } = req.app.locals;
    const ext = EXTENSION[req.body?.tipo];
    if (!ext) throw new ErrorApi(400, MSG.tipoFoto);
    const p = await buscarProducto(supabase, req.params.id);
    if ((await fotosDe(supabase, p.id)).length >= 2) {
      throw new ErrorApi(409, MSG.fotos);
    }
    const ruta = `productos/${p.id}/${randomUUID()}.${ext}`;
    const firmada = datos(
      await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta),
      "preparar la subida",
    );
    res.json({ ruta: firmada.path ?? ruta, token: firmada.token });
  });

  router.post("/productos/:id/fotos", async (req, res) => {
    const { supabase } = req.app.locals;
    const p = await buscarProducto(supabase, req.params.id);
    const ruta = req.body?.ruta;
    const propia = new RegExp(
      `^productos/${p.id}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png)$`,
    );
    if (typeof ruta !== "string" || !propia.test(ruta)) {
      throw new ErrorApi(400, MSG.rutaFoto);
    }
    const actuales = await fotosDe(supabase, p.id);
    const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(ruta).data;
    const r = await supabase
      .from("product_images")
      .insert({
        product_id: p.id,
        storage_path: ruta,
        url: publicUrl,
        is_primary: actuales.length === 0,
        sort_order: Math.max(-1, ...actuales.map((f) => f.sort_order)) + 1,
      })
      .select("id, url")
      .single();
    if (r.error?.code === "23514") {
      // RN-34: el trigger la rechazó; el archivo subido sobra.
      await supabase.storage.from(BUCKET).remove([ruta]);
      throw new ErrorApi(409, MSG.fotos);
    }
    const fila = datos(r, "registrar la foto");
    res.status(201).json({ id: fila.id, url: fila.url });
  });

  router.delete("/productos/:id/fotos/:fotoId", async (req, res) => {
    const { supabase } = req.app.locals;
    const p = await buscarProducto(supabase, req.params.id);
    const fotoId = idValido(req.params.fotoId);
    const fotos = await fotosDe(supabase, p.id);
    const foto = fotos.find((f) => f.id === fotoId);
    if (!foto) throw new ErrorApi(404, MSG.noFoto);
    datos(
      await supabase.from("product_images").delete().eq("id", foto.id),
      "quitar la foto",
    );
    // Solo los archivos que subió el panel: los del demo los comparten los kits.
    if (foto.storage_path.startsWith(`productos/${p.id}/`)) {
      await supabase.storage.from(BUCKET).remove([foto.storage_path]);
    }
    const [siguiente] = fotos.filter((f) => f.id !== foto.id).sort(porFoto);
    if (foto.is_primary && siguiente) {
      datos(
        await supabase
          .from("product_images")
          .update({ is_primary: true })
          .eq("id", siguiente.id),
        "cambiar la foto principal",
      );
    }
    res.json({ ok: true });
  });

  rutasKits(router);
  rutasEspacios(router);
  rutasHorarioEspecial(
    router,
    "/productos",
    "product_id",
    buscarProducto,
    MSG.noProducto,
  );
  rutasHorarioEspecial(
    router,
    "/espacios",
    "space_id",
    buscarEspacio,
    MSG.noEspacio,
  );
  return router;
}

// ------------------------------------------------------------------ kits
// Spec 22 (HU-2.3, RN-31, S1): un componente es un producto con su cantidad.
// Las escrituras pasan por guardar_kit y cambiar_foto_kit (migración 011).

const RUTA_UUID =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

async function buscarKit(supabase, texto) {
  const id = idValido(texto);
  if (id === null) throw new ErrorApi(404, MSG.noKit);
  const fila = datos(
    await supabase
      .from("kits")
      .select("id, name, description, description_en, image_path, image_url")
      .eq("id", id)
      .maybeSingle(),
    "leer el kit",
  );
  if (!fila) throw new ErrorApi(404, MSG.noKit);
  return fila;
}

// Filas de kit_items (en orden de id) → una línea por producto, sumadas, en
// el orden en que se agregaron al kit, como en los wireframes.
// Con `categorias`, cada línea lleva también la suya (pantalla del kit).
function lineasDeKit(items, productos, categorias = null) {
  const lineas = new Map();
  for (const i of items) {
    const linea = lineas.get(i.product_id);
    if (linea) {
      linea.cantidad += i.quantity;
      continue;
    }
    const p = productos.get(i.product_id);
    lineas.set(i.product_id, {
      productoId: i.product_id,
      producto: p?.name ?? "",
      ...(categorias && {
        categoria: categorias.get(p?.category_id) ?? null,
      }),
      cantidad: i.quantity,
    });
  }
  return [...lineas.values()];
}

async function detalleKit(supabase, k) {
  const items = datos(
    await supabase
      .from("kit_items")
      .select("product_id, quantity")
      .eq("kit_id", k.id)
      .order("id"),
    "leer el contenido del kit",
  );
  const ids = [...new Set(items.map((i) => i.product_id))];
  const productos = ids.length
    ? datos(
        await supabase
          .from("products")
          .select("id, name, category_id")
          .in("id", ids),
        "leer los productos del kit",
      )
    : [];
  const catIds = [
    ...new Set(productos.map((p) => p.category_id).filter((c) => c != null)),
  ];
  const categorias = catIds.length
    ? datos(
        await supabase.from("categories").select("id, name").in("id", catIds),
        "leer las categorías",
      )
    : [];
  return {
    id: k.id,
    nombre: k.name,
    descripcion: k.description,
    descripcionEn: k.description_en,
    foto: k.image_url,
    contenido: lineasDeKit(
      items,
      new Map(productos.map((p) => [p.id, p])),
      new Map(categorias.map((c) => [c.id, c.name])),
    ),
  };
}

// Respuesta de guardar_kit → error de la API, o el id del kit y `quitados`.
function resultadoGuardar(r) {
  if (r?.ok) return r;
  switch (r?.motivo) {
    case "incompleto":
      throw new ErrorApi(400, RESUMEN_KIT.ambos, {
        nombre: "Escribe el nombre del kit.",
        componentes: "Agrega al menos un componente.",
      });
    case "nombre_repetido":
      throw new ErrorApi(400, RESUMEN_KIT.otro, { nombre: MSG.kitRepetido });
    case "componente_invalido":
      throw new ErrorApi(400, RESUMEN_KIT.otro, {
        componentes: MSG.componenteInvalido,
      });
    case "unidades_fijas":
      throw new ErrorApi(409, MSG.unidadesFijas);
    case "no_existe":
      throw new ErrorApi(404, MSG.noKit);
    default:
      throw new Error(`guardar_kit respondió ${JSON.stringify(r)}`);
  }
}

// Filas de la lista de kits (GET /kits y la búsqueda), por nombre.
async function armarKits(supabase, kits) {
  if (kits.length === 0) return [];
  const items = datos(
    await supabase
      .from("kit_items")
      .select("kit_id, product_id, quantity")
      .in(
        "kit_id",
        kits.map((k) => k.id),
      )
      .order("id"),
    "leer el contenido de los kits",
  );
  const ids = [...new Set(items.map((i) => i.product_id))];
  const productos = ids.length
    ? datos(
        await supabase.from("products").select("id, name").in("id", ids),
        "leer los productos",
      )
    : [];
  const porId = new Map(productos.map((p) => [p.id, p]));
  return kits
    .map((k) => {
      const propios = items.filter((i) => i.kit_id === k.id);
      return {
        id: k.id,
        nombre: k.name,
        foto: k.image_url,
        contenido: lineasDeKit(propios, porId),
        resumen: resumenKit(propios),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function rutasKits(router) {
  router.get("/kits", async (req, res) => {
    const { supabase } = req.app.locals;
    const kits = datos(
      await supabase.from("kits").select("id, name, image_url"),
      "leer los kits",
    );
    res.json({ kits: await armarKits(supabase, kits) });
  });

  // Antes de /kits/:id: la lista «Agregar un producto».
  router.get("/kits/productos", async (req, res) => {
    const { supabase } = req.app.locals;
    const [productos, categorias] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, category_id")
        .then((r) => datos(r, "leer los productos")),
      supabase
        .from("categories")
        .select("id, name")
        .then((r) => datos(r, "leer las categorías")),
    ]);
    const cat = new Map(categorias.map((c) => [c.id, c.name]));
    res.json({
      productos: productos
        .map((p) => ({
          id: p.id,
          nombre: p.name,
          categoria: cat.get(p.category_id) ?? null,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    });
  });

  router.get("/kits/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    res.json(
      await detalleKit(supabase, await buscarKit(supabase, req.params.id)),
    );
  });

  async function guardar(req, kitId) {
    const { supabase } = req.app.locals;
    const { datos: d, error, detalles } = validarKit(req.body);
    if (error) throw new ErrorApi(400, error, detalles);
    const r = resultadoGuardar(
      datos(
        await supabase.rpc("guardar_kit", {
          p_kit_id: kitId,
          p_nombre: d.nombre,
          p_descripcion: d.descripcion,
          p_descripcion_en: d.descripcionEn,
          p_componentes: d.componentes.map((c) => ({
            producto_id: c.productoId,
            cantidad: c.cantidad,
          })),
        }),
        "guardar el kit",
      ),
    );
    const kit = await buscarKit(supabase, String(r.id));
    return { ...(await detalleKit(supabase, kit)), quitados: r.quitados ?? [] };
  }

  router.post("/kits", async (req, res) => {
    res.status(201).json(await guardar(req, null));
  });

  router.patch("/kits/:id", async (req, res) => {
    const id = idValido(req.params.id);
    if (id === null) throw new ErrorApi(404, MSG.noKit);
    res.json(await guardar(req, id));
  });

  // La imagen no pasa por la API: el cliente la sube a una URL firmada.
  router.post("/kits/:id/foto/subida", async (req, res) => {
    const { supabase } = req.app.locals;
    const ext = EXTENSION[req.body?.tipo];
    if (!ext) throw new ErrorApi(400, MSG.tipoFoto);
    const k = await buscarKit(supabase, req.params.id);
    const ruta = `kits/${k.id}/${randomUUID()}.${ext}`;
    const firmada = datos(
      await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta),
      "preparar la subida",
    );
    res.json({ ruta: firmada.path ?? ruta, token: firmada.token });
  });

  // Cambia (o quita, con ruta nula) la foto. Borra el archivo anterior solo si
  // lo subió el panel: los kits del demo comparten fotos (#1 y #2, 478365.jpg).
  async function cambiarFoto(supabase, k, ruta) {
    const url =
      ruta === null
        ? null
        : supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
    const anterior = datos(
      await supabase.rpc("cambiar_foto_kit", {
        p_kit_id: k.id,
        p_ruta: ruta,
        p_url: url,
      }),
      "cambiar la foto del kit",
    );
    if (
      typeof anterior === "string" &&
      anterior !== ruta &&
      anterior.startsWith(`kits/${k.id}/`)
    ) {
      await supabase.storage.from(BUCKET).remove([anterior]);
    }
    return url;
  }

  router.post("/kits/:id/foto", async (req, res) => {
    const { supabase } = req.app.locals;
    const k = await buscarKit(supabase, req.params.id);
    const ruta = req.body?.ruta;
    const propia = new RegExp(`^kits/${k.id}/${RUTA_UUID}\\.(jpg|png)$`);
    if (typeof ruta !== "string" || !propia.test(ruta)) {
      throw new ErrorApi(400, MSG.rutaFotoKit);
    }
    res.json({ foto: await cambiarFoto(supabase, k, ruta) });
  });

  router.delete("/kits/:id/foto", async (req, res) => {
    const { supabase } = req.app.locals;
    const k = await buscarKit(supabase, req.params.id);
    await cambiarFoto(supabase, k, null);
    res.json({ ok: true });
  });
}

// ------------------------------------------------------------------ espacios
// Spec 23 (HU-2.4, RN-32, RN-33): espacios y sus estaciones. Una estación es
// una unidad (assets con space_id) del producto propio del espacio, que crea
// agregar_estacion (migración 012). Nunca cambian el estado de un espacio.

const COLUMNAS_ESPACIO =
  "id, name, name_en, description, description_en, solo_profesores_admin, status, image_path";

const urlFoto = (supabase, ruta) =>
  ruta ? supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl : null;

async function buscarEspacio(supabase, texto) {
  const id = idValido(texto);
  if (id === null) throw new ErrorApi(404, MSG.noEspacio);
  const fila = datos(
    await supabase
      .from("spaces")
      .select(COLUMNAS_ESPACIO)
      .eq("id", id)
      .maybeSingle(),
    "leer el espacio",
  );
  if (!fila || fila.status === "baja") throw new ErrorApi(404, MSG.noEspacio);
  return fila;
}

async function detalleEspacio(supabase, e) {
  const [unidades, tramos] = await Promise.all([
    supabase
      .from("assets")
      .select(COLUMNAS_UNIDAD)
      .eq("space_id", e.id)
      .then((r) => datos(r, "leer las estaciones")),
    leerTramos(supabase, "space_id", e.id),
  ]);
  unidades.sort((a, b) => a.unit_number - b.unit_number);
  return {
    id: e.id,
    nombre: e.name,
    nombreEn: e.name_en,
    descripcion: e.description,
    descripcionEn: e.description_en,
    foto: urlFoto(supabase, e.image_path),
    soloProfesoresAdmin: e.solo_profesores_admin,
    estaciones: unidades
      .filter((u) => u.status !== "baja")
      .map((u) => ({
        id: u.id,
        numero: u.unit_number,
        serie: u.serial_number,
        estado: u.status,
      })),
    bajas: unidades
      .filter((u) => u.status === "baja")
      .map((u) => u.unit_number),
    siguienteNumero: Math.max(0, ...unidades.map((u) => u.unit_number)) + 1,
    tramos,
  };
}

// Horario especial de un producto o de un espacio (Spec 24; CA-2.6.4,
// CA-2.6.5): GET, PUT { tramos } y DELETE (vuelve al general).
function rutasHorarioEspecial(router, ruta, campo, buscar, noExiste) {
  router.get(`${ruta}/:id/horario`, async (req, res) => {
    const { supabase } = req.app.locals;
    const fila = await buscar(supabase, req.params.id);
    res.json({ tramos: await leerTramos(supabase, campo, fila.id) });
  });

  async function guardar(supabase, texto, tramos) {
    const id = idValido(texto);
    if (id === null) throw new ErrorApi(404, noExiste);
    const r = datos(
      await supabase.rpc("guardar_horario_especial", {
        p_product_id: campo === "product_id" ? id : null,
        p_space_id: campo === "space_id" ? id : null,
        p_tramos: tramos,
      }),
      "guardar el horario especial",
    );
    if (!r?.ok) throw new ErrorApi(404, noExiste);
  }

  router.put(`${ruta}/:id/horario`, async (req, res) => {
    const r = validarHorarioEspecial(req.body?.tramos);
    if (r.detalles) {
      const n = Object.keys(r.detalles)
        .map((k) => /^tramo(\d+)\./.exec(k)?.[1])
        .find(Boolean);
      throw new ErrorApi(
        400,
        n
          ? `${MSG.horarioNoGuardado} Revisa el tramo ${n}.`
          : MSG.horarioNoGuardado,
        r.detalles,
      );
    }
    await guardar(req.app.locals.supabase, req.params.id, r.datos);
    res.json({ tramos: r.datos });
  });

  router.delete(`${ruta}/:id/horario`, async (req, res) => {
    await guardar(req.app.locals.supabase, req.params.id, []);
    res.status(204).end();
  });
}

// Respuesta de insert/update en spaces: 400 si el nombre ya existe (único).
function filaEspacio(r, que) {
  if (r.error?.code === "23505") {
    throw new ErrorApi(400, MSG.revisa, { nombre: MENSAJES_ESPACIO.repetido });
  }
  return datos(r, que);
}

// Filas de la lista de espacios (GET /espacios y la búsqueda), por nombre.
// `espacios` ya viene sin los dados de baja.
async function armarEspacios(supabase, espacios) {
  const ids = espacios.map((e) => e.id);
  const estaciones = ids.length
    ? datos(
        await supabase
          .from("assets")
          .select("space_id, status")
          .in("space_id", ids),
        "leer las estaciones",
      )
    : [];
  return espacios
    .map((e) => {
      const n = estaciones.filter(
        (u) => u.space_id === e.id && u.status !== "baja",
      ).length;
      return {
        id: e.id,
        nombre: e.name,
        foto: urlFoto(supabase, e.image_path),
        soloProfesoresAdmin: e.solo_profesores_admin,
        estaciones: n,
        resumen: resumenEstaciones(n),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function rutasEspacios(router) {
  router.get("/espacios", async (req, res) => {
    const { supabase } = req.app.locals;
    const espacios = datos(
      await supabase.from("spaces").select(COLUMNAS_ESPACIO),
      "leer los espacios",
    ).filter((e) => e.status !== "baja");
    res.json({ espacios: await armarEspacios(supabase, espacios) });
  });

  router.get("/espacios/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const e = await buscarEspacio(supabase, req.params.id);
    res.json(await detalleEspacio(supabase, e));
  });

  const aFila = (d) => ({
    name: d.nombre,
    name_en: d.nombreEn,
    description: d.descripcion,
    description_en: d.descripcionEn,
    solo_profesores_admin: d.soloProfesoresAdmin,
  });

  function validar(cuerpo) {
    const { datos: d, detalles } = validarEspacio(cuerpo);
    if (detalles) throw new ErrorApi(400, MSG.revisa, detalles);
    return d;
  }

  router.post("/espacios", async (req, res) => {
    const { supabase } = req.app.locals;
    const d = validar(req.body);
    const e = filaEspacio(
      await supabase
        .from("spaces")
        .insert(aFila(d))
        .select(COLUMNAS_ESPACIO)
        .single(),
      "crear el espacio",
    );
    res.status(201).json(await detalleEspacio(supabase, e));
  });

  // Solo los datos del espacio: nunca su estado ni sus reservas.
  router.patch("/espacios/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const actual = await buscarEspacio(supabase, req.params.id);
    const d = validar(req.body);
    const e = filaEspacio(
      await supabase
        .from("spaces")
        .update(aFila(d))
        .eq("id", actual.id)
        .select(COLUMNAS_ESPACIO)
        .maybeSingle(),
      "guardar el espacio",
    );
    if (!e) throw new ErrorApi(404, MSG.noEspacio);
    // Siempre, no solo si cambió: si esto falló antes, el siguiente PATCH lo arregla.
    datos(
      await supabase
        .from("products")
        .update({ name: `Estación · ${e.name}` })
        .eq("space_id", e.id),
      "renombrar las estaciones",
    );
    res.json(await detalleEspacio(supabase, e));
  });

  // Estación nueva con el número siguiente (S53). Si otro admin agrega a la
  // vez y choca el índice único, se reintenta una vez.
  router.post("/espacios/:id/estaciones", async (req, res) => {
    const { supabase } = req.app.locals;
    const e = await buscarEspacio(supabase, req.params.id);
    const { datos: d, detalles } = validarUnidad({
      serie: req.body?.serie,
      estado: "disponible",
    });
    if (detalles) throw new ErrorApi(400, MSG.revisa, detalles);
    const agregar = () =>
      supabase.rpc("agregar_estacion", { p_space_id: e.id, p_serie: d.serie });
    let r = await agregar();
    if (r.error?.code === "23505") r = await agregar();
    const resultado = datos(r, "agregar la estación");
    if (resultado?.ok) {
      return res.status(201).json({
        id: resultado.id,
        numero: resultado.numero,
        estado: "disponible",
      });
    }
    if (resultado?.motivo === "no_existe") {
      throw new ErrorApi(404, MSG.noEspacio);
    }
    throw new Error(`agregar_estacion respondió ${JSON.stringify(resultado)}`);
  });

  // La imagen no pasa por la API: el cliente la sube a una URL firmada.
  router.post("/espacios/:id/foto/subida", async (req, res) => {
    const { supabase } = req.app.locals;
    const ext = EXTENSION[req.body?.tipo];
    if (!ext) throw new ErrorApi(400, MSG.tipoFoto);
    const e = await buscarEspacio(supabase, req.params.id);
    const ruta = `espacios/${e.id}/${randomUUID()}.${ext}`;
    const firmada = datos(
      await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta),
      "preparar la subida",
    );
    res.json({ ruta: firmada.path ?? ruta, token: firmada.token });
  });

  // Cambia (o quita, con ruta nula) la foto y borra la anterior si la subió el panel.
  // shortcut: la anterior es la leída al inicio; dos admins cambiando la foto a
  // la vez pueden dejar un archivo huérfano. Pasar a una RPC como cambiar_foto_kit si molesta.
  async function cambiarFotoEspacio(supabase, e, ruta) {
    datos(
      await supabase.from("spaces").update({ image_path: ruta }).eq("id", e.id),
      "cambiar la foto del espacio",
    );
    const anterior = e.image_path;
    if (
      typeof anterior === "string" &&
      anterior !== ruta &&
      anterior.startsWith(`espacios/${e.id}/`)
    ) {
      await supabase.storage.from(BUCKET).remove([anterior]);
    }
    return urlFoto(supabase, ruta);
  }

  router.post("/espacios/:id/foto", async (req, res) => {
    const { supabase } = req.app.locals;
    const e = await buscarEspacio(supabase, req.params.id);
    const ruta = req.body?.ruta;
    const propia = new RegExp(`^espacios/${e.id}/${RUTA_UUID}\\.(jpg|png)$`);
    if (typeof ruta !== "string" || !propia.test(ruta)) {
      throw new ErrorApi(400, MSG.rutaFotoEspacio);
    }
    res.json({ foto: await cambiarFotoEspacio(supabase, e, ruta) });
  });

  router.delete("/espacios/:id/foto", async (req, res) => {
    const { supabase } = req.app.locals;
    const e = await buscarEspacio(supabase, req.params.id);
    await cambiarFotoEspacio(supabase, e, null);
    res.json({ ok: true });
  });
}

module.exports = { rutasAdminCatalogo };
