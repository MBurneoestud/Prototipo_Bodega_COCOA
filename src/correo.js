// Envío de correos de la API (Spec 11). El transporte (nodemailer en
// src/index.js, un doble en los tests) se inyecta para no depender de la red.
//   crearCorreo({ transporte, remitente }).enviar({ para, asunto, texto })
// `para` es una dirección o una lista de direcciones. Spec 37: `adjuntos`
// opcional, [{ nombre, contenido }], va a `attachments` de nodemailer.

function crearCorreo({ transporte, remitente }) {
  return {
    async enviar({ para, asunto, texto, adjuntos }) {
      await transporte.sendMail({
        from: remitente,
        to: Array.isArray(para) ? para.join(", ") : para,
        subject: asunto,
        text: texto,
        ...(adjuntos?.length
          ? {
              attachments: adjuntos.map((a) => ({
                filename: a.nombre,
                content: a.contenido,
              })),
            }
          : {}),
      });
    },
  };
}

// Variables del correo (las mismas del SMTP de Supabase Auth, S12).
const VARIABLES_CORREO = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USUARIO",
  "SMTP_CLAVE",
  "CORREO_REMITENTE",
  "CORREOS_ADMIN",
  "CORREO_SEGURIDAD",
];

// Lee la configuración del correo del entorno. Devuelve { faltantes, config };
// `config` es null si falta alguna variable (los correos quedan desactivados).
function leerConfigCorreo(env) {
  const faltantes = VARIABLES_CORREO.filter((n) => !env[n]?.trim());
  if (faltantes.length > 0) return { faltantes, config: null };
  const puerto = Number(env.SMTP_PORT);
  return {
    faltantes,
    config: {
      smtp: {
        host: env.SMTP_HOST.trim(),
        port: puerto,
        secure: puerto === 465,
        auth: { user: env.SMTP_USUARIO.trim(), pass: env.SMTP_CLAVE },
        connectionTimeout: 10_000,
      },
      remitente: env.CORREO_REMITENTE.trim(),
      correosAdmin: env.CORREOS_ADMIN.split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      correoSeguridad: env.CORREO_SEGURIDAD.trim(),
    },
  };
}

module.exports = { crearCorreo, leerConfigCorreo, VARIABLES_CORREO };
