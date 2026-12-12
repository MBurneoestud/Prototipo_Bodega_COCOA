import { useEffect, useMemo, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { pedirCatalogo, pedirHorario } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  abrirPantallaReserva,
  guardarRango,
  leerCarrito,
  leerRango,
} from "../reserva/almacen.js";
import {
  marcarVencido,
  olvidarVencido,
  recordarCatalogo,
} from "../reserva/memoria.js";
import { resumenCarrito, textoConItems } from "../reserva/carrito.js";
import {
  aIso,
  etiquetaDia,
  formatoRango,
  franjaPasada,
  franjas,
  partesIso,
  proximosDias,
} from "../reserva/fechas.js";
import {
  RUTA_CATALOGO,
  RUTA_NUEVA,
  almacenAdmin,
  leerReservaAdmin,
  tieneDestinatario,
} from "../reserva/reservaAdmin.js";
import {
  BarraSuperior,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";
import {
  BarraAdmin,
  CancelarReservaAdmin,
  ReservaPara,
  VolverAlOrigen,
} from "./ParaQuien.jsx";

// «Tus fechas» (Spec 08, HU-3.1; wireframes fechas-*-movil.svg).
// Un selector abierto a la vez: primero el día, después la hora. El cliente no
// valida el orden ni el horario: pide el catálogo a la API y muestra sus 400
// debajo de cada campo (detalles.inicio → Retiro; fin y rango → Devolución).

const CAMPOS = [
  { id: "inicio", clave: "fechas.retiro" },
  { id: "fin", clave: "fechas.devolucion" },
];

// Rango guardado → { inicio: { fecha, hora }, fin: { fecha, hora } }.
function seleccionInicial(almacen) {
  const rango = leerRango(almacen);
  return {
    inicio: rango ? partesIso(rango.inicio) : null,
    fin: rango ? partesIso(rango.fin) : null,
  };
}

const completo = (valor) => Boolean(valor?.fecha && valor?.hora);

function ErrorCampo({ id, mensajes }) {
  if (mensajes.length === 0) return null;
  return (
    <div id={`${id}-error`} role="alert">
      {mensajes.map((m) => (
        <p key={m} className="campo__error">
          <IconoError className="campo__icono" />
          <span>{m}</span>
        </p>
      ))}
    </div>
  );
}

// Spec 29 (`admin`): las fechas de la reserva que arma el admin, en su propio
// almacén (sessionStorage), con «Reserva para» arriba y sin vencimiento.
export function Fechas({ admin = false } = {}) {
  const [almacen] = useState(() => (admin ? almacenAdmin() : undefined));
  const [reservaAdmin] = useState(() => (admin ? leerReservaAdmin() : null));
  const sinDestinatario = admin && !tieneDestinatario(reservaAdmin);
  // Spec 26 (DD-23): si el carrito venció y hay fechas, se va al catálogo con
  // el aviso. Sin fechas, el aviso espera a que se abra el catálogo.
  const [vencio] = useState(() => {
    if (admin) return false;
    const v = abrirPantallaReserva();
    if (v) marcarVencido();
    return v && leerRango() !== null;
  });
  const [piezas] = useState(() =>
    admin ? 0 : resumenCarrito(leerCarrito()).piezas,
  );
  const [calendario, setCalendario] = useState(null);
  const [errorCarga, setErrorCarga] = useState(null);
  const [seleccion, setSeleccion] = useState(() => seleccionInicial(almacen));
  const [abierto, setAbierto] = useState(null);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (vencio) navegar("/catalogo", { reemplazar: true });
    if (sinDestinatario) navegar(RUTA_NUEVA, { reemplazar: true });
  }, [vencio, sinDestinatario]);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const r = await pedirHorario(await tokenActual());
        if (!activo) return;
        if (r.status === 200) setCalendario(r.cuerpo);
        else setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (activo) setErrorCarga(texto("conexion.error"));
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  const dias = useMemo(
    () =>
      calendario
        ? proximosDias(
            new Date(),
            calendario.feriados,
            calendario.horario,
            14,
            calendario.especiales,
          )
        : [],
    [calendario],
  );
  // Las franjas dependen del día: el general más los tramos especiales (Spec 24).
  const horasDe = (fecha) =>
    franjas(calendario.horario, calendario.especiales, fecha);
  const haySoloEspacios = dias.some((d) => d.soloEspacios);
  const soloEspacios = (fecha) =>
    dias.find((d) => d.fecha === fecha)?.soloEspacios ?? false;

  const listo = completo(seleccion.inicio) && completo(seleccion.fin);
  const rango = listo
    ? {
        inicio: aIso(seleccion.inicio.fecha, seleccion.inicio.hora),
        fin: aIso(seleccion.fin.fecha, seleccion.fin.hora),
      }
    : null;

  function elegir(campo, cambio) {
    const nuevo = { ...seleccion, [campo]: { ...seleccion[campo], ...cambio } };
    setSeleccion(nuevo);
    setErrores({});
    setErrorGeneral(null);
    // Con la hora elegida y el otro campo completo, se cierra el selector.
    const otro = campo === "inicio" ? "fin" : "inicio";
    if (cambio.hora && completo(nuevo[otro])) setAbierto(null);
  }

  async function verEquipos() {
    if (!rango || enviando) return;
    setEnviando(true);
    setErrores({});
    setErrorGeneral(null);
    try {
      const r = await pedirCatalogo(await tokenActual(), rango, admin);
      if (r.status === 200) {
        guardarRango(rango, almacen);
        olvidarVencido();
        recordarCatalogo(rango, r.cuerpo);
        navegar(admin ? RUTA_CATALOGO : "/catalogo");
        return;
      }
      if (r.status === 400 && r.cuerpo?.detalles) {
        setErrores(r.cuerpo.detalles);
      } else if (r.status !== 401 && r.status !== 403) {
        setErrorGeneral(r.cuerpo?.error ?? texto("conexion.error"));
      }
    } catch {
      setErrorGeneral(texto("conexion.error"));
    }
    setEnviando(false);
  }

  const mensajesDe = (campo) =>
    campo === "inicio"
      ? [errores.inicio].filter(Boolean)
      : [errores.fin, errores.rango].filter(Boolean);

  if (sinDestinatario) return <BarraAdmin reserva={reservaAdmin} />;

  return (
    <>
      {admin ? (
        <BarraAdmin reserva={reservaAdmin} />
      ) : (
        <BarraSuperior misReservas salir />
      )}
      <main className="contenido contenido--angosto">
        {admin ? (
          <>
            <VolverAlOrigen reserva={reservaAdmin} />
            <h1 className="titulo-pantalla">{texto("nueva.titulo")}</h1>
            <ReservaPara reserva={reservaAdmin} />
            <h2 className="titulo-lista">{texto("nueva.fechas")}</h2>
            <p className="subtitulo">{texto("nueva.fechasAyuda")}</p>
          </>
        ) : (
          <>
            <h1 className="titulo-pantalla">{texto("fechas.titulo")}</h1>
            <p className="subtitulo">
              {texto("fechas.subtitulo1")}
              <br />
              {texto("fechas.subtitulo2")}
            </p>
          </>
        )}
        {piezas > 0 && <p className="aviso-gris">{textoConItems(piezas)}</p>}

        {errorCarga && <MensajeError>{errorCarga}</MensajeError>}
        {!calendario && !errorCarga && (
          <MensajeCarga>{texto("fechas.cargando")}</MensajeCarga>
        )}

        {calendario && (
          <div className="formulario">
            {errorGeneral && <MensajeError>{errorGeneral}</MensajeError>}
            {CAMPOS.map(({ id, clave }) => {
              const valor = seleccion[id];
              const mensajes = mensajesDe(id);
              const etiqueta = texto(clave);
              return (
                <div className="campo" key={id}>
                  <span className="campo__etiqueta" id={`${id}-etiqueta`}>
                    {etiqueta}
                  </span>
                  <button
                    type="button"
                    className={[
                      "selector-campo",
                      completo(valor) ? "" : "selector-campo--vacio",
                      mensajes.length ? "selector-campo--error" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-labelledby={`${id}-etiqueta ${id}-valor`}
                    aria-expanded={abierto === id}
                    aria-controls={`${id}-selector`}
                    aria-describedby={
                      mensajes.length ? `${id}-error` : undefined
                    }
                    onClick={() => setAbierto(abierto === id ? null : id)}
                  >
                    <span id={`${id}-valor`}>
                      {completo(valor)
                        ? textoCon("fechas.valor", {
                            dia: etiquetaDia(valor.fecha),
                            hora: valor.hora,
                          })
                        : texto("fechas.vacio")}
                    </span>
                  </button>
                  <ErrorCampo id={id} mensajes={mensajes} />

                  {abierto === id && (
                    <div id={`${id}-selector`} className="selector">
                      <p className="selector__rotulo" id={`${id}-dias`}>
                        {texto("fechas.dia")}
                      </p>
                      <div
                        className="cuadricula"
                        role="group"
                        aria-labelledby={`${id}-etiqueta ${id}-dias`}
                      >
                        {dias.map((d) => (
                          <button
                            key={d.fecha}
                            type="button"
                            className="franja"
                            disabled={d.cerrado}
                            aria-pressed={valor?.fecha === d.fecha}
                            onClick={() => elegir(id, { fecha: d.fecha })}
                          >
                            <span>{d.etiqueta}</span>
                            {(d.cerrado || d.soloEspacios) && (
                              <span className="franja__nota">
                                {texto(
                                  d.cerrado
                                    ? "fechas.cerrado"
                                    : "fechas.soloEsp",
                                )}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>

                      {valor?.fecha && soloEspacios(valor.fecha) ? (
                        <p className="aviso-gris">
                          {textoCon("fechas.soloEspAviso", {
                            dia: etiquetaDia(valor.fecha),
                            desde: horasDe(valor.fecha)[0],
                            hasta: horasDe(valor.fecha).at(-1),
                          })}
                        </p>
                      ) : (
                        haySoloEspacios && (
                          <p className="campo__ayuda">
                            {texto("fechas.soloEspAyuda")}
                          </p>
                        )
                      )}

                      {valor?.fecha && (
                        <>
                          <p className="selector__rotulo" id={`${id}-horas`}>
                            {texto("fechas.hora")}
                          </p>
                          <div
                            className="cuadricula"
                            role="group"
                            aria-labelledby={`${id}-etiqueta ${id}-horas`}
                          >
                            {horasDe(valor.fecha).map((h) => {
                              const elegida = valor.hora === h;
                              return (
                                <button
                                  key={h}
                                  type="button"
                                  className="franja franja--hora"
                                  disabled={franjaPasada(
                                    valor.fecha,
                                    h,
                                    new Date(),
                                  )}
                                  aria-pressed={elegida}
                                  onClick={() => elegir(id, { hora: h })}
                                >
                                  <span>{h}</span>
                                  {elegida && (
                                    <span className="franja__nota">
                                      {etiqueta}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {!admin && rango && Object.keys(errores).length === 0 && (
              <div className="recuadro-rango">
                <p className="recuadro-rango__rotulo">
                  {texto("fechas.tuReserva")}
                </p>
                <p className="recuadro-rango__valor">
                  {formatoRango(rango.inicio, rango.fin)}
                </p>
              </div>
            )}

            <button
              type="button"
              className="boton boton--primario"
              disabled={!rango || enviando}
              onClick={verEquipos}
            >
              {texto(
                admin
                  ? enviando
                    ? "nueva.buscando"
                    : "nueva.verLibre"
                  : enviando
                    ? "fechas.enviando"
                    : "fechas.boton",
              )}
            </button>
            {!rango && <p className="campo__ayuda">{texto("fechas.ayuda")}</p>}
            {admin && (
              <CancelarReservaAdmin
                reserva={reservaAdmin}
                disabled={enviando}
              />
            )}
          </div>
        )}
      </main>
    </>
  );
}
