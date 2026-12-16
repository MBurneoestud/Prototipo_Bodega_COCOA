import { useEffect, useRef, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import {
  buscarCatalogoAdmin,
  pedirEspaciosAdmin,
  pedirKitsAdmin,
  pedirProductosAdmin,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { alHacerClic, navegar } from "../../navegacion.js";
import {
  claseEstadoUnidad,
  textoEstadoUnidad,
  textoNivel,
  textoResumenProducto,
} from "../../catalogo/panel.js";
import {
  textoContenido,
  textoPiezas,
  textoResumenKit,
} from "../../catalogo/kits.js";
import { textoEstaciones } from "../../catalogo/espacios.js";
// DD-20: «· estación 3» en el idioma de la pantalla, como en la bandeja.
import { etiquetaItem } from "../../reserva/bandeja.js";
import {
  BarraPanel,
  CampoBusqueda,
  ContadorBusqueda,
  MensajeCarga,
  MensajeError,
  MensajeExito,
  SinResultados,
} from "../Comunes.jsx";

// Pestañas del panel (DD-08, DD-18, DD-19, DD-20).
const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];

// Lo que cambia según la pestaña: el primario, a dónde lleva y los textos.
const PROPIAS = {
  kits: {
    nuevo: "/admin/kits/nuevo",
    textoNuevo: "catalogoAdmin.nuevoKit",
    cargando: "catalogoAdmin.cargandoKits",
    vacia: "catalogoAdmin.vaciaKits",
    pedir: (token) => pedirKitsAdmin(token),
    lista: (cuerpo) => cuerpo.kits,
  },
  espacios: {
    nuevo: "/admin/espacios/nuevo",
    textoNuevo: "catalogoAdmin.nuevoEspacio",
    cargando: "catalogoAdmin.cargandoEspacios",
    vacia: "catalogoAdmin.vaciaEspacios",
    pedir: (token) => pedirEspaciosAdmin(token),
    lista: (cuerpo) => cuerpo.espacios,
  },
};
const PRODUCTOS = {
  nuevo: "/admin/catalogo/nuevo",
  textoNuevo: "catalogoAdmin.nuevo",
  cargando: "catalogoAdmin.cargando",
  vacia: "catalogoAdmin.vacia",
  pedir: (token, pestana) => pedirProductosAdmin(token, pestana),
  lista: (cuerpo) => cuerpo.productos,
};

// La pestaña activa va en la URL (/admin/catalogo?pestana=kits, Spec 22).
export const rutaCatalogo = (pestana) =>
  pestana && pestana !== "camaras"
    ? `/admin/catalogo?pestana=${pestana}`
    : "/admin/catalogo";

// «Catálogo» del panel (Spec 21, HU-2.2; Spec 22, HU-2.3; Spec 23, HU-2.4):
// pestañas, el botón primario («Nuevo producto», «Nuevo kit» o «Nuevo
// espacio») y la lista; en el celular, tarjetas que se tocan enteras; desde
// 1024 px, tabla. `pestana` viene de la URL; `aviso` ({ exito, resaltar }) es
// el mensaje con el que se vuelve después de crear un kit o un espacio.
export function CatalogoAdmin({ pestana, aviso = null, alLeerAviso }) {
  const activa = PESTANAS.includes(pestana) ? pestana : "camaras";
  const propia = PROPIAS[activa] ?? PRODUCTOS;
  // undefined = cargando; null = error; arreglo = productos, kits o espacios.
  // Va con su pestaña: al cambiar, la lista anterior no se dibuja con la nueva.
  const [cargada, setCargada] = useState({ de: null, lista: undefined });
  const lista = cargada.de === activa ? cargada.lista : undefined;
  const setLista = (valor) => setCargada({ de: activa, lista: valor });
  const [error, setError] = useState(null);
  // El mensaje y el kit resaltado duran hasta la siguiente acción.
  const [exito, setExito] = useState(aviso?.exito ?? null);
  const [resaltado, setResaltado] = useState(aviso?.resaltar ?? null);
  // Spec 34: el mensaje de la importación va arriba, debajo del título.
  const [exitoArriba] = useState(Boolean(aviso?.arriba));

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en el estado.
  }, []);

  // Spec 32 (CA-4.10.2): no se guarda al cambiar de sección del panel.
  const [busqueda, setBusqueda] = useState("");
  const campoRef = useRef(null);
  const buscado = busqueda.trim();
  // La respuesta va con su texto: mientras no llega la del texto actual,
  // «Buscando…» (DD-05). null = no se pudo buscar.
  const [respuesta, setRespuesta] = useState({ de: null, cuerpo: undefined });
  const resultado = respuesta.de === buscado ? respuesta.cuerpo : undefined;
  const n = cuantos(resultado);

  useEffect(() => {
    if (!buscado) return;
    let vigente = true;
    // 300 ms después de la última pulsación; las que llegan tarde se descartan.
    const espera = setTimeout(async () => {
      let cuerpo = null;
      let falla = texto("conexion.error");
      try {
        const r = await buscarCatalogoAdmin(await tokenActual(), buscado);
        if (r.status === 200) cuerpo = r.cuerpo;
        else falla = r.cuerpo?.error ?? falla;
      } catch {
        // sin conexión: el mensaje de siempre
      }
      if (vigente) setRespuesta({ de: buscado, cuerpo, falla });
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [buscado]);

  function borrarBusqueda() {
    setBusqueda("");
    campoRef.current?.focus();
  }

  // Tocar una pestaña borra la búsqueda y abre esa pestaña.
  function elegir(p) {
    setBusqueda("");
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
        const r = await propia.pedir(await tokenActual(), activa);
        if (!vigente) return;
        if (r.status === 200) {
          setLista(propia.lista(r.cuerpo));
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
  }, [activa, propia]);

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--ancho catalogo-admin">
        {/* Spec 40 (DD-35): «Reporte de uso», a la derecha del título. */}
        <div className="titulo-con-accion">
          <h1 className="titulo-pantalla">{texto("catalogoAdmin.titulo")}</h1>
          <a
            className="enlace"
            href="/admin/catalogo/reporte"
            onClick={alHacerClic}
          >
            {texto("reporte.enlace")}
          </a>
        </div>
        {exito && exitoArriba && <MensajeExito>{exito}</MensajeExito>}
        <div className="catalogo-admin__acciones">
          <a
            className="boton boton--primario boton-ancla"
            href={propia.nuevo}
            onClick={alHacerClic}
          >
            {texto(propia.textoNuevo)}
          </a>
          {/* Spec 34 (DD-31): debajo en el celular, a la izquierda en la computadora. */}
          <a
            className="boton boton--secundario boton-ancla"
            href="/admin/catalogo/importar"
            onClick={alHacerClic}
          >
            {texto("importar.boton")}
          </a>
        </div>
        <CampoBusqueda
          id="busqueda-catalogo-admin"
          etiqueta={texto("busqueda.etiqueta")}
          valor={busqueda}
          alCambiar={setBusqueda}
          alBorrar={borrarBusqueda}
          campoRef={campoRef}
          panel
        />
        <div
          className={buscado ? "pestanas pestanas--buscando" : "pestanas"}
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
              aria-selected={!buscado && p === activa}
              aria-controls="panel-productos"
              onClick={() => elegir(p)}
            >
              {texto(`catalogo.pestana.${p}`)}
            </button>
          ))}
        </div>
        {/* Siempre en la página, para que el lector anuncie cada cambio. */}
        <ContadorBusqueda
          buscado={buscado}
          n={n}
          sinResultados="busquedaPanel.sinCatalogo"
          vaciaEnNegrita
          titulo={
            resultado?.tipo === "unidad" &&
            textoCon("busquedaPanel.unidades", { numero: resultado.numero, n })
          }
        />
        <section
          id="panel-productos"
          // Mientras se busca, ninguna pestaña está activa: no es su panel.
          role={buscado ? undefined : "tabpanel"}
          aria-labelledby={buscado ? undefined : `pestana-${activa}`}
        >
          {exito && !exitoArriba && <MensajeExito>{exito}</MensajeExito>}
          {buscado ? (
            <ResultadosBusqueda
              resultado={resultado}
              error={respuesta.falla}
              alVerTodo={borrarBusqueda}
            />
          ) : (
            <>
              {lista === undefined && (
                <MensajeCarga>{texto(propia.cargando)}</MensajeCarga>
              )}
              {lista === null && <MensajeError>{error}</MensajeError>}
              {lista?.length === 0 && (
                <p className="lista-vacia">{texto(propia.vacia)}</p>
              )}
              {lista?.length > 0 &&
                (activa === "kits" ? (
                  <ListaKits kits={lista} resaltado={resaltado} />
                ) : activa === "espacios" ? (
                  <ListaEspacios espacios={lista} resaltado={resaltado} />
                ) : (
                  <ListaProductos productos={lista} />
                ))}
            </>
          )}
        </section>
      </main>
    </>
  );
}

// Spec 32: «#3» → las unidades con ese número; otro texto → los productos,
// kits y espacios con su tarjeta o su fila de siempre.
// Cuántos resultados hay, o null mientras busca o si falló.
function cuantos(resultado) {
  if (!resultado) return null;
  return resultado.tipo === "unidad"
    ? resultado.unidades.length
    : resultado.productos.length +
        resultado.kits.length +
        resultado.espacios.length;
}

function ResultadosBusqueda({ resultado, error, alVerTodo }) {
  if (resultado === undefined) {
    return <MensajeCarga>{texto("busquedaPanel.buscando")}</MensajeCarga>;
  }
  if (resultado === null) return <MensajeError>{error}</MensajeError>;
  return (
    <>
      {cuantos(resultado) === 0 ? (
        <SinResultados
          ayuda={texto("busqueda.ayudaVacia")}
          verTodo={texto("busqueda.verTodo")}
          alVerTodo={alVerTodo}
        />
      ) : resultado.tipo === "unidad" ? (
        <UnidadesConNumero unidades={resultado.unidades} />
      ) : (
        <div className="resultados-panel">
          {resultado.productos.length > 0 && (
            <ListaProductos productos={resultado.productos} />
          )}
          {resultado.kits.length > 0 && <ListaKits kits={resultado.kits} />}
          {resultado.espacios.length > 0 && (
            <ListaEspacios espacios={resultado.espacios} />
          )}
        </div>
      )}
    </>
  );
}

// Estado de la pantalla de producto: «En uso» con «retirada por Ana».
function EstadoUnidadBuscada({ unidad }) {
  const estado = unidad.estado === "en_uso" ? "en uso" : unidad.estado;
  return (
    <span className="unidad-admin__estado">
      <span className={claseEstadoUnidad(estado)}>
        {textoEstadoUnidad(estado)}
      </span>
      {unidad.retiradaPor && (
        <span className="unidad-admin__quien">
          {textoCon("producto.retiradaPor", { nombre: unidad.retiradaPor })}
        </span>
      )}
    </span>
  );
}

function EditarUnidad({ unidad }) {
  return (
    <a
      className="enlace unidad-admin__editar"
      href={`/admin/unidades/${unidad.id}`}
      onClick={alHacerClic}
      aria-label={`${texto("producto.editarUnidad")} ${etiquetaItem(unidad.nombre)}`}
    >
      {texto("producto.editarUnidad")}
    </a>
  );
}

// Celular: tarjetas con nombre, pestaña, estado y «Editar». Desde 1024 px,
// tabla con Unidad, Pestaña, Estado y «Editar».
function UnidadesConNumero({ unidades }) {
  return (
    <>
      <ul className="unidades-admin">
        {unidades.map((u) => (
          <li key={u.id} className="unidad-admin">
            <span className="unidad-admin__datos">
              <span className="unidad-admin__nombre">
                {etiquetaItem(u.nombre)}
              </span>
              <span className="tarjeta__pestana">
                {texto(`catalogo.pestana.${u.grupo}`)}
              </span>
              <EstadoUnidadBuscada unidad={u} />
            </span>
            <EditarUnidad unidad={u} />
          </li>
        ))}
      </ul>
      <table className="tabla-unidades">
        <thead>
          <tr>
            <th scope="col">{texto("producto.columnaUnidad")}</th>
            <th scope="col">{texto("busquedaPanel.columnaPestana")}</th>
            <th scope="col">{texto("producto.columnaEstado")}</th>
            <th scope="col" className="tabla-unidades__acciones">
              {texto("producto.columnaAcciones")}
            </th>
          </tr>
        </thead>
        <tbody>
          {unidades.map((u) => (
            <tr key={u.id}>
              <td className="unidad-admin__nombre">{etiquetaItem(u.nombre)}</td>
              <td>{texto(`catalogo.pestana.${u.grupo}`)}</td>
              <td>
                <EstadoUnidadBuscada unidad={u} />
              </td>
              <td className="tabla-unidades__acciones">
                <EditarUnidad unidad={u} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
                <span className="tarjeta-producto__linea">
                  {textoResumenProducto(p.resumen)}
                </span>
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
              <td>{textoResumenProducto(p.resumen)}</td>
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

// Pestaña Espacios (Spec 23, DD-20): foto o «Sin foto», nombre, estaciones y,
// si corresponde, «Solo profesores y admin». El recién creado va resaltado.
function ListaEspacios({ espacios, resaltado }) {
  const solo = (
    <span className="etiqueta-nivel">{texto("espacio.soloProfesores")}</span>
  );
  return (
    <>
      <ul className="tarjetas-producto">
        {espacios.map((e) => (
          <li key={e.id}>
            <a
              className={
                e.id === resaltado
                  ? "tarjeta-producto tarjeta-producto--nueva"
                  : "tarjeta-producto"
              }
              href={`/admin/espacios/${e.id}`}
              onClick={alHacerClic}
            >
              <Miniatura foto={e.foto} clase="tarjeta-producto__foto" />
              <span className="tarjeta-producto__datos">
                <span className="tarjeta-producto__nombre">{e.nombre}</span>
                <span className="tarjeta-producto__linea">
                  {textoEstaciones(e.estaciones)}
                </span>
                {e.soloProfesoresAdmin && solo}
              </span>
              <span className="tarjeta-producto__flecha" aria-hidden="true">
                ›
              </span>
            </a>
          </li>
        ))}
      </ul>
      <table className="tabla-productos">
        <thead>
          <tr>
            <th scope="col">{texto("catalogoAdmin.columnaFoto")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaEspacio")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaEstaciones")}</th>
            <th scope="col">{texto("catalogoAdmin.columnaQuien")}</th>
            <th scope="col" className="tabla-productos__acciones">
              <span className="oculto">
                {texto("catalogoAdmin.columnaAcciones")}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {espacios.map((e) => (
            <tr
              key={e.id}
              className={e.id === resaltado ? "fila-nueva" : undefined}
            >
              <td>
                <Miniatura foto={e.foto} clase="tabla-productos__foto" />
              </td>
              <td className="tabla-productos__nombre">{e.nombre}</td>
              <td>{e.estaciones || texto("catalogoAdmin.ninguna")}</td>
              <td>
                {e.soloProfesoresAdmin ? solo : texto("catalogoAdmin.todos")}
              </td>
              <td className="tabla-productos__acciones">
                <a
                  className="enlace"
                  href={`/admin/espacios/${e.id}`}
                  onClick={alHacerClic}
                >
                  {texto("catalogoAdmin.verEspacio")}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
