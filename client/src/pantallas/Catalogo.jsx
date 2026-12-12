import { useEffect, useRef, useState } from "react";
import { idioma, nombreEnIdioma, texto, textoCon } from "../textos/index.js";
import {
  PESTANAS,
  buscarEnCatalogo,
  normalizarBusqueda,
} from "../catalogo/busqueda.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { pedirCatalogo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  abrirPantallaReserva,
  guardarCarrito,
  leerCarrito,
  leerRango,
} from "../reserva/almacen.js";
import {
  carritoVencido,
  marcarVencido,
  olvidarVencido,
  tomarCatalogo,
} from "../reserva/memoria.js";
import {
  etiquetaDia,
  formatoRango,
  partesIso,
  textoHorario,
} from "../reserva/fechas.js";
import {
  agregarItem,
  estaEnCarrito,
  itemsNoLibres,
  quitarItem,
  textoNoLibres,
} from "../reserva/carrito.js";
import {
  RUTA_FECHAS,
  RUTA_NUEVA,
  RUTA_REVISAR,
  almacenAdmin,
  leerReservaAdmin,
  tieneDestinatario,
} from "../reserva/reservaAdmin.js";
import { BarraSuperior, MensajeCarga, MensajeError } from "./Comunes.jsx";
import { BarraAdmin, ReservaPara } from "./ParaQuien.jsx";
import { BarraCarrito } from "./BarraCarrito.jsx";
import { desplazamientoAlCambiarPestana } from "../catalogo/desplazamiento.js";
import {
  botonEspacio,
  itemDeEspacio,
  opcionesEspacio,
  todoOcupado,
} from "../catalogo/espacios.js";

// Catálogo disponible en tus fechas (Spec 08; HU-2.1, HU-3.2) con el carrito
// (Spec 09; HU-3.3). Wireframes: catalogo-*-movil.svg (Spec 08) y
// tarjeta-*-movil.svg y carrito-barra-movil.svg (Spec 09).
// El botón de cada tarjeta es secundario: el único primario es «Revisar y
// enviar», en la barra inferior.

const MOTIVO = {
  "en uso": "catalogo.enUso",
  mantenimiento: "catalogo.mant",
  "faltan piezas": "catalogo.faltanPiezas", // Spec 25 (CA-3.2.5)
};
const MOTIVO_BOTON = {
  "en uso": "catalogo.boton.enUso",
  mantenimiento: "catalogo.boton.mant",
  "faltan piezas": "catalogo.boton.faltanPiezas",
};

// «! ninguno libre en tus fechas» o «! solo 1 libre en tus fechas» debajo de
// una línea del kit a la que no le alcanzan los libres (Spec 25), o null.
function notaLinea({ cantidad, libres }) {
  if (libres == null || libres >= cantidad) return null;
  if (libres === 0) return texto("catalogo.ningunoLibre");
  return textoCon(libres === 1 ? "catalogo.soloLibre" : "catalogo.soloLibres", {
    n: libres,
  });
}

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

// `horario`: tramos del horario especial del ítem (Spec 24), o nada si usa el general.
// `rotulo`: en un resultado de la búsqueda, su pestaña en gris (Spec 31).
function Encabezado({
  nombre,
  descripcion,
  estado,
  horario,
  fuera = false,
  rotulo,
}) {
  const motivo = fuera ? "catalogo.fueraDeHorario" : MOTIVO[estado];
  return (
    <>
      {rotulo && <p className="tarjeta__pestana">{rotulo}</p>}
      <div className="tarjeta__encabezado">
        <h2 className="tarjeta__nombre">{nombre}</h2>
        {motivo && <span className="pildora-motivo">{texto(motivo)}</span>}
      </div>
      {descripcion && <p className="tarjeta__descripcion">{descripcion}</p>}
      {horario && (
        <p className="tarjeta__horario">
          {textoCon("catalogo.horario", { horario: textoHorario(horario) })}
        </p>
      )}
    </>
  );
}

// Un ítem con horario especial cuyas fechas no caen en él: se ve, pero no se
// elige (DD-21). La API rechaza igual una solicitud con él (CA-2.6.4).
function TarjetaFuera({ nombre, fotos, item, rotulo }) {
  return (
    <article className="tarjeta">
      <Fotos nombre={nombre} fotos={fotos} />
      <Encabezado
        nombre={nombre}
        descripcion={item.descripcion}
        horario={item.horario}
        fuera
        rotulo={rotulo}
      />
      <p className="campo__ayuda">{texto("catalogo.fueraAyuda")}</p>
      <BotonAgregar etiqueta={texto("catalogo.boton.fuera")} deshabilitado />
    </article>
  );
}

// Botón de la tarjeta: nombra lo que agrega o, deshabilitado, dice por qué.
// Spec 29: en la reserva del admin (`alQuitar`), lo ya agregado (`quitar`, su
// clave) muestra «En la reserva» y el enlace «Quitar de la reserva».
function BotonAgregar({
  etiqueta,
  deshabilitado,
  alAgregar,
  quitar,
  alQuitar,
}) {
  if (quitar && alQuitar) {
    return (
      <div className="tarjeta__en-reserva">
        <p className="tarjeta__en-reserva-etiqueta">
          {texto("nueva.enLaReserva")}
        </p>
        <button
          type="button"
          className="enlace boton-enlace"
          onClick={() => alQuitar(quitar)}
        >
          {texto("nueva.quitarDeLaReserva")}
        </button>
      </div>
    );
  }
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
function TarjetaUnidad({ producto, carrito, alAgregar, alQuitar, rotulo }) {
  const [elegida, setElegida] = useState(null);
  const idRotulo = `unidad-${producto.id}`;
  const unidad = producto.unidades.find((u) => u.id === elegida);
  const enCarrito = unidad && estaEnCarrito(carrito, "unidad", unidad.id);
  const boton = !unidad
    ? { etiqueta: texto("catalogo.boton.elige"), deshabilitado: true }
    : enCarrito
      ? {
          etiqueta: texto("catalogo.boton.yaEsta"),
          deshabilitado: true,
          quitar: `unidad-${unidad.id}`,
        }
      : {
          etiqueta: textoCon("catalogo.boton.unidad", {
            etiqueta: unidad.etiqueta,
          }),
          deshabilitado: false,
        };
  return (
    <article className="tarjeta">
      <Fotos nombre={producto.nombre} fotos={producto.fotos} />
      <Encabezado
        nombre={producto.nombre}
        descripcion={producto.descripcion}
        horario={producto.horario}
        rotulo={rotulo}
      />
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
        alQuitar={alQuitar}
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
function TarjetaCantidad({ producto, carrito, alAgregar, alQuitar, rotulo }) {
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
      ? {
          etiqueta: texto("catalogo.boton.yaEsta"),
          deshabilitado: true,
          quitar: `cantidad-${producto.id}`,
        }
      : {
          etiqueta: textoCon("catalogo.boton.cantidad", { n: elegido }),
          deshabilitado: false,
        };
  return (
    <article className="tarjeta">
      <Fotos nombre={producto.nombre} fotos={producto.fotos} />
      <Encabezado
        nombre={producto.nombre}
        descripcion={producto.descripcion}
        horario={producto.horario}
        rotulo={rotulo}
      />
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
        alQuitar={alQuitar}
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
    return {
      etiqueta: texto("catalogo.boton.yaEsta"),
      deshabilitado: true,
      quitar: `${tipo}-${item.id}`,
    };
  }
  return { etiqueta: texto("catalogo.boton.entero"), deshabilitado: false };
}

function TarjetaKit({ kit, carrito, alAgregar, alQuitar, rotulo }) {
  return (
    <article className="tarjeta">
      <Fotos nombre={kit.nombre} fotos={kit.foto ? [kit.foto] : []} />
      <Encabezado
        nombre={kit.nombre}
        descripcion={kit.descripcion}
        estado={kit.estado}
        rotulo={rotulo}
      />
      <p className="selector__rotulo">{texto("catalogo.incluye")}</p>
      <ul className="tarjeta__contenido">
        {kit.contenido.map((linea) => {
          const nota = notaLinea(linea);
          return (
            <li key={linea.producto}>
              {textoCon("catalogo.lineaKit", linea)}
              {nota && <span className="tarjeta__falta">! {nota}</span>}
            </li>
          );
        })}
      </ul>
      <BotonAgregar
        {...botonEntero("kit", kit, carrito)}
        alQuitar={alQuitar}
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
function TarjetaEspacio({ espacio, carrito, alAgregar, alQuitar, rotulo }) {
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
        estado={
          !conEstaciones || todoOcupado(espacio) ? espacio.estado : undefined
        }
        horario={espacio.horario}
        rotulo={rotulo}
      />
      {/* Spec 29 (RN-32): solo llega en el catálogo de la reserva del admin. */}
      {espacio.soloProfesores && (
        <>
          <p className="tarjeta__solo-profesores">
            <span className="pildora-motivo">
              {texto("nueva.soloProfesores")}
            </span>
          </p>
          <p className="campo__ayuda">{texto("nueva.soloProfesoresAyuda")}</p>
        </>
      )}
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
            alQuitar={alQuitar}
            alAgregar={() => alAgregar(itemDeEspacio(espacio, elegido))}
          />
        </>
      ) : (
        <BotonAgregar
          {...botonEntero("espacio", espacio, carrito)}
          alQuitar={alQuitar}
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
  if (item.fueraDeHorario) {
    const espacio = pestana === "espacios";
    return (
      <TarjetaFuera
        item={item}
        rotulo={resto.rotulo}
        nombre={
          espacio ? nombreEnIdioma(item.nombre, item.nombreEn) : item.nombre
        }
        fotos={item.fotos ?? (item.foto ? [item.foto] : [])}
      />
    );
  }
  if (pestana === "kits") return <TarjetaKit kit={item} {...resto} />;
  if (pestana === "espacios")
    return <TarjetaEspacio espacio={item} {...resto} />;
  if (item.tipo === "cantidad")
    return <TarjetaCantidad producto={item} {...resto} />;
  return <TarjetaUnidad producto={item} {...resto} />;
}

// «Buscar en el catálogo» (Spec 31, DD-28): filtra en cada pulsación. Con
// texto, borde de 2 px y «×» de 44 px; Escape lo vacía (lo hace el navegador
// en un campo de búsqueda).
function CampoBusqueda({ valor, alCambiar, alBorrar, campoRef }) {
  return (
    <div className="campo busqueda">
      <label className="campo__etiqueta" htmlFor="busqueda-catalogo">
        {texto("busqueda.etiqueta")}
      </label>
      <div className="busqueda__fila">
        <input
          ref={campoRef}
          id="busqueda-catalogo"
          type="search"
          className={
            valor
              ? "campo__control busqueda__campo--con-texto"
              : "campo__control"
          }
          placeholder={texto("busqueda.ejemplo")}
          autoComplete="off"
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
        />
        {valor && (
          <button
            type="button"
            className="busqueda__borrar"
            aria-label={texto("busqueda.borrar")}
            onClick={alBorrar}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

// Resultados de la búsqueda, con la tarjeta de su pestaña y la pestaña en gris
// arriba del nombre. Sin resultados, cómo volver al catálogo completo.
function Resultados({ resultados, carrito, alAgregar, alVerTodo }) {
  if (resultados.length === 0) {
    return (
      <div className="lista-vacia-accion">
        <p className="lista-vacia">{texto("busqueda.ayudaVacia")}</p>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={alVerTodo}
        >
          {texto("busqueda.verTodo")}
        </button>
      </div>
    );
  }
  return resultados.map(({ pestana, item }) => (
    <Tarjeta
      key={`${pestana}-${item.id}`}
      pestana={pestana}
      item={item}
      carrito={carrito}
      alAgregar={alAgregar}
      rotulo={texto(`catalogo.pestana.${pestana}`)}
    />
  ));
}

// El día del rango que solo abre espacios: el que cae en fin de semana, o el
// del retiro. shortcut: supone el general de lunes a viernes, como el texto del
// aviso; si el admin abre otros días, la API tendría que mandar el día.
function diaSoloEspacios(rango) {
  const fechas = [partesIso(rango.inicio).fecha, partesIso(rango.fin).fecha];
  const finDeSemana = (f) =>
    [0, 6].includes(new Date(`${f}T12:00:00Z`).getUTCDay());
  return fechas.find(finDeSemana) ?? fechas[0];
}

// Spec 29 (`admin`): el catálogo de la reserva que arma el admin, con los
// espacios «Solo profesores y admin», en su propio almacén y sin vencimiento.
export function Catalogo({ admin = false } = {}) {
  const [almacen] = useState(() => (admin ? almacenAdmin() : undefined));
  const [reservaAdmin] = useState(() => (admin ? leerReservaAdmin() : null));
  const rutaFechas = admin ? RUTA_FECHAS : "/fechas";
  const cambiarFechas = () => navegar(rutaFechas);
  const [rango] = useState(() => leerRango(almacen));
  // Antes de leer el carrito: si venció, se lee ya vacío (Spec 26, DD-23).
  const [vencido, setVencido] = useState(() => {
    if (admin) return false;
    if (abrirPantallaReserva()) marcarVencido();
    return carritoVencido();
  });
  const [catalogo, setCatalogo] = useState(() => tomarCatalogo(rango));
  const [error, setError] = useState(null);
  // La pestaña activa no cambia mientras se busca: al borrar, se vuelve a ella.
  const [activa, setActiva] = useState(PESTANAS[0]);
  // Spec 31: solo en el estado de la pantalla, nunca guardada (DD-28).
  const [busqueda, setBusqueda] = useState("");
  const campoBusquedaRef = useRef(null);
  const [carrito, setCarrito] = useState(() => leerCarrito(almacen));
  const mainRef = useRef(null);
  const cabeceraRef = useRef(null);
  const panelRef = useRef(null);
  const destino =
    admin && !tieneDestinatario(reservaAdmin)
      ? RUTA_NUEVA
      : !rango
        ? rutaFechas
        : null;

  useEffect(() => {
    if (destino) navegar(destino, { reemplazar: true });
  }, [destino]);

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
    if (destino || catalogo) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirCatalogo(await tokenActual(), rango, admin);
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
  }, [rango, catalogo, destino, admin]);

  // El aviso de vencimiento dura hasta la siguiente acción.
  function olvidarAviso() {
    if (!vencido) return;
    setVencido(false);
    olvidarVencido();
  }

  function alAgregar(item, opciones) {
    olvidarAviso();
    const nuevo = agregarItem(carrito, item, opciones);
    setCarrito(nuevo);
    guardarCarrito(nuevo, almacen);
  }

  // Solo en la reserva del admin: «Quitar de la reserva» desde la tarjeta.
  function alQuitar(clave) {
    const nuevo = quitarItem(carrito, clave);
    setCarrito(nuevo);
    guardarCarrito(nuevo, almacen);
  }

  // Con la página bajada, la nueva categoría se ve desde su primera tarjeta,
  // justo debajo de la cabecera fija (Spec 17, CA-17.3).
  function cambiarPestana(p) {
    olvidarAviso();
    setBusqueda(""); // tocar una pestaña borra la búsqueda (Spec 31)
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

  const barra = admin ? (
    <BarraAdmin reserva={reservaAdmin} />
  ) : (
    <BarraSuperior misReservas salir />
  );
  if (destino) return barra;

  // Un día de solo espacios (Spec 24, DD-21): solo las pestañas que llegan.
  const visibles = catalogo?.soloEspacios
    ? PESTANAS.filter((p) => p in catalogo.pestanas)
    : PESTANAS;
  const pestana = visibles.includes(activa) ? activa : visibles[0];
  const lista = catalogo?.pestanas?.[pestana] ?? [];
  // Spec 31: con texto, los resultados de todas las pestañas (null sin buscar).
  const buscado = admin ? "" : normalizarBusqueda(busqueda);
  const resultados =
    buscado && catalogo
      ? buscarEnCatalogo(catalogo.pestanas, busqueda, idioma)
      : null;
  function borrarBusqueda() {
    setBusqueda("");
    campoBusquedaRef.current?.focus();
  }
  // Líneas del carrito que no están libres en este rango (Spec 26, CA-3.3.7).
  const noLibres = catalogo
    ? itemsNoLibres(carrito, catalogo.pestanas).length
    : 0;

  return (
    <>
      {barra}
      <main
        ref={mainRef}
        className={
          carrito.length > 0
            ? "contenido contenido--angosto contenido--ancho contenido--con-barra"
            : "contenido contenido--angosto contenido--ancho"
        }
      >
        {admin ? (
          <h1 className="titulo-pantalla">{texto("nueva.catalogoTitulo")}</h1>
        ) : (
          <h1 className="oculto">{texto("catalogo.titulo")}</h1>
        )}
        <div className="catalogo__cabecera" ref={cabeceraRef}>
          {admin && <ReservaPara reserva={reservaAdmin} />}
          <section className="bloque-fechas" aria-labelledby="tus-fechas">
            <div className="bloque-fechas__fila">
              <h2 className="bloque-fechas__rotulo" id="tus-fechas">
                {texto(admin ? "nueva.fechas" : "catalogo.tusFechas")}
              </h2>
              <a className="enlace" href={rutaFechas} onClick={alHacerClic}>
                {texto("catalogo.cambiar")}
              </a>
            </div>
            <p className="bloque-fechas__rango">
              {formatoRango(rango.inicio, rango.fin)}
            </p>
          </section>

          {vencido && <p className="aviso-gris">{texto("carrito.vencido")}</p>}
          {noLibres > 0 && (
            <MensajeError>
              {textoNoLibres("catalogo", noLibres)}
              <br />
              <a
                className="enlace mensaje-error__accion"
                href={admin ? RUTA_REVISAR : "/revisar"}
                onClick={alHacerClic}
              >
                {texto("catalogo.revisarReserva")}
              </a>
            </MensajeError>
          )}

          {!admin && (
            <CampoBusqueda
              valor={busqueda}
              alCambiar={setBusqueda}
              alBorrar={borrarBusqueda}
              campoRef={campoBusquedaRef}
            />
          )}

          <div
            className={resultados ? "pestanas pestanas--buscando" : "pestanas"}
            role="tablist"
            aria-label={texto("catalogo.pestanas")}
          >
            {visibles.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                id={`pestana-${p}`}
                aria-selected={!resultados && pestana === p}
                aria-controls="panel-catalogo"
                className="pestana"
                onClick={() => cambiarPestana(p)}
              >
                {texto(`catalogo.pestana.${p}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Siempre en la página, para que el lector anuncie cada cambio. */}
        {!admin && (
          <p
            className={
              resultados?.length === 0
                ? "busqueda__contador busqueda__contador--vacia"
                : "busqueda__contador"
            }
            aria-live="polite"
          >
            {resultados &&
              (resultados.length === 0
                ? textoCon("busqueda.sinResultados", {
                    texto: busqueda.trim(),
                  })
                : textoCon(
                    resultados.length === 1
                      ? "busqueda.unResultado"
                      : "busqueda.resultados",
                    { n: resultados.length, texto: busqueda.trim() },
                  ))}
          </p>
        )}

        <div
          ref={panelRef}
          id="panel-catalogo"
          // Mientras se busca, ninguna pestaña está activa: no es su panel.
          role={resultados ? undefined : "tabpanel"}
          aria-labelledby={resultados ? undefined : `pestana-${pestana}`}
          className="panel-catalogo"
        >
          {resultados ? (
            <Resultados
              resultados={resultados}
              carrito={carrito}
              alAgregar={alAgregar}
              alVerTodo={borrarBusqueda}
            />
          ) : (
            <>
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
              {catalogo?.soloEspacios && (
                <p className="aviso-gris">
                  {textoCon("catalogo.soloEspacios", {
                    dia: etiquetaDia(diaSoloEspacios(rango)),
                  })}
                </p>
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
                  key={`${pestana}-${item.id}`}
                  pestana={pestana}
                  item={item}
                  carrito={carrito}
                  alAgregar={alAgregar}
                  alQuitar={admin ? alQuitar : undefined}
                />
              ))}
            </>
          )}
        </div>
      </main>
      <BarraCarrito items={carrito} noLibres={noLibres} admin={admin} />
    </>
  );
}
