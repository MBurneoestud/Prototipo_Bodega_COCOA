// «Correos sin enviar» (Spec 27; CA-5.1.3, S54, DD-24): los correos que
// agotaron los reintentos automáticos (siguiente_intento nulo). El panel nunca
// recibe las direcciones, el asunto, el texto ni el error.
const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { datosDe } = require("./catalogo");
const { idValido } = require("../dominio/bandeja");
const { nombrarCorreo } = require("../correos/pendientes");
const { reenviar } = require("../correos/reintentar");

const MENSAJES = {
  noExiste: "No encontramos ese correo.",
  sigueSinSalir:
    "El correo sigue sin salir. Vuelve a intentarlo más tarde o revisa la configuración del correo.",
};

async function leerCorreo(supabase, texto) {
  const id = idValido(texto);
  if (id === null) throw new ErrorApi(404, MENSAJES.noExiste);
  const fila = datosDe(
    await supabase
      .from("correos_pendientes")
      .select(
        "id, tipo, destino, estudiante_nombre, para, asunto, texto, intentos",
      )
      .eq("id", id)
      .maybeSingle(),
    "el correo pendiente",
  );
  if (!fila) throw new ErrorApi(404, MENSAJES.noExiste);
  return fila;
}

const nombre = (fila) =>
  nombrarCorreo({
    tipo: fila.tipo,
    destino: fila.destino,
    estudianteNombre: fila.estudiante_nombre,
  });

function rutasAdminCorreos() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);

  router.get("/", async (req, res) => {
    const { supabase } = req.app.locals;
    const filas = datosDe(
      await supabase
        .from("correos_pendientes")
        .select(
          "id, tipo, destino, reserva_id, estudiante_nombre, intentos, ultimo_intento, creado_en",
        )
        .is("siguiente_intento", null)
        .order("creado_en")
        .order("id"),
      "los correos sin enviar",
    );
    const ids = [...new Set(filas.map((f) => f.reserva_id).filter(Boolean))];
    const reservas =
      ids.length === 0
        ? []
        : datosDe(
            await supabase
              .from("reservas")
              .select("id, inicio, fin")
              .in("id", ids),
            "las reservas de los correos",
          );
    const porId = new Map(reservas.map((r) => [r.id, r]));
    res.json({
      correos: filas.map((f) => {
        const r = porId.get(f.reserva_id);
        return {
          id: f.id,
          tipo: f.tipo,
          destino: f.destino,
          estudianteNombre: f.estudiante_nombre,
          ...nombre(f),
          reserva: r ? { id: r.id, inicio: r.inicio, fin: r.fin } : null,
          intentos: f.intentos,
          ultimoIntento: f.ultimo_intento,
        };
      }),
    });
  });

  router.post("/:id/reintentar", async (req, res) => {
    const { supabase, correo } = req.app.locals;
    const fila = await leerCorreo(supabase, req.params.id);
    if (!correo) {
      return res
        .status(503)
        .json({ error: MENSAJES.sigueSinSalir, intentos: fila.intentos });
    }
    const { enviado, intentos } = await reenviar(req.app.locals, fila);
    if (!enviado) {
      // Sin datos personales en la consola (Spec 11).
      console.error(`El reintento manual de un correo de ${fila.tipo} falló.`);
      return res.status(503).json({ error: MENSAJES.sigueSinSalir, intentos });
    }
    res.json({ enviado: true, que: nombre(fila).que });
  });

  router.delete("/:id", async (req, res) => {
    const { supabase } = req.app.locals;
    const fila = await leerCorreo(supabase, req.params.id);
    datosDe(
      await supabase.from("correos_pendientes").delete().eq("id", fila.id),
      "el correo descartado",
    );
    res.status(204).end();
  });

  return router;
}

module.exports = { rutasAdminCorreos };
