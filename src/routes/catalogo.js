const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion } = require("../sesion");
const { HORARIO_GENERAL, validarRango } = require("../dominio/horario");
const { armarCatalogo, soloEspacios } = require("../dominio/catalogo");

// Horario y catálogo disponible del estudiante (Spec 08; HU-3.1, HU-2.1, HU-3.2).
//   GET /api/horario                   horario general, feriados y fin de semestre
//   GET /api/catalogo?inicio=…&fin=…   pestañas con lo libre en ese rango
// El catálogo se lee solo de las vistas del estudiante y de `spaces` (S51), y la
// ocupación de la función `ocupacion` (Spec 07). Las columnas se piden una por
// una: nunca costo, serie, AIN ni notas.

// En el idioma de la petición (Spec 42); el admin usa el español.
const MENSAJES = {
  es: { revisa: "Revisa tus fechas." },
  en: { revisa: "Check your dates." },
};
const MENSAJE_REVISA = MENSAJES.es.revisa;

const COLUMNAS = {
  productos:
    "id, name, name_en, description, description_en, grupo, tipo, cantidad_total, image_url, image_url_2",
  unidades: "id, product_id, unit_number, etiqueta, status, space_id",
  kits: "id, name, description, description_en, image_url, items",
  espacios:
    "id, name, name_en, description, description_en, status, solo_profesores_admin, image_path",
};

// Lanza un error inesperado (500) si Supabase no respondió.
function datosDe({ data, error }, que) {
  if (error) throw new Error(`No se pudo leer ${que}: ${error.message}`);
  return data;
}

// Horario general, feriados ("AAAA-MM-DD"), fin de semestre y tramos
// especiales de la base de datos (Specs 07 y 24). `especiales` trae solo los
// tramos de lo que ve el estudiante: productos de v_catalogo_estudiante y
// espacios que no son solo_profesores_admin ni están de baja (S51). Con
// `permitirSoloProfesores` (la reserva del admin, Spec 29), también los de esos espacios.
async function leerCalendario(
  supabase,
  { permitirSoloProfesores = false } = {},
) {
  const [feriados, config, tramos, productos, espacios] = await Promise.all([
    supabase.from("feriados").select("fecha").order("fecha"),
    supabase
      .from("configuracion_bodega")
      .select("fin_semestre, dias, desde, hasta")
      .eq("id", 1)
      .maybeSingle(),
    supabase
      .from("horarios_especiales")
      .select("product_id, space_id, dias, desde, hasta")
      .order("id"),
    supabase.from("v_catalogo_estudiante").select("id"),
    supabase.from("spaces").select("id, status, solo_profesores_admin"),
  ]);
  const fila = datosDe(config, "la configuración");
  const productosVisibles = new Set(
    datosDe(productos, "el catálogo").map((p) => p.id),
  );
  const espaciosVisibles = new Set(
    datosDe(espacios, "los espacios")
      .filter(
        (e) =>
          (permitirSoloProfesores || !e.solo_profesores_admin) &&
          e.status !== "baja",
      )
      .map((e) => e.id),
  );
  return {
    horario: {
      dias: fila?.dias ?? [...HORARIO_GENERAL.dias],
      desde: fila?.desde ?? HORARIO_GENERAL.desde,
      hasta: fila?.hasta ?? HORARIO_GENERAL.hasta,
    },
    feriados: datosDe(feriados, "los feriados")
      .map((f) => f.fecha)
      .sort(),
    finSemestre: fila?.fin_semestre ?? null,
    especiales: datosDe(tramos, "los horarios especiales").filter((t) =>
      t.product_id != null
        ? productosVisibles.has(t.product_id)
        : espaciosVisibles.has(t.space_id),
    ),
  };
}

// Las cuatro fuentes del catálogo del estudiante (S51).
async function leerCatalogo(supabase) {
  const [productos, unidades, kits, espacios] = await Promise.all([
    supabase.from("v_catalogo_estudiante").select(COLUMNAS.productos),
    supabase.from("v_unidades_estudiante").select(COLUMNAS.unidades),
    supabase.from("v_kits").select(COLUMNAS.kits),
    supabase.from("spaces").select(COLUMNAS.espacios),
  ]);
  return {
    productos: datosDe(productos, "el catálogo"),
    unidades: datosDe(unidades, "las unidades"),
    kits: datosDe(kits, "los kits"),
    // La foto del espacio (Spec 23) se guarda como ruta del bucket público.
    espacios: datosDe(espacios, "los espacios").map((e) => ({
      ...e,
      image_url: e.image_path
        ? supabase.storage.from("catalogo").getPublicUrl(e.image_path).data
            .publicUrl
        : null,
    })),
  };
}

// Un solo valor de texto por parámetro: ?inicio=a&inicio=b no es una fecha.
const parametro = (valor) => (typeof valor === "string" ? valor : undefined);

// Primer mensaje de cada campo, en el formato `detalles` de la API.
function aDetalles(errores) {
  const detalles = {};
  for (const { campo, mensaje } of errores) detalles[campo] ??= mensaje;
  return detalles;
}

function rutasCatalogo() {
  const router = express.Router();

  router.get("/horario", requerirSesion, async (req, res) => {
    const { supabase } = req.app.locals;
    const { horario, feriados, finSemestre, especiales } =
      await leerCalendario(supabase);
    // Sin ids ni nombres: solo qué tipo de ítem abre cada tramo (Spec 24).
    res.json({
      horario,
      feriados,
      finSemestre,
      especiales: especiales.map((t) => ({
        tipo: t.product_id != null ? "producto" : "espacio",
        dias: t.dias,
        desde: t.desde,
        hasta: t.hasta,
      })),
    });
  });

  router.get("/catalogo", requerirSesion, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const inicio = parametro(req.query.inicio);
    const fin = parametro(req.query.fin);

    const calendario = await leerCalendario(supabase);
    const errores = validarRango(
      { inicio, fin },
      { ahora: reloj(), ...calendario, idioma: req.idioma },
    );
    if (errores.length > 0) {
      throw new ErrorApi(400, MENSAJES[req.idioma].revisa, aDetalles(errores));
    }

    const rango = {
      inicio: new Date(inicio).toISOString(),
      fin: new Date(fin).toISOString(),
    };
    const [catalogo, ocupacion] = await Promise.all([
      leerCatalogo(supabase),
      supabase.rpc("ocupacion", { p_inicio: rango.inicio, p_fin: rango.fin }),
    ]);

    const pestanas = armarCatalogo({
      ...catalogo,
      ocupacion: datosDe(ocupacion, "la ocupación"),
      horario: calendario.horario,
      especiales: calendario.especiales,
      feriados: calendario.feriados,
      rango,
    });
    res.json({
      rango,
      pestanas,
      ...(soloEspacios(pestanas) && { soloEspacios: true }),
    });
  });

  return router;
}

// La Spec 09 (POST /api/reservas) usa las mismas fuentes y el mismo calendario.
module.exports = {
  rutasCatalogo,
  leerCalendario,
  leerCatalogo,
  datosDe,
  aDetalles,
  parametro,
  MENSAJE_REVISA,
  MENSAJES,
  COLUMNAS,
};
