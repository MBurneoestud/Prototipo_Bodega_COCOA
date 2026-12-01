import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { pedirCatalogo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { leerRango } from "../reserva/almacen.js";
import { tomarCatalogo } from "../reserva/memoria.js";
import { formatoRango } from "../reserva/fechas.js";
import { BarraSuperior, MensajeCarga, MensajeError } from "./Comunes.jsx";

// Catálogo disponible en tus fechas (Spec 08; HU-2.1, HU-3.2; wireframes
// catalogo-*-movil.svg). Sin botón de agregar ni carrito: llegan con la Spec 09.

// DD-08: este orden.
const PESTANAS = ["camaras", "audio", "luces", "otros", "kits", "espacios"];

const MOTIVO = { "en uso": "catalogo.enUso", mantenimiento: "catalogo.mant" };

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

// Unidades como tallas (S53): las no elegibles se ven, con su motivo.
function TarjetaUnidad({ producto }) {
  const [elegida, setElegida] = useState(null);
  const idRotulo = `unidad-${producto.id}`;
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
    </article>
  );
}

// Selector numérico de 1 a lo libre en tus fechas (DD-09).
function TarjetaCantidad({ producto }) {
  const [n, setN] = useState(1);
  const idRotulo = `cantidad-${producto.id}`;
  const sinLibres = producto.libres < 1;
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
          disabled={sinLibres || n <= 1}
          onClick={() => setN(n - 1)}
        >
          −
        </button>
        <output className="contador__numero" aria-live="polite">
          {sinLibres ? 0 : n}
        </output>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("catalogo.mas")}
          disabled={sinLibres || n >= producto.libres}
          onClick={() => setN(n + 1)}
        >
          +
        </button>
      </div>
      <p className="campo__ayuda">
        {sinLibres
          ? texto("catalogo.sinLibres")
          : textoCon("catalogo.libres", { n: producto.libres })}
      </p>
    </article>
  );
}

function TarjetaKit({ kit }) {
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
    </article>
  );
}

function TarjetaEspacio({ espacio }) {
  return (
    <article className="tarjeta">
      <Fotos nombre={espacio.nombre} fotos={[]} />
      <Encabezado
        nombre={espacio.nombre}
        descripcion={espacio.descripcion}
        estado={espacio.estado}
      />
    </article>
  );
}

function Tarjeta({ pestana, item }) {
  if (pestana === "kits") return <TarjetaKit kit={item} />;
  if (pestana === "espacios") return <TarjetaEspacio espacio={item} />;
  if (item.tipo === "cantidad") return <TarjetaCantidad producto={item} />;
  return <TarjetaUnidad producto={item} />;
}

const cambiarFechas = () => navegar("/fechas");

export function Catalogo() {
  const [rango] = useState(leerRango);
  const [catalogo, setCatalogo] = useState(() => tomarCatalogo(rango));
  const [error, setError] = useState(null);
  const [activa, setActiva] = useState(PESTANAS[0]);

  useEffect(() => {
    if (!rango) navegar("/fechas", { reemplazar: true });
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

  if (!rango) return <BarraSuperior misReservas />;

  const lista = catalogo?.pestanas?.[activa] ?? [];

  return (
    <>
      <BarraSuperior misReservas />
      <main className="contenido contenido--angosto">
        <h1 className="oculto">{texto("catalogo.titulo")}</h1>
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
              onClick={() => setActiva(p)}
            >
              {texto(`catalogo.pestana.${p}`)}
            </button>
          ))}
        </div>

        <div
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
            />
          ))}
        </div>
      </main>
    </>
  );
}
