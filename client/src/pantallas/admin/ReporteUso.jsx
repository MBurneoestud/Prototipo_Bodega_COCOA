import { useEffect, useRef, useState } from "react";
import { idioma, texto } from "../../textos/index.js";
import { alHacerClic } from "../../navegacion.js";
import { hoyEnEcuador } from "../../formato.js";
import { descargarReporte, pedirReporte } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  categoriaItem,
  celdaCategoria,
  errorFecha,
  nombreArchivo,
  nombreItem,
  primeros,
  seisMesesAntes,
  textoRango,
  textoReservas,
  textoTipo,
  textoTitulo,
} from "../../catalogo/reporte.js";
import {
  BarraPanel,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";

// «Reporte de uso» (Spec 40; HU-5.6; S67, DD-35; wireframes de
// docs/specs/40-reporte-uso). Se arma al abrir, con los últimos 6 meses, y al
// tocar «Ver reporte»; el Excel baja con las fechas del último reporte armado.

const CATALOGO = "/admin/catalogo";

function CampoFecha({ id, etiqueta, valor, alCambiar, error, deshabilitado }) {
  return (
    <div className="campo">
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        type="date"
        className={
          error ? "campo__control campo__control--error" : "campo__control"
        }
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        disabled={deshabilitado}
      />
    </div>
  );
}

export function ReporteUso() {
  const hoy = useRef(hoyEnEcuador(new Date())).current;
  const [desde, setDesde] = useState(() => seisMesesAntes(hoy));
  const [hasta, setHasta] = useState(hoy);
  const [armando, setArmando] = useState(false);
  // { desde, hasta, items }: el último reporte armado.
  const [reporte, setReporte] = useState(null);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState(null);

  async function armar() {
    if (armando) return;
    setArmando(true);
    setReporte(null);
    setErrores({});
    setError(null);
    setErrorDescarga(null);
    try {
      const r = await pedirReporte(await tokenActual(), { desde, hasta });
      if (r.status === 200) setReporte(r.cuerpo);
      else if (r.status === 400) setErrores(r.cuerpo?.detalles ?? {});
      else if (r.status !== 401 && r.status !== 403) {
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      }
    } catch {
      setError(texto("conexion.error"));
    }
    setArmando(false);
  }

  // Una sola vez al abrir, con las fechas por defecto.
  useEffect(() => {
    armar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function descargar() {
    if (!reporte || descargando) return;
    setDescargando(true);
    setErrorDescarga(null);
    try {
      const fechas = { desde: reporte.desde, hasta: reporte.hasta };
      const r = await descargarReporte(await tokenActual(), fechas, idioma);
      if (r.status === 200) {
        const url = URL.createObjectURL(r.archivo);
        const enlace = document.createElement("a");
        enlace.href = url;
        enlace.download = nombreArchivo(r.cabecera, fechas);
        document.body.append(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
      } else if (r.status !== 401 && r.status !== 403) {
        setErrorDescarga(r.cuerpo?.error ?? texto("reporte.errorDescarga"));
      }
    } catch {
      setErrorDescarga(texto("reporte.errorDescarga"));
    }
    setDescargando(false);
  }

  const lista = reporte ? primeros(reporte.items) : [];

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--ancho reporte">
        <a
          className="enlace enlace-volver"
          href={CATALOGO}
          onClick={alHacerClic}
        >
          {texto("reporte.volver")}
        </a>
        <h1 className="titulo-pantalla">{texto("reporte.titulo.pantalla")}</h1>
        <p className="subtitulo">{texto("reporte.subtitulo")}</p>

        <div className="reporte__cuerpo">
          <form
            className="reporte__form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              armar();
            }}
          >
            <div className="reporte__fechas">
              <CampoFecha
                id="reporte-desde"
                etiqueta={texto("reporte.desde")}
                valor={desde}
                alCambiar={setDesde}
                error={errores.desde}
                deshabilitado={armando}
              />
              <CampoFecha
                id="reporte-hasta"
                etiqueta={texto("reporte.hasta")}
                valor={hasta}
                alCambiar={setHasta}
                error={errores.hasta}
                deshabilitado={armando}
              />
            </div>
            {/* El mensaje va en todo el ancho: no cabe bajo la mitad. */}
            {["desde", "hasta"].map(
              (campo) =>
                errores[campo] && (
                  <p
                    key={campo}
                    className="campo__error"
                    id={`reporte-${campo}-error`}
                    role="alert"
                  >
                    <IconoError className="campo__icono" />
                    <span>{errorFecha(errores[campo])}</span>
                  </p>
                ),
            )}
            <button
              type="submit"
              className="boton boton--primario"
              disabled={armando}
            >
              {texto(armando ? "reporte.armando" : "reporte.ver")}
            </button>
          </form>

          {reporte && (
            <div className="reporte__descarga">
              {errorDescarga && <MensajeError>{errorDescarga}</MensajeError>}
              <button
                type="button"
                className="boton boton--secundario"
                disabled={descargando}
                onClick={descargar}
              >
                {texto(
                  descargando ? "reporte.descargando" : "reporte.descargar",
                )}
              </button>
              <p className="campo__ayuda">
                {texto(
                  lista.length === 0
                    ? "reporte.notaExcelVacio"
                    : "reporte.notaExcel",
                )}
              </p>
            </div>
          )}

          <section className="reporte__resultado" aria-live="polite">
            {armando && <MensajeCarga>{texto("reporte.armando")}</MensajeCarga>}
            {error && <MensajeError>{error}</MensajeError>}
            {reporte && lista.length === 0 && (
              <p className="reporte__vacio">{texto("reporte.vacio")}</p>
            )}
            {lista.length > 0 && (
              <>
                <h2 className="titulo-seccion reporte__titulo">
                  {textoTitulo(lista.length)}
                </h2>
                <p className="subtitulo">
                  {textoRango(reporte.desde, reporte.hasta)}
                </p>
                <ol className="reporte__lista">
                  {lista.map((f) => (
                    <li key={`${f.tipo}-${f.id}`} className="reporte__item">
                      <span className="reporte__puesto">{f.puesto}.</span>
                      <span className="reporte__nombre">
                        <strong>{nombreItem(f)}</strong>
                        <span className="reporte__categoria">
                          {categoriaItem(f)}
                        </span>
                      </span>
                      <span className="reporte__reservas">
                        {textoReservas(f.reservas)}
                      </span>
                    </li>
                  ))}
                </ol>
                <table className="tabla-solicitudes reporte__tabla">
                  <thead>
                    <tr>
                      <th scope="col">{texto("reporte.col.puesto")}</th>
                      <th scope="col">{texto("reporte.col.item")}</th>
                      <th scope="col">{texto("reporte.col.tipo")}</th>
                      <th scope="col">{texto("reporte.col.categoria")}</th>
                      <th scope="col" className="reporte__numero">
                        {texto("reporte.col.reservas")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((f) => (
                      <tr key={`${f.tipo}-${f.id}`}>
                        <td>{f.puesto}</td>
                        <td>
                          <span className="tabla-solicitudes__nombre">
                            {nombreItem(f)}
                          </span>
                        </td>
                        <td>{textoTipo(f)}</td>
                        <td>{celdaCategoria(f)}</td>
                        <td className="reporte__numero">{f.reservas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
