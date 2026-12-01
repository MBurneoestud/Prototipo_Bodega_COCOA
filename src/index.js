require("dotenv").config({ quiet: true });
const { createClient } = require("@supabase/supabase-js");
const { crearApp } = require("./app");

const OBLIGATORIAS = ["SUPABASE_URL", "SUPABASE_SECRET_KEY"];

const faltantes = OBLIGATORIAS.filter((nombre) => !process.env[nombre]);
if (faltantes.length > 0) {
  // Solo se nombran las variables, nunca sus valores.
  console.error(
    `Falta configurar ${faltantes.join(" y ")} en el entorno (ver .env.example).`,
  );
  process.exit(1);
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const puerto = Number(process.env.PORT) || 3000;

crearApp({ supabase }).listen(puerto, () => {
  console.log(`API de la bodega COCOA escuchando en el puerto ${puerto}`);
});
