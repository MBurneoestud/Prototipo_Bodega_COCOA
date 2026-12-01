const express = require("express");
const { manejarErrores, rutaNoEncontrada } = require("./errores");
const { rutasSesion } = require("./routes/sesion");

// Crea la app Express sin llamar a `listen`.
// `supabase` se inyecta para poder probar las rutas con un doble, sin red.
// `reloj` (opcional) da la hora actual; los tests lo fijan para no depender del día.
// `rutasExtra` (opcional) es un router que se monta bajo /api; lo usan los tests.
function crearApp({ supabase, reloj = () => new Date(), rutasExtra } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.locals.supabase = supabase;
  app.locals.reloj = reloj;

  app.use(express.json());

  const api = express.Router();
  api.get("/salud", (_req, res) => {
    res.json({ estado: "ok" });
  });
  api.use("/sesion", rutasSesion());
  if (rutasExtra) api.use(rutasExtra);
  api.use(rutaNoEncontrada);

  app.use("/api", api);
  app.use(manejarErrores);

  return app;
}

module.exports = { crearApp };
