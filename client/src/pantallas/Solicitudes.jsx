import { useCallback, useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import {
  aprobarReserva,
  pedirSolicitudes,
  rechazarReserva,
} from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { formatoRango } from "../reserva/fechas.js";
import {
  mensajeExito,
  quitarSolicitud,
  sePuedeAprobar,
  textoAprobar,
  textoChoque,
  textoSemestre,
} from "../reserva/bandeja.js";
import {
  BarraPanel,
  IconoError,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

// Bandeja del admin (Spec 10; HU-4.1, HU-4.3): solicitudes pendientes por
// inicio, con sus choques marcados (S35) y las vencidas resaltadas (S18).
// Se aprueba o se rechaza la reserva completa (RN-20), sin motivo (RN-21).
// En el celular, tarjetas; en escritorio, la tabla de DESIGN.md.
export function Solicitudes() {
  // undefined = cargando; null = no se pudo cargar; objeto = respuesta de la API.
  const [datos, setDatos] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  // { id, accion } mientras se aprueba o se rechaza (DD-05).
  const [enviando, setEnviando] = useState(null);
  const [exito, setExito] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await pedirSolicitudes(await tokenActual());
      if (r.status === 200 && Array.isArray(r.cuerpo?.reservas)) {
        setDatos(r.cuerpo);
        return;
      }
      setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
    } catch {
      setErrorCarga(texto("conexion.error"));
    }
    setDatos(null);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function actualizar() {
    setDatos(undefined);
    setExito(null);
    setError(null);
    cargar();
  }

  async function actuar(reserva, accion) {
    if (enviando) return;
    setEnviando({ id: reserva.id, accion });
    setExito(null);
    setError(null);
    let r;
    try {
      const token = await tokenActual();
      r =
        accion === "aprobar"
          ? await aprobarReserva(token, reserva.id)
          : await rechazarReserva(token, reserva.id);
    } catch {
      r = null;
    }
    setEnviando(null);
    if (r?.status === 200) {
      setDatos((d) => (d ? quitarSolicitud(d, reserva.id) : d));
      setExito(mensajeExito(accion, reserva));
      return;
    }
    // 409 (choque o ya no pendiente), 404 o sin conexión: el mensaje de la API
    // y la bandeja recargada, para ver el estado real.
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
    cargar();
  }

  const acciones = { enviando, actuar };

  return (
    <>
      <BarraPanel activa="solicitudes" />
      <main className="contenido">
        <h1 className="titulo-pantalla">{texto("solicitudes.titulo")}</h1>
        {exito && <MensajeExito>{exito}</MensajeExito>}
        {error && <MensajeError>{error}</MensajeError>}
        {datos === undefined ? (
          <MensajeCarga>{texto("solicitudes.cargando")}</MensajeCarga>
        ) : datos === null ? (
          <MensajeError>{errorCarga}</MensajeError>
        ) : (
          <>
            <p className="contador-panel">
              {textoCon("solicitudes.pendientes", {
                n: datos.contadores.pendientes,
              })}
            </p>
            {datos.reservas.length === 0 ? (
              <div className="bandeja-vacia">
                <p className="bandeja-vacia__texto">
                  {texto("solicitudes.vacia")}
                </p>
                <button
                  className="boton boton--secundario bandeja-vacia__boton"
                  type="button"
                  onClick={actualizar}
                >
                  {texto("solicitudes.actualizar")}
                </button>
              </div>
            ) : (
              <>
                {/* Celular: tarjetas. */}
                <ul className="tarjetas-solicitud">
                  {datos.reservas.map((reserva) => (
                    <TarjetaSolicitud
                      key={reserva.id}
                      reserva={reserva}
                      {...acciones}
                    />
                  ))}
                </ul>
                {/* Escritorio: tabla a todo el ancho. */}
                <TablaSolicitudes reservas={datos.reservas} {...acciones} />
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

function EtiquetaPendiente() {
  return (
    <span className="estado-reserva estado-reserva--pendiente">
      {texto("solicitudes.estado")}
    </span>
  );
}

function Vencida() {
  return (
    <p className="aviso-solicitud aviso-solicitud--vencida">
      <IconoError className="aviso-solicitud__icono" />
      <span>{texto("solicitudes.vencida")}</span>
    </p>
  );
}

// Una línea por ítem con su etiqueta y, debajo, la nota si la hay.
function ItemsYNota({ reserva }) {
  return (
    <>
      <ul className="items-solicitud">
        {reserva.items.map((item, i) => (
          <li key={i}>{item.etiqueta}</li>
        ))}
      </ul>
      {reserva.nota && (
        <p className="nota-solicitud">
          {textoCon("solicitudes.nota", { nota: reserva.nota })}
        </p>
      )}
    </>
  );
}

// S35: cada choque con icono y texto, nunca solo color.
function Choques({ reserva }) {
  if (sePuedeAprobar(reserva)) return null;
  return (
    <ul className="choques-solicitud">
      {reserva.conflictos.map((conflicto, i) => (
        <li className="aviso-solicitud aviso-solicitud--choque" key={i}>
          <IconoError className="aviso-solicitud__icono" />
          <span>{textoChoque(conflicto)}</span>
        </li>
      ))}
    </ul>
  );
}

// Primario «Aprobar la de Bruno» y enlace «Rechazar». Con choque, solo
// «Rechazar» (RN-18). Mientras se envía, todo queda deshabilitado (DD-05).
function Acciones({ reserva, enviando, actuar }) {
  const esta = enviando?.id === reserva.id;
  return (
    <div className="acciones-solicitud">
      {sePuedeAprobar(reserva) && (
        <button
          className="boton boton--primario acciones-solicitud__aprobar"
          type="button"
          disabled={Boolean(enviando)}
          onClick={() => actuar(reserva, "aprobar")}
        >
          {esta && enviando.accion === "aprobar"
            ? texto("solicitudes.aprobando")
            : textoAprobar(reserva)}
        </button>
      )}
      <button
        className="boton-enlace enlace acciones-solicitud__rechazar"
        type="button"
        disabled={Boolean(enviando)}
        onClick={() => actuar(reserva, "rechazar")}
      >
        {esta && enviando.accion === "rechazar"
          ? texto("solicitudes.rechazando")
          : texto("solicitudes.rechazar")}
      </button>
    </div>
  );
}

function TarjetaSolicitud({ reserva, ...acciones }) {
  return (
    <li
      className={
        reserva.vencida
          ? "tarjeta-solicitud tarjeta-solicitud--vencida"
          : "tarjeta-solicitud"
      }
    >
      <p className="tarjeta-solicitud__fila">
        <span className="tarjeta-solicitud__nombre">
          {reserva.estudiante.nombre}
        </span>
        <span className="tarjeta-solicitud__semestre">
          {textoSemestre(reserva)}
        </span>
      </p>
      <p className="tarjeta-solicitud__estado">
        <EtiquetaPendiente />
      </p>
      {reserva.vencida && <Vencida />}
      <ul className="items-solicitud">
        {reserva.items.map((item, i) => (
          <li key={i}>{item.etiqueta}</li>
        ))}
      </ul>
      <p className="rango-solicitud">
        {formatoRango(reserva.inicio, reserva.fin)}
      </p>
      {reserva.nota && (
        <p className="nota-solicitud">
          {textoCon("solicitudes.nota", { nota: reserva.nota })}
        </p>
      )}
      <Choques reserva={reserva} />
      <Acciones reserva={reserva} {...acciones} />
    </li>
  );
}

function TablaSolicitudes({ reservas, ...acciones }) {
  return (
    <table className="tabla-solicitudes">
      <thead>
        <tr>
          <th scope="col">{texto("solicitudes.columnaEstudiante")}</th>
          <th scope="col">{texto("solicitudes.columnaItems")}</th>
          <th scope="col">{texto("solicitudes.columnaFechas")}</th>
          <th scope="col">{texto("solicitudes.columnaEstado")}</th>
          <th scope="col" className="tabla-solicitudes__acciones">
            {texto("solicitudes.columnaAcciones")}
          </th>
        </tr>
      </thead>
      <tbody>
        {reservas.map((reserva) => (
          <tr
            key={reserva.id}
            className={reserva.vencida ? "fila-vencida" : undefined}
          >
            <td>
              <span className="tabla-solicitudes__nombre">
                {reserva.estudiante.nombre}
              </span>
              <span className="tabla-solicitudes__semestre">
                {textoSemestre(reserva)}
              </span>
            </td>
            <td>
              <ItemsYNota reserva={reserva} />
              <Choques reserva={reserva} />
            </td>
            <td className="tabla-solicitudes__fechas">
              {formatoRango(reserva.inicio, reserva.fin)}
            </td>
            <td>
              <EtiquetaPendiente />
              {reserva.vencida && <Vencida />}
            </td>
            <td className="tabla-solicitudes__acciones">
              <Acciones reserva={reserva} {...acciones} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
