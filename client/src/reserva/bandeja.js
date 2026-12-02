// Lógica de la pantalla «Solicitudes» del panel (Spec 10), sin React ni DOM.
// Una solicitud es una reserva de GET /api/admin/reservas?estado=pendiente.
import { texto, textoCon } from "../textos/index.js";

// «Bruno Andrade» → «Bruno».
function primerNombre(nombre) {
  if (typeof nombre !== "string") return null;
  const [primero] = nombre.trim().split(/\s+/);
  return primero || null;
}

const nombreDe = (reserva) =>
  primerNombre(reserva.estudiante?.nombre) ??
  texto("solicitudes.estudianteSinNombre");

// «Aprobar la de Bruno» (DESIGN.md, «Pantallas del producto · Admin»).
export function textoAprobar(reserva) {
  const nombre = primerNombre(reserva.estudiante?.nombre);
  return nombre
    ? textoCon("solicitudes.aprobar", { nombre })
    : texto("solicitudes.aprobarSinNombre");
}

// «Oculus quest #2 choca con la reserva de Ana» (S35).
export function textoChoque(conflicto) {
  return conflicto.estudiante
    ? textoCon("solicitudes.choque", {
        etiqueta: conflicto.etiqueta,
        nombre: conflicto.estudiante,
      })
    : textoCon("solicitudes.choqueSinReserva", {
        etiqueta: conflicto.etiqueta,
      });
}

export function textoSemestre(reserva) {
  const semestre = reserva.estudiante?.semestre;
  return semestre == null
    ? ""
    : textoCon("solicitudes.semestre", { n: semestre });
}

// RN-18, S35: con un choque no se ofrece «Aprobar».
export const sePuedeAprobar = (reserva) =>
  !reserva.conflictos || reserva.conflictos.length === 0;

// «Aprobaste la reserva de Bruno.» / «Rechazaste la solicitud de Bruno.»
export function mensajeExito(accion, reserva) {
  const clave =
    accion === "aprobar" ? "solicitudes.aprobada" : "solicitudes.rechazada";
  return textoCon(clave, { nombre: nombreDe(reserva) });
}

// Con 200, la solicitud sale de la lista y el contador baja.
export function quitarSolicitud(datos, id) {
  const reservas = datos.reservas.filter((r) => r.id !== id);
  if (reservas.length === datos.reservas.length) return datos;
  return {
    ...datos,
    contadores: {
      ...datos.contadores,
      pendientes: Math.max(0, datos.contadores.pendientes - 1),
    },
    reservas,
  };
}
