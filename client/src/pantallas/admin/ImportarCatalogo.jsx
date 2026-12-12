import { useEffect, useRef, useState } from "react";
import { texto } from "../../textos/index.js";
import { alHacerClic } from "../../navegacion.js";
import { importarCatalogo, revisarImportacion } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  detenerSiImporta,
  errorArchivo,
  filasResumen,
  mensajeBajaConReserva,
  mensajeErrores,
  mensajeImportado,
  textoBajasTitulo,
  textoErroresTitulo,
  textoFilas,
  textoMasErrores,
  textoTamano,
  textoVerReserva,
} from "../../catalogo/importacion.js";
import { BarraPanel, IconoError, MensajeError } from "../Comunes.jsx";

// «Importar desde Excel» (Spec 34; HU-2.7; DD-31; wireframes importar-*,
// revision-*, errores-movil y baja-con-reserva-movil). Dos pasos con el mismo
// archivo: «Revisar el archivo» no cambia nada; «Importar el catálogo» valida
// otra vez y aplica todo o nada. Al terminar, `alTerminar(mensaje)` vuelve al
// Catálogo con el mensaje de éxito.

const CATALOGO = "/admin/catalogo";

export function ImportarCatalogo({ alTerminar }) {
  const selector = useRef(null);
  const [archivo, setArchivo] = useState(null);
  const [errorCampo, setErrorCampo] = useState(null);
  // null: primer paso; { resumen, bajas }: la revisión.
  const [revision, setRevision] = useState(null);
  // { mensaje, lista, mas } con los errores por fila.
  const [errores, setErrores] = useState(null);
  // El 409: { mensaje, reservaId, estudiante }.
  const [bloqueo, setBloqueo] = useState(null);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(null); // "revisando" | "importando"

  // «Importando…» sin poder tocar nada: ningún enlace de la página navega.
  useEffect(() => {
    if (!enviando) return undefined;
    const detener = (evento) => detenerSiImporta(evento, true);
    document.addEventListener("click", detener, true);
    return () => document.removeEventListener("click", detener, true);
  }, [enviando]);

  function limpiar() {
    setErrorCampo(null);
    setErrores(null);
    setBloqueo(null);
    setError(null);
  }

  function elegir(evento) {
    const nuevo = evento.target.files?.[0];
    evento.target.value = ""; // elegir el mismo archivo otra vez también avisa
    if (!nuevo) return;
    limpiar();
    setArchivo(nuevo);
    setErrorCampo(errorArchivo(nuevo));
  }

  // Lo que no es un 200: vuelve al primer paso con el error que toque.
  function mostrarFallo(r) {
    setRevision(null);
    if (r.status === 422) {
      const lista = r.cuerpo?.errores ?? [];
      const mas = r.cuerpo?.masErrores ?? 0;
      setErrores({ mensaje: mensajeErrores(lista.length + mas), lista, mas });
    } else if (r.status === 409 && r.cuerpo?.codigo === "baja_con_reserva") {
      setBloqueo({
        mensaje: mensajeBajaConReserva(r.cuerpo),
        reservaId: r.cuerpo.reservaId,
        estudiante: r.cuerpo.estudiante,
      });
    } else if (r.status === 400 || r.status === 413) {
      setErrorCampo(texto("importar.errorArchivo"));
    } else if (r.status !== 401 && r.status !== 403) {
      setError(r.cuerpo?.error ?? texto("conexion.error"));
    }
  }

  async function enviar(paso) {
    if (enviando) return;
    if (!archivo) {
      setErrorCampo(texto("importar.errorArchivo"));
      return;
    }
    if (errorArchivo(archivo)) return;
    limpiar();
    setEnviando(paso);
    try {
      const token = await tokenActual();
      const r =
        paso === "importando"
          ? await importarCatalogo(token, archivo)
          : await revisarImportacion(token, archivo);
      if (r.status === 200) {
        if (paso === "importando") {
          alTerminar(mensajeImportado(r.cuerpo.resumen));
          return;
        }
        setRevision(r.cuerpo);
      } else {
        mostrarFallo(r);
      }
    } catch {
      setError(texto("conexion.error"));
    }
    setEnviando(null);
  }

  const volver = (
    <a className="enlace enlace-volver" href={CATALOGO} onClick={alHacerClic}>
      {texto("importar.volver")}
    </a>
  );
  const cancelar = (
    <a
      className="enlace enlace-cancelar"
      href={CATALOGO}
      onClick={alHacerClic}
      aria-disabled={enviando ? true : undefined}
      tabIndex={enviando ? -1 : undefined}
    >
      {texto("importar.cancelar")}
    </a>
  );

  if (revision) {
    return (
      <>
        <BarraPanel activa="catalogo" />
        <main className="contenido contenido--angosto importar">
          {volver}
          <h1 className="titulo-pantalla">{texto("importar.revisaTitulo")}</h1>
          <p className="importar__archivo">
            <span className="subtitulo">
              {archivo.name} · {textoTamano(archivo.size)}
            </span>
            <button
              type="button"
              className="enlace boton-enlace"
              disabled={Boolean(enviando)}
              onClick={() => setRevision(null)}
            >
              {texto("importar.cambiarArchivo")}
            </button>
          </p>
          {error && <MensajeError>{error}</MensajeError>}
          <h2 className="titulo-seccion">{texto("importar.queCambia")}</h2>
          <dl className="importar__resumen">
            {filasResumen(revision.resumen).map((f) => (
              <div key={f.tipo} className="importar__fila">
                <dt>{f.tipo}</dt>
                <dd>{f.texto}</dd>
              </div>
            ))}
          </dl>
          {revision.bajas?.length > 0 && (
            <>
              <h2 className="titulo-seccion">
                {textoBajasTitulo(revision.bajas.length)}
              </h2>
              <p className="campo__ayuda">{texto("importar.bajasAyuda")}</p>
              <ul className="importar__bajas">
                {revision.bajas.map((b) => (
                  <li key={b.id}>{b.nombre}</li>
                ))}
              </ul>
            </>
          )}
          <p className="campo__ayuda importar__nota">
            {texto("importar.reservasNoCambian")}
          </p>
          <button
            type="button"
            className="boton boton--primario"
            disabled={Boolean(enviando)}
            onClick={() => enviar("importando")}
          >
            {texto(enviando ? "importar.importando" : "importar.importar")}
          </button>
          {cancelar}
        </main>
      </>
    );
  }

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--angosto importar">
        {volver}
        <h1 className="titulo-pantalla">{texto("importar.titulo")}</h1>
        <p className="subtitulo">{texto("importar.intro")}</p>

        <div className="campo">
          <span className="campo__etiqueta" id="archivo-etiqueta">
            {texto("importar.campo")}
          </span>
          <input
            ref={selector}
            className="oculto"
            type="file"
            accept=".xlsx"
            onChange={elegir}
            tabIndex={-1}
            aria-hidden="true"
          />
          {archivo ? (
            <div
              className={
                errorCampo
                  ? "importar__elegido importar__elegido--error"
                  : "importar__elegido"
              }
            >
              <div>
                <p className="importar__nombre">{archivo.name}</p>
                <p className="importar__tamano">{textoTamano(archivo.size)}</p>
              </div>
              <button
                type="button"
                className="enlace boton-enlace"
                aria-describedby="archivo-etiqueta"
                disabled={Boolean(enviando)}
                onClick={() => selector.current?.click()}
              >
                {texto("importar.cambiar")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="boton boton--secundario"
              aria-describedby="archivo-etiqueta archivo-ayuda"
              disabled={Boolean(enviando)}
              onClick={() => selector.current?.click()}
            >
              {texto("importar.elegir")}
            </button>
          )}
          {errorCampo ? (
            <p className="campo__error" id="archivo-ayuda" role="alert">
              <IconoError className="campo__icono" />
              <span>{errorCampo}</span>
            </p>
          ) : (
            <p className="campo__ayuda" id="archivo-ayuda">
              {texto("importar.ayuda")}
            </p>
          )}
        </div>

        {error && <MensajeError>{error}</MensajeError>}
        {errores && (
          <>
            <MensajeError>{errores.mensaje}</MensajeError>
            <h2 className="titulo-seccion">
              {textoErroresTitulo(errores.lista.length + errores.mas)}
            </h2>
            <ul className="importar__errores">
              {errores.lista.map((e) => (
                <li key={`${e.hoja}-${e.filas.join("-")}-${e.mensaje}`}>
                  <span className="importar__hoja">{textoFilas(e)}</span>
                  <span>{e.mensaje}</span>
                </li>
              ))}
            </ul>
            {errores.mas > 0 && (
              <p className="campo__ayuda">{textoMasErrores(errores.mas)}</p>
            )}
          </>
        )}
        {bloqueo && (
          <>
            <MensajeError>{bloqueo.mensaje}</MensajeError>
            <a
              className="enlace importar__reserva"
              href={`/admin/solicitudes/${bloqueo.reservaId}/editar`}
              onClick={alHacerClic}
            >
              {textoVerReserva(bloqueo.estudiante)}
            </a>
          </>
        )}

        <button
          type="button"
          className="boton boton--primario"
          disabled={Boolean(enviando)}
          onClick={() => enviar("revisando")}
        >
          {texto(enviando ? "importar.revisando" : "importar.revisar")}
        </button>
        {cancelar}
      </main>
    </>
  );
}
