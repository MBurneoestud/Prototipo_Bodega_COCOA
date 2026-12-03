import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { pedirCatalogoReserva } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { recordarEdicion, tomarEdicion } from "../reserva/memoria.js";
import {
  agregarAlBorrador,
  estaEnBorrador,
  itemDeCantidad,
  itemDeUnidad,
  itemEntero,
  notaAlAgregar,
  sePuedeAgregar,
  textoLibre,
  volverAEditar,
} from "../reserva/edicion.js";
import { BarraPanel, MensajeCarga, MensajeError } from "./Comunes.jsx";

// «Agregar un ítem» (Spec 20; HU-4.2, CA-4.2.3, DD-08, DD-17): las pestañas
// del catálogo con lo libre en el rango de la reserva, en tarjetas sin foto.
// Debajo de cada unidad ocupada va de quién es, y la que ya está en la reserva
// dice «esta». Al agregar, se vuelve a «Editar la reserva» con el ítem
// «Nuevo», todavía sin guardar.

const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];

export function AgregarItem({ id }) {
  const reservaId = Number(id);
  const [edicion, setEdicion] = useState(() => tomarEdicion(reservaId));
  const [error, setError] = useState(null);
  const [activa, setActiva] = useState(PESTANAS[0]);
  const editar = `/admin/solicitudes/${reservaId}/editar`;

  // Sin la edición en memoria (recarga o enlace directo), se vuelve a Editar.
  useEffect(() => {
    if (!edicion) navegar(editar, { reemplazar: true });
  }, [edicion, editar]);

  useEffect(() => {
    if (!edicion || edicion.catalogo) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirCatalogoReserva(await tokenActual(), reservaId);
        if (!vigente) return;
        if (r.status === 200) {
          const nueva = { ...edicion, catalogo: r.cuerpo };
          recordarEdicion(nueva);
          setEdicion(nueva);
        } else {
          setError(r.cuerpo?.error ?? texto("conexion.error"));
        }
      } catch {
        if (vigente) setError(texto("conexion.error"));
      }
    })();
    return () => {
      vigente = false;
    };
  }, [edicion, reservaId]);

  if (!edicion) return <BarraPanel activa="solicitudes" />;

  const { reserva, catalogo, borrador } = edicion;

  function volver(evento) {
    evento?.preventDefault();
    navegar(editar);
  }

  function agregar(item) {
    recordarEdicion({
      ...edicion,
      borrador: agregarAlBorrador(borrador, item),
    });
    navegar(editar);
  }

  const lista = catalogo?.pestanas?.[activa] ?? [];

  return (
    <>
      <BarraPanel activa="solicitudes" />
      <main className="contenido contenido--ancho agregar-item">
        <a className="enlace enlace-volver" href={editar} onClick={volver}>
          {volverAEditar(reserva)}
        </a>
        <h1 className="titulo-pantalla">{texto("agregar.titulo")}</h1>
        <p className="agregar-item__rango">{textoLibre(reserva)}</p>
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
              aria-controls="panel-agregar"
              className="pestana"
              onClick={() => setActiva(p)}
            >
              {texto(`catalogo.pestana.${p}`)}
            </button>
          ))}
        </div>
        <div
          id="panel-agregar"
          role="tabpanel"
          aria-labelledby={`pestana-${activa}`}
          className="panel-catalogo"
        >
          {error ? (
            <MensajeError>{error}</MensajeError>
          ) : !catalogo ? (
            <MensajeCarga>{texto("agregar.cargando")}</MensajeCarga>
          ) : lista.length === 0 ? (
            <p className="lista-vacia">{texto("agregar.vacia")}</p>
          ) : (
            lista.map((entrada) => (
              <Tarjeta
                key={`${activa}-${entrada.id}`}
                pestana={activa}
                entrada={entrada}
                borrador={borrador}
                alAgregar={agregar}
              />
            ))
          )}
        </div>
      </main>
    </>
  );
}

function Boton({ etiqueta, deshabilitado, alAgregar }) {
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

function TarjetaUnidad({ producto, borrador, alAgregar }) {
  const [elegida, setElegida] = useState(null);
  const unidad = producto.unidades.find((u) => u.id === elegida);
  const idRotulo = `agregar-unidad-${producto.id}`;
  return (
    <article className="tarjeta tarjeta--sin-foto">
      <h2 className="tarjeta__nombre">{producto.nombre}</h2>
      <p className="selector__rotulo" id={idRotulo}>
        {texto("catalogo.unidad")}
      </p>
      <div className="tallas" role="group" aria-labelledby={idRotulo}>
        {producto.unidades.map((u) => {
          const nota = notaAlAgregar(borrador, u);
          return (
            <button
              key={u.id}
              type="button"
              className="talla"
              disabled={!sePuedeAgregar(borrador, u)}
              aria-pressed={elegida === u.id}
              onClick={() => setElegida(elegida === u.id ? null : u.id)}
            >
              <span>{u.etiqueta}</span>
              {nota && <span className="talla__nota">{nota}</span>}
            </button>
          );
        })}
      </div>
      <Boton
        etiqueta={
          unidad
            ? textoCon("catalogo.boton.unidad", { etiqueta: unidad.etiqueta })
            : texto("catalogo.boton.elige")
        }
        deshabilitado={!unidad}
        alAgregar={() => alAgregar(itemDeUnidad(producto, unidad))}
      />
    </article>
  );
}

function TarjetaCantidad({ producto, borrador, alAgregar }) {
  const [n, setN] = useState(1);
  const yaEsta = estaEnBorrador(borrador, "cantidad", producto.id);
  const libres = producto.libres;
  const elegido = Math.min(n, Math.max(libres, 1));
  const idRotulo = `agregar-cantidad-${producto.id}`;
  const etiqueta = yaEsta
    ? texto("agregar.yaEsta")
    : libres < 1
      ? texto("catalogo.boton.sinLibres")
      : textoCon("catalogo.boton.cantidad", { n: elegido });
  return (
    <article className="tarjeta tarjeta--sin-foto">
      <h2 className="tarjeta__nombre">{producto.nombre}</h2>
      <p className="selector__rotulo" id={idRotulo}>
        {texto("catalogo.cantidad")}
      </p>
      <div className="contador" role="group" aria-labelledby={idRotulo}>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("catalogo.menos")}
          disabled={yaEsta || elegido <= 1}
          onClick={() => setN(elegido - 1)}
        >
          −
        </button>
        <output className="contador__numero" aria-live="polite">
          {libres < 1 ? 0 : elegido}
        </output>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("catalogo.mas")}
          disabled={yaEsta || elegido >= libres}
          onClick={() => setN(elegido + 1)}
        >
          +
        </button>
      </div>
      <Boton
        etiqueta={etiqueta}
        deshabilitado={yaEsta || libres < 1}
        alAgregar={() => alAgregar(itemDeCantidad(producto, elegido))}
      />
    </article>
  );
}

// Un kit o un espacio: se agrega entero. Si está en uso, dice de quién.
function TarjetaEntera({ tipo, entrada, borrador, alAgregar }) {
  const yaEsta = estaEnBorrador(borrador, tipo, entrada.id);
  const motivo =
    entrada.estado === "en uso"
      ? (entrada.quien ?? texto("catalogo.enUso"))
      : entrada.estado === "mantenimiento"
        ? texto("catalogo.mant")
        : null;
  const etiqueta = yaEsta
    ? texto("agregar.yaEsta")
    : entrada.estado === "en uso"
      ? texto("agregar.enUso")
      : entrada.estado === "mantenimiento"
        ? texto("catalogo.boton.mant")
        : texto("catalogo.boton.entero");
  return (
    <article className="tarjeta tarjeta--sin-foto">
      <div className="tarjeta__encabezado">
        <h2 className="tarjeta__nombre">{entrada.nombre}</h2>
        {motivo && <span className="pildora-motivo">{motivo}</span>}
      </div>
      <Boton
        etiqueta={etiqueta}
        deshabilitado={yaEsta || entrada.estado !== "disponible"}
        alAgregar={() => alAgregar(itemEntero(tipo, entrada))}
      />
    </article>
  );
}

function Tarjeta({ pestana, entrada, ...resto }) {
  if (pestana === "kits")
    return <TarjetaEntera tipo="kit" entrada={entrada} {...resto} />;
  if (pestana === "espacios")
    return <TarjetaEntera tipo="espacio" entrada={entrada} {...resto} />;
  if (entrada.tipo === "cantidad")
    return <TarjetaCantidad producto={entrada} {...resto} />;
  return <TarjetaUnidad producto={entrada} {...resto} />;
}
