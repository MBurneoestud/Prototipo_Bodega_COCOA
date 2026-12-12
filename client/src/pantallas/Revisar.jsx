import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { enviarSolicitud, pedirCatalogo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  abrirPantallaReserva,
  guardarCarrito,
  leerCarrito,
  leerRango,
  vaciarCarrito,
} from "../reserva/almacen.js";
import {
  claveItem,
  etiqueta,
  itemsNoLibres,
  itemsParaEnviar,
  quitarItem,
  resumenCarrito,
  textoMotivo,
  textoNoLibres,
} from "../reserva/carrito.js";
import { formatoRango } from "../reserva/fechas.js";
import {
  marcarVencido,
  recordarCatalogo,
  recordarEnviada,
  tomarCatalogo,
} from "../reserva/memoria.js";
import {
  BarraSuperior,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";

// «Revisar y enviar» (Spec 09; HU-3.3, HU-3.4; wireframes revisar-*-movil.svg).
// La clave de envío se crea al abrir la pantalla y se reutiliza si se reintenta:
// la API devuelve la misma reserva si llega dos veces (DD-05, CA-3.4.4).

const esClaveDeItem = (campo) =>
  /^(unidad|cantidad|kit|espacio)-\d+$/.test(campo);

const total = (items) => {
  const { piezas } = resumenCarrito(items);
  return piezas === 1
    ? texto("revisar.totalUno")
    : textoCon("revisar.total", { n: piezas });
};

export function Revisar() {
  // Spec 26 (DD-23): si el carrito venció, se lee vacío y se va al catálogo,
  // que muestra el aviso.
  useState(() => {
    if (abrirPantallaReserva()) marcarVencido();
  });
  const [rango] = useState(leerRango);
  const [carrito, setCarrito] = useState(leerCarrito);
  // Catálogo del rango, para señalar lo que ya no está libre (CA-3.3.7).
  const [catalogo, setCatalogo] = useState(() => tomarCatalogo(rango));
  const [clave] = useState(() => crypto.randomUUID());
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [fallos, setFallos] = useState({});

  const destino = !rango
    ? "/fechas"
    : carrito.length === 0
      ? "/catalogo"
      : null;
  useEffect(() => {
    if (destino) navegar(destino, { reemplazar: true });
  }, [destino]);

  // Si falla, no se marca nada: al enviar, la API vuelve a revisar (CA-3.4.3).
  useEffect(() => {
    if (!rango || catalogo) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirCatalogo(await tokenActual(), rango);
        if (vigente && r.status === 200) {
          recordarCatalogo(rango, r.cuerpo);
          setCatalogo(r.cuerpo);
        }
      } catch {
        // sin conexión: se envía igual y la API nombra lo que no está libre
      }
    })();
    return () => {
      vigente = false;
    };
  }, [rango, catalogo]);

  const marcas = Object.fromEntries(
    (catalogo ? itemsNoLibres(carrito, catalogo.pestanas) : []).map((m) => [
      m.clave,
      textoMotivo(m.motivo),
    ]),
  );
  const noLibres = Object.keys(marcas).length;

  function quitar(item) {
    const nuevo = quitarItem(carrito, claveItem(item));
    setCarrito(nuevo);
    guardarCarrito(nuevo);
    setFallos(({ [claveItem(item)]: _quitado, ...resto }) => resto);
  }

  async function enviar() {
    if (enviando || noLibres > 0) return;
    setEnviando(true);
    setError(null);
    setFallos({});
    try {
      const r = await enviarSolicitud(await tokenActual(), {
        inicio: rango.inicio,
        fin: rango.fin,
        nota,
        clave,
        items: itemsParaEnviar(carrito),
      });
      if (r.status === 201 || r.status === 200) {
        vaciarCarrito();
        recordarEnviada(r.cuerpo.reserva);
        navegar("/enviada");
        return;
      }
      if (r.status === 400 || r.status === 409) {
        const detalles = r.cuerpo?.detalles ?? {};
        const deItems = Object.fromEntries(
          Object.entries(detalles).filter(([campo]) => esClaveDeItem(campo)),
        );
        const otros = Object.entries(detalles)
          .filter(([campo]) => !esClaveDeItem(campo))
          .map(([, mensaje]) => mensaje);
        setFallos(deItems);
        setError(otros[0] ?? r.cuerpo?.error ?? texto("conexion.error"));
      } else if (r.status !== 401 && r.status !== 403) {
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      }
    } catch {
      setError(texto("conexion.error"));
    }
    setEnviando(false);
  }

  if (destino) {
    return (
      <>
        <BarraSuperior misReservas salir />
        <main className="contenido">
          <MensajeCarga>{texto("sesion.cargando")}</MensajeCarga>
        </main>
      </>
    );
  }

  return (
    <>
      <BarraSuperior misReservas salir />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("revisar.titulo")}</h1>
        {error && <MensajeError>{error}</MensajeError>}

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
        {noLibres > 0 && (
          <MensajeError>{textoNoLibres("revisar", noLibres)}</MensajeError>
        )}

        <h2 className="titulo-lista">
          {textoCon("revisar.tuReserva", { total: total(carrito) })}
        </h2>
        <ul className="lista-items">
          {carrito.map((item) => {
            // Lo que dijo la API al enviar manda sobre lo que marca el catálogo.
            const fallo = fallos[claveItem(item)] ?? marcas[claveItem(item)];
            const nombre = etiqueta(item);
            return (
              <li
                key={claveItem(item)}
                className={
                  fallo
                    ? "lista-items__fila lista-items__fila--fallo"
                    : "lista-items__fila"
                }
              >
                <div className="lista-items__texto">
                  <span className="lista-items__nombre">{nombre}</span>
                  {fallo && (
                    <span className="lista-items__fallo">
                      <IconoError className="campo__icono" />
                      <span>{fallo}</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="enlace boton-enlace"
                  disabled={enviando}
                  aria-label={textoCon("revisar.quitarItem", {
                    etiqueta: nombre,
                  })}
                  onClick={() => quitar(item)}
                >
                  {texto("revisar.quitar")}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="campo campo-nota">
          <label className="campo__etiqueta" htmlFor="nota">
            {texto("revisar.nota")}
          </label>
          <textarea
            id="nota"
            className="campo__control campo__control--area"
            rows={4}
            maxLength={500}
            value={nota}
            disabled={enviando}
            aria-describedby="nota-ayuda"
            onChange={(e) => setNota(e.target.value)}
          />
          <p className="campo__ayuda" id="nota-ayuda">
            {texto("revisar.notaAyuda")}
          </p>
        </div>

        <button
          type="button"
          className="boton boton--primario"
          disabled={enviando || noLibres > 0}
          aria-describedby={noLibres > 0 ? "enviar-ayuda" : undefined}
          onClick={enviar}
        >
          {enviando ? texto("revisar.enviando") : texto("revisar.boton")}
        </button>
        {noLibres > 0 && (
          <p className="campo__ayuda" id="enviar-ayuda">
            {textoNoLibres("ayuda", noLibres)}
          </p>
        )}
      </main>
    </>
  );
}
