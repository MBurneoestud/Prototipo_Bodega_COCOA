// Middlewares de sesión (HU-1.1; RN-02, RN-05, RN-06; S54).
// La sesión la emite Supabase Auth; la API la comprueba en cada petición,
// así que un bloqueo corta el acceso aunque el token siga vigente.

const { ErrorApi } = require("./errores");
const {
  normalizarCorreo,
  rolPorCorreo,
  bloqueoVigente,
  mensajeBloqueo,
} = require("./dominio/cuentas");

const MENSAJES = {
  sesion: "Tu sesión terminó. Vuelve a entrar.",
  dominio: "Usa tu correo que termina en @estud.usfq.edu.ec.",
  admin: "No tienes acceso al panel de la bodega.",
};

const BEARER = /^Bearer ([^\s]+)$/;

async function requerirSesion(req, _res, next) {
  const { supabase, reloj } = req.app.locals;

  const coincide = BEARER.exec(req.get("authorization") ?? "");
  if (!coincide) throw new ErrorApi(401, MENSAJES.sesion);

  const { data, error } = await supabase.auth.getUser(coincide[1]);
  if (error) {
    // 4xx: Supabase no reconoce el token. Otro error (red, 5xx) no es culpa de la sesión.
    if (error.status >= 400 && error.status < 500) {
      throw new ErrorApi(401, MENSAJES.sesion);
    }
    throw new Error(`Supabase Auth no respondió: ${error.message}`);
  }
  const user = data?.user;
  if (!user?.id) throw new ErrorApi(401, MENSAJES.sesion);

  const correo = normalizarCorreo(user.email);
  const rol = rolPorCorreo(correo);
  if (!rol) throw new ErrorApi(403, MENSAJES.dominio);

  const perfil = await supabase
    .from("perfiles")
    .select("bloqueado_hasta, aviso_privacidad_visto_en")
    .eq("id", user.id)
    .maybeSingle();
  if (perfil.error) {
    throw new Error(`No se pudo leer el perfil: ${perfil.error.message}`);
  }
  const fila = perfil.data;

  if (fila && bloqueoVigente(fila.bloqueado_hasta, reloj())) {
    throw new ErrorApi(403, mensajeBloqueo(fila.bloqueado_hasta));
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
  if (req.usuario?.rol !== "admin") throw new ErrorApi(403, MENSAJES.admin);
  next();
}

module.exports = { requerirSesion, requerirAdmin };
