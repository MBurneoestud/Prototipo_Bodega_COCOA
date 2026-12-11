const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { validarTramo } = require("../dominio/horario");
const { partesEcuador } = require("../dominio/solicitud");
const { leerCalendario, datosDe } = require("./catalogo");

// Horario del panel (Spec 24; HU-2.6; S8, S54; DD-21). Solo el admin.
//   GET    /api/admin/horario            horario general, fin de semestre y feriados que vienen
//   PUT    /api/admin/horario/general    { dias, desde, hasta }
//   PUT    /api/admin/horario/semestre   { finSemestre: "AAAA-MM-DD" }
//   POST   /api/admin/feriados           { fecha, nombre }
//   DELETE /api/admin/feriados/:fecha
// Nada de esto toca las reservas que ya existen.

const MSG = {
  revisa: "Revisa los datos marcados.",
  general: "El horario general no se guardó.",
  fecha: "Elige una fecha válida.",
  pasada: "Elige una fecha que todavía no haya pasado.",
  nombre: "Escribe el nombre del feriado.",
  nombreLargo: "El nombre puede tener hasta 80 caracteres.",
  repetido: "Ese día ya es feriado.",
  noFeriado: "No encontramos ese feriado.",
};
const MAX_NOMBRE = 80;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

// "AAAA-MM-DD" de un día que existe.
function esFecha(texto) {
  const m = typeof texto === "string" ? FECHA.exec(texto) : null;
  if (!m) return false;
  const [a, mes, d] = m.slice(1).map(Number);
  const f = new Date(Date.UTC(a, mes - 1, d));
  return (
    f.getUTCFullYear() === a &&
    f.getUTCMonth() === mes - 1 &&
    f.getUTCDate() === d
  );
}

const hoyEnEcuador = (reloj) => partesEcuador(reloj()).fecha;

function rutasAdminHorario() {
  const router = express.Router();
  router.use(["/horario", "/feriados"], requerirSesion, requerirAdmin);

  router.get("/horario", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const hoy = hoyEnEcuador(reloj);
    const [calendario, feriados] = await Promise.all([
      leerCalendario(supabase),
      supabase.from("feriados").select("fecha, nombre").order("fecha"),
    ]);
    res.json({
      horario: calendario.horario,
      finSemestre: calendario.finSemestre,
      feriados: datosDe(feriados, "los feriados")
        .filter((f) => f.fecha >= hoy)
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .map(({ fecha, nombre }) => ({ fecha, nombre })),
    });
  });

  router.put("/horario/general", async (req, res) => {
    const { supabase } = req.app.locals;
    const r = validarTramo(req.body);
    if (r.detalles) throw new ErrorApi(400, MSG.general, r.detalles);
    datosDe(
      await supabase
        .from("configuracion_bodega")
        .update(r.datos)
        .eq("id", 1)
        .select("id"),
      "el horario general",
    );
    res.json({ horario: r.datos });
  });

  router.put("/horario/semestre", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const fecha = req.body?.finSemestre;
    if (!esFecha(fecha)) {
      throw new ErrorApi(400, MSG.revisa, { finSemestre: MSG.fecha });
    }
    if (fecha < hoyEnEcuador(reloj)) {
      throw new ErrorApi(400, MSG.revisa, { finSemestre: MSG.pasada });
    }
    datosDe(
      await supabase
        .from("configuracion_bodega")
        .update({ fin_semestre: fecha })
        .eq("id", 1)
        .select("id"),
      "el fin de semestre",
    );
    res.json({ finSemestre: fecha });
  });

  router.post("/feriados", async (req, res) => {
    const { supabase } = req.app.locals;
    const { fecha, nombre } = req.body ?? {};
    const detalles = {};
    if (!esFecha(fecha)) detalles.fecha = MSG.fecha;
    const limpio = typeof nombre === "string" ? nombre.trim() : "";
    if (limpio === "") detalles.nombre = MSG.nombre;
    else if ([...limpio].length > MAX_NOMBRE) detalles.nombre = MSG.nombreLargo;
    if (Object.keys(detalles).length > 0) {
      throw new ErrorApi(400, MSG.revisa, detalles);
    }
    const r = await supabase
      .from("feriados")
      .insert({ fecha, nombre: limpio })
      .select("fecha, nombre")
      .single();
    if (r.error?.code === "23505") {
      throw new ErrorApi(400, MSG.revisa, { fecha: MSG.repetido });
    }
    const fila = datosDe(r, "el feriado");
    res
      .status(201)
      .json({ feriado: { fecha: fila.fecha, nombre: fila.nombre } });
  });

  router.delete("/feriados/:fecha", async (req, res) => {
    const { supabase } = req.app.locals;
    const { fecha } = req.params;
    if (!esFecha(fecha)) throw new ErrorApi(404, MSG.noFeriado);
    const borrados = datosDe(
      await supabase
        .from("feriados")
        .delete()
        .eq("fecha", fecha)
        .select("fecha"),
      "el feriado",
    );
    if (borrados.length === 0) throw new ErrorApi(404, MSG.noFeriado);
    res.status(204).end();
  });

  return router;
}

module.exports = { rutasAdminHorario, MENSAJES: MSG };
