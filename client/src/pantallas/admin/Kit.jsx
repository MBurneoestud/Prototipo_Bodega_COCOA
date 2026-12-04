import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { pedirKitAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic } from "../../navegacion.js";
import {
  BarraPanel,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";
import { rutaCatalogo } from "./CatalogoAdmin.jsx";

// Datos de un kit del panel (GET /api/admin/kits/:id).
// Devuelve [kit, error]: kit undefined mientras carga; sin `id`, null.
export function useKit(id) {
  const [kit, setKit] = useState(id == null ? null : undefined);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (id == null) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirKitAdmin(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setKit(r.cuerpo);
          return;
        }
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
      if (vigente) setKit(null);
    })();
    return () => {
      vigente = false;
    };
  }, [id]);
  return [kit, error];
}

// Pantalla de un kit (Spec 22, CA-2.3.2, DD-19): foto, nombre, descripción,
// «Editar kit» y el contenido con la cantidad delante. `aviso`
// ({ exito, error, quitados }) es el mensaje con el que se llega del formulario.
export function Kit({ id, aviso = null, alLeerAviso }) {
  const [kit, errorCarga] = useKit(id);
  const [avisoVisible] = useState(aviso);

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en el estado.
  }, []);

  const quitados = avisoVisible?.quitados ?? [];

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido">
        <div className="pantalla-cuenta kit-admin">
          {avisoVisible?.exito && (
            <MensajeExito>{avisoVisible.exito}</MensajeExito>
          )}
          {avisoVisible?.error && (
            <MensajeError>{avisoVisible.error}</MensajeError>
          )}
          <a
            className="enlace enlace-volver"
            href={rutaCatalogo("kits")}
            onClick={alHacerClic}
          >
            {texto("kit.volver")}
          </a>
          {kit === undefined && (
            <MensajeCarga>{texto("kit.cargando")}</MensajeCarga>
          )}
          {kit === null && <MensajeError>{errorCarga}</MensajeError>}
          {kit && (
            <>
              <section
                className="producto-admin__datos"
                aria-labelledby="titulo-kit"
              >
                {kit.foto ? (
                  <img className="tarjeta__foto" src={kit.foto} alt="" />
                ) : (
                  <div className="tarjeta__sin-foto">
                    {texto("catalogo.sinFoto")}
                  </div>
                )}
                <h1
                  className="titulo-pantalla producto-admin__nombre"
                  id="titulo-kit"
                >
                  {kit.nombre}
                </h1>
                <p className="producto-admin__categoria">
                  {texto("kit.subtitulo")}
                </p>
                {kit.descripcion && (
                  <p className="producto-admin__descripcion">
                    {kit.descripcion}
                  </p>
                )}
                <a
                  className="boton boton--secundario boton-ancla"
                  href={`/admin/kits/${kit.id}/editar`}
                  onClick={alHacerClic}
                >
                  {texto("kit.editar")}
                </a>
              </section>
              <section aria-labelledby="titulo-contenido">
                <h2 className="titulo-seccion" id="titulo-contenido">
                  {textoCon("kit.contenido", { n: kit.contenido.length })}
                </h2>
                <ul className="contenido-kit">
                  {kit.contenido.map((c) => (
                    <li key={c.productoId} className="unidad-admin">
                      <span className="unidad-admin__datos">
                        <span className="contenido-kit__producto">
                          {textoCon("catalogo.lineaKit", {
                            cantidad: c.cantidad,
                            producto: c.producto,
                          })}
                        </span>
                        <span className="producto-admin__categoria">
                          {c.categoria ?? texto("catalogoAdmin.sinCategoria")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="campo__ayuda">{texto("kit.asignacion")}</p>
                {quitados.length > 0 && (
                  <p className="producto-admin__bajas">
                    {textoCon("kit.yaNoEsta", {
                      productos: quitados.join(", "),
                    })}
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
