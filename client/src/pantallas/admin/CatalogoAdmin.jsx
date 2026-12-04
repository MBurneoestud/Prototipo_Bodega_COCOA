import { useEffect, useState } from "react";
import { texto } from "../../textos/index.js";
import { pedirProductosAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic } from "../../navegacion.js";
import { textoNivel } from "../../catalogo/panel.js";
import { BarraPanel, MensajeCarga, MensajeError } from "../Comunes.jsx";

// Pestañas del panel (DD-08, DD-18): sin Kits ni Espacios (HU-2.3, HU-2.4).
const PESTANAS = ["camaras", "audio", "luces", "otros"];

// La pestaña activa sobrevive a ir y volver de un producto en esta sesión.
// shortcut: no va en la URL; la Spec 22 la pasa a ?pestana=.
let ultimaPestana = "camaras";

// «Catálogo» del panel (Spec 21, HU-2.2): pestañas, «Nuevo producto» y la
// lista; en el celular, tarjetas que se tocan enteras; desde 1024 px, tabla.
export function CatalogoAdmin() {
  const [activa, setActiva] = useState(ultimaPestana);
  // undefined = cargando; null = error; arreglo = productos.
  const [productos, setProductos] = useState(undefined);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vigente = true;
    ultimaPestana = activa;
    setProductos(undefined);
    (async () => {
      try {
        const r = await pedirProductosAdmin(await tokenActual(), activa);
        if (!vigente) return;
        if (r.status === 200) {
          setProductos(r.cuerpo.productos);
          return;
        }
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
      if (vigente) setProductos(null);
    })();
    return () => {
      vigente = false;
    };
  }, [activa]);

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--ancho catalogo-admin">
        <h1 className="titulo-pantalla">{texto("catalogoAdmin.titulo")}</h1>
        <a
          className="boton boton--primario boton-ancla"
          href="/admin/catalogo/nuevo"
          onClick={alHacerClic}
        >
          {texto("catalogoAdmin.nuevo")}
        </a>
        <div
          className="pestanas"
          role="tablist"
          aria-label={texto("catalogo.pestanas")}
        >
          {PESTANAS.map((p) => (
            <button
              key={p}
              id={`pestana-${p}`}
              type="button"
              role="tab"
              className="pestana"
              aria-selected={p === activa}
              aria-controls="panel-productos"
              onClick={() => setActiva(p)}
            >
              {texto(`catalogo.pestana.${p}`)}
            </button>
          ))}
        </div>
        <section
          id="panel-productos"
          role="tabpanel"
          aria-labelledby={`pestana-${activa}`}
        >
          {productos === undefined && (
            <MensajeCarga>{texto("catalogoAdmin.cargando")}</MensajeCarga>
          )}
          {productos === null && <MensajeError>{error}</MensajeError>}
          {productos?.length === 0 && (
            <p className="lista-vacia">{texto("catalogoAdmin.vacia")}</p>
          )}
          {productos?.length > 0 && <ListaProductos productos={productos} />}
        </section>
      </main>
    </>
  );
}

function Miniatura({ foto, clase }) {
  return foto ? (
    <img className={clase} src={foto} alt="" />
  ) : (
    <span className={`${clase} ${clase}--sin-foto`}>
      {texto("catalogo.sinFoto")}
    </span>
  );
}

function ListaProductos({ productos }) {
  return (
    <>
      {/* Celular y tableta: tarjetas que se tocan enteras. */}
      <ul className="tarjetas-producto">
        {productos.map((p) => (
          <li key={p.id}>
            <a
              className="tarjeta-producto"
              href={`/admin/catalogo/${p.id}`}
              onClick={alHacerClic}
            >
              <Miniatura foto={p.foto} clase="tarjeta-producto__foto" />
              <span className="tarjeta-producto__datos">
                <span className="tarjeta-producto__nombre">{p.nombre}</span>
                <span className="tarjeta-producto__linea">
                  {p.categoria ?? texto("catalogoAdmin.sinCategoria")}
                </span>
                <span className="tarjeta-producto__linea">{p.resumen}</span>
                {p.nivel && (
                  <span className="etiqueta-nivel">{textoNivel(p.nivel)}</span>
                )}
              </span>
              <span className="tarjeta-producto__flecha" aria-hidden="true">
                ›
              </span>
            </a>
          </li>
        ))}
      </ul>
      {/* Desde 1024 px: tabla. */}
      <table className="tabla-productos">
        <thead>
          <tr>
            <th scope="col">{texto("catalogoAdmin.columnaFoto")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaProducto")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaCategoria")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaNivel")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaUnidades")}</th>
            <th scope="col" className="tabla-productos__acciones">
              {texto("catalogoAdmin.columnaAcciones")}
            </th>
          </tr>
        </thead>
        <tbody>
          {productos.map((p) => (
            <tr key={p.id}>
              <td>
                <Miniatura foto={p.foto} clase="tabla-productos__foto" />
              </td>
              <td className="tabla-productos__nombre">{p.nombre}</td>
              <td>{p.categoria ?? texto("catalogoAdmin.sinCategoria")}</td>
              <td>
                {p.nivel ? (
                  <span className="etiqueta-nivel">{textoNivel(p.nivel)}</span>
                ) : (
                  texto("catalogoAdmin.sinNivelCorto")
                )}
              </td>
              <td>{p.resumen}</td>
              <td className="tabla-productos__acciones">
                <a
                  className="enlace"
                  href={`/admin/catalogo/${p.id}`}
                  onClick={alHacerClic}
                >
                  {texto("catalogoAdmin.ver")}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
