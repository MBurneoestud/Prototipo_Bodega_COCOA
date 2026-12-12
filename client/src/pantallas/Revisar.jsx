import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import {
  crearReservaAdmin,
  enviarSolicitud,
  pedirCatalogo,
} from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  abrirPantallaReserva,
  guardarCarrito,
  guardarNota,
  leerCarrito,
  leerNota,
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
  RUTA_CATALOGO,
  RUTA_FECHAS,
  RUTA_NUEVA,
  almacenAdmin,
  borrarReservaAdmin,
  cuerpoReservaAdmin,
  guardarNotaAdmin,
  leerReservaAdmin,
  lineaChoque,
  mensajeCreada,
  mensajeNoCreada,
  tieneDestinatario,
} from "../reserva/reservaAdmin.js";
import {
  BarraSuperior,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";
import { BarraAdmin, CancelarReservaAdmin, ReservaPara } from "./ParaQuien.jsx";

// «Revisar y enviar» (Spec 09; HU-3.3, HU-3.4; wireframes revisar-*-movil.svg).
// La clave de envío se crea al abrir la pantalla y se reutiliza si se reintenta:
// la API devuelve la misma reserva si llega dos veces (DD-05, CA-3.4.4).
// Spec 29 (`admin`): «Revisar y crear» de la reserva que arma el admin
// (wireframes revisar-movil.svg y choque-movil.svg). La clave es la de la
// reserva guardada; la nota del profesor no puede quedar vacía (CA-4.5.4).
// Al crearla, `alCrear(mensaje, id)` vuelve a Solicitudes.

const esClaveDeItem = (campo) =>
  /^(unidad|cantidad|kit|espacio)-\d+$/.test(campo);

const total = (items) => {
  const { piezas } = resumenCarrito(items);
  return piezas === 1
    ? texto("revisar.totalUno")
    : textoCon("revisar.total", { n: piezas });
};

export function Revisar({ admin = false, alCrear } = {}) {
  const [almacen] = useState(() => (admin ? almacenAdmin() : undefined));
  const [reservaAdmin] = useState(() => (admin ? leerReservaAdmin() : null));
  // Spec 26 (DD-23): si el carrito venció, se lee vacío y se va al catálogo,
  // que muestra el aviso.
  useState(() => {
    if (!admin && abrirPantallaReserva()) marcarVencido();
  });
  const [rango] = useState(() => leerRango(almacen));
  const [carrito, setCarrito] = useState(() => leerCarrito(almacen));
  // Catálogo del rango, para señalar lo que ya no está libre (CA-3.3.7).
  const [catalogo, setCatalogo] = useState(() => tomarCatalogo(rango));
  const [clave] = useState(() =>
    admin ? reservaAdmin.clave : crypto.randomUUID(),
  );
  // La del estudiante se guarda mientras se escribe, para que vuelva igual
  // desde las políticas (Spec 33).
  const [nota, setNota] = useState(() =>
    admin ? (reservaAdmin.nota ?? "") : leerNota(),
  );
  const [errorNota, setErrorNota] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [fallos, setFallos] = useState({});
  const deProfesor = admin && reservaAdmin.para === "profesor";

  const destino =
    admin && !tieneDestinatario(reservaAdmin)
      ? RUTA_NUEVA
      : !rango
        ? admin
          ? RUTA_FECHAS
          : "/fechas"
        : carrito.length === 0
          ? admin
            ? RUTA_CATALOGO
            : "/catalogo"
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
        const r = await pedirCatalogo(await tokenActual(), rango, admin);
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
  }, [rango, catalogo, admin]);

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
    guardarCarrito(nuevo, almacen);
    setFallos(({ [claveItem(item)]: _quitado, ...resto }) => resto);
  }

  function cambiarNota(valor) {
    setNota(valor);
    setErrorNota(null);
    if (admin) guardarNotaAdmin(valor);
    else guardarNota(valor);
  }

  // 400 o 409: los mensajes de cada ítem debajo de él, la nota debajo de la
  // nota y el resto arriba.
  function mostrarErrores(r) {
    const detalles = r.cuerpo?.detalles ?? {};
    const deItems = Object.fromEntries(
      Object.entries(detalles)
        .filter(([campo]) => esClaveDeItem(campo))
        .map(([campo, m]) => [campo, admin ? lineaChoque(m) : m]),
    );
    const otros = Object.entries(detalles)
      .filter(
        ([campo]) => !esClaveDeItem(campo) && !(admin && campo === "nota"),
      )
      .map(([, mensaje]) => mensaje);
    setFallos(deItems);
    if (admin && detalles.nota) setErrorNota(detalles.nota);
    const mensaje = otros[0] ?? r.cuerpo?.error ?? texto("conexion.error");
    setError(admin && r.status === 409 ? mensajeNoCreada(mensaje) : mensaje);
  }

  async function enviar() {
    if (enviando || noLibres > 0) return;
    if (deProfesor && nota.trim() === "") {
      setErrorNota(texto("nueva.profesorVacio"));
      return;
    }
    setEnviando(true);
    setError(null);
    setErrorNota(null);
    setFallos({});
    try {
      const token = await tokenActual();
      const items = itemsParaEnviar(carrito);
      const r = admin
        ? await crearReservaAdmin(
            token,
            cuerpoReservaAdmin({ ...reservaAdmin, rango, clave }, nota, items),
          )
        : await enviarSolicitud(token, {
            inicio: rango.inicio,
            fin: rango.fin,
            nota,
            clave,
            items,
          });
      if (r.status === 201 || r.status === 200) {
        if (admin) {
          borrarReservaAdmin();
          alCrear(mensajeCreada(r.cuerpo.reserva), r.cuerpo.reserva.id);
          return;
        }
        vaciarCarrito();
        recordarEnviada(r.cuerpo.reserva);
        navegar("/enviada");
        return;
      }
      if (r.status === 400 || r.status === 409) {
        mostrarErrores(r);
      } else if (r.status !== 401 && r.status !== 403) {
        setError(
          r.cuerpo?.error ??
            texto(admin ? "nueva.errorConexion" : "conexion.error"),
        );
      }
    } catch {
      setError(texto(admin ? "nueva.errorConexion" : "conexion.error"));
    }
    setEnviando(false);
  }

  const barra = admin ? (
    <BarraAdmin reserva={reservaAdmin} />
  ) : (
    <BarraSuperior misReservas salir />
  );

  if (destino) {
    return (
      <>
        {barra}
        <main className="contenido">
          <MensajeCarga>{texto("sesion.cargando")}</MensajeCarga>
        </main>
      </>
    );
  }

  // En la de un profesor, el recuadro sigue a la nota mientras se corrige.
  const para =
    deProfesor && nota.trim() !== "" ? { ...reservaAdmin, nota } : reservaAdmin;

  return (
    <>
      {barra}
      <main className="contenido contenido--angosto">
        {admin && (
          <a
            className="enlace enlace-volver"
            href={RUTA_CATALOGO}
            onClick={alHacerClic}
          >
            {texto("nueva.seguirAgregando")}
          </a>
        )}
        <h1 className="titulo-pantalla">
          {texto(admin ? "nueva.revisar" : "revisar.titulo")}
        </h1>
        {error && <MensajeError>{error}</MensajeError>}

        {admin && <ReservaPara reserva={para} />}
        <section className="bloque-fechas" aria-labelledby="tus-fechas">
          <div className="bloque-fechas__fila">
            <h2 className="bloque-fechas__rotulo" id="tus-fechas">
              {texto(admin ? "nueva.fechas" : "catalogo.tusFechas")}
            </h2>
            <a
              className="enlace"
              href={admin ? RUTA_FECHAS : "/fechas"}
              onClick={alHacerClic}
            >
              {texto(admin ? "nueva.cambiarFechas" : "catalogo.cambiar")}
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
          {textoCon(admin ? "nueva.laReserva" : "revisar.tuReserva", {
            total: total(carrito),
          })}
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
            {texto(deProfesor ? "nueva.nota" : "revisar.nota")}
          </label>
          <textarea
            id="nota"
            className={
              errorNota
                ? "campo__control campo__control--area campo__control--error"
                : "campo__control campo__control--area"
            }
            rows={4}
            maxLength={500}
            value={nota}
            disabled={enviando}
            aria-invalid={errorNota ? true : undefined}
            aria-describedby="nota-ayuda"
            onChange={(e) => cambiarNota(e.target.value)}
          />
          {errorNota ? (
            <p className="campo__error" id="nota-ayuda" role="alert">
              <IconoError className="campo__icono" />
              <span>{errorNota}</span>
            </p>
          ) : (
            <p className="campo__ayuda" id="nota-ayuda">
              {texto(
                deProfesor ? "nueva.notaProfesorAyuda" : "revisar.notaAyuda",
              )}
            </p>
          )}
        </div>

        {admin && <p className="campo__ayuda">{texto("nueva.creaAprobada")}</p>}
        {!admin && (
          <a
            className="enlace enlace-politicas"
            href="/politicas"
            onClick={alHacerClic}
          >
            {texto("politicas.ver")}
          </a>
        )}
        <button
          type="button"
          className="boton boton--primario"
          disabled={enviando || noLibres > 0}
          aria-describedby={noLibres > 0 ? "enviar-ayuda" : undefined}
          onClick={enviar}
        >
          {admin
            ? texto(enviando ? "nueva.creando" : "nueva.crear")
            : texto(enviando ? "revisar.enviando" : "revisar.boton")}
        </button>
        {noLibres > 0 && (
          <p className="campo__ayuda" id="enviar-ayuda">
            {textoNoLibres("ayuda", noLibres)}
          </p>
        )}
        {admin && (
          <CancelarReservaAdmin reserva={reservaAdmin} disabled={enviando} />
        )}
      </main>
    </>
  );
}
