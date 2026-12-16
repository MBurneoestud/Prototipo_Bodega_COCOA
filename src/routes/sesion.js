const express = require("express");
const { requerirSesion } = require("../sesion");
const { ErrorApi } = require("../errores");
const { normalizarCorreo, rolPorCorreo } = require("../dominio/cuentas");

// En el idioma de la petición (Spec 42).
const MENSAJES = {
  es: {
    correoVacio: "Escribe tu correo institucional.",
    dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  },
  en: {
    correoVacio: "Enter your university email.",
    dominio: "Use your email ending in @estud.usfq.edu.ec.",
  },
};

function errorDeCorreo(mensaje) {
  return new ErrorApi(400, mensaje, { correo: mensaje });
}

// Supabase Auth responde 429 (code "over_email_send_rate_limit") si se vuelve a
// pedir el enlace antes de tiempo.
function esLimiteDeEnvios(error) {
  return error.status === 429 || error.code === "over_email_send_rate_limit";
}

// Rutas de la sesión del usuario: /api/sesion (HU-1.1, HU-1.3).
function rutasSesion() {
  const router = express.Router();

  // Pide el enlace para crear una clave nueva (HU-1.3, Spec 05). Sin sesión:
  // quien la usa no puede entrar. Responde lo mismo exista o no la cuenta, y
  // no consulta `perfiles` (CA-1.3.2).
  router.post("/recuperar", async (req, res) => {
    const { supabase, urlCliente } = req.app.locals;
    const correo = normalizarCorreo(req.body?.correo);
    const mensajes = MENSAJES[req.idioma] ?? MENSAJES.es;
    if (!correo) throw errorDeCorreo(mensajes.correoVacio);
    if (rolPorCorreo(correo) === null) throw errorDeCorreo(mensajes.dominio);

    const { error } = await supabase.auth.resetPasswordForEmail(correo, {
      redirectTo: `${urlCliente}/nueva-clave`,
    });
    if (error && !esLimiteDeEnvios(error)) {
      throw new Error(
        `Supabase Auth no envió el enlace de recuperación: ${error.message}`,
      );
    }

    res.status(202).json({});
  });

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

module.exports = { rutasSesion, MENSAJES };
