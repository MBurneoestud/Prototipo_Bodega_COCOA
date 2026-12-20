import { useEffect, useRef, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { guardarSemestre, pedirPerfil } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { alHacerClic, useSalidaProtegida } from "../navegacion.js";
import { formatoRango } from "../reserva/fechas.js";
import { claseEstado, textoEstado } from "../reserva/misReservas.js";
import {
  errorSemestre,
  resumenItems,
  textoActualizado,
  textoAhora,
  textoGuardado,
} from "../cuentas/perfil.js";
import {
  fechaIncidencia,
  lineaAnula,
  lineaAnulada,
  lineaAutor,
  lineaReserva,
  tituloIncidencia,
} from "../cuentas/incidencias.js";
import { textosScore } from "../reserva/score.js";
import { CarreraCuenta, EtiquetaEstado } from "./Cuentas.jsx";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

// Perfil del estudiante (Spec 30; HU-4.6; DD-27, S23; wireframes de
// docs/specs/30-perfil-estudiante/wireframes/): datos, el semestre que el admin
// corrige en el mismo recuadro y todas las reservas. Sin acciones de la cuenta.
// Spec 35 (HU-4.7; DD-32): el historial de incidencias, entre el semestre y las
// reservas. `aviso` ({ mensaje, resaltar }) llega al volver de registrar una.
export function Perfil({ id, aviso = null, alLeerAviso = () => {} }) {
  // undefined = cargando; null = no se pudo cargar; objeto = perfil.
  const [perfil, setPerfil] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  // El aviso se guarda al montar: la nueva queda resaltada mientras se esté aquí.
  const [registrada] = useState(aviso);
  useEffect(() => {
    if (aviso) alLeerAviso();
  }, [aviso, alLeerAviso]);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedirPerfil(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setPerfil(r.cuerpo);
          return;
        }
        // El 404 en el idioma de la pantalla (RN-42).
        setErrorCarga(
          r.status === 404
            ? texto("cuentas.noEncontrada")
            : (r.cuerpo?.error ?? texto("conexion.error")),
        );
      } catch {
        if (vigente) setErrorCarga(texto("conexion.error"));
      }
      if (vigente) setPerfil(null);
    })();
    return () => {
      vigente = false;
    };
  }, [id]);

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido contenido--ancho">
        <a
          className="enlace enlace-volver"
          href="/admin/cuentas"
          onClick={alHacerClic}
        >
          {texto("perfil.volver")}
        </a>
        {perfil === undefined && (
          <MensajeCarga>{texto("perfil.cargando")}</MensajeCarga>
        )}
        {perfil === null && (
          <div className="lista-vacia-accion">
            <MensajeError>{errorCarga}</MensajeError>
            <a
              className="boton boton--secundario boton-ancla"
              href="/admin/cuentas"
              onClick={alHacerClic}
            >
              {texto("perfil.volverCuentas")}
            </a>
          </div>
        )}
        {perfil && (
          <div className="perfil">
            <div className="perfil__columna">
              <section
                className="perfil__datos"
                aria-labelledby="titulo-perfil"
              >
                <h1
                  className="titulo-pantalla perfil__nombre"
                  id="titulo-perfil"
                >
                  {perfil.nombre}
                </h1>
                <p className="perfil__correo">{perfil.correo}</p>
                <p>
                  <CarreraCuenta cuenta={perfil} />
                </p>
                <p>
                  <EtiquetaEstado cuenta={perfil} />
                </p>
              </section>
              {registrada && <MensajeExito>{registrada.mensaje}</MensajeExito>}
              <Semestre
                perfil={perfil}
                alGuardar={(cambio) => setPerfil((p) => ({ ...p, ...cambio }))}
              />
            </div>
            <div className="perfil__derecha">
              <Incidencias perfil={perfil} nueva={registrada?.resaltar} />
              <Reservas perfil={perfil} />
            </div>
          </div>
        )}
      </main>
    </>
  );
}

// Recuadro «Semestre» (CA-4.6.2). «Editar semestre» abre el campo en el mismo
// recuadro; al guardar o cancelar, el foco vuelve a ese botón (CA-30.6).
function Semestre({ perfil, alGuardar }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorCampo, setErrorCampo] = useState(null);
  const [error, setError] = useState(null);
  const [exito, setExito] = useState(null);
  const botonEditar = useRef(null);
  const campo = useRef(null);
  // Tras cerrar el campo, el foco vuelve a «Editar semestre».
  const volverFoco = useRef(false);
  // Spec 43: con un semestre distinto escrito, salir de la página o
  // «Cancelar» preguntan. `cancelando`: la pregunta la abrió «Cancelar», que
  // solo cierra el campo.
  const cambios = editando && valor !== String(perfil.semestre ?? "");
  const salida = useSalidaProtegida(cambios);
  const [cancelando, setCancelando] = useState(false);
  const pregunta = {
    salir: () => {
      if (!cancelando) return salida.salir();
      setCancelando(false);
      cerrar();
    },
    seguir: () => {
      setCancelando(false);
      salida.seguir();
    },
  };

  useEffect(() => {
    if (editando) campo.current?.focus();
    else if (volverFoco.current) {
      volverFoco.current = false;
      botonEditar.current?.focus();
    }
  }, [editando]);

  function abrir() {
    setValor(String(perfil.semestre ?? ""));
    setErrorCampo(null);
    setError(null);
    setExito(null);
    setEditando(true);
  }

  function cerrar() {
    volverFoco.current = true;
    setEditando(false);
    setErrorCampo(null);
    setError(null);
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErrorCampo(null);
    setError(null);
    let r;
    try {
      r = await guardarSemestre(await tokenActual(), perfil.id, valor);
    } catch {
      r = null;
    }
    setGuardando(false);
    if (r?.status === 200) {
      alGuardar(r.cuerpo);
      setExito(textoGuardado(perfil.nombre, r.cuerpo.semestre));
      cerrar();
      return;
    }
    if (r?.cuerpo?.detalles?.semestre) {
      setErrorCampo(errorSemestre(r.cuerpo.detalles.semestre));
      return;
    }
    setError(
      r
        ? (r.cuerpo?.error ?? texto("conexion.error"))
        : texto("perfil.errorConexion"),
    );
  }

  return (
    <section className="perfil__semestre" aria-labelledby="titulo-semestre">
      {exito && <MensajeExito>{exito}</MensajeExito>}
      <h2 className="titulo-seccion" id="titulo-semestre">
        {texto("score.titulo")}
      </h2>
      <div className="recuadro-semestre">
        {editando ? (
          <form className="formulario" onSubmit={guardar} noValidate>
            {error && <MensajeError>{error}</MensajeError>}
            <div className="campo-corto">
              <Campo
                id="semestre"
                etiqueta={texto("perfil.semestre")}
                ayuda={texto("cuentas.semestreAyuda")}
                error={errorCampo}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                disabled={guardando}
                ref={campo}
              />
            </div>
            <p className="recuadro-semestre__ahora">{textoAhora(perfil)}</p>
            {salida.preguntando || cancelando ? (
              <ConfirmarSalida salida={pregunta} />
            ) : (
              <div className="recuadro-semestre__botones">
                <button
                  className="boton boton--primario"
                  type="submit"
                  disabled={guardando}
                >
                  {guardando
                    ? texto("perfil.guardando")
                    : texto("perfil.guardar")}
                </button>
                <button
                  className="boton-enlace enlace"
                  type="button"
                  onClick={() => (cambios ? setCancelando(true) : cerrar())}
                  disabled={guardando}
                >
                  {texto("perfil.cancelar")}
                </button>
              </div>
            )}
          </form>
        ) : (
          <>
            <p className="recuadro-semestre__numero">
              {textoCon("cuentas.semestreTexto", { n: perfil.semestre })}
            </p>
            <p className="recuadro-semestre__fecha">
              {textoActualizado(perfil.semestreActualizadoEn)}
            </p>
            {/* Una cuenta dada de baja no se edita (409 en la API). */}
            {perfil.estado !== "baja" && (
              <button
                className="boton boton--secundario recuadro-semestre__editar"
                type="button"
                onClick={abrir}
                ref={botonEditar}
              >
                {texto("perfil.editar")}
              </button>
            )}
          </>
        )}
        {perfil.score && <Score score={perfil.score} />}
      </div>
    </section>
  );
}

// Spec 36 (DD-33): debajo de una línea divisoria, el score y de dónde sale.
// Sin colores, iconos ni rangos.
function Score({ score }) {
  const t = textosScore(score);
  return (
    <div className="recuadro-semestre__score">
      <p className="recuadro-semestre__numero">{t.score}</p>
      {t.restan && <p className="recuadro-semestre__restan">{t.restan}</p>}
      {t.noRestan && <p className="recuadro-semestre__fecha">{t.noRestan}</p>}
    </div>
  );
}

// «Incidencias (n)» (CA-4.7.5): todas, de la más reciente a la más antigua,
// como las ordena la API. Sin «Editar» ni «Borrar»: una anulada queda en su
// lugar con «Anulada» (CA-4.7.6). La recién registrada, con borde de 2 px.
function Incidencias({ perfil, nueva }) {
  const { incidencias } = perfil;
  return (
    <section
      className="perfil__incidencias"
      aria-labelledby="titulo-incidencias"
    >
      <div className="perfil__cabecera-seccion">
        <h2 className="titulo-seccion" id="titulo-incidencias">
          {textoCon("incidencias.titulo", { n: incidencias.length })}
        </h2>
        <a
          className="boton boton--secundario boton-ancla"
          href={`/admin/cuentas/${encodeURIComponent(perfil.id)}/incidencia`}
          onClick={alHacerClic}
        >
          {texto("incidencias.registrar")}
        </a>
      </div>
      {incidencias.length === 0 ? (
        <p className="lista-vacia">
          {textoCon("incidencias.ninguna", { nombre: perfil.nombre })}
        </p>
      ) : (
        <ul className="incidencias">
          {incidencias.map((i) => (
            <li
              key={i.id}
              className={
                i.id === nueva ? "incidencia incidencia--nueva" : "incidencia"
              }
            >
              <p className="incidencia__cabecera">
                <span className="incidencia__tipo">{tituloIncidencia(i)}</span>
                {i.anuladaPor && (
                  <span className="incidencia__anulada">
                    {texto("incidencias.anulada")}
                  </span>
                )}
                <span className="incidencia__fecha">{fechaIncidencia(i)}</span>
              </p>
              {i.anula && <p>{lineaAnula(i)}</p>}
              {i.reserva && <p>{lineaReserva(i.reserva)}</p>}
              {i.nota && <p className="incidencia__nota">{i.nota}</p>}
              <p className="incidencia__autor">{lineaAutor(i)}</p>
              {i.anuladaPor && (
                <p className="incidencia__anulo">{lineaAnulada(i)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// «Reservas (n)»: tarjetas en el celular; tabla desde 1024 px (DD-18).
function Reservas({ perfil }) {
  const { reservas } = perfil;
  return (
    <section className="perfil__reservas" aria-labelledby="titulo-reservas">
      <h2 className="titulo-seccion" id="titulo-reservas">
        {textoCon("perfil.reservas", { n: reservas.length })}
      </h2>
      {reservas.length === 0 ? (
        <p className="lista-vacia">
          {textoCon("perfil.sinReservas", { nombre: perfil.nombre })}
        </p>
      ) : (
        <>
          <ul className="tarjetas-reserva perfil__tarjetas">
            {reservas.map((r) => (
              <li className="tarjeta-reserva" key={r.id}>
                <p>
                  <span className={claseEstado(r.estado)}>
                    {textoEstado(r.estado)}
                  </span>
                </p>
                <p className="tarjeta-reserva__rango">
                  {formatoRango(r.inicio, r.fin)}
                </p>
                <p>{resumenItems(r.items)}</p>
              </li>
            ))}
          </ul>
          <table className="tabla-unidades perfil__tabla">
            <thead>
              <tr>
                <th scope="col">{texto("perfil.columnaEstado")}</th>
                <th scope="col">{texto("perfil.columnaFechas")}</th>
                <th scope="col">{texto("perfil.columnaItems")}</th>
              </tr>
            </thead>
            <tbody>
              {reservas.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className={claseEstado(r.estado)}>
                      {textoEstado(r.estado)}
                    </span>
                  </td>
                  <td>{formatoRango(r.inicio, r.fin)}</td>
                  <td>{resumenItems(r.items)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
