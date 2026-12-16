const express = require("express");
const { manejarErrores, rutaNoEncontrada, ponerIdioma } = require("./errores");
const { rutasSesion } = require("./routes/sesion");
const { rutasCuentas } = require("./routes/cuentas");
const { rutasCatalogo } = require("./routes/catalogo");
const { rutasReservas } = require("./routes/reservas");
const { rutasAdminReservas } = require("./routes/adminReservas");
const { rutasAdminCatalogo } = require("./routes/adminCatalogo");
const { rutasAdminHorario } = require("./routes/adminHorario");
const { rutasAdminCorreos } = require("./routes/adminCorreos");
const { rutasAdminImportacion } = require("./routes/adminImportacion");
const { rutasAdminReporte } = require("./routes/adminReporte");
const { rutasTareas } = require("./routes/tareas");
const { lanzarReintentos } = require("./correos/reintentar");

const URL_CLIENTE_POR_DEFECTO = "http://localhost:5173";

// Crea la app Express sin llamar a `listen`.
// `supabase` se inyecta para poder probar las rutas con un doble, sin red.
// `reloj` (opcional) da la hora actual; los tests lo fijan para no depender del día.
// `urlCliente` es la URL del frontend, para los enlaces de los correos (Spec 04).
// `rutasExtra` (opcional) es un router que se monta bajo /api; lo usan los tests.
// `correo` (opcional, Spec 11) expone `enviar`; sin él no se envían correos.
// `correosAdmin` (lista) y `correoSeguridad` son los destinatarios de los avisos.
// `claveTareas` (Spec 38) es CLAVE_TAREAS: sin ella, /api/tareas responde 401.
function crearApp({
  supabase,
  reloj = () => new Date(),
  urlCliente = URL_CLIENTE_POR_DEFECTO,
  correo = null,
  correosAdmin = [],
  correoSeguridad = null,
  claveTareas,
  rutasExtra,
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.locals.supabase = supabase;
  app.locals.reloj = reloj;
  app.locals.urlCliente = urlCliente.replace(/\/+$/, "");
  app.locals.correo = correo;
  app.locals.correosAdmin = correosAdmin;
  app.locals.correoSeguridad = correoSeguridad;
  app.locals.correosEnCurso = new Set();
  app.locals.claveTareas = claveTareas;

  // Spec 42: antes del JSON, para que su error también salga en el idioma.
  app.use(ponerIdioma);
  app.use(express.json());

  const api = express.Router();
  // Spec 27: después de responder, los correos pendientes (como mucho 1 vez/min).
  api.use((req, res, next) => {
    res.on("finish", () => lanzarReintentos(req.app.locals));
    next();
  });
  api.get("/salud", (_req, res) => {
    res.json({ estado: "ok" });
  });
  api.use("/sesion", rutasSesion());
  api.use("/admin/cuentas", rutasCuentas());
  api.use("/admin/reservas", rutasAdminReservas());
  api.use("/admin/correos", rutasAdminCorreos());
  api.use("/admin/importacion", rutasAdminImportacion());
  api.use("/admin/reporte", rutasAdminReporte());
  api.use("/admin", rutasAdminHorario());
  api.use("/admin", rutasAdminCatalogo());
  api.use(rutasCatalogo());
  api.use("/reservas", rutasReservas());
  api.use("/tareas", rutasTareas());
  if (rutasExtra) api.use(rutasExtra);
  api.use(rutaNoEncontrada);

  app.use("/api", api);
  app.use(manejarErrores);

  return app;
}

module.exports = { crearApp };
