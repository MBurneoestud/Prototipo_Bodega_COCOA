// Reporte de uso (Spec 40; HU-5.6; RN-41, S41, S67, DD-35): los más rentados
// entre dos fechas, en JSON para la pantalla y en Excel. Solo el admin (S51).
const express = require("express");
const ExcelJS = require("exceljs");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { datosDe } = require("./catalogo");
const {
  validarFechasReporte,
  armarReporte,
  ESTADOS_QUE_CUENTAN,
} = require("../dominio/reporte");

const MENSAJE_400 = "El reporte no se armó. Revisa las fechas.";

const EXCEL = {
  es: {
    hoja: "Reporte de uso",
    columnas: ["Puesto", "Ítem", "Tipo", "Categoría", "Reservas"],
    tipos: { producto: "Producto", kit: "Kit", espacio: "Espacio" },
  },
  en: {
    hoja: "Usage report",
    columnas: ["Rank", "Item", "Type", "Category", "Reservations"],
    tipos: { producto: "Product", kit: "Kit", espacio: "Space" },
  },
};

// AAAA-MM-DD ± n días.
function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function fechasDe(query) {
  const { datos, detalles } = validarFechasReporte({
    desde: query.desde,
    hasta: query.hasta,
  });
  if (detalles) throw new ErrorApi(400, MENSAJE_400, detalles);
  return datos;
}

// Lecturas con `in`, ninguna por reserva. El margen de un día a cada lado
// cubre la diferencia con UTC; armarReporte filtra por el día en Ecuador.
async function leerReporte(supabase, { desde, hasta }) {
  const leer = (consulta, que) => consulta.then((r) => datosDe(r, que));
  const [reservas, productos, unidades, kits, espacios, categorias] =
    await Promise.all([
      leer(
        supabase
          .from("reservas")
          .select("id, estado, inicio")
          .in("estado", ESTADOS_QUE_CUENTAN)
          .gte("inicio", `${sumarDias(desde, -1)}T00:00:00Z`)
          .lt("inicio", `${sumarDias(hasta, 2)}T00:00:00Z`),
        "las reservas del reporte",
      ),
      leer(
        supabase
          .from("products")
          .select("id, name, name_en, category_id, space_id"),
        "los productos",
      ),
      leer(supabase.from("assets").select("id, product_id"), "las unidades"),
      leer(supabase.from("kits").select("id, name, name_en"), "los kits"),
      leer(
        supabase.from("spaces").select("id, name, name_en, status"),
        "los espacios",
      ),
      leer(
        supabase.from("categories").select("id, name, name_en"),
        "las categorías",
      ),
    ]);
  const ids = reservas.map((r) => r.id);
  const items =
    ids.length === 0
      ? []
      : await leer(
          supabase
            .from("reserva_items")
            .select("reserva_id, tipo, asset_id, product_id, kit_id, space_id")
            .in("reserva_id", ids),
          "los ítems del reporte",
        );
  return armarReporte({
    reservas,
    items,
    catalogo: { productos, unidades, kits, espacios, categorias },
    desde,
    hasta,
  });
}

async function armarExcel(filas, idioma) {
  const t = EXCEL[idioma];
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(t.hoja);
  hoja.addRow(t.columnas).font = { bold: true };
  for (const f of filas) {
    const ingles = idioma === "en";
    hoja.addRow([
      f.puesto,
      (ingles && f.nombreEn) || f.nombre,
      t.tipos[f.tipo],
      (ingles && f.categoriaEn) || f.categoria,
      f.reservas,
    ]);
  }
  hoja.columns.forEach((c, i) => {
    c.width = [8, 40, 12, 28, 12][i];
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

function rutasAdminReporte() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);

  router.get("/", async (req, res) => {
    const fechas = fechasDe(req.query);
    const items = await leerReporte(req.app.locals.supabase, fechas);
    res.json({ ...fechas, items });
  });

  router.get("/excel", async (req, res) => {
    const fechas = fechasDe(req.query);
    const idioma = req.query.idioma === "en" ? "en" : "es";
    const filas = await leerReporte(req.app.locals.supabase, fechas);
    const archivo = await armarExcel(filas, idioma);
    res
      .set(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      )
      .set(
        "Content-Disposition",
        `attachment; filename="reporte-de-uso-${fechas.desde}-a-${fechas.hasta}.xlsx"`,
      )
      .set("Access-Control-Expose-Headers", "Content-Disposition")
      .send(archivo);
  });

  return router;
}

module.exports = { rutasAdminReporte };
