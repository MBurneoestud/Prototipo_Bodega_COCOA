const express = require("express");
const { requerirSesion } = require("../sesion");

// Rutas de la sesión del usuario: /api/sesion (HU-1.1).
function rutasSesion() {
  const router = express.Router();

  router.get("/", requerirSesion, (req, res) => {
    const { correo, rol, avisoPrivacidadVisto } = req.usuario;
    res.json({
      correo,
      rol,
      // El aviso es solo para el estudiante (S28).
      avisoPrivacidadPendiente: rol === "estudiante" && !avisoPrivacidadVisto,
    });
  });

  // Guarda que el usuario vio el aviso de privacidad (CA-1.1.9).
  // Crea la fila si no existe y nunca cambia una fecha ya guardada.
  router.post("/aviso-privacidad", requerirSesion, async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.usuario;
    const visto = reloj().toISOString();

    const creada = await supabase
      .from("perfiles")
      .upsert(
        { id, aviso_privacidad_visto_en: visto },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (creada.error) {
      throw new Error(`No se pudo crear el perfil: ${creada.error.message}`);
    }

    const actualizada = await supabase
      .from("perfiles")
      .update({ aviso_privacidad_visto_en: visto })
      .eq("id", id)
      .is("aviso_privacidad_visto_en", null);
    if (actualizada.error) {
      throw new Error(
        `No se pudo guardar el aviso: ${actualizada.error.message}`,
      );
    }

    res.status(204).end();
  });

  return router;
}

module.exports = { rutasSesion };
