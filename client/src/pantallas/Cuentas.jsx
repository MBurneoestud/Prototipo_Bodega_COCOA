import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { crearCuenta, pedirCuentas, quitarBloqueo } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { navegar, alHacerClic } from "../navegacion.js";
import { fechaCortaDia } from "../formato.js";
import {
  BarraPanel,
  Campo,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

const VACIO = { correo: "", nombre: "", semestre: "" };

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

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    setExito(null);
    let r;
    try {
      r = await crearCuenta(await tokenActual(), datos);
    } catch {
      r = null;
    }
    setEnviando(false);

    if (r?.status === 201) {
      const cuenta = r.cuerpo;
      setExito(
        textoCon("cuentas.exito", {
          nombre: cuenta.nombre,
          correo: cuenta.correo,
        }),
      );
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
    if (r?.cuerpo?.detalles) {
      setErrores(r.cuerpo.detalles);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  // Quitar el bloqueo no pide confirmación (CA-1.4.3).
  async function alQuitarBloqueo(cuenta) {
    if (quitando) return;
    setQuitando(cuenta.id);
    setExitoAccion(null);
    setErrorAccion(null);
    let r;
    try {
      r = await quitarBloqueo(await tokenActual(), cuenta.id);
    } catch {
      r = null;
    }
    setQuitando(null);
    if (r?.status === 200) {
      setCuentas((lista) =>
        Array.isArray(lista)
          ? lista.map((c) => (c.id === r.cuerpo.id ? r.cuerpo : c))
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
              <button
                className="boton boton--primario"
                type="submit"
                disabled={enviando}
              >
                {enviando ? texto("cuentas.enviando") : texto("cuentas.boton")}
              </button>
            </form>
          </section>

          <section className="cuentas__lista" aria-labelledby="titulo-lista">
            <ListaCuentas
              cuentas={cuentas}
              error={errorLista}
              quitando={quitando}
              alQuitarBloqueo={alQuitarBloqueo}
            />
          </section>
        </div>
      </main>
    </>
  );
}

// Etiqueta de estado (DESIGN.md): píldora siempre con texto.
function EtiquetaEstado({ cuenta }) {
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
function AccionesCuenta({ cuenta, quitando, alQuitarBloqueo }) {
  if (cuenta.estado === "baja") return null;
  const id = encodeURIComponent(cuenta.id);
  const quitandoEsta = quitando === cuenta.id;
  return (
    <div className="acciones-cuenta">
      {cuenta.estado === "bloqueada" ? (
        <button
          className="boton boton--secundario acciones-cuenta__boton"
          type="button"
          disabled={Boolean(quitando)}
          onClick={() => alQuitarBloqueo(cuenta)}
        >
          {quitandoEsta
            ? texto("cuentas.quitandoBloqueo")
            : texto("cuentas.quitarBloqueo")}
        </button>
      ) : (
        <button
          className="boton boton--secundario acciones-cuenta__boton"
          type="button"
          onClick={() => navegar(`/admin/cuentas/${id}/bloquear`)}
        >
          {texto("cuentas.bloquear")}
        </button>
      )}
      <a
        className="enlace acciones-cuenta__enlace"
        href={`/admin/cuentas/${id}/baja`}
        onClick={alHacerClic}
      >
        {texto("cuentas.darDeBaja")}
      </a>
    </div>
  );
}

function ListaCuentas({ cuentas, error, quitando, alQuitarBloqueo }) {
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
  const acciones = { quitando, alQuitarBloqueo };
  return (
    <>
      <h2 className="titulo-seccion" id="titulo-lista">
        {textoCon("cuentas.lista", { n: cuentas.length })}
      </h2>
      {cuentas.length === 0 ? (
        <p className="lista-vacia">{texto("cuentas.vacia")}</p>
      ) : (
        <>
          {/* Celular: tarjetas. */}
          <ul className="tarjetas-cuenta">
            {cuentas.map((c) => (
              <li
                className={
                  c.estado === "baja"
                    ? "tarjeta-cuenta tarjeta-cuenta--baja"
                    : "tarjeta-cuenta"
                }
                key={c.id}
              >
                <p className="tarjeta-cuenta__fila">
                  <span className="tarjeta-cuenta__nombre">{c.nombre}</span>
                  <span className="tarjeta-cuenta__semestre">
                    {textoCon("cuentas.semestreTexto", { n: c.semestre })}
                  </span>
                </p>
                <p className="tarjeta-cuenta__correo">{c.correo}</p>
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
                <th scope="col">{texto("cuentas.columnaEstado")}</th>
                <th scope="col" className="tabla-cuentas__acciones">
                  {texto("cuentas.columnaAcciones")}
                </th>
              </tr>
            </thead>
            <tbody>
              {cuentas.map((c) => (
                <tr
                  key={c.id}
                  className={c.estado === "baja" ? "fila-baja" : undefined}
                >
                  <td className="tabla-cuentas__nombre">{c.nombre}</td>
                  <td className="tabla-cuentas__correo">{c.correo}</td>
                  <td className="tabla-cuentas__numero">{c.semestre}</td>
                  <td>
                    <EtiquetaEstado cuenta={c} />
                  </td>
                  <td className="tabla-cuentas__acciones">
                    <AccionesCuenta cuenta={c} {...acciones} />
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
