const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const {
  validarAlta,
  validarBloqueo,
  estadoCuenta,
  rolPorCorreo,
} = require("../dominio/cuentas");

// Cuentas de estudiante: /api/admin/cuentas.
//   · alta y lista (HU-1.2; RN-01 a RN-03)
//   · bloqueo, desbloqueo y baja (HU-1.4; RN-06, RN-07; Spec 06)
//   · carrera y nivel al crear y en la lista (HU-1.6; RN-47; Spec 28). Las
//     respuestas de bloqueo y baja no los traen: el cliente conserva los suyos.
// Solo el admin: todas pasan por requerirSesion y requerirAdmin (CA-1.2.6).

const MENSAJE_REVISA = "Revisa los datos marcados.";
const MENSAJE_NO_ENCONTRADA = "No encontramos esa cuenta.";
const MENSAJE_DE_BAJA = "Esta cuenta está dada de baja.";
const mensajeRepetida = (correo) => `Ya existe una cuenta con ${correo}.`;
const SUFIJO_ESTUDIANTE = "@estud.usfq.edu.ec";
const COLUMNAS_CUENTA =
  "id, correo, nombre, semestre, creado_en, bloqueado_hasta, dado_de_baja_en";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Una fila de `perfiles` en el formato de la API. `bloqueadoHasta` solo cuando
// el bloqueo está vigente (Spec 06).
function aCuenta(fila, ahora) {
  const estado = estadoCuenta(fila, ahora);
  const cuenta = {
    id: fila.id,
    correo: fila.correo,
    nombre: fila.nombre,
    semestre: fila.semestre,
    creadoEn: fila.creado_en,
    estado,
  };
  if (estado === "bloqueada") cuenta.bloqueadoHasta = fila.bloqueado_hasta;
  return cuenta;
}

// Perfil de estudiante con ese id, sin baja. 404 si no es un uuid, no existe o
// no es de un estudiante (nunca se bloquea ni se da de baja a un admin);
// 409 si ya está dada de baja.
async function buscarEstudiante(supabase, id) {
  if (!UUID.test(id)) throw new ErrorApi(404, MENSAJE_NO_ENCONTRADA);
  const { data, error } = await supabase
    .from("perfiles")
    .select(COLUMNAS_CUENTA)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la cuenta: ${error.message}`);
  if (!data || rolPorCorreo(data.correo) !== "estudiante") {
    throw new ErrorApi(404, MENSAJE_NO_ENCONTRADA);
  }
  if (data.dado_de_baja_en != null) throw new ErrorApi(409, MENSAJE_DE_BAJA);
  return data;
}

// Aplica los cambios solo si la cuenta sigue sin baja: si el admin la dio de
// baja entre la lectura y la escritura, no se toca y responde 409.
async function actualizarEstudiante(supabase, id, cambios) {
  const { data, error } = await supabase
    .from("perfiles")
    .update(cambios)
    .eq("id", id)
    .is("dado_de_baja_en", null)
    .select(COLUMNAS_CUENTA)
    .maybeSingle();
  if (error) throw new Error(`No se pudo guardar la cuenta: ${error.message}`);
  if (!data) throw new ErrorApi(409, MENSAJE_DE_BAJA);
  return data;
}

// Deshace la invitación de un alta que no terminó (Spec 04 y Spec 28).
async function borrarInvitado(supabase, id) {
  const borrado = await supabase.auth.admin.deleteUser(id);
  if (borrado?.error) {
    console.error(
      `No se pudo borrar el usuario invitado ${id}: ${borrado.error.message}`,
    );
  }
}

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
    const { correo, nombre, semestre, carrera, nivel } = datos;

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
      await borrarInvitado(supabase, id);
      throw new Error(
        `No se pudo guardar el perfil: ${guardado.error.message}`,
      );
    }

    // Carrera y nivel, aparte de `perfiles` (Spec 28, CA-1.6.4). Si falla, se
    // deshace el alta completa: perfil y usuario invitado (CA-28.4).
    const academico = await supabase
      .from("perfiles_academicos")
      .insert({ perfil_id: id, carrera, nivel });
    if (academico.error) {
      const sinPerfil = await supabase.from("perfiles").delete().eq("id", id);
      if (sinPerfil.error) {
        console.error(
          `No se pudo borrar el perfil ${id}: ${sinPerfil.error.message}`,
        );
      }
      await borrarInvitado(supabase, id);
      throw new Error(
        `No se pudo guardar la carrera: ${academico.error.message}`,
      );
    }

    res.status(201).json({ id, correo, nombre, semestre, carrera, nivel });
  });

  router.get("/", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { data, error } = await supabase
      .from("perfiles")
      .select(COLUMNAS_CUENTA)
      .like("correo", `%${SUFIJO_ESTUDIANTE}`)
      .order("creado_en", { ascending: false });
    if (error) throw new Error(`No se pudo leer las cuentas: ${error.message}`);

    // Carrera y nivel de cada cuenta (Spec 28); sin fila, null (CA-1.6.5).
    const filas = data ?? [];
    const academicos = new Map();
    if (filas.length > 0) {
      const leidos = await supabase
        .from("perfiles_academicos")
        .select("perfil_id, carrera, nivel")
        .in(
          "perfil_id",
          filas.map((f) => f.id),
        );
      if (leidos.error) {
        throw new Error(
          `No se pudo leer las carreras: ${leidos.error.message}`,
        );
      }
      for (const a of leidos.data ?? []) academicos.set(a.perfil_id, a);
    }

    // Las cuentas dadas de baja siguen en la lista (Spec 06).
    const ahora = reloj();
    res.json(
      filas.map((fila) => ({
        ...aCuenta(fila, ahora),
        carrera: academicos.get(fila.id)?.carrera ?? null,
        nivel: academicos.get(fila.id)?.nivel ?? null,
      })),
    );
  });

  // Bloquear hasta una fecha, inclusive (CA-1.4.1, CA-1.4.2).
  router.post("/:id/bloqueo", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.params;
    await buscarEstudiante(supabase, id);

    const ahora = reloj();
    const hasta = req.body?.hasta;
    const problema = validarBloqueo(hasta, ahora);
    if (problema) throw new ErrorApi(400, problema, { hasta: problema });

    const fila = await actualizarEstudiante(supabase, id, {
      bloqueado_hasta: hasta,
    });
    res.json(aCuenta(fila, ahora));
  });

  // Quitar el bloqueo (CA-1.4.3).
  router.delete("/:id/bloqueo", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.params;
    await buscarEstudiante(supabase, id);

    const fila = await actualizarEstudiante(supabase, id, {
      bloqueado_hasta: null,
    });
    res.json(aCuenta(fila, reloj()));
  });

  // Dar de baja (CA-1.4.4): solo marca la fecha. No borra el perfil ni el
  // usuario de Auth, para conservar sus reservas.
  router.post("/:id/baja", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.params;
    await buscarEstudiante(supabase, id);

    const ahora = reloj();
    const fila = await actualizarEstudiante(supabase, id, {
      dado_de_baja_en: ahora.toISOString(),
    });
    res.json(aCuenta(fila, ahora));
  });

  return router;
}

module.exports = { rutasCuentas };
