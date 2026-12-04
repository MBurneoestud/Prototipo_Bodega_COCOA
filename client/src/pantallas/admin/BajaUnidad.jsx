import { useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { darDeBajaUnidad } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic } from "../../navegacion.js";
import { textoEstadoUnidad, textoHistorial } from "../../catalogo/panel.js";
import { BarraPanel, MensajeCarga, MensajeError } from "../Comunes.jsx";
import { useUnidad } from "./Unidad.jsx";
import {
  nombreVolverUnidad,
  rutaVolverUnidad,
  tituloUnidad,
} from "../../catalogo/espacios.js";

// «Dar de baja la unidad #3» (Spec 21, CA-2.2.4, S49), como «Confirmar baja»
// de Cuentas (Spec 06): resumen, consecuencia y botón que nombra la unidad.
// Con 200 vuelve al producto; si está en una reserva vigente, dice cuál.
export function BajaUnidad({ id, alTerminar }) {
  const { unidad, error: errorCarga } = useUnidad(id);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function confirmar() {
    if (enviando || !unidad) return;
    setEnviando(true);
    setError(null);
    let r;
    try {
      r = await darDeBajaUnidad(await tokenActual(), unidad.id);
    } catch {
      r = null;
    }
    setEnviando(false);
    if (r?.status === 200) {
      // Una estación (Spec 23) vuelve a su espacio.
      alTerminar(rutaVolverUnidad(unidad), {
        exito: unidad.espacio
          ? textoCon("estacion.baja", {
              n: unidad.numero,
              espacio: unidad.espacio.nombre,
            })
          : textoCon("bajaUnidad.exito", {
              n: unidad.numero,
              producto: unidad.producto.nombre,
            }),
      });
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const rutaUnidad = `/admin/unidades/${id}`;

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido">
        <div className="pantalla-cuenta">
          {unidad === undefined && (
            <MensajeCarga>{texto("unidad.cargando")}</MensajeCarga>
          )}
          {unidad === null && <MensajeError>{errorCarga}</MensajeError>}
          {unidad && (
            <>
              <a
                className="enlace enlace-volver"
                href={rutaUnidad}
                onClick={alHacerClic}
              >
                {textoCon("unidad.volver", { producto: tituloUnidad(unidad) })}
              </a>
              <h1 className="titulo-pantalla">
                {textoCon(
                  unidad.espacio ? "estacion.bajaTitulo" : "bajaUnidad.titulo",
                  { n: unidad.numero },
                )}
              </h1>
              {error && <MensajeError>{error}</MensajeError>}
              <div className="recuadro-baja">
                <p className="recuadro-baja__correo">
                  {nombreVolverUnidad(unidad)}
                </p>
                <p className="recuadro-baja__datos">
                  {textoCon("bajaUnidad.datos", {
                    serie: unidad.serie
                      ? textoCon("producto.serie", { serie: unidad.serie })
                      : texto("producto.sinSerie"),
                    estado: textoEstadoUnidad(unidad.estado),
                  })}
                </p>
              </div>
              <p className="texto-baja">
                {texto("bajaUnidad.texto")}{" "}
                {textoHistorial(unidad.reservas.pasadas)}
              </p>
              <p className="texto-baja texto-baja--definitiva">
                {texto("bajaUnidad.definitiva")}
              </p>
              <div className="botones-pantalla">
                <button
                  className="boton boton--primario"
                  type="button"
                  onClick={confirmar}
                  disabled={enviando || unidad.estado === "baja"}
                >
                  {enviando
                    ? texto("bajaUnidad.enviando")
                    : textoCon("bajaUnidad.boton", { n: unidad.numero })}
                </button>
              </div>
              <p className="enlace-pie">
                <a className="enlace" href={rutaUnidad} onClick={alHacerClic}>
                  {texto("bajaUnidad.cancelar")}
                </a>
              </p>
            </>
          )}
        </div>
      </main>
    </>
  );
}
