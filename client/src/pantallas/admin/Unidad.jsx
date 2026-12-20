import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { guardarUnidad, pedirUnidadAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  alHacerClic,
  hayCambios,
  navegar,
  useSalidaProtegida,
} from "../../navegacion.js";
import { textoReservasUnidad } from "../../catalogo/panel.js";
import {
  nombreVolverUnidad,
  rutaVolverUnidad,
  tituloUnidad,
} from "../../catalogo/espacios.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";

// RN-27: los cuatro que elige el admin. «En uso» lo pone el sistema.
const ESTADOS = ["disponible", "mantenimiento", "dañado", "extraviado"];

// Una unidad con su producto y sus reservas (GET /api/admin/unidades/:id).
// Devuelve { unidad, error }: unidad undefined mientras carga, null si falló.
export function useUnidad(id) {
  const [estado, setEstado] = useState({ unidad: undefined, error: null });
  useEffect(() => {
    let vigente = true;
    (async () => {
      let error = texto("conexion.error");
      try {
        const r = await pedirUnidadAdmin(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setEstado({ unidad: r.cuerpo, error: null });
          return;
        }
        error = r.cuerpo?.error ?? error;
      } catch {
        // sin conexión
      }
      if (vigente) setEstado({ unidad: null, error });
    })();
    return () => {
      vigente = false;
    };
  }, [id]);
  return estado;
}

// «Editar unidad» (Spec 21, CA-2.2.3, CA-2.2.7): serie y estado; al final,
// separado, «Dar de baja la unidad». Con 200 vuelve al producto, o al espacio
// si es una estación (Spec 23).
export function Unidad({ id, alTerminar }) {
  const { unidad, error: errorCarga } = useUnidad(id);
  const [serie, setSerie] = useState("");
  const [estado, setEstado] = useState("disponible");
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!unidad) return;
    setSerie(unidad.serie ?? "");
    setEstado(unidad.estado);
  }, [unidad]);

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    let r;
    try {
      r = await guardarUnidad(await tokenActual(), unidad.id, {
        serie,
        estado,
      });
    } catch {
      r = null;
    }
    setEnviando(false);
    if (r?.status === 200) {
      alTerminar(rutaVolverUnidad(unidad), {
        exito: textoCon(
          unidad.espacio ? "estacion.guardada" : "unidad.guardada",
          { n: unidad.numero },
        ),
      });
      return;
    }
    if (r?.cuerpo?.detalles) {
      setErrores(r.cuerpo.detalles);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const rutaProducto = unidad ? rutaVolverUnidad(unidad) : "/admin/catalogo";
  const deBaja = unidad?.estado === "baja";
  // Spec 43: lo guardado está en `unidad`; al guardar se sale con el aviso.
  const salida = useSalidaProtegida(
    Boolean(unidad) &&
      !deBaja &&
      hayCambios(
        { serie: unidad.serie ?? "", estado: unidad.estado },
        { serie, estado },
      ),
  );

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
                href={rutaProducto}
                onClick={alHacerClic}
              >
                {textoCon("unidad.volver", {
                  producto: nombreVolverUnidad(unidad),
                })}
              </a>
              <h1 className="titulo-pantalla">{tituloUnidad(unidad)}</h1>
              <p className="subtitulo">
                {textoReservasUnidad(unidad.reservas)}
              </p>
              {deBaja ? (
                <MensajeError>{texto("unidad.deBaja")}</MensajeError>
              ) : (
                <>
                  <form className="formulario" onSubmit={enviar} noValidate>
                    {error && <MensajeError>{error}</MensajeError>}
                    <Campo
                      id="serie"
                      etiqueta={texto("unidad.serie")}
                      error={errores.serie}
                      type="text"
                      autoComplete="off"
                      value={serie}
                      onChange={(e) => setSerie(e.target.value)}
                      disabled={enviando}
                    />
                    <fieldset className="campo" aria-describedby="estado-nota">
                      <legend className="campo__etiqueta">
                        {texto("unidad.estado")}
                      </legend>
                      <div className="opciones-estado">
                        {ESTADOS.map((e) => (
                          <label
                            key={e}
                            className={
                              e === estado
                                ? "opcion-estado opcion-estado--elegida"
                                : "opcion-estado"
                            }
                          >
                            <input
                              type="radio"
                              name="estado"
                              value={e}
                              checked={e === estado}
                              onChange={() => setEstado(e)}
                              disabled={enviando}
                            />
                            {texto(`estadoUnidad.${e}`)}
                          </label>
                        ))}
                      </div>
                      {errores.estado ? (
                        <p
                          className="campo__error"
                          id="estado-nota"
                          role="alert"
                        >
                          <IconoError className="campo__icono" />
                          <span>{errores.estado}</span>
                        </p>
                      ) : (
                        <p className="campo__ayuda" id="estado-nota">
                          {texto("unidad.estadoAyuda")}
                        </p>
                      )}
                    </fieldset>
                    {salida.preguntando ? (
                      <ConfirmarSalida salida={salida} />
                    ) : (
                      <div className="botones-pantalla">
                        <button
                          className="boton boton--primario"
                          type="submit"
                          disabled={enviando}
                        >
                          {texto(
                            enviando ? "unidad.guardando" : "unidad.guardar",
                          )}
                        </button>
                        <button
                          className="boton boton--secundario"
                          type="button"
                          onClick={() => navegar(rutaProducto)}
                          disabled={enviando}
                        >
                          {texto("unidad.cancelar")}
                        </button>
                      </div>
                    )}
                  </form>
                  <p className="unidad-baja">
                    <a
                      className="enlace"
                      href={`/admin/unidades/${unidad.id}/baja`}
                      onClick={alHacerClic}
                    >
                      {texto("unidad.darDeBaja")}
                    </a>
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
