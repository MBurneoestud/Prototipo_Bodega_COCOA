// Cola de correos que fallaron (Spec 27; CA-5.1.3, S30, DD-24). Funciones
// puras: cuándo toca el siguiente intento y cómo se nombra el correo en el panel.

// Minutos hasta el siguiente intento, después del intento n (1, 2, 3).
// Después del cuarto, ninguno: el correo pasa al panel.
const ESPERAS_MIN = [1, 5, 30];

function siguienteIntento(intentos, ahora) {
  const espera = ESPERAS_MIN[intentos - 1];
  if (espera === undefined) return null;
  return new Date(new Date(ahora).getTime() + espera * 60_000);
}

// «Nueva solicitud de Bruno Andrade» · «los admins». Sin nombre, «un estudiante».
function nombrarCorreo({ tipo, destino, estudianteNombre }) {
  const nombre = estudianteNombre?.trim() || null;
  const quien = nombre ?? "un estudiante";
  const que =
    tipo === "nueva solicitud"
      ? `Nueva solicitud de ${quien}`
      : tipo === "rechazo"
        ? `Rechazo para ${quien}`
        : tipo === "recordatorio" // Spec 38
          ? `Recordatorio para ${quien}`
          : tipo === "retraso"
            ? `Aviso de retraso para ${quien}`
            : tipo === "modificación" // Spec 37
              ? destino === "estudiante"
                ? `Cambio de reserva para ${quien}`
                : `Reserva modificada de ${quien}`
              : tipo === "cancelación"
                ? `Reserva cancelada de ${quien}`
                : destino === "estudiante"
                  ? `Aprobación para ${quien}`
                  : `Reserva aprobada de ${quien}`;
  const para =
    destino === "admins"
      ? "los admins"
      : destino === "seguridad"
        ? "seguridad"
        : nombre
          ? `${nombre} (estudiante)`
          : "un estudiante";
  return { que, para };
}

module.exports = { siguienteIntento, nombrarCorreo };
