import { useCallback, useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { cancelarReserva, pedirMisReservas } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { formatoRango } from "../reserva/fechas.js";
import { etiquetaItem } from "../reserva/bandeja.js";
import {
  claseEstado,
  mensajeCancelada,
  reemplazarReserva,
  separarAnteriores,
  textoEstado,
  textoLimite,
  yaNoCancelable,
} from "../reserva/misReservas.js";
import {
  BarraSuperior,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

// «Mis reservas» (Spec 12; HU-3.5, HU-3.6; wireframes de
// docs/specs/12-mis-reservas/wireframes/). Arriba las que no han terminado y,
// bajo «Reservas anteriores», las que ya terminaron (la API las ordena).
// Sin cuenta regresiva ni motivo de rechazo (CA-3.5.3, RN-21).
// Se cancela hasta 1 h antes del inicio (RN-22); después, S10.
export function MisReservas() {
  // undefined = cargando; null = no se pudo cargar; arreglo = reservas.
  const [reservas, setReservas] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  // Id de la reserva que pide confirmación, y la que se está cancelando (DD-05).
  const [confirmando, setConfirmando] = useState(null);
  const [cancelando, setCancelando] = useState(null);
  const [exito, setExito] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await pedirMisReservas(await tokenActual());
      if (r.status === 200 && Array.isArray(r.cuerpo?.reservas)) {
        setReservas(r.cuerpo.reservas);
        return;
      }
      setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
    } catch {
      setErrorCarga(texto("conexion.error"));
    }
    setReservas(null);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cancelar(reserva) {
    if (cancelando) return;
    setCancelando(reserva.id);
    setExito(null);
    setError(null);
    let r;
    try {
      r = await cancelarReserva(await tokenActual(), reserva.id);
    } catch {
      r = null;
    }
    setCancelando(null);
    setConfirmando(null);
    if (r?.status === 200 && r.cuerpo?.reserva) {
      setReservas((lista) =>
        lista ? reemplazarReserva(lista, r.cuerpo.reserva) : lista,
      );
      setExito(mensajeCancelada(reserva));
      return;
    }
    // 409 (pasó el límite o ya no se cancela), 404 o sin conexión: el mensaje
    // de la API y la lista recargada, para ver el estado real.
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
    cargar();
  }

  const ahora = new Date();
  const acciones = {
    ahora,
    confirmando,
    cancelando,
    pedirConfirmacion: (id) => {
      setExito(null);
      setError(null);
      setConfirmando(id);
    },
    volver: () => setConfirmando(null),
    cancelar,
  };

  return (
    <>
      <BarraSuperior misReservas activa salir />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("misReservas.titulo")}</h1>
        {exito && <MensajeExito>{exito}</MensajeExito>}
        {error && <MensajeError>{error}</MensajeError>}
        {reservas === undefined ? (
          <MensajeCarga>{texto("misReservas.cargando")}</MensajeCarga>
        ) : reservas === null ? (
          <MensajeError>{errorCarga}</MensajeError>
        ) : reservas.length === 0 ? (
          <div className="lista-vacia-accion">
            <p className="lista-vacia">{texto("misReservas.vacia")}</p>
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => navegar("/fechas")}
            >
              {texto("misReservas.hacerReserva")}
            </button>
          </div>
        ) : (
          <Lista reservas={reservas} {...acciones} />
        )}
      </main>
    </>
  );
}

function Lista({ reservas, ahora, ...acciones }) {
  const { actuales, anteriores } = separarAnteriores(reservas, ahora);
  return (
    <>
      {actuales.length > 0 && (
        <ul className="tarjetas-reserva">
          {actuales.map((reserva) => (
            <TarjetaReserva
              key={reserva.id}
              reserva={reserva}
              ahora={ahora}
              {...acciones}
            />
          ))}
        </ul>
      )}
      {anteriores.length > 0 && (
        <>
          <h2 className="titulo-seccion">{texto("misReservas.anteriores")}</h2>
          <ul className="tarjetas-reserva">
            {anteriores.map((reserva) => (
              <TarjetaReserva
                key={reserva.id}
                reserva={reserva}
                ahora={ahora}
                {...acciones}
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

// Rango, etiqueta de estado, ítems, nota y, si aplica, la cancelación.
function TarjetaReserva({ reserva, ...acciones }) {
  return (
    <li className="tarjeta-reserva">
      <p className="tarjeta-reserva__rango">
        {formatoRango(reserva.inicio, reserva.fin)}
      </p>
      <p className="tarjeta-reserva__estado">
        <span className={claseEstado(reserva.estado)}>
          {textoEstado(reserva.estado)}
        </span>
      </p>
      <ul className="tarjeta-reserva__items">
        {reserva.items.map((item, i) => (
          <li key={i}>{etiquetaItem(item.etiqueta)}</li>
        ))}
      </ul>
      {reserva.nota && (
        <p className="tarjeta-reserva__nota">
          {textoCon("misReservas.nota", { nota: reserva.nota })}
        </p>
      )}
      <Cancelacion reserva={reserva} {...acciones} />
    </li>
  );
}

function Cancelacion({
  reserva,
  ahora,
  confirmando,
  cancelando,
  pedirConfirmacion,
  volver,
  cancelar,
}) {
  // S10: pasó el límite. Las reservas en otros estados no tienen botón.
  if (yaNoCancelable(reserva)) {
    return (
      <button
        type="button"
        className="boton boton--secundario tarjeta-reserva__boton"
        disabled
      >
        {texto("misReservas.yaNoDisponible")}
      </button>
    );
  }
  if (!reserva.cancelable) return null;

  const esta = cancelando === reserva.id;
  return (
    <>
      <p className="tarjeta-reserva__limite">{textoLimite(reserva, ahora)}</p>
      {confirmando === reserva.id ? (
        <div className="confirmar-cancelacion">
          <p className="confirmar-cancelacion__pregunta">
            {texto("misReservas.confirmar")}
          </p>
          <button
            type="button"
            className="boton boton--primario"
            disabled={Boolean(cancelando)}
            onClick={() => cancelar(reserva)}
          >
            {esta ? texto("misReservas.cancelando") : texto("misReservas.si")}
          </button>
          <button
            type="button"
            className="boton-enlace enlace confirmar-cancelacion__no"
            disabled={Boolean(cancelando)}
            onClick={volver}
          >
            {texto("misReservas.no")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="boton boton--secundario tarjeta-reserva__boton"
          disabled={Boolean(cancelando)}
          onClick={() => pedirConfirmacion(reserva.id)}
        >
          {texto("misReservas.cancelar")}
        </button>
      )}
    </>
  );
}
