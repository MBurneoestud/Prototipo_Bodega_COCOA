const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion } = require("../sesion");
const { HORARIO_GENERAL, validarRango } = require("../dominio/horario");
const { armarCatalogo } = require("../dominio/catalogo");

// Horario y catálogo disponible del estudiante (Spec 08; HU-3.1, HU-2.1, HU-3.2).
//   GET /api/horario                   horario general, feriados y fin de semestre
//   GET /api/catalogo?inicio=…&fin=…   pestañas con lo libre en ese rango
// El catálogo se lee solo de las vistas del estudiante y de `spaces` (S51), y la
// ocupación de la función `ocupacion` (Spec 07). Las columnas se piden una por
// una: nunca costo, serie, AIN ni notas.

const MENSAJE_REVISA = "Revisa tus fechas.";

const COLUMNAS = {
  productos:
    "id, name, description, grupo, tipo, cantidad_total, image_url, image_url_2",
  unidades: "id, product_id, unit_number, etiqueta, status, space_id",
  kits: "id, name, description, image_url, items",
  espacios:
    "id, name, name_en, description, status, solo_profesores_admin, image_path",
};

// Lanza un error inesperado (500) si Supabase no respondió.
function datosDe({ data, error }, que) {
  if (error) throw new Error(`No se pudo leer ${que}: ${error.message}`);
  return data;
}

// Feriados ("AAAA-MM-DD") y fin de semestre de la base de datos (Spec 07).
async function leerCalendario(supabase) {
  const [feriados, config] = await Promise.all([
    supabase.from("feriados").select("fecha").order("fecha"),
    supabase
      .from("configuracion_bodega")
      .select("fin_semestre")
      .eq("id", 1)
      .maybeSingle(),
  ]);
  return {
    feriados: datosDe(feriados, "los feriados")
      .map((f) => f.fecha)
      .sort(),
    finSemestre: datosDe(config, "la configuración")?.fin_semestre ?? null,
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
    const calendario = await leerCalendario(supabase);
    res.json({ horario: { ...HORARIO_GENERAL }, ...calendario });
  });

  router.get("/catalogo", requerirSesion, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const inicio = parametro(req.query.inicio);
    const fin = parametro(req.query.fin);

    const { feriados, finSemestre } = await leerCalendario(supabase);
    const errores = validarRango(
      { inicio, fin },
      { ahora: reloj(), feriados, finSemestre },
    );
    if (errores.length > 0) {
      throw new ErrorApi(400, MENSAJE_REVISA, aDetalles(errores));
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
    });
    res.json({ rango, pestanas });
  });

  return router;
}

// La Spec 09 (POST /api/reservas) usa las mismas fuentes y el mismo calendario.
module.exports = {
  rutasCatalogo,
  leerCalendario,
  leerCatalogo,
  datosDe,
  COLUMNAS,
};
