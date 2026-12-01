const express = require("express");
const { manejarErrores, rutaNoEncontrada } = require("./errores");

// Crea la app Express sin llamar a `listen`.
// `supabase` se inyecta para poder probar las rutas con un doble, sin red.
// `rutasExtra` (opcional) es un router que se monta bajo /api; lo usan los tests.
function crearApp({ supabase, rutasExtra } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.locals.supabase = supabase;

  app.use(express.json());

  const api = express.Router();
  api.get("/salud", (_req, res) => {
    res.json({ estado: "ok" });
  });
  if (rutasExtra) api.use(rutasExtra);
  api.use(rutaNoEncontrada);

  app.use("/api", api);
  app.use(manejarErrores);

  return app;
}

module.exports = { crearApp };
