import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { agregarEstacion, pedirEspacioAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic } from "../../navegacion.js";
import { claseEstadoUnidad, textoEstadoUnidad } from "../../catalogo/panel.js";
import {
  BarraPanel,
  Campo,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";
import { rutaCatalogo } from "./CatalogoAdmin.jsx";
import { SeccionHorarioEspecial } from "./HorarioEspecial.jsx";

// Datos de un espacio del panel (GET /api/admin/espacios/:id).
// Devuelve [espacio, setEspacio, error]: espacio undefined mientras carga;
// sin `id` (espacio nuevo), null.
export function useEspacio(id) {
  const [espacio, setEspacio] = useState(id == null ? null : undefined);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (id == null) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirEspacioAdmin(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setEspacio(r.cuerpo);
          return;
        }
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
      if (vigente) setEspacio(null);
    })();
    return () => {
      vigente = false;
    };
  }, [id]);
  return [espacio, setEspacio, error];
}

// Pantalla de un espacio (Spec 23, CA-2.4.1, CA-2.4.2, CA-2.4.4; DD-20): foto,
// nombre, quién lo reserva, «Editar espacio», sus estaciones y «Agregar
// estación». `aviso` ({ exito, error }) es el mensaje con el que se llega.
export function Espacio({ id, aviso = null, alLeerAviso }) {
  const [espacio, setEspacio, errorCarga] = useEspacio(id);
  const [exito, setExito] = useState(aviso?.exito ?? null);
  const [error, setError] = useState(aviso?.error ?? null);
  const [serie, setSerie] = useState("");
  const [errorSerie, setErrorSerie] = useState(null);
  const [agregando, setAgregando] = useState(false);
  // La estación recién agregada se resalta hasta la siguiente acción.
  const [nueva, setNueva] = useState(null);

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en el estado.
  }, []);

  async function agregar(evento) {
    evento.preventDefault();
    if (agregando) return;
    setAgregando(true);
    setExito(null);
    setError(null);
    setErrorSerie(null);
    setNueva(null);
    let r;
    try {
      r = await agregarEstacion(await tokenActual(), espacio.id, serie);
    } catch {
      r = null;
    }
    setAgregando(false);
    if (r?.status === 201) {
      const estacion = { ...r.cuerpo, serie: serie.trim() || null };
      setEspacio((e) => ({
        ...e,
        estaciones: [...e.estaciones, estacion],
        siguienteNumero: estacion.numero + 1,
      }));
      setNueva(estacion.id);
      setSerie("");
      setExito(
        textoCon("espacio.agregada", {
          n: estacion.numero,
          espacio: espacio.nombre,
        }),
      );
      return;
    }
    if (r?.cuerpo?.detalles?.serie) {
      setErrorSerie(r.cuerpo.detalles.serie);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--ancho">
        {exito && <MensajeExito>{exito}</MensajeExito>}
        {error && <MensajeError>{error}</MensajeError>}
        <a
          className="enlace enlace-volver"
          href={rutaCatalogo("espacios")}
          onClick={alHacerClic}
        >
          {texto("espacio.volver")}
        </a>
        {espacio === undefined && (
          <MensajeCarga>{texto("espacio.cargando")}</MensajeCarga>
        )}
        {espacio === null && <MensajeError>{errorCarga}</MensajeError>}
        {espacio && (
          <div className="producto-admin">
            <DatosEspacio espacio={espacio} />
            <div className="producto-admin__columna">
              <SeccionHorarioEspecial
                tipo="espacios"
                item={espacio}
                alCambiar={(tramos, aviso) => {
                  setEspacio((e) => ({ ...e, tramos }));
                  setExito(aviso.exito ?? null);
                  setError(aviso.error ?? null);
                }}
              />
              <section
                className="producto-admin__unidades"
                aria-labelledby="titulo-estaciones"
              >
                <h2 className="titulo-seccion" id="titulo-estaciones">
                  {textoCon("espacio.tituloEstaciones", {
                    n: espacio.estaciones.length,
                  })}
                </h2>
                <p className="campo__ayuda">
                  {texto("espacio.estacionesAyuda")}
                </p>
                {espacio.estaciones.length === 0 ? (
                  <p className="lista-vacia">{texto("espacio.vacio")}</p>
                ) : (
                  <ListaEstaciones
                    estaciones={espacio.estaciones}
                    nueva={nueva}
                  />
                )}
                <form className="agregar-unidad" onSubmit={agregar} noValidate>
                  <h2 className="titulo-seccion">{texto("espacio.agregar")}</h2>
                  <div className="agregar-unidad__fila">
                    <Campo
                      id="serie-nueva"
                      etiqueta={texto("producto.serieCampo")}
                      error={errorSerie}
                      type="text"
                      autoComplete="off"
                      value={serie}
                      onChange={(e) => setSerie(e.target.value)}
                      disabled={agregando}
                    />
                    <button
                      className="boton boton--secundario agregar-unidad__boton"
                      type="submit"
                      disabled={agregando}
                    >
                      {agregando
                        ? texto("espacio.agregando")
                        : textoCon("espacio.agregarBoton", {
                            n: espacio.siguienteNumero,
                          })}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function DatosEspacio({ espacio }) {
  return (
    <section className="producto-admin__datos" aria-labelledby="titulo-espacio">
      {espacio.foto ? (
        <img className="tarjeta__foto" src={espacio.foto} alt="" />
      ) : (
        <div className="tarjeta__sin-foto">{texto("catalogo.sinFoto")}</div>
      )}
      <h1
        className="titulo-pantalla producto-admin__nombre"
        id="titulo-espacio"
      >
        {espacio.nombre}
      </h1>
      <p className="producto-admin__categoria">{texto("espacio.subtitulo")}</p>
      {espacio.soloProfesoresAdmin ? (
        <>
          <p>
            <span className="etiqueta-nivel">
              {texto("espacio.soloProfesores")}
            </span>
          </p>
          <p className="campo__ayuda">{texto("espacio.soloAyuda")}</p>
        </>
      ) : (
        <p>{texto("espacio.todos")}</p>
      )}
      {espacio.descripcion && (
        <p className="producto-admin__descripcion">{espacio.descripcion}</p>
      )}
      <a
        className="boton boton--secundario boton-ancla"
        href={`/admin/espacios/${espacio.id}/editar`}
        onClick={alHacerClic}
      >
        {texto("espacio.editar")}
      </a>
    </section>
  );
}

function EnlaceEditar({ estacion }) {
  return (
    <a
      className="enlace unidad-admin__editar"
      href={`/admin/unidades/${estacion.id}`}
      onClick={alHacerClic}
      aria-label={textoCon("espacio.editarEstacionDe", { n: estacion.numero })}
    >
      {texto("producto.editarUnidad")}
    </a>
  );
}

// Cada estación: «Estación N», la serie (o «Sin número de serie»), su estado
// (RN-27) y «Editar», que abre la pantalla de unidad (Spec 21).
function ListaEstaciones({ estaciones, nueva }) {
  const serie = (s) => s.serie ?? texto("producto.sinSerie");
  const estado = (s) => (
    <span className={claseEstadoUnidad(s.estado)}>
      {textoEstadoUnidad(s.estado)}
    </span>
  );
  return (
    <>
      <ul className="unidades-admin">
        {estaciones.map((s) => (
          <li
            key={s.id}
            className={
              s.id === nueva
                ? "unidad-admin unidad-admin--nueva"
                : "unidad-admin"
            }
          >
            <span className="unidad-admin__datos">
              <span className="unidad-admin__numero">
                {textoCon("espacio.estacion", { n: s.numero })}
              </span>
              <span className="unidad-admin__serie">{serie(s)}</span>
              <span className="unidad-admin__estado">{estado(s)}</span>
            </span>
            <EnlaceEditar estacion={s} />
          </li>
        ))}
      </ul>
      <table className="tabla-unidades">
        <thead>
          <tr>
            <th scope="col">{texto("espacio.columnaEstacion")}</th>
            <th scope="col">{texto("producto.columnaSerie")}</th>
            <th scope="col">{texto("producto.columnaEstado")}</th>
            <th scope="col" className="tabla-unidades__acciones">
              <span className="oculto">
                {texto("producto.columnaAcciones")}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {estaciones.map((s) => (
            <tr
              key={s.id}
              className={s.id === nueva ? "fila-nueva" : undefined}
            >
              <td className="unidad-admin__numero">
                {textoCon("espacio.estacion", { n: s.numero })}
              </td>
              <td>{serie(s)}</td>
              <td>
                <span className="unidad-admin__estado">{estado(s)}</span>
              </td>
              <td className="tabla-unidades__acciones">
                <EnlaceEditar estacion={s} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
