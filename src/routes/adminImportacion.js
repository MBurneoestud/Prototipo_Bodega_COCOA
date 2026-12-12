const express = require("express");
const readExcelFile = require("read-excel-file/node").default;
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const {
  validarCatalogo,
  mensajeErrores,
  resumirImportacion,
} = require("../dominio/importacion");
const { primerNombre } = require("../dominio/bandeja");
const { partesEcuador } = require("../dominio/solicitud");

// Importar el catálogo desde el Excel (Spec 34; HU-2.7; DD-31), bajo
// /api/admin/importacion. Solo el admin (S54). Dos pasos con el mismo archivo:
// POST /revision no cambia nada; POST / valida otra vez y aplica, todo o nada,
// con importar_catalogo() (migración 018).

const TIPO_XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_ERRORES = 50;
const MSG = {
  archivo: "Sube un Excel (.xlsx) de hasta 5 MB.",
};

// «No se puede importar. La Tascam DR-40 #9 no está en el archivo, pero está
// en la reserva de Ana del jue 17 dic. …» (la regla de la baja manual, Spec 21).
const textoBajaConReserva = (u) =>
  `No se puede importar. La ${u.nombre} no está en el archivo, pero está en la ` +
  `reserva de ${primerNombre(u.estudiante_nombre) ?? "un estudiante"} del ` +
  `${partesEcuador(u.inicio).corta}. Cámbiala en esa reserva o agrégala al ` +
  "Excel, y vuelve a subirlo.";

// Lee y valida el archivo; responde 400 o 422 si no sirve. Devuelve los datos.
async function leerArchivo(req) {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new ErrorApi(400, MSG.archivo);
  }
  let hojas;
  try {
    hojas = await readExcelFile(req.body);
  } catch {
    throw new ErrorApi(400, MSG.archivo);
  }
  const { datos, errores } = validarCatalogo(hojas);
  if (errores.length > 0) {
    const cuerpo = {
      error: mensajeErrores(errores),
      errores: errores.slice(0, MAX_ERRORES),
    };
    if (errores.length > MAX_ERRORES) {
      cuerpo.masErrores = errores.length - MAX_ERRORES;
    }
    return { cuerpo };
  }
  return { datos };
}

async function importar(supabase, datos, aplicar) {
  const { data, error } = await supabase.rpc("importar_catalogo", {
    p_datos: datos,
    p_aplicar: aplicar,
  });
  if (error)
    throw new Error(`No se pudo importar el catálogo: ${error.message}`);
  return data;
}

// 409 con la primera unidad que bloquea, y lo que el cliente necesita para
// armar el texto y el enlace a la reserva.
function bajaConReserva(res, r) {
  const u = r.unidades[0];
  return res.status(409).json({
    error: textoBajaConReserva(u),
    codigo: "baja_con_reserva",
    reservaId: u.reserva_id,
    unidad: u.nombre,
    estudiante: primerNombre(u.estudiante_nombre) ?? null,
    inicio: u.inicio,
  });
}

function rutasAdminImportacion() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);
  router.use(express.raw({ type: TIPO_XLSX, limit: "5mb" }));
  // Más de 5 MB (o un cuerpo que no se puede leer): el mismo mensaje.
  router.use((error, _req, _res, next) => {
    if (error?.type === "entity.too.large") {
      return next(new ErrorApi(413, MSG.archivo));
    }
    return next(error?.status === 400 ? new ErrorApi(400, MSG.archivo) : error);
  });

  router.post("/revision", async (req, res) => {
    const { supabase } = req.app.locals;
    const { datos, cuerpo } = await leerArchivo(req);
    if (cuerpo) return res.status(422).json(cuerpo);
    const r = await importar(supabase, datos, false);
    if (r?.motivo === "baja_con_reserva") return bajaConReserva(res, r);
    if (!r?.ok)
      throw new Error(`importar_catalogo respondió ${JSON.stringify(r)}`);
    return res.json({ resumen: r.resumen, bajas: r.bajas });
  });

  router.post("/", async (req, res) => {
    const { supabase } = req.app.locals;
    const { datos, cuerpo } = await leerArchivo(req);
    if (cuerpo) return res.status(422).json(cuerpo);
    const r = await importar(supabase, datos, true);
    if (r?.motivo === "baja_con_reserva") return bajaConReserva(res, r);
    if (!r?.ok)
      throw new Error(`importar_catalogo respondió ${JSON.stringify(r)}`);
    return res.json({ resumen: r.resumen, mensaje: resumirImportacion(r) });
  });

  return router;
}

module.exports = { rutasAdminImportacion, TIPO_XLSX };
