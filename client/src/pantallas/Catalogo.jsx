import { useEffect, useRef, useState } from "react";
import { nombreEnIdioma, texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { pedirCatalogo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { guardarCarrito, leerCarrito, leerRango } from "../reserva/almacen.js";
import { tomarCatalogo } from "../reserva/memoria.js";
import { formatoRango } from "../reserva/fechas.js";
import { agregarItem, estaEnCarrito } from "../reserva/carrito.js";
import { BarraSuperior, MensajeCarga, MensajeError } from "./Comunes.jsx";
import { BarraCarrito } from "./BarraCarrito.jsx";
import { desplazamientoAlCambiarPestana } from "../catalogo/desplazamiento.js";
import {
  botonEspacio,
  itemDeEspacio,
  opcionesEspacio,
} from "../catalogo/espacios.js";

// Catálogo disponible en tus fechas (Spec 08; HU-2.1, HU-3.2) con el carrito
// (Spec 09; HU-3.3). Wireframes: catalogo-*-movil.svg (Spec 08) y
// tarjeta-*-movil.svg y carrito-barra-movil.svg (Spec 09).
// El botón de cada tarjeta es secundario: el único primario es «Revisar y
// enviar», en la barra inferior.

// DD-08: este orden.
const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];

const MOTIVO = { "en uso": "catalogo.enUso", mantenimiento: "catalogo.mant" };
const MOTIVO_BOTON = {
  "en uso": "catalogo.boton.enUso",
  mantenimiento: "catalogo.boton.mant",
};

function Fotos({ nombre, fotos }) {
  if (fotos.length === 0) {
    return (
      <div className="tarjeta__sin-foto">
        <span>{texto("catalogo.sinFoto")}</span>
      </div>
    );
  }
  return (
    <div
      className={
        fotos.length > 1
          ? "tarjeta__fotos tarjeta__fotos--dos"
          : "tarjeta__fotos"
      }
    >
      {fotos.map((url, i) => (
        <img
          key={url}
          className="tarjeta__foto"
          src={url}
          alt={textoCon("catalogo.foto", { nombre, n: i + 1 })}
          loading="lazy"
        />
      ))}
    </div>
  );
}

function Encabezado({ nombre, descripcion, estado }) {
  const motivo = MOTIVO[estado];
  return (
    <>
      <div className="tarjeta__encabezado">
        <h2 className="tarjeta__nombre">{nombre}</h2>
        {motivo && <span className="pildora-motivo">{texto(motivo)}</span>}
      </div>
      {descripcion && <p className="tarjeta__descripcion">{descripcion}</p>}
    </>
  );
}

// Botón de la tarjeta: nombra lo que agrega o, deshabilitado, dice por qué.
function BotonAgregar({ etiqueta, deshabilitado, alAgregar }) {
  return (
    <button
      type="button"
      className="boton boton--secundario tarjeta__boton"
      disabled={deshabilitado}
      onClick={alAgregar}
    >
      {etiqueta}
    </button>
  );
}

// Unidades como tallas (S53): las no elegibles se ven, con su motivo.
function TarjetaUnidad({ producto, carrito, alAgregar }) {
  const [elegida, setElegida] = useState(null);
  const idRotulo = `unidad-${producto.id}`;
  const unidad = producto.unidades.find((u) => u.id === elegida);
  const enCarrito = unidad && estaEnCarrito(carrito, "unidad", unidad.id);
  const boton = !unidad
    ? { etiqueta: texto("catalogo.boton.elige"), deshabilitado: true }
    : enCarrito
      ? { etiqueta: texto("catalogo.boton.yaEsta"), deshabilitado: true }
      : {
          etiqueta: textoCon("catalogo.boton.unidad", {
            etiqueta: unidad.etiqueta,
          }),
          deshabilitado: false,
        };
  return (
    <article className="tarjeta">
      <Fotos nombre={producto.nombre} fotos={producto.fotos} />
      <Encabezado nombre={producto.nombre} descripcion={producto.descripcion} />
      <p className="selector__rotulo" id={idRotulo}>
        {texto("catalogo.unidad")}
      </p>
      <div className="tallas" role="group" aria-labelledby={idRotulo}>
        {producto.unidades.map((u) => {
          const motivo = MOTIVO[u.estado];
          return (
            <button
              key={u.id}
              type="button"
              className="talla"
              disabled={Boolean(motivo)}
              aria-pressed={elegida === u.id}
              onClick={() => setElegida(elegida === u.id ? null : u.id)}
            >
              <span>{u.etiqueta}</span>
              {motivo && <span className="talla__nota">{texto(motivo)}</span>}
            </button>
          );
        })}
      </div>
      <BotonAgregar
        {...boton}
        alAgregar={() =>
          alAgregar({
            tipo: "unidad",
            id: unidad.id,
            nombre: producto.nombre,
            etiqueta: unidad.etiqueta,
          })
        }
      />
    </article>
  );
}

// Selector numérico de 1 a lo libre en tus fechas (DD-09). Lo que ya está en
// el carrito descuenta de lo que se puede agregar.
function TarjetaCantidad({ producto, carrito, alAgregar }) {
  const [n, setN] = useState(1);
  const idRotulo = `cantidad-${producto.id}`;
  const enCarrito =
    carrito.find((i) => i.tipo === "cantidad" && i.id === producto.id)
      ?.cantidad ?? 0;
  const disponibles = Math.max(0, producto.libres - enCarrito);
  const sinLibres = producto.libres < 1;
  const tope = Math.max(1, disponibles);
  const elegido = Math.min(n, tope);
  const boton = sinLibres
    ? { etiqueta: texto("catalogo.boton.sinLibres"), deshabilitado: true }
    : disponibles < 1
      ? { etiqueta: texto("catalogo.boton.yaEsta"), deshabilitado: true }
      : {
          etiqueta: textoCon("catalogo.boton.cantidad", { n: elegido }),
          deshabilitado: false,
        };
  return (
    <article className="tarjeta">
      <Fotos nombre={producto.nombre} fotos={producto.fotos} />
      <Encabezado nombre={producto.nombre} descripcion={producto.descripcion} />
      <p className="selector__rotulo" id={idRotulo}>
        {texto("catalogo.cantidad")}
      </p>
      <div className="contador" role="group" aria-labelledby={idRotulo}>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("catalogo.menos")}
          disabled={disponibles < 1 || elegido <= 1}
          onClick={() => setN(elegido - 1)}
        >
          −
        </button>
        <output className="contador__numero" aria-live="polite">
          {sinLibres ? 0 : elegido}
        </output>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("catalogo.mas")}
          disabled={disponibles < 1 || elegido >= disponibles}
          onClick={() => setN(elegido + 1)}
        >
          +
        </button>
      </div>
      <p className="campo__ayuda">
        {sinLibres
          ? texto("catalogo.sinLibres")
          : textoCon("catalogo.libres", { n: producto.libres })}
      </p>
      <BotonAgregar
        {...boton}
        alAgregar={() => {
          alAgregar(
            {
              tipo: "cantidad",
              id: producto.id,
              nombre: producto.nombre,
              cantidad: elegido,
            },
            { maximo: producto.libres },
          );
          setN(1);
        }}
      />
    </article>
  );
}

// Kits y espacios: se agregan enteros. Ocupados o en mantenimiento, el botón
// dice por qué no se pueden agregar.
function botonEntero(tipo, item, carrito) {
  if (MOTIVO_BOTON[item.estado]) {
    return { etiqueta: texto(MOTIVO_BOTON[item.estado]), deshabilitado: true };
  }
  if (estaEnCarrito(carrito, tipo, item.id)) {
    return { etiqueta: texto("catalogo.boton.yaEsta"), deshabilitado: true };
  }
  return { etiqueta: texto("catalogo.boton.entero"), deshabilitado: false };
}

function TarjetaKit({ kit, carrito, alAgregar }) {
  return (
    <article className="tarjeta">
      <Fotos nombre={kit.nombre} fotos={kit.foto ? [kit.foto] : []} />
      <Encabezado
        nombre={kit.nombre}
        descripcion={kit.descripcion}
        estado={kit.estado}
      />
      <p className="selector__rotulo">{texto("catalogo.incluye")}</p>
      <ul className="tarjeta__contenido">
        {kit.contenido.map((linea) => (
          <li key={linea.producto}>{textoCon("catalogo.lineaKit", linea)}</li>
        ))}
      </ul>
      <BotonAgregar
        {...botonEntero("kit", kit, carrito)}
        alAgregar={() =>
          alAgregar({ tipo: "kit", id: kit.id, nombre: kit.nombre })
        }
      />
    </article>
  );
}

// Un espacio con estaciones (Spec 23, CA-2.4.4) lleva el selector «Qué
// reservas»: «Completo» y «Est. 1», «Est. 2»…, como tallas. Sin estaciones,
// se agrega entero, como en la Spec 08.
function TarjetaEspacio({ espacio, carrito, alAgregar }) {
  const [elegido, setElegido] = useState(null);
  const conEstaciones = espacio.estaciones?.length > 0;
  const idRotulo = `espacio-${espacio.id}`;
  // El nombre de un espacio se traduce (S50).
  const nombre = nombreEnIdioma(espacio.nombre, espacio.nombreEn);
  return (
    <article className="tarjeta">
      <Fotos nombre={nombre} fotos={espacio.foto ? [espacio.foto] : []} />
      <Encabezado
        nombre={nombre}
        descripcion={espacio.descripcion}
        estado={conEstaciones ? undefined : espacio.estado}
      />
      {conEstaciones ? (
        <>
          <p className="selector__rotulo" id={idRotulo}>
            {texto("catalogo.queReservas")}
          </p>
          <div className="tallas" role="group" aria-labelledby={idRotulo}>
            {opcionesEspacio(espacio).map((o) => (
              <button
                key={o.valor}
                type="button"
                className={
                  o.valor === "completo" ? "talla talla--completo" : "talla"
                }
                disabled={Boolean(o.motivo)}
                aria-pressed={elegido === o.valor}
                onClick={() => setElegido(elegido === o.valor ? null : o.valor)}
              >
                <span>{o.texto}</span>
                {o.motivo && <span className="talla__nota">{o.motivo}</span>}
              </button>
            ))}
          </div>
          <BotonAgregar
            {...botonEspacio(espacio, elegido, carrito)}
            alAgregar={() => alAgregar(itemDeEspacio(espacio, elegido))}
          />
        </>
      ) : (
        <BotonAgregar
          {...botonEntero("espacio", espacio, carrito)}
          alAgregar={() =>
            alAgregar({
              tipo: "espacio",
              id: espacio.id,
              nombre: espacio.nombre,
            })
          }
        />
      )}
    </article>
  );
}

function Tarjeta({ pestana, item, ...resto }) {
  if (pestana === "kits") return <TarjetaKit kit={item} {...resto} />;
  if (pestana === "espacios")
    return <TarjetaEspacio espacio={item} {...resto} />;
  if (item.tipo === "cantidad")
    return <TarjetaCantidad producto={item} {...resto} />;
  return <TarjetaUnidad producto={item} {...resto} />;
}

const cambiarFechas = () => navegar("/fechas");

export function Catalogo() {
  const [rango] = useState(leerRango);
  const [catalogo, setCatalogo] = useState(() => tomarCatalogo(rango));
  const [error, setError] = useState(null);
  const [activa, setActiva] = useState(PESTANAS[0]);
  const [carrito, setCarrito] = useState(leerCarrito);
  const mainRef = useRef(null);
  const cabeceraRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!rango) navegar("/fechas", { reemplazar: true });
  }, [rango]);

  // Alto de la cabecera fija, para que el foco no quede tapado (Spec 17).
  useEffect(() => {
    const cabecera = cabeceraRef.current;
    const main = mainRef.current;
    if (!cabecera || !main || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const medir = () =>
      main.style.setProperty(
        "--alto-cabecera-catalogo",
        `${cabecera.getBoundingClientRect().height}px`,
      );
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(cabecera);
    return () => observador.disconnect();
  }, [rango]);

  useEffect(() => {
    if (!rango || catalogo) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirCatalogo(await tokenActual(), rango);
        if (!vigente) return;
        if (r.status === 200) setCatalogo(r.cuerpo);
        else if (r.status === 400) {
          // El rango guardado ya no sirve (por ejemplo, el retiro pasó).
          const detalles = Object.values(r.cuerpo?.detalles ?? {});
          setError(detalles[0] ?? r.cuerpo?.error);
        } else if (r.status !== 401 && r.status !== 403) {
          setError(r.cuerpo?.error ?? texto("conexion.error"));
        }
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
    })();
    return () => {
      vigente = false;
    };
  }, [rango, catalogo]);

  function alAgregar(item, opciones) {
    const nuevo = agregarItem(carrito, item, opciones);
    setCarrito(nuevo);
    guardarCarrito(nuevo);
  }

  // Con la página bajada, la nueva categoría se ve desde su primera tarjeta,
  // justo debajo de la cabecera fija (Spec 17, CA-17.3).
  function cambiarPestana(p) {
    setActiva(p);
    const panel = panelRef.current;
    const cabecera = cabeceraRef.current;
    if (!panel || !cabecera) return;
    const destino = desplazamientoAlCambiarPestana({
      scrollY: window.scrollY,
      inicioLista: panel.getBoundingClientRect().top + window.scrollY,
      altoCabecera: cabecera.getBoundingClientRect().height,
    });
    if (destino !== null) window.scrollTo({ top: destino });
  }

  if (!rango) return <BarraSuperior misReservas salir />;

  const lista = catalogo?.pestanas?.[activa] ?? [];

  return (
    <>
      <BarraSuperior misReservas salir />
      <main
        ref={mainRef}
        className={
          carrito.length > 0
            ? "contenido contenido--angosto contenido--ancho contenido--con-barra"
            : "contenido contenido--angosto contenido--ancho"
        }
      >
        <h1 className="oculto">{texto("catalogo.titulo")}</h1>
        <div className="catalogo__cabecera" ref={cabeceraRef}>
          <section className="bloque-fechas" aria-labelledby="tus-fechas">
            <div className="bloque-fechas__fila">
              <h2 className="bloque-fechas__rotulo" id="tus-fechas">
                {texto("catalogo.tusFechas")}
              </h2>
              <a className="enlace" href="/fechas" onClick={alHacerClic}>
                {texto("catalogo.cambiar")}
              </a>
            </div>
            <p className="bloque-fechas__rango">
              {formatoRango(rango.inicio, rango.fin)}
            </p>
          </section>

          <div
            className="pestanas"
            role="tablist"
            aria-label={texto("catalogo.pestanas")}
          >
            {PESTANAS.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                id={`pestana-${p}`}
                aria-selected={activa === p}
                aria-controls="panel-catalogo"
                className="pestana"
                onClick={() => cambiarPestana(p)}
              >
                {texto(`catalogo.pestana.${p}`)}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={panelRef}
          id="panel-catalogo"
          role="tabpanel"
          aria-labelledby={`pestana-${activa}`}
          className="panel-catalogo"
        >
          {error && (
            <>
              <MensajeError>{error}</MensajeError>
              <button
                type="button"
                className="boton boton--secundario"
                onClick={cambiarFechas}
              >
                {texto("catalogo.cambiarFechas")}
              </button>
            </>
          )}
          {!catalogo && !error && (
            <MensajeCarga>{texto("catalogo.cargando")}</MensajeCarga>
          )}
          {catalogo && lista.length === 0 && (
            <div className="lista-vacia-accion">
              <p className="lista-vacia">{texto("catalogo.vacia")}</p>
              <button
                type="button"
                className="boton boton--secundario"
                onClick={cambiarFechas}
              >
                {texto("catalogo.cambiarFechas")}
              </button>
            </div>
          )}
          {lista.map((item) => (
            <Tarjeta
              key={`${activa}-${item.id}`}
              pestana={activa}
              item={item}
              carrito={carrito}
              alAgregar={alAgregar}
            />
          ))}
        </div>
      </main>
      <BarraCarrito items={carrito} />
    </>
  );
}
