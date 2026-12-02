// Lógica de la pantalla «Mis reservas» (Spec 12), sin React ni DOM.
// Una reserva es la de GET /api/reservas: { id, estado, inicio, fin, nota,
// items, cancelable, cancelarHasta }. Fechas en hora de Ecuador (S36).
import { texto, textoCon } from "../textos/index.js";
import { etiquetaDia, partesIso } from "./fechas.js";
import { fechaLargaDia } from "../formato.js";

// Textos exactos de DESIGN.md («Estados de una reserva»).
export const textoEstado = (estado) => texto(`misReservas.estado.${estado}`);

// «no retirada» → «estado-reserva--no-retirada».
export const claseEstado = (estado) =>
  `estado-reserva estado-reserva--${estado.replace(/\s+/g, "-")}`;

// CA-3.6.4: si el límite cae hoy, solo la hora; si no, también el día.
export function textoLimite(reserva, ahora) {
  const limite = partesIso(reserva.cancelarHasta);
  const hoy = partesIso(new Date(ahora).toISOString());
  if (!limite || !hoy) return "";
  return limite.fecha === hoy.fecha
    ? textoCon("misReservas.limiteHoy", { hora: limite.hora })
    : textoCon("misReservas.limiteOtroDia", {
        dia: etiquetaDia(limite.fecha),
        hora: limite.hora,
      });
}

// CA-3.6.3 (S10): pendiente o aprobada que ya pasó su límite.
export const yaNoCancelable = (reserva) =>
  !reserva.cancelable &&
  (reserva.estado === "pendiente" || reserva.estado === "aprobada");

// «Cancelaste tu reserva del jueves 3 de diciembre.» (DD-06)
export function mensajeCancelada(reserva) {
  const inicio = partesIso(reserva.inicio);
  return textoCon("misReservas.cancelada", {
    fecha: inicio ? fechaLargaDia(inicio.fecha) : "",
  });
}

// La API ya las ordena; aquí solo se separan las que ya terminaron
// («Reservas anteriores»).
export function separarAnteriores(reservas, ahora) {
  const t = new Date(ahora).getTime();
  return {
    actuales: reservas.filter((r) => Date.parse(r.fin) >= t),
    anteriores: reservas.filter((r) => Date.parse(r.fin) < t),
  };
}

// Con 200, la reserva cancelada queda en su lugar con su nuevo estado.
export const reemplazarReserva = (reservas, nueva) =>
  reservas.map((r) => (r.id === nueva.id ? nueva : r));
