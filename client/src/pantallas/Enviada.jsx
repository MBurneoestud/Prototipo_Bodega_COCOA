import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { formatoRango } from "../reserva/fechas.js";
import { etiquetaItem } from "../reserva/bandeja.js";
import { tomarEnviada } from "../reserva/memoria.js";
import { BarraSuperior, MensajeCarga } from "./Comunes.jsx";

// Solicitud enviada (Spec 09; HU-3.4; wireframe enviada-movil.svg).
// Nunca dice «confirmada» (CA-3.4.5): la reserva queda pendiente de aprobación.

function IconoReloj({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <circle
        cx="10"
        cy="10"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M10 5v5l3 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const total = (items) => {
  const piezas = items.reduce((n, i) => n + i.cantidad, 0);
  return piezas === 1
    ? texto("revisar.totalUno")
    : textoCon("revisar.total", { n: piezas });
};

export function Enviada() {
  const [reserva] = useState(tomarEnviada);

  useEffect(() => {
    if (!reserva) navegar("/fechas", { reemplazar: true });
  }, [reserva]);

  if (!reserva) {
    return (
      <>
        <BarraSuperior misReservas salir />
        <main className="contenido">
          <MensajeCarga>{texto("sesion.cargando")}</MensajeCarga>
        </main>
      </>
    );
  }

  return (
    <>
      <BarraSuperior misReservas salir />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("enviada.titulo")}</h1>
        <p className="mensaje-pendiente" role="status">
          <IconoReloj className="mensaje-pendiente__icono" />
          <span>{texto("enviada.mensaje")}</span>
        </p>
        <p>
          <span className="estado-reserva estado-reserva--pendiente">
            {texto("enviada.estado")}
          </span>
        </p>

        <dl className="resumen-reserva">
          <dt>{texto("enviada.fechas")}</dt>
          <dd>{formatoRango(reserva.inicio, reserva.fin)}</dd>
          <dt>
            {textoCon("revisar.tuReserva", { total: total(reserva.items) })}
          </dt>
          <dd>
            <ul className="resumen-reserva__items">
              {reserva.items.map((item, i) => (
                <li key={`${item.tipo}-${i}`}>{etiquetaItem(item.etiqueta)}</li>
              ))}
            </ul>
          </dd>
          {reserva.nota && (
            <>
              <dt>{texto("enviada.nota")}</dt>
              <dd className="resumen-reserva__nota">{reserva.nota}</dd>
            </>
          )}
        </dl>

        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => navegar("/fechas")}
        >
          {texto("enviada.otra")}
        </button>
        {/* Spec 12: enlace a «Mis reservas», centrado, debajo de la acción. */}
        <p className="enlace-pie">
          <a className="enlace" href="/mis-reservas" onClick={alHacerClic}>
            {texto("enviada.verMias")}
          </a>
        </p>
      </main>
    </>
  );
}
