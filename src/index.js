require("dotenv").config({ quiet: true });
const { createClient } = require("@supabase/supabase-js");
const nodemailer = require("nodemailer");
const { crearApp } = require("./app");
const { crearCorreo, leerConfigCorreo } = require("./correo");
const { lanzarReintentos } = require("./correos/reintentar");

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
// URL del frontend, para los enlaces de las invitaciones (Spec 04).
const urlCliente = process.env.URL_CLIENTE || "http://localhost:5173";

// Correo de los avisos (Spec 11). Sin todas sus variables, la API arranca igual
// sin correos; solo se nombran las variables, nunca sus valores.
const { faltantes: faltantesCorreo, config: configCorreo } = leerConfigCorreo(
  process.env,
);
let correo = null;
if (configCorreo) {
  correo = crearCorreo({
    transporte: nodemailer.createTransport(configCorreo.smtp),
    remitente: configCorreo.remitente,
  });
} else {
  console.warn(
    `Los correos están desactivados: falta configurar ${faltantesCorreo.join(", ")} (ver .env.example).`,
  );
}

const app = crearApp({
  supabase,
  urlCliente,
  correo,
  correosAdmin: configCorreo?.correosAdmin ?? [],
  correoSeguridad: configCorreo?.correoSeguridad ?? null,
  // Spec 38: la clave con la que pg_cron llama a /api/tareas/avisos.
  claveTareas: process.env.CLAVE_TAREAS,
});
app.listen(puerto, () => {
  console.log(`API de la bodega COCOA escuchando en el puerto ${puerto}`);
  // Spec 27 (DD-24): al despertar, los correos que quedaron pendientes.
  lanzarReintentos(app.locals);
});
