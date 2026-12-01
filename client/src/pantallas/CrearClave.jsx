import { useEffect, useState } from "react";
import { texto } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { hashInicial, supabase } from "../supabase.js";
import { pedirSesion } from "../sesion/api.js";
import { estadoEnlace, guardarClave } from "../sesion/crearClave.js";
import {
  BarraSuperior,
  Campo,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";

// Claves de texto de la pantalla. La invitación (Spec 04) usa estas; el enlace de
// recuperación (Spec 05, NuevaClave.jsx) pasa las suyas.
export const TEXTOS_INVITACION = {
  titulo: "crearClave.titulo",
  subtitulo: "crearClave.subtitulo",
  clave: "crearClave.clave",
  vencidoTexto: "enlaceVencido.texto",
  vencidoBoton: "enlaceVencido.boton",
  vencidoDestino: "/entrar",
};

// Pantalla a la que lleva el enlace de la invitación (HU-1.2, CA-1.2.5).
// Supabase abre la sesión del enlace (detectSessionInUrl); si el enlace ya se
// usó o venció, la URL trae un error y no hay sesión.
export function CrearClave({ alGuardar, textos: t = TEXTOS_INVITACION }) {
  // undefined = revisando el enlace; null = vencido; texto = correo de la cuenta.
  const [correo, setCorreo] = useState(undefined);
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    let activo = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!activo) return;
        const sesion = data?.session ?? null;
        setCorreo(
          estadoEnlace(hashInicial, sesion) === "valido"
            ? (sesion.user?.email ?? "")
            : null,
        );
      })
      .catch(() => {
        if (activo) setCorreo(null);
      });
    return () => {
      activo = false;
    };
  }, []);

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    const r = await guardarClave(
      { clave, repetida },
      { auth: supabase.auth, pedirSesion },
    );
    if (r.destino) {
      alGuardar(r.sesion, r.destino);
      return;
    }
    setEnviando(false);
    // Con cualquier error, las dos claves se vacían.
    setClave("");
    setRepetida("");
    if (r.errores) setErrores(r.errores);
    else setError(r.error);
  }

  if (correo === undefined) {
    return (
      <>
        <BarraSuperior />
        <main className="contenido contenido--angosto">
          <MensajeCarga>{texto("crearClave.cargando")}</MensajeCarga>
        </main>
      </>
    );
  }

  if (correo === null) {
    return (
      <>
        <BarraSuperior />
        <main className="contenido contenido--angosto">
          <h1 className="titulo-pantalla">{texto("enlaceVencido.titulo")}</h1>
          <p className="subtitulo">{texto(t.vencidoTexto)}</p>
          <button
            className="boton boton--secundario"
            type="button"
            onClick={() => navegar(t.vencidoDestino)}
          >
            {texto(t.vencidoBoton)}
          </button>
        </main>
      </>
    );
  }

  return (
    <>
      <BarraSuperior />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto(t.titulo)}</h1>
        <p className="subtitulo">{texto(t.subtitulo)}</p>

        {error && <MensajeError>{error}</MensajeError>}

        <form className="formulario" onSubmit={enviar} noValidate>
          <Campo
            id="correo"
            etiqueta={texto("crearClave.correo")}
            type="email"
            autoComplete="username"
            value={correo}
            readOnly
          />
          <Campo
            id="clave"
            etiqueta={texto(t.clave)}
            ayuda={texto("crearClave.claveAyuda")}
            error={errores.clave}
            type="password"
            autoComplete="new-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            disabled={enviando}
          />
          <Campo
            id="repetida"
            etiqueta={texto("crearClave.repetida")}
            error={errores.repetida}
            type="password"
            autoComplete="new-password"
            value={repetida}
            onChange={(e) => setRepetida(e.target.value)}
            disabled={enviando}
          />
          <button
            className="boton boton--primario"
            type="submit"
            disabled={enviando}
          >
            {enviando
              ? texto("crearClave.enviando")
              : texto("crearClave.boton")}
          </button>
        </form>
      </main>
    </>
  );
}
