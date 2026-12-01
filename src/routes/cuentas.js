const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const { validarAlta } = require("../dominio/cuentas");

// Alta y lista de cuentas de estudiante: /api/admin/cuentas (HU-1.2; RN-01 a RN-03).
// Solo el admin: las dos rutas pasan por requerirSesion y requerirAdmin (CA-1.2.6).

const MENSAJE_REVISA = "Revisa los datos marcados.";
const mensajeRepetida = (correo) => `Ya existe una cuenta con ${correo}.`;
const SUFIJO_ESTUDIANTE = "@estud.usfq.edu.ec";

function errorRepetida(correo) {
  const mensaje = mensajeRepetida(correo);
  return new ErrorApi(409, mensaje, { correo: mensaje });
}

// Supabase Auth responde 422 con code "email_exists" (o, en versiones anteriores,
// solo con el mensaje) cuando el correo ya tiene usuario.
function esCorreoRegistrado(error) {
  if (error.code === "email_exists" || error.code === "user_already_exists") {
    return true;
  }
  return /already (been )?registered/i.test(error.message ?? "");
}

function rutasCuentas() {
  const router = express.Router();
  router.use(requerirSesion, requerirAdmin);

  router.post("/", async (req, res) => {
    const { supabase, reloj, urlCliente } = req.app.locals;

    const { datos, detalles } = validarAlta(req.body);
    if (Object.keys(detalles).length > 0) {
      throw new ErrorApi(400, MENSAJE_REVISA, detalles);
    }
    const { correo, nombre, semestre } = datos;

    const existente = await supabase
      .from("perfiles")
      .select("id")
      .eq("correo", correo)
      .maybeSingle();
    if (existente.error) {
      throw new Error(
        `No se pudo buscar el perfil: ${existente.error.message}`,
      );
    }
    if (existente.data) throw errorRepetida(correo);

    const invitacion = await supabase.auth.admin.inviteUserByEmail(correo, {
      redirectTo: `${urlCliente}/crear-clave`,
    });
    if (invitacion.error) {
      if (esCorreoRegistrado(invitacion.error)) throw errorRepetida(correo);
      throw new Error(
        `Supabase Auth no envió la invitación: ${invitacion.error.message}`,
      );
    }
    const id = invitacion.data?.user?.id;
    if (!id) throw new Error("Supabase Auth no devolvió el usuario invitado");

    const guardado = await supabase.from("perfiles").insert({
      id,
      correo,
      nombre,
      semestre,
      semestre_actualizado_en: reloj().toISOString(),
    });
    if (guardado.error) {
      // Sin perfil no queda una cuenta a medias: se borra el usuario invitado.
      const borrado = await supabase.auth.admin.deleteUser(id);
      if (borrado?.error) {
        console.error(
          `No se pudo borrar el usuario invitado ${id}: ${borrado.error.message}`,
        );
      }
      throw new Error(
        `No se pudo guardar el perfil: ${guardado.error.message}`,
      );
    }

    res.status(201).json({ id, correo, nombre, semestre });
  });

  router.get("/", async (req, res) => {
    const { supabase } = req.app.locals;
    const { data, error } = await supabase
      .from("perfiles")
      .select("id, correo, nombre, semestre, creado_en")
      .like("correo", `%${SUFIJO_ESTUDIANTE}`)
      .order("creado_en", { ascending: false });
    if (error) throw new Error(`No se pudo leer las cuentas: ${error.message}`);

    res.json(
      (data ?? []).map((fila) => ({
        id: fila.id,
        correo: fila.correo,
        nombre: fila.nombre,
        semestre: fila.semestre,
        creadoEn: fila.creado_en,
      })),
    );
  });

  return router;
}

module.exports = { rutasCuentas };
