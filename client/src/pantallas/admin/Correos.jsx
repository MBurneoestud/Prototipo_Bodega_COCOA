import { useCallback, useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import {
  descartarCorreo,
  pedirCorreos,
  reintentarCorreo,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { formatoRango } from "../../reserva/fechas.js";
import {
  nombrarCorreo,
  textoDescartar,
  textoIntentos,
  textoReintentoOk,
} from "../../reserva/correos.js";
import { alHacerClic } from "../../navegacion.js";
import {
  BarraPanel,
  Confirmacion,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";

// «Correos sin enviar» (Spec 27; CA-5.1.3, DD-24): los correos que agotaron
// los reintentos automáticos, del más antiguo al más nuevo. «Reintentar» lo
// envía otra vez; «Descartar» pregunta antes y lo saca sin enviarlo (Spec 43).
// En el celular, tarjetas; desde 1024 px, una tabla (como la bandeja).
export function Correos() {
  // undefined = cargando; null = no se pudo cargar; [] = lista.
  const [correos, setCorreos] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  // { id, accion } mientras se envía (DD-05).
  const [enviando, setEnviando] = useState(null);
  const [exito, setExito] = useState(null);
  const [error, setError] = useState(null);
  // Ids de los correos cuyo último reintento manual falló: el mensaje va en su fila.
  const [fallidos, setFallidos] = useState(() => new Set());
  // Spec 43: el correo cuyo «Descartar» pregunta.
  const [pregunta, setPregunta] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await pedirCorreos(await tokenActual());
      if (r.status === 200 && Array.isArray(r.cuerpo?.correos)) {
        setCorreos(r.cuerpo.correos);
        return;
      }
      setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
    } catch {
      setErrorCarga(texto("conexion.error"));
    }
    setCorreos(null);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const quitar = (id) =>
    setCorreos((lista) => lista.filter((c) => c.id !== id));
  const marcarFallido = (id, fallo) =>
    setFallidos((previos) => {
      const nuevos = new Set(previos);
      if (fallo) nuevos.add(id);
      else nuevos.delete(id);
      return nuevos;
    });

  async function reintentar(correo) {
    if (enviando) return;
    setPregunta(null);
    setEnviando({ id: correo.id, accion: "reintentar" });
    setExito(null);
    setError(null);
    marcarFallido(correo.id, false);
    let r;
    try {
      r = await reintentarCorreo(await tokenActual(), correo.id);
    } catch {
      r = null;
    }
    setEnviando(null);
    if (r?.status === 200) {
      quitar(correo.id);
      setExito(textoReintentoOk(correo));
    } else if (r?.status === 503) {
      marcarFallido(correo.id, true);
      const intentos = r.cuerpo?.intentos ?? correo.intentos + 1;
      setCorreos((lista) =>
        lista.map((c) =>
          c.id === correo.id
            ? { ...c, intentos, ultimoIntento: new Date().toISOString() }
            : c,
        ),
      );
    } else {
      setError(r?.cuerpo?.error ?? texto("conexion.error"));
      cargar();
    }
  }

  async function descartar(correo) {
    if (enviando) return;
    setEnviando({ id: correo.id, accion: "descartar" });
    setExito(null);
    setError(null);
    let r;
    try {
      r = await descartarCorreo(await tokenActual(), correo.id);
    } catch {
      r = null;
    }
    setEnviando(null);
    setPregunta(null);
    if (r?.status === 204 || r?.status === 404) {
      quitar(correo.id);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const filas = (correos ?? []).map((correo) => ({
    correo,
    ...nombrarCorreo(correo),
    rango: correo.reserva
      ? formatoRango(correo.reserva.inicio, correo.reserva.fin)
      : texto("correos.sinReserva"),
    intentos: textoIntentos(correo),
    fallo: fallidos.has(correo.id),
  }));
  const acciones = { enviando, reintentar, descartar, pregunta, setPregunta };

  return (
    <>
      <BarraPanel activa="solicitudes" />
      <main className="contenido contenido--ancho">
        <a
          className="enlace enlace-volver"
          href="/admin/solicitudes"
          onClick={alHacerClic}
        >
          {texto("correos.volver")}
        </a>
        <h1 className="titulo-pantalla">
          {Array.isArray(correos)
            ? textoCon("correos.titulo", { n: correos.length })
            : texto("correos.tituloSolo")}
        </h1>
        <p className="correos__ayuda">{texto("correos.ayuda")}</p>
        {exito && <MensajeExito>{exito}</MensajeExito>}
        {error && <MensajeError>{error}</MensajeError>}
        {correos === undefined ? (
          <MensajeCarga>{texto("correos.cargando")}</MensajeCarga>
        ) : correos === null ? (
          <MensajeError>{errorCarga}</MensajeError>
        ) : correos.length === 0 ? (
          <p className="correos__vacia">{texto("correos.vacia")}</p>
        ) : (
          <>
            <ul className="tarjetas-solicitud">
              {filas.map((f) => (
                <li className="tarjeta-solicitud" key={f.correo.id}>
                  <p className="tarjeta-solicitud__nombre">{f.que}</p>
                  <p>{textoCon("correos.etiquetaPara", { para: f.para })}</p>
                  <p>
                    {textoCon("correos.etiquetaReserva", { rango: f.rango })}
                  </p>
                  <p className="correos__intentos">{f.intentos}</p>
                  <Acciones fila={f} {...acciones} />
                </li>
              ))}
            </ul>
            <table className="tabla-solicitudes">
              <thead>
                <tr>
                  <th scope="col">{texto("correos.columnaCorreo")}</th>
                  <th scope="col">{texto("correos.columnaPara")}</th>
                  <th scope="col">{texto("correos.columnaReserva")}</th>
                  <th scope="col">{texto("correos.columnaIntentos")}</th>
                  <th scope="col" className="tabla-solicitudes__acciones">
                    {texto("correos.columnaAcciones")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.correo.id}>
                    <td>
                      <span className="tabla-solicitudes__nombre">{f.que}</span>
                    </td>
                    <td>{f.para}</td>
                    <td className="tabla-solicitudes__fechas">{f.rango}</td>
                    <td className="correos__intentos">{f.intentos}</td>
                    <td className="tabla-solicitudes__acciones">
                      <Acciones fila={f} {...acciones} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </main>
    </>
  );
}

// «Reintentar» (secundario) y «Descartar» (enlace). Mientras se envía, nada
// más se puede usar (DD-05). Si el reintento falla, el mensaje va encima.
// Spec 43: «Descartar» abre la pregunta, que reemplaza las dos acciones.
function Acciones({
  fila,
  enviando,
  reintentar,
  descartar,
  pregunta,
  setPregunta,
}) {
  const esta = enviando?.id === fila.correo.id;
  return (
    <>
      {fila.fallo && (
        <MensajeError>{texto("correos.sigueSinSalir")}</MensajeError>
      )}
      {pregunta === fila.correo.id ? (
        <Confirmacion
          pregunta={textoDescartar(fila.correo)}
          detalle={texto("confirmar.descartarDetalle")}
          si={texto("confirmar.descartarSi")}
          deshabilitado={Boolean(enviando)}
          alConfirmar={() => descartar(fila.correo)}
          alVolver={() => setPregunta(null)}
        />
      ) : (
        <div className="acciones-correo">
          <button
            className="boton boton--secundario"
            type="button"
            disabled={Boolean(enviando)}
            onClick={() => reintentar(fila.correo)}
          >
            {esta && enviando.accion === "reintentar"
              ? texto("correos.reintentando")
              : texto("correos.reintentar")}
          </button>
          <button
            className="boton-enlace enlace"
            type="button"
            data-origen={`descartar-${fila.correo.id}`}
            disabled={Boolean(enviando)}
            onClick={() => setPregunta(fila.correo.id)}
          >
            {texto("correos.descartar")}
          </button>
        </div>
      )}
    </>
  );
}
