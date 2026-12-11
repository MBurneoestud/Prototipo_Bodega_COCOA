import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { agregarUnidad, pedirProductoAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic } from "../../navegacion.js";
import {
  claseEstadoUnidad,
  estadoVisible,
  textoEstadoUnidad,
  textoNivel,
} from "../../catalogo/panel.js";
import {
  BarraPanel,
  Campo,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";
import { rutaCatalogo } from "./CatalogoAdmin.jsx";
import { SeccionHorarioEspecial } from "./HorarioEspecial.jsx";

// Datos de un producto del panel (GET /api/admin/productos/:id).
// Devuelve [producto, setProducto, error]: producto undefined mientras carga.
// Sin `id` (producto nuevo) no pide nada y devuelve null sin error.
export function useProducto(id) {
  const [producto, setProducto] = useState(id == null ? null : undefined);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (id == null) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirProductoAdmin(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setProducto(r.cuerpo);
          return;
        }
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
      if (vigente) setProducto(null);
    })();
    return () => {
      vigente = false;
    };
  }, [id]);
  return [producto, setProducto, error];
}

// Pantalla de un producto (Spec 21, CA-2.2.2, CA-2.2.3, CA-2.2.9): datos,
// nivel, fotos, unidades con su estado y «Agregar unidad». `aviso`
// ({ exito } o { error }) es el mensaje con el que se llega desde otra pantalla.
export function Producto({ id, aviso = null, alLeerAviso }) {
  const [producto, setProducto, errorCarga] = useProducto(id);
  const [exito, setExito] = useState(aviso?.exito ?? null);
  const [error, setError] = useState(aviso?.error ?? null);
  const [serie, setSerie] = useState("");
  const [errorSerie, setErrorSerie] = useState(null);
  const [agregando, setAgregando] = useState(false);
  // La unidad recién agregada se resalta hasta la siguiente acción.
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
      r = await agregarUnidad(await tokenActual(), producto.id, serie);
    } catch {
      r = null;
    }
    setAgregando(false);
    if (r?.status === 201) {
      const unidad = { ...r.cuerpo, enUsoPor: null };
      setProducto((p) => ({
        ...p,
        unidades: [...p.unidades, unidad],
        siguienteNumero: unidad.numero + 1,
      }));
      setNueva(unidad.id);
      setSerie("");
      setExito(
        textoCon("producto.agregada", {
          n: unidad.numero,
          producto: producto.nombre,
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
          href={rutaCatalogo(producto?.grupo)}
          onClick={alHacerClic}
        >
          {texto("producto.volver")}
        </a>
        {producto === undefined && (
          <MensajeCarga>{texto("producto.cargando")}</MensajeCarga>
        )}
        {producto === null && <MensajeError>{errorCarga}</MensajeError>}
        {producto && (
          <div className="producto-admin">
            <DatosProducto producto={producto} />
            <div className="producto-admin__columna">
              <SeccionHorarioEspecial
                tipo="productos"
                item={producto}
                alCambiar={(tramos, aviso) => {
                  setProducto((p) => ({ ...p, tramos }));
                  setExito(aviso.exito ?? null);
                  setError(aviso.error ?? null);
                }}
              />
              <section
                className="producto-admin__unidades"
                aria-labelledby="titulo-unidades"
              >
                {producto.tipo === "cantidad" ? (
                  <>
                    <h2 className="titulo-seccion" id="titulo-unidades">
                      {textoCon("producto.porCantidad", {
                        n: producto.cantidad,
                      })}
                    </h2>
                    <p className="campo__ayuda">
                      {texto("producto.cantidadAyuda")}
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="titulo-seccion" id="titulo-unidades">
                      {textoCon("producto.unidades", {
                        n: producto.unidades.length,
                      })}
                    </h2>
                    <ListaUnidades unidades={producto.unidades} nueva={nueva} />
                    {producto.bajas.length > 0 && (
                      <p className="producto-admin__bajas">
                        {textoCon("producto.bajas", {
                          numeros: producto.bajas
                            .map((n) => `#${n}`)
                            .join(", "),
                        })}
                      </p>
                    )}
                    <form
                      className="agregar-unidad"
                      onSubmit={agregar}
                      noValidate
                    >
                      <h2 className="titulo-seccion">
                        {texto("producto.agregar")}
                      </h2>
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
                            ? texto("producto.agregando")
                            : textoCon("producto.agregarBoton", {
                                n: producto.siguienteNumero,
                              })}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function DatosProducto({ producto }) {
  return (
    <section
      className="producto-admin__datos"
      aria-labelledby="titulo-producto"
    >
      {producto.fotos.length > 0 ? (
        <div
          className={
            producto.fotos.length === 2
              ? "tarjeta__fotos tarjeta__fotos--dos"
              : "tarjeta__fotos"
          }
        >
          {producto.fotos.map((f, i) => (
            <img
              key={f.id}
              className="tarjeta__foto"
              src={f.url}
              alt={textoCon("catalogo.foto", {
                nombre: producto.nombre,
                n: i + 1,
              })}
            />
          ))}
        </div>
      ) : (
        <div className="tarjeta__sin-foto">{texto("catalogo.sinFoto")}</div>
      )}
      <h1
        className="titulo-pantalla producto-admin__nombre"
        id="titulo-producto"
      >
        {producto.nombre}
      </h1>
      <p className="producto-admin__categoria">
        {textoCon("producto.categoria", {
          categoria: producto.categoria ?? texto("catalogoAdmin.sinCategoria"),
          pestana: texto(`catalogo.pestana.${producto.grupo}`),
        })}
      </p>
      <p>
        <span className="etiqueta-nivel">{textoNivel(producto.nivel)}</span>
      </p>
      {producto.descripcion && (
        <p className="producto-admin__descripcion">{producto.descripcion}</p>
      )}
      <a
        className="boton boton--secundario boton-ancla"
        href={`/admin/catalogo/${producto.id}/editar`}
        onClick={alHacerClic}
      >
        {texto("producto.editar")}
      </a>
    </section>
  );
}

function EstadoUnidad({ unidad }) {
  const estado = estadoVisible(unidad);
  return (
    <>
      <span className={claseEstadoUnidad(estado)}>
        {textoEstadoUnidad(estado)}
      </span>
      {estado === "en uso" && (
        <span className="unidad-admin__quien">
          {textoCon("producto.retiradaPor", { nombre: unidad.enUsoPor })}
        </span>
      )}
    </>
  );
}

function EnlaceEditar({ unidad }) {
  return (
    <a
      className="enlace unidad-admin__editar"
      href={`/admin/unidades/${unidad.id}`}
      onClick={alHacerClic}
      aria-label={textoCon("producto.editarUnidadDe", { n: unidad.numero })}
    >
      {texto("producto.editarUnidad")}
    </a>
  );
}

function ListaUnidades({ unidades, nueva }) {
  return (
    <>
      <ul className="unidades-admin">
        {unidades.map((u) => (
          <li
            key={u.id}
            className={
              u.id === nueva
                ? "unidad-admin unidad-admin--nueva"
                : "unidad-admin"
            }
          >
            <span className="unidad-admin__numero">#{u.numero}</span>
            <span className="unidad-admin__datos">
              <span className="unidad-admin__serie">
                {u.serie
                  ? textoCon("producto.serie", { serie: u.serie })
                  : texto("producto.sinSerie")}
              </span>
              <span className="unidad-admin__estado">
                <EstadoUnidad unidad={u} />
              </span>
            </span>
            <EnlaceEditar unidad={u} />
          </li>
        ))}
      </ul>
      <table className="tabla-unidades">
        <thead>
          <tr>
            <th scope="col">{texto("producto.columnaUnidad")}</th>
            <th scope="col">{texto("producto.columnaSerie")}</th>
            <th scope="col">{texto("producto.columnaEstado")}</th>
            <th scope="col" className="tabla-unidades__acciones">
              {texto("producto.columnaAcciones")}
            </th>
          </tr>
        </thead>
        <tbody>
          {unidades.map((u) => (
            <tr
              key={u.id}
              className={u.id === nueva ? "fila-nueva" : undefined}
            >
              <td className="unidad-admin__numero">#{u.numero}</td>
              <td>{u.serie ?? texto("producto.sinSerie")}</td>
              <td>
                <span className="unidad-admin__estado">
                  <EstadoUnidad unidad={u} />
                </span>
              </td>
              <td className="tabla-unidades__acciones">
                <EnlaceEditar unidad={u} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
