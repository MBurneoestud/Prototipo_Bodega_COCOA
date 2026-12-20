const express = require("express");
const { ErrorApi } = require("../errores");
const { requerirSesion, requerirAdmin } = require("../sesion");
const {
  validarAlta,
  validarBloqueo,
  estadoCuenta,
  rolPorCorreo,
  leerSemestre,
  hoyEnEcuador,
} = require("../dominio/cuentas");
const {
  validarIncidencia,
  MENSAJES_INCIDENCIA,
} = require("../dominio/incidencias");
const { calcularScore } = require("../dominio/score");
const { etiquetasDeItems } = require("../dominio/bandeja");
const { datosDe } = require("./catalogo");
const { leerNombres } = require("./adminReservas");

// Cuentas de estudiante: /api/admin/cuentas.
//   · alta y lista (HU-1.2; RN-01 a RN-03)
//   · bloqueo, desbloqueo y baja (HU-1.4; RN-06, RN-07; Spec 06)
//   · carrera y nivel al crear y en la lista (HU-1.6; RN-47; Spec 28). Las
//     respuestas de bloqueo y baja no los traen: el cliente conserva los suyos.
//   · perfil y semestre (HU-4.6; RN-40; S23; Spec 30)
//   · incidencias: historial en el perfil y registro a mano; no se editan ni
//     se borran, se anulan con una «otra» (HU-4.7; RN-40; S62; Spec 35)
// Solo el admin: todas pasan por requerirSesion y requerirAdmin (CA-1.2.6).

const MENSAJE_REVISA = "Revisa los datos marcados.";
const MENSAJE_NO_ENCONTRADA = "No encontramos esa cuenta.";
const MENSAJE_DE_BAJA = "Esta cuenta está dada de baja.";
const mensajeRepetida = (correo) => `Ya existe una cuenta con ${correo}.`;
const SUFIJO_ESTUDIANTE = "@estud.usfq.edu.ec";
const COLUMNAS_CUENTA =
  "id, correo, nombre, semestre, semestre_actualizado_en, creado_en, bloqueado_hasta, dado_de_baja_en";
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

// Perfil de estudiante con ese id, también dado de baja. 404 si no es un uuid,
// no existe o no es de un estudiante.
async function leerEstudiante(supabase, id) {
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
  return data;
}

// Como leerEstudiante, pero 409 si ya está dada de baja (nunca se bloquea ni
// se da de baja a un admin).
async function buscarEstudiante(supabase, id) {
  const data = await leerEstudiante(supabase, id);
  if (data.dado_de_baja_en != null) throw new ErrorApi(409, MENSAJE_DE_BAJA);
  return data;
}

// Todas las reservas del estudiante, de la que empieza más tarde a la que
// empezó antes, con las etiquetas de sus ítems (Spec 30).
async function reservasDe(supabase, estudianteId) {
  const filas = datosDe(
    await supabase
      .from("reservas")
      .select("id, estado, inicio, fin")
      .eq("estudiante_id", estudianteId)
      .order("inicio", { ascending: false }),
    "las reservas",
  );
  if (filas.length === 0) return [];
  const items = datosDe(
    await supabase
      .from("reserva_items")
      .select(
        "id, reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad",
      )
      .in(
        "reserva_id",
        filas.map((f) => f.id),
      )
      .order("id"),
    "los ítems de las reservas",
  );
  const nombres = await leerNombres(supabase, items);
  return filas.map((fila) => {
    const suyos = items.filter((it) => it.reserva_id === fila.id);
    return {
      id: fila.id,
      estado: fila.estado,
      inicio: new Date(fila.inicio).toISOString(),
      fin: new Date(fila.fin).toISOString(),
      items: etiquetasDeItems(suyos, nombres),
    };
  });
}

const COLUMNAS_INCIDENCIA =
  "id, tipo, fecha, reserva_id, nota, dias_retraso, bloqueado_hasta, registrada_por, registrada_en, anula_id";

// Historial de incidencias del estudiante (CA-4.7.5): de la fecha más reciente
// a la más antigua y, el mismo día, de la última registrada a la primera. Cada
// una con su reserva, el nombre de quien la registró (null si no tiene perfil,
// como las cuentas de admin de hoy) y qué anula o quién la anuló.
async function leerIncidencias(supabase, estudianteId) {
  const filas = datosDe(
    await supabase
      .from("incidencias")
      .select(COLUMNAS_INCIDENCIA)
      .eq("perfil_id", estudianteId),
    "las incidencias",
  );
  if (filas.length === 0) return [];
  const sinRepetir = (ids) => [...new Set(ids.filter((x) => x != null))];
  const idsReserva = sinRepetir(filas.map((f) => f.reserva_id));
  const idsAutor = sinRepetir(filas.map((f) => f.registrada_por));
  const [reservas, autores] = await Promise.all([
    idsReserva.length === 0
      ? []
      : supabase
          .from("reservas")
          .select("id, inicio, fin")
          .in("id", idsReserva)
          .then((r) => datosDe(r, "las reservas de las incidencias")),
    idsAutor.length === 0
      ? []
      : supabase
          .from("perfiles")
          .select("id, nombre")
          .in("id", idsAutor)
          .then((r) => datosDe(r, "quién registró las incidencias")),
  ]);
  const reservaPorId = new Map(reservas.map((r) => [r.id, r]));
  const nombrePorId = new Map(autores.map((a) => [a.id, a.nombre]));
  const porId = new Map(filas.map((f) => [f.id, f]));
  const anuladaPor = new Map(
    filas.filter((f) => f.anula_id != null).map((f) => [f.anula_id, f]),
  );
  const resumen = (f) => f && { id: f.id, tipo: f.tipo, fecha: f.fecha };
  return [...filas]
    .sort(
      (a, b) =>
        b.fecha.localeCompare(a.fecha) ||
        new Date(b.registrada_en) - new Date(a.registrada_en),
    )
    .map((f) => {
      const reserva = reservaPorId.get(f.reserva_id);
      const otra = anuladaPor.get(f.id);
      return {
        id: f.id,
        tipo: f.tipo,
        fecha: f.fecha,
        reserva: reserva
          ? {
              id: reserva.id,
              inicio: new Date(reserva.inicio).toISOString(),
              fin: new Date(reserva.fin).toISOString(),
            }
          : null,
        nota: f.nota,
        diasRetraso: f.dias_retraso,
        bloqueadoHasta: f.bloqueado_hasta,
        registradaPor: nombrePorId.get(f.registrada_por) ?? null,
        registradaEn: f.registrada_en,
        anula: resumen(porId.get(f.anula_id)) ?? null,
        anuladaPor: otra ? { id: otra.id, fecha: otra.fecha } : null,
      };
    });
}

// Comprueba que la reserva y la incidencia que se anula son de ese estudiante
// (CA-4.7.2, CA-4.7.6). Devuelve los detalles del 400, o {} si sirven.
async function revisarReferencias(supabase, estudianteId, datos) {
  const detalles = {};
  if (datos.reservaId !== null) {
    const reserva = datosDe(
      await supabase
        .from("reservas")
        .select("id")
        .eq("id", datos.reservaId)
        .eq("estudiante_id", estudianteId)
        .maybeSingle(),
      "la reserva",
    );
    if (!reserva) detalles.reservaId = MENSAJES_INCIDENCIA.reserva;
  }
  if (datos.anulaId !== null) {
    const [suya, yaAnulada] = await Promise.all([
      supabase
        .from("incidencias")
        .select("id")
        .eq("id", datos.anulaId)
        .eq("perfil_id", estudianteId)
        .maybeSingle()
        .then((r) => datosDe(r, "la incidencia que se anula")),
      supabase
        .from("incidencias")
        .select("id")
        .eq("anula_id", datos.anulaId)
        .maybeSingle()
        .then((r) => datosDe(r, "la anulación")),
    ]);
    if (!suya || yaAnulada) detalles.anulaId = MENSAJES_INCIDENCIA.anula;
  }
  return detalles;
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

// Spec 45 (DT-29): el SMTP de Auth rechazó el envío (p. ej., Resend sin dominio).
function esCorreoNoEnviado(error) {
  return (
    error.status === 500 &&
    /sending invite email/i.test(String(error.message ?? ""))
  );
}

// Spec 45: el límite de correos de Supabase Auth.
function esDemasiadosCorreos(error) {
  return error.code === "over_email_send_rate_limit" || error.status === 429;
}

const MENSAJE_DEMASIADOS_CORREOS =
  "Se enviaron demasiados correos en poco tiempo. La cuenta no se creó. Vuelve a intentarlo en una hora.";
const mensajeCorreoNoEnviado = (correo) =>
  `No pudimos enviar la invitación a ${correo}. La cuenta no se creó. El servicio de correo todavía no puede escribir a estudiantes: avisa a quien administra el sistema.`;

// Un ErrorApi no se registra en manejarErrores: el detalle de Supabase va aquí,
// y nunca en la respuesta.
function errorDeInvitacion(error, correo) {
  const aviso = esCorreoNoEnviado(error)
    ? new ErrorApi(
        502,
        mensajeCorreoNoEnviado(correo),
        null,
        "correo_no_enviado",
      )
    : esDemasiadosCorreos(error)
      ? new ErrorApi(
          429,
          MENSAJE_DEMASIADOS_CORREOS,
          null,
          "demasiados_correos",
        )
      : null;
  if (aviso) {
    console.error(
      `Supabase Auth no envió la invitación (status ${error.status}, code ${error.code}): ${error.message}`,
    );
  }
  return aviso;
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
      const aviso = errorDeInvitacion(invitacion.error, correo);
      if (aviso) throw aviso;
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

  // Perfil del estudiante (CA-4.6.1): también bloqueado o dado de baja.
  router.get("/:id", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const fila = await leerEstudiante(supabase, req.params.id);
    const [academico, reservas, incidencias] = await Promise.all([
      supabase
        .from("perfiles_academicos")
        .select("carrera, nivel")
        .eq("perfil_id", fila.id)
        .maybeSingle()
        .then((r) => datosDe(r, "la carrera")),
      reservasDe(supabase, fila.id),
      leerIncidencias(supabase, fila.id),
    ]);
    const { creadoEn, ...cuenta } = aCuenta(fila, reloj());
    res.json({
      ...cuenta,
      semestreActualizadoEn: fila.semestre_actualizado_en ?? creadoEn,
      carrera: academico?.carrera ?? null,
      nivel: academico?.nivel ?? null,
      bloqueadoHasta: cuenta.bloqueadoHasta ?? null,
      reservas,
      incidencias,
      // Spec 36 (DD-33): se calcula con las mismas incidencias; no se guarda.
      score: calcularScore(
        incidencias.map((i) => ({ ...i, anulaId: i.anula?.id ?? null })),
      ),
    });
  });

  // Registrar una incidencia a mano (CA-4.7.1 a CA-4.7.3, CA-4.7.6). Una
  // cuenta dada de baja también la acepta: el historial se conserva.
  router.post("/:id/incidencias", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const fila = await leerEstudiante(supabase, req.params.id);

    const { datos, detalles } = validarIncidencia(
      req.body,
      hoyEnEcuador(reloj()),
    );
    if (Object.keys(detalles).length > 0) {
      throw new ErrorApi(400, MENSAJE_REVISA, detalles);
    }
    const ajenas = await revisarReferencias(supabase, fila.id, datos);
    if (Object.keys(ajenas).length > 0) {
      throw new ErrorApi(400, MENSAJE_REVISA, ajenas);
    }

    const { data, error } = await supabase
      .from("incidencias")
      .insert({
        perfil_id: fila.id,
        tipo: datos.tipo,
        fecha: datos.fecha,
        reserva_id: datos.reservaId,
        anula_id: datos.anulaId,
        nota: datos.nota,
        registrada_por: req.usuario.id,
      })
      .select("id")
      .single();
    // Dos admins anulando la misma a la vez: el índice único deja pasar uno.
    if (error?.code === "23505") {
      throw new ErrorApi(400, MENSAJE_REVISA, {
        anulaId: MENSAJES_INCIDENCIA.anula,
      });
    }
    if (error) {
      throw new Error(`No se pudo guardar la incidencia: ${error.message}`);
    }
    const lista = await leerIncidencias(supabase, fila.id);
    res.status(201).json(lista.find((i) => i.id === data.id));
  });

  // Corregir el semestre (CA-4.6.2, S23). El mismo número también renueva la
  // fecha: así el admin confirma que sigue al día.
  router.patch("/:id/semestre", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.params;
    await buscarEstudiante(supabase, id);

    const leido = leerSemestre(req.body?.semestre);
    if (leido.error) {
      throw new ErrorApi(400, leido.error, { semestre: leido.error });
    }
    const fila = await actualizarEstudiante(supabase, id, {
      semestre: leido.valor,
      semestre_actualizado_en: reloj().toISOString(),
    });
    res.json({
      semestre: fila.semestre,
      semestreActualizadoEn: fila.semestre_actualizado_en,
    });
  });

  // Bloquear hasta una fecha, inclusive (CA-1.4.1, CA-1.4.2). bloquear_cuenta
  // registra la incidencia «bloqueo» en la misma transacción (CA-4.7.4).
  router.post("/:id/bloqueo", async (req, res) => {
    const { supabase, reloj } = req.app.locals;
    const { id } = req.params;
    await buscarEstudiante(supabase, id);

    const ahora = reloj();
    const hasta = req.body?.hasta;
    const problema = validarBloqueo(hasta, ahora);
    if (problema) throw new ErrorApi(400, problema, { hasta: problema });

    const { data, error } = await supabase.rpc("bloquear_cuenta", {
      p_perfil_id: id,
      p_hasta: hasta,
      p_por: req.usuario.id,
    });
    if (error)
      throw new Error(`No se pudo bloquear la cuenta: ${error.message}`);
    // Dada de baja entre la lectura y el bloqueo.
    if (!data?.ok) throw new ErrorApi(409, MENSAJE_DE_BAJA);
    res.json(aCuenta(data.cuenta, ahora));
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
