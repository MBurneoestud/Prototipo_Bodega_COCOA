import { useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { supabase } from "../supabase.js";
import { crearCuenta, pedirCuentas } from "../sesion/api.js";
import {
  BarraPanel,
  Campo,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

const VACIO = { correo: "", nombre: "", semestre: "" };

async function tokenActual() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? "";
}

// Pantalla «Cuentas» del panel (HU-1.2): alta de estudiantes y lista de solo lectura.
export function Cuentas() {
  // undefined = cargando; null = no se pudo cargar; arreglo = cuentas.
  const [cuentas, setCuentas] = useState(undefined);
  const [errorLista, setErrorLista] = useState(null);
  const [datos, setDatos] = useState(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [exito, setExito] = useState(null);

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
              { ...cuenta, creadoEn: new Date().toISOString() },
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

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido">
        <h1 className="titulo-pantalla">{texto("cuentas.titulo")}</h1>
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
            <ListaCuentas cuentas={cuentas} error={errorLista} />
          </section>
        </div>
      </main>
    </>
  );
}

function ListaCuentas({ cuentas, error }) {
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
              <li className="tarjeta-cuenta" key={c.id}>
                <p className="tarjeta-cuenta__fila">
                  <span className="tarjeta-cuenta__nombre">{c.nombre}</span>
                  <span className="tarjeta-cuenta__semestre">
                    {textoCon("cuentas.semestreTexto", { n: c.semestre })}
                  </span>
                </p>
                <p className="tarjeta-cuenta__correo">{c.correo}</p>
              </li>
            ))}
          </ul>
          {/* Escritorio: tabla. */}
          <table className="tabla-cuentas">
            <thead>
              <tr>
                <th scope="col">{texto("cuentas.nombre")}</th>
                <th scope="col">{texto("cuentas.columnaCorreo")}</th>
                <th scope="col" className="tabla-cuentas__numero">
                  {texto("cuentas.semestre")}
                </th>
              </tr>
            </thead>
            <tbody>
              {cuentas.map((c) => (
                <tr key={c.id}>
                  <td>{c.nombre}</td>
                  <td className="tabla-cuentas__correo">{c.correo}</td>
                  <td className="tabla-cuentas__numero">
                    {textoCon("cuentas.semestreTexto", { n: c.semestre })}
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
