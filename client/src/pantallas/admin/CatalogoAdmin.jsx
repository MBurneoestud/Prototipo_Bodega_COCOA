import { useEffect, useState } from "react";
import { texto } from "../../textos/index.js";
import { pedirKitsAdmin, pedirProductosAdmin } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic, navegar } from "../../navegacion.js";
import { textoNivel } from "../../catalogo/panel.js";
import {
  textoContenido,
  textoPiezas,
  textoResumenKit,
} from "../../catalogo/kits.js";
import {
  BarraPanel,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";

// Pestañas del panel (DD-08, DD-18, DD-19): sin Espacios (HU-2.4).
const PESTANAS = ["camaras", "audio", "luces", "otros", "kits"];

// La pestaña activa va en la URL (/admin/catalogo?pestana=kits, Spec 22).
export const rutaCatalogo = (pestana) =>
  pestana && pestana !== "camaras"
    ? `/admin/catalogo?pestana=${pestana}`
    : "/admin/catalogo";

// «Catálogo» del panel (Spec 21, HU-2.2; Spec 22, HU-2.3): pestañas, el botón
// primario («Nuevo producto» o, en Kits, «Nuevo kit») y la lista; en el
// celular, tarjetas que se tocan enteras; desde 1024 px, tabla. `pestana`
// viene de la URL; `aviso` ({ exito, resaltar }) es el mensaje con el que se
// vuelve después de crear un kit.
export function CatalogoAdmin({ pestana, aviso = null, alLeerAviso }) {
  const activa = PESTANAS.includes(pestana) ? pestana : "camaras";
  const kits = activa === "kits";
  // undefined = cargando; null = error; arreglo = productos o kits.
  const [lista, setLista] = useState(undefined);
  const [error, setError] = useState(null);
  // El mensaje y el kit resaltado duran hasta la siguiente acción.
  const [exito, setExito] = useState(aviso?.exito ?? null);
  const [resaltado, setResaltado] = useState(aviso?.resaltar ?? null);

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en el estado.
  }, []);

  function elegir(p) {
    if (p === activa) return;
    setExito(null);
    setResaltado(null);
    navegar(rutaCatalogo(p), { reemplazar: true });
  }

  useEffect(() => {
    let vigente = true;
    setLista(undefined);
    (async () => {
      try {
        const token = await tokenActual();
        const r = kits
          ? await pedirKitsAdmin(token)
          : await pedirProductosAdmin(token, activa);
        if (!vigente) return;
        if (r.status === 200) {
          setLista(kits ? r.cuerpo.kits : r.cuerpo.productos);
          return;
        }
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
      if (vigente) setLista(null);
    })();
    return () => {
      vigente = false;
    };
  }, [activa, kits]);

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--ancho catalogo-admin">
        <h1 className="titulo-pantalla">{texto("catalogoAdmin.titulo")}</h1>
        <a
          className="boton boton--primario boton-ancla"
          href={kits ? "/admin/kits/nuevo" : "/admin/catalogo/nuevo"}
          onClick={alHacerClic}
        >
          {texto(kits ? "catalogoAdmin.nuevoKit" : "catalogoAdmin.nuevo")}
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
              onClick={() => elegir(p)}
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
          {exito && <MensajeExito>{exito}</MensajeExito>}
          {lista === undefined && (
            <MensajeCarga>
              {texto(
                kits ? "catalogoAdmin.cargandoKits" : "catalogoAdmin.cargando",
              )}
            </MensajeCarga>
          )}
          {lista === null && <MensajeError>{error}</MensajeError>}
          {lista?.length === 0 && (
            <p className="lista-vacia">
              {texto(kits ? "catalogoAdmin.vaciaKits" : "catalogoAdmin.vacia")}
            </p>
          )}
          {lista?.length > 0 &&
            (kits ? (
              <ListaKits kits={lista} resaltado={resaltado} />
            ) : (
              <ListaProductos productos={lista} />
            ))}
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

// Pestaña Kits (Spec 22, DD-19): foto o «Sin foto», nombre propio y resumen.
// El kit recién creado se resalta con borde de 2 px hasta la siguiente acción.
function ListaKits({ kits, resaltado }) {
  return (
    <>
      <ul className="tarjetas-producto">
        {kits.map((k) => (
          <li key={k.id}>
            <a
              className={
                k.id === resaltado
                  ? "tarjeta-producto tarjeta-producto--nueva"
                  : "tarjeta-producto"
              }
              href={`/admin/kits/${k.id}`}
              onClick={alHacerClic}
            >
              <Miniatura foto={k.foto} clase="tarjeta-producto__foto" />
              <span className="tarjeta-producto__datos">
                <span className="tarjeta-producto__nombre">{k.nombre}</span>
                <span className="tarjeta-producto__linea">
                  {textoResumenKit(k.contenido)}
                </span>
              </span>
              <span className="tarjeta-producto__flecha" aria-hidden="true">
                ›
              </span>
            </a>
          </li>
        ))}
      </ul>
      <table className="tabla-productos tabla-kits">
        <thead>
          <tr>
            <th scope="col">{texto("catalogoAdmin.columnaFoto")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaKit")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaContenido")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaPiezas")}</th>
            <th scope="col" className="tabla-productos__acciones">
              {texto("catalogoAdmin.columnaAcciones")}
            </th>
          </tr>
        </thead>
        <tbody>
          {kits.map((k) => (
            <tr
              key={k.id}
              className={k.id === resaltado ? "fila-nueva" : undefined}
            >
              <td>
                <Miniatura foto={k.foto} clase="tabla-productos__foto" />
              </td>
              <td className="tabla-productos__nombre">{k.nombre}</td>
              <td className="tabla-kits__contenido">
                {textoContenido(k.contenido)}
              </td>
              <td className="tabla-kits__piezas">
                {textoPiezas(k.contenido.reduce((s, c) => s + c.cantidad, 0))}
              </td>
              <td className="tabla-productos__acciones">
                <a
                  className="enlace"
                  href={`/admin/kits/${k.id}`}
                  onClick={alHacerClic}
                >
                  {texto("catalogoAdmin.verKit")}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
