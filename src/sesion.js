// Middlewares de sesión (HU-1.1, HU-1.4; RN-02, RN-05, RN-06; S54).
// La sesión la emite Supabase Auth; la API la comprueba en cada petición,
// así que un bloqueo corta el acceso aunque el token siga vigente.

const { ErrorApi } = require("./errores");
const {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
} = require("./dominio/cuentas");

// En el idioma de la petición (Spec 42).
const MENSAJES = {
  es: {
    sesion: "Tu sesión terminó. Vuelve a entrar.",
    dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
    admin: "No tienes acceso al panel de la bodega.",
    baja: "Tu cuenta ya no está activa. Si crees que es un error, habla con la bodega.",
  },
  en: {
    sesion: "Your session ended. Sign in again.",
    dominio: "Use your email ending in @estud.usfq.edu.ec.",
    admin: "You don’t have access to the equipment room panel.",
    baja: "Your account is no longer active. If you think this is a mistake, talk to the equipment room.",
  },
};

// Códigos de los 403 que cierran la sesión en el cliente (Spec 06, CA-1.4.5).
// El 403 de requerirAdmin no lleva código: la sesión sigue siendo válida.
const CODIGOS = {
  baja: "cuenta_de_baja",
  bloqueo: "cuenta_bloqueada",
  dominio: "dominio_no_permitido",
};

const BEARER = /^Bearer ([^\s]+)$/;

async function requerirSesion(req, _res, next) {
  const { supabase, reloj } = req.app.locals;
  const mensajes = MENSAJES[req.idioma] ?? MENSAJES.es;

  const coincide = BEARER.exec(req.get("authorization") ?? "");
  if (!coincide) throw new ErrorApi(401, mensajes.sesion);

  const { data, error } = await supabase.auth.getUser(coincide[1]);
  if (error) {
    // 4xx: Supabase no reconoce el token. Otro error (red, 5xx) no es culpa de la sesión.
    if (error.status >= 400 && error.status < 500) {
      throw new ErrorApi(401, mensajes.sesion);
    }
    throw new Error(`Supabase Auth no respondió: ${error.message}`);
  }
  const user = data?.user;
  if (!user?.id) throw new ErrorApi(401, mensajes.sesion);

  const correo = normalizarCorreo(user.email);
  const rol = rolPorCorreo(correo);
  if (!rol) {
    throw new ErrorApi(403, mensajes.dominio, undefined, CODIGOS.dominio);
  }

  const perfil = await supabase
    .from("perfiles")
    .select("bloqueado_hasta, aviso_privacidad_visto_en, dado_de_baja_en")
    .eq("id", user.id)
    .maybeSingle();
  if (perfil.error) {
    throw new Error(`No se pudo leer el perfil: ${perfil.error.message}`);
  }
  const fila = perfil.data;

  // La baja va antes que el bloqueo (Spec 06): es definitiva.
  if (fila && fila.dado_de_baja_en != null) {
    throw new ErrorApi(403, mensajes.baja, undefined, CODIGOS.baja);
  }
  if (fila && bloqueoVigente(fila.bloqueado_hasta, reloj())) {
    throw new ErrorApi(
      403,
      mensajeBloqueo(fila.bloqueado_hasta, req.idioma),
      undefined,
      CODIGOS.bloqueo,
    );
  }

  req.usuario = {
    id: user.id,
    correo,
    rol,
    avisoPrivacidadVisto: Boolean(fila?.aviso_privacidad_visto_en),
  };
  next();
}

// Va después de requerirSesion. Toda ruta bajo /api/admin lo usa (CA-1.1.8).
function requerirAdmin(req, _res, next) {
  if (req.usuario?.rol !== "admin")
    throw new ErrorApi(403, (MENSAJES[req.idioma] ?? MENSAJES.es).admin);
  next();
}

module.exports = { requerirSesion, requerirAdmin, MENSAJES };
