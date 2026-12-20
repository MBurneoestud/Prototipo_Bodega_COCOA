import { useEffect, useRef, useState } from "react";
import { filtrarCuentas } from "../catalogo/busqueda.js";
import { texto, textoCon } from "../textos/index.js";
import { crearCuenta, pedirCuentas, quitarBloqueo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  navegar,
  alHacerClic,
  hayCambios,
  useSalidaProtegida,
} from "../navegacion.js";
import { fechaCortaDia } from "../formato.js";
import { primerNombre } from "../reserva/bandeja.js";
import { RUTA_FECHAS, empezarReservaAdmin } from "../reserva/reservaAdmin.js";
import {
  CARRERAS,
  NIVELES,
  errorCarrera,
  moverNivel,
  textoCarrera,
  textoExitoAlta,
} from "../cuentas/carrera.js";
import {
  BarraPanel,
  Campo,
  CampoBusqueda,
  Confirmacion,
  ConfirmarSalida,
  ContadorBusqueda,
  IconoError,
  MensajeCarga,
  MensajeError,
  MensajeExito,
  SinResultados,
} from "./Comunes.jsx";

// Spec 28 (DD-25): carrera y, solo con Cine, nivel (null hasta elegirlo).
const VACIO = {
  correo: "",
  nombre: "",
  semestre: "",
  carrera: "",
  nivel: null,
};

// Pantalla «Cuentas» del panel: alta de estudiantes (HU-1.2) y lista con el
// estado y las acciones de cada cuenta (HU-1.4, Spec 06).
// `aviso` es el mensaje de éxito con el que se vuelve de «Bloquear» o de
// «Confirmar la baja»; `alLeerAviso` lo borra para que no se repita.
export function Cuentas({ aviso = null, alLeerAviso }) {
  // undefined = cargando; null = no se pudo cargar; arreglo = cuentas.
  const [cuentas, setCuentas] = useState(undefined);
  const [errorLista, setErrorLista] = useState(null);
  const [datos, setDatos] = useState(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [exito, setExito] = useState(null);
  // Mensajes de las acciones de la lista (bloqueo, desbloqueo, baja).
  const [exitoAccion, setExitoAccion] = useState(aviso);
  const [errorAccion, setErrorAccion] = useState(null);
  const [quitando, setQuitando] = useState(null);
  // La cuenta recién creada, con borde de 2 px hasta la siguiente acción (Spec 28).
  const [nueva, setNueva] = useState(null);
  // Spec 43: la cuenta cuyo «Quitar bloqueo» pregunta, y la salida protegida
  // mientras el alta tiene algo escrito.
  const [pregunta, setPregunta] = useState(null);
  const salida = useSalidaProtegida(hayCambios(VACIO, datos));

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en exitoAccion.
  }, []);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const r = await pedirCuentas(await tokenActual());
        if (!activo) return;
        if (r.status === 200 && Array.isArray(r.cuerpo)) {
          setCuentas(r.cuerpo);
          return;
        }
        setErrorLista(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (activo) setErrorLista(texto("conexion.error"));
      }
      if (activo) setCuentas(null);
    })();
    return () => {
      activo = false;
    };
  }, []);

  const cambiar = (campo) => (evento) =>
    setDatos((d) => ({ ...d, [campo]: evento.target.value }));

  // Al dejar Cine, el nivel elegido se descarta (DD-25).
  const cambiarCarrera = (evento) => {
    const carrera = evento.target.value;
    setDatos((d) => ({
      ...d,
      carrera,
      nivel: carrera === "cine" ? d.nivel : null,
    }));
  };
  const elegirNivel = (nivel) => setDatos((d) => ({ ...d, nivel }));

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    setExito(null);
    setNueva(null);
    let r;
    try {
      r = await crearCuenta(await tokenActual(), {
        ...datos,
        nivel: datos.carrera === "cine" ? datos.nivel : null,
      });
    } catch {
      r = null;
    }
    setEnviando(false);

    if (r?.status === 201) {
      const cuenta = r.cuerpo;
      setExito(textoExitoAlta(cuenta));
      setNueva(cuenta.id);
      setDatos(VACIO);
      setCuentas((lista) =>
        Array.isArray(lista)
          ? [
              {
                ...cuenta,
                creadoEn: new Date().toISOString(),
                estado: "activa",
              },
              ...lista.filter((c) => c.id !== cuenta.id),
            ]
          : lista,
      );
      return;
    }
    // Con 400 o 409, cada mensaje va en su campo y se conservan los datos.
    // Los de carrera y nivel, en el idioma de la pantalla (Spec 28). Sin nivel,
    // además arriba: «Falta el nivel de conocimiento. La cuenta no se creó.».
    if (r?.cuerpo?.detalles) {
      const detalles = { ...r.cuerpo.detalles };
      for (const campo of ["carrera", "nivel"]) {
        if (detalles[campo]) detalles[campo] = errorCarrera(detalles[campo]);
      }
      setErrores(detalles);
      if (detalles.nivel && datos.carrera === "cine" && datos.nivel === null) {
        setError(texto("cuentas.faltaNivel"));
      }
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  // Quitar el bloqueo pregunta antes (Spec 43, RN-50); esto corre al confirmar.
  async function alQuitarBloqueo(cuenta) {
    if (quitando) return;
    setQuitando(cuenta.id);
    setExitoAccion(null);
    setErrorAccion(null);
    setNueva(null);
    let r;
    try {
      r = await quitarBloqueo(await tokenActual(), cuenta.id);
    } catch {
      r = null;
    }
    setQuitando(null);
    setPregunta(null);
    if (r?.status === 200) {
      setCuentas((lista) =>
        Array.isArray(lista)
          ? // La respuesta no trae la carrera (Spec 28): se conserva la de la lista.
            lista.map((c) => (c.id === r.cuerpo.id ? { ...c, ...r.cuerpo } : c))
          : lista,
      );
      setExitoAccion(
        textoCon("cuentas.desbloqueada", { nombre: r.cuerpo.nombre }),
      );
      return;
    }
    setErrorAccion(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido contenido--ancho">
        <h1 className="titulo-pantalla">{texto("cuentas.titulo")}</h1>
        {exitoAccion && <MensajeExito>{exitoAccion}</MensajeExito>}
        {errorAccion && <MensajeError>{errorAccion}</MensajeError>}
        <div className="cuentas">
          <section className="cuentas__alta" aria-labelledby="titulo-alta">
            <h2 className="titulo-seccion" id="titulo-alta">
              {texto("cuentas.nueva")}
            </h2>
            {exito && <MensajeExito>{exito}</MensajeExito>}
            {error && <MensajeError>{error}</MensajeError>}
            <form className="formulario" onSubmit={enviar} noValidate>
              <Campo
                id="correo"
                etiqueta={texto("cuentas.correo")}
                ayuda={texto("cuentas.correoAyuda")}
                error={errores.correo}
                type="email"
                autoComplete="off"
                value={datos.correo}
                onChange={cambiar("correo")}
                disabled={enviando}
              />
              <Campo
                id="nombre"
                etiqueta={texto("cuentas.nombre")}
                error={errores.nombre}
                type="text"
                autoComplete="off"
                value={datos.nombre}
                onChange={cambiar("nombre")}
                disabled={enviando}
              />
              <div className="campo-corto">
                <Campo
                  id="semestre"
                  etiqueta={texto("cuentas.semestre")}
                  ayuda={texto("cuentas.semestreAyuda")}
                  error={errores.semestre}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={datos.semestre}
                  onChange={cambiar("semestre")}
                  disabled={enviando}
                />
              </div>
              <Campo
                id="carrera"
                como="select"
                etiqueta={texto("cuentas.carrera")}
                error={errores.carrera}
                value={datos.carrera}
                onChange={cambiarCarrera}
                disabled={enviando}
              >
                <option value="">{texto("cuentas.carreraElige")}</option>
                {CARRERAS.map((c) => (
                  <option key={c} value={c}>
                    {texto(`carrera.${c}`)}
                  </option>
                ))}
              </Campo>
              {datos.carrera === "cine" && (
                <NivelConocimiento
                  nivel={datos.nivel}
                  error={errores.nivel}
                  alElegir={elegirNivel}
                  disabled={enviando}
                />
              )}
              {salida.preguntando ? (
                <ConfirmarSalida salida={salida} />
              ) : (
                <button
                  className="boton boton--primario"
                  type="submit"
                  disabled={enviando}
                >
                  {enviando
                    ? texto("cuentas.enviando")
                    : texto("cuentas.boton")}
                </button>
              )}
            </form>
          </section>

          <section className="cuentas__lista" aria-labelledby="titulo-lista">
            <ListaCuentas
              cuentas={cuentas}
              error={errorLista}
              quitando={quitando}
              alQuitarBloqueo={alQuitarBloqueo}
              pregunta={pregunta}
              setPregunta={setPregunta}
              nueva={nueva}
            />
          </section>
        </div>
      </main>
    </>
  );
}

// «Nivel de conocimiento» (DD-25, RN-47): 1, 2 y 3 como tallas, sin ninguno
// elegido al principio. Es un radiogroup: Tab entra al elegido (o al primero)
// y las flechas, Inicio y Fin cambian el nivel (CA-28.9).
function NivelConocimiento({ nivel, error, alElegir, disabled }) {
  const idNota = "nivel-nota";
  const enfocable = nivel ?? NIVELES[0];
  function alTeclear(evento) {
    const siguiente = moverNivel(nivel, evento.key);
    if (siguiente === null) return;
    evento.preventDefault();
    alElegir(siguiente);
    evento.currentTarget.querySelector(`[data-nivel="${siguiente}"]`)?.focus();
  }
  return (
    <div className="campo">
      <p className="campo__etiqueta" id="nivel-rotulo">
        {texto("cuentas.nivel")}
      </p>
      <div
        className="tallas tallas--nivel"
        role="radiogroup"
        aria-labelledby="nivel-rotulo"
        aria-describedby={idNota}
        aria-invalid={error ? true : undefined}
        onKeyDown={alTeclear}
      >
        {NIVELES.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            className="talla"
            data-nivel={n}
            aria-checked={nivel === n}
            aria-label={textoCon("cuentas.nivelOpcion", { n })}
            tabIndex={n === enfocable ? 0 : -1}
            disabled={disabled}
            onClick={() => alElegir(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div id={idNota}>
        {error && (
          <p className="campo__error" role="alert">
            <IconoError className="campo__icono" />
            <span>{error}</span>
          </p>
        )}
        <p className="campo__ayuda">{texto("cuentas.nivelAyuda")}</p>
      </div>
    </div>
  );
}

// Carrera de la lista: «Cine · nivel 2», «Periodismo»… o «Sin carrera» en gris.
export function CarreraCuenta({ cuenta }) {
  const nombre = textoCarrera(cuenta);
  return nombre ? (
    <span className="carrera-cuenta">{nombre}</span>
  ) : (
    <span className="carrera-cuenta carrera-cuenta--sin">
      {texto("cuentas.sinCarrera")}
    </span>
  );
}

// El nombre es un enlace al perfil del estudiante (Spec 30, DD-27).
function NombreCuenta({ cuenta, className }) {
  return (
    <a
      className={className ? `enlace ${className}` : "enlace"}
      href={`/admin/cuentas/${encodeURIComponent(cuenta.id)}`}
      onClick={alHacerClic}
    >
      {cuenta.nombre}
    </a>
  );
}

// Etiqueta de estado (DESIGN.md): píldora siempre con texto.
export function EtiquetaEstado({ cuenta }) {
  const textoEstado =
    cuenta.estado === "bloqueada"
      ? textoCon("cuentas.estado.bloqueada", {
          fecha: fechaCortaDia(cuenta.bloqueadoHasta),
        })
      : cuenta.estado === "baja"
        ? texto("cuentas.estado.baja")
        : texto("cuentas.estado.activa");
  return (
    <span className={`estado-cuenta estado-cuenta--${cuenta.estado}`}>
      {textoEstado}
    </span>
  );
}

// Acciones según el estado: activa → «Bloquear»; bloqueada → «Quitar bloqueo»;
// las dos con el enlace «Dar de baja». Una cuenta dada de baja no tiene acciones.
// `corto` (Spec 29): en la tabla, «Quitar bloq.» y «Baja», para que quepa
// «Generar reserva» (wireframe cuentas-escritorio.svg).
// Spec 43 (DD-36): «Quitar bloqueo» abre la pregunta, que reemplaza las
// acciones de la tarjeta o de la fila.
function AccionesCuenta({
  cuenta,
  quitando,
  alQuitarBloqueo,
  pregunta,
  setPregunta,
  corto = false,
}) {
  if (cuenta.estado === "baja") return null;
  const id = encodeURIComponent(cuenta.id);
  if (pregunta === cuenta.id) {
    return (
      <Confirmacion
        pregunta={textoCon("confirmar.quitarBloqueo", {
          nombre: primerNombre(cuenta.nombre) ?? cuenta.correo,
        })}
        detalle={texto("confirmar.quitarBloqueoDetalle")}
        si={texto("confirmar.quitarBloqueoSi")}
        enviando={
          quitando === cuenta.id ? texto("cuentas.quitandoBloqueo") : null
        }
        alConfirmar={() => alQuitarBloqueo(cuenta)}
        alVolver={() => setPregunta(null)}
      />
    );
  }
  return (
    <div className="acciones-cuenta">
      {cuenta.estado === "bloqueada" ? (
        <button
          className="boton boton--secundario acciones-cuenta__boton"
          type="button"
          data-origen={`quitar-bloqueo-${cuenta.id}`}
          disabled={Boolean(quitando)}
          onClick={() => setPregunta(cuenta.id)}
        >
          {texto(
            corto ? "cuentas.quitarBloqueoCorto" : "cuentas.quitarBloqueo",
          )}
        </button>
      ) : (
        <>
          <button
            className="boton boton--secundario acciones-cuenta__boton"
            type="button"
            onClick={() => navegar(`/admin/cuentas/${id}/bloquear`)}
          >
            {texto("cuentas.bloquear")}
          </button>
          {/* Spec 29 (DD-13): solo en las activas; abre las fechas con el
              estudiante ya elegido. */}
          <button
            className="boton boton--secundario acciones-cuenta__boton"
            type="button"
            onClick={() => {
              empezarReservaAdmin({
                origen: "cuentas",
                estudiante: {
                  id: cuenta.id,
                  nombre: cuenta.nombre,
                  correo: cuenta.correo,
                  semestre: cuenta.semestre,
                },
              });
              navegar(RUTA_FECHAS);
            }}
          >
            {texto("cuentas.generarReserva")}
          </button>
        </>
      )}
      <a
        className="enlace acciones-cuenta__enlace"
        href={`/admin/cuentas/${id}/baja`}
        onClick={alHacerClic}
      >
        {texto(corto ? "cuentas.darDeBajaCorto" : "cuentas.darDeBaja")}
      </a>
    </div>
  );
}

function ListaCuentas({
  cuentas,
  error,
  quitando,
  alQuitarBloqueo,
  pregunta,
  setPregunta,
  nueva,
}) {
  // Spec 32 (CA-4.10.3): no se guarda al cambiar de sección del panel.
  const [busqueda, setBusqueda] = useState("");
  const campoRef = useRef(null);
  function borrarBusqueda() {
    setBusqueda("");
    campoRef.current?.focus();
  }
  if (cuentas === undefined) {
    return (
      <>
        <h2 className="titulo-seccion" id="titulo-lista">
          {texto("cuentas.listaSinNumero")}
        </h2>
        <MensajeCarga>{texto("cuentas.cargando")}</MensajeCarga>
      </>
    );
  }
  if (cuentas === null) {
    return (
      <>
        <h2 className="titulo-seccion" id="titulo-lista">
          {texto("cuentas.listaSinNumero")}
        </h2>
        <MensajeError>{error}</MensajeError>
      </>
    );
  }
  const acciones = { quitando, alQuitarBloqueo, pregunta, setPregunta };
  const visibles = filtrarCuentas(cuentas, busqueda);
  return (
    <>
      {/* El contador cuenta todas, también mientras se busca. */}
      <h2 className="titulo-seccion" id="titulo-lista">
        {textoCon("cuentas.lista", { n: cuentas.length })}
      </h2>
      {cuentas.length > 0 && (
        <>
          <CampoBusqueda
            id="busqueda-cuentas"
            etiqueta={texto("busquedaPanel.cuentas")}
            valor={busqueda}
            alCambiar={setBusqueda}
            alBorrar={borrarBusqueda}
            campoRef={campoRef}
            panel
          />
          <ContadorBusqueda
            buscado={busqueda}
            n={visibles.length}
            sinResultados="busquedaPanel.sinCuentas"
            vaciaEnNegrita
          />
        </>
      )}
      {cuentas.length === 0 ? (
        <p className="lista-vacia">{texto("cuentas.vacia")}</p>
      ) : visibles.length === 0 ? (
        <SinResultados
          ayuda={texto("busquedaPanel.ayudaCuentas")}
          verTodo={texto("busquedaPanel.verCuentas")}
          alVerTodo={borrarBusqueda}
        />
      ) : (
        <>
          {/* Celular: tarjetas. */}
          <ul className="tarjetas-cuenta">
            {visibles.map((c) => (
              <li
                className={[
                  "tarjeta-cuenta",
                  c.estado === "baja" && "tarjeta-cuenta--baja",
                  c.id === nueva && "tarjeta-cuenta--nueva",
                ]
                  .filter(Boolean)
                  .join(" ")}
                key={c.id}
              >
                <p className="tarjeta-cuenta__fila">
                  <NombreCuenta cuenta={c} className="tarjeta-cuenta__nombre" />
                  <span className="tarjeta-cuenta__semestre">
                    {textoCon("cuentas.semestreTexto", { n: c.semestre })}
                  </span>
                </p>
                <p className="tarjeta-cuenta__correo">{c.correo}</p>
                <p className="tarjeta-cuenta__carrera">
                  <CarreraCuenta cuenta={c} />
                </p>
                <p className="tarjeta-cuenta__estado">
                  <EtiquetaEstado cuenta={c} />
                </p>
                <AccionesCuenta cuenta={c} {...acciones} />
              </li>
            ))}
          </ul>
          {/* Escritorio: tabla a todo el ancho. */}
          <table className="tabla-cuentas">
            <thead>
              <tr>
                <th scope="col">{texto("cuentas.nombre")}</th>
                <th scope="col">{texto("cuentas.columnaCorreo")}</th>
                <th scope="col" className="tabla-cuentas__numero">
                  {texto("cuentas.columnaSemestre")}
                </th>
                <th scope="col">{texto("cuentas.columnaCarrera")}</th>
                <th scope="col">{texto("cuentas.columnaEstado")}</th>
                <th scope="col" className="tabla-cuentas__acciones">
                  {texto("cuentas.columnaAcciones")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr
                  key={c.id}
                  className={
                    [
                      c.estado === "baja" && "fila-baja",
                      c.id === nueva && "fila-nueva",
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                >
                  <td className="tabla-cuentas__nombre">
                    <NombreCuenta cuenta={c} />
                  </td>
                  <td className="tabla-cuentas__correo">{c.correo}</td>
                  <td className="tabla-cuentas__numero">{c.semestre}</td>
                  <td>
                    <CarreraCuenta cuenta={c} />
                  </td>
                  <td>
                    <EtiquetaEstado cuenta={c} />
                  </td>
                  <td className="tabla-cuentas__acciones">
                    <AccionesCuenta cuenta={c} {...acciones} corto />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
