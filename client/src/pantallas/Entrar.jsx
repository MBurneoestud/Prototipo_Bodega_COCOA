import { useState } from "react";
import { texto } from "../textos/index.js";
import { alHacerClic } from "../navegacion.js";
import { entrar } from "../sesion/entrar.js";
import { pedirSesion } from "../sesion/api.js";
import { supabase } from "../supabase.js";
import { BarraSuperior, Campo, MensajeError } from "./Comunes.jsx";

// Pantalla de entrada (HU-1.1). Sin enlace ni botón para crear una cuenta (CA-1.1.3).
export function Entrar({ mensajeInicial, alEntrar }) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(mensajeInicial ?? null);

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    const r = await entrar(
      { correo, clave },
      { auth: supabase.auth, pedirSesion },
    );
    if (r.destino) {
      alEntrar(r.sesion, r.destino);
      return;
    }
    setEnviando(false);
    if (r.errores) {
      setErrores(r.errores);
    } else {
      // Mensaje general: se conserva el correo y se vacía la clave.
      setError(r.error);
      setClave("");
    }
  }

  return (
    <>
      <BarraSuperior />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("entrar.titulo")}</h1>
        <p className="subtitulo">{texto("entrar.subtitulo")}</p>

        {error && <MensajeError>{error}</MensajeError>}

        <form className="formulario" onSubmit={enviar} noValidate>
          <Campo
            id="correo"
            etiqueta={texto("entrar.correo")}
            ayuda={texto("entrar.correoAyuda")}
            error={errores.correo}
            type="email"
            autoComplete="username"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            disabled={enviando}
          />
          <Campo
            id="clave"
            etiqueta={texto("entrar.clave")}
            error={errores.clave}
            type="password"
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            disabled={enviando}
          />
          <button
            className="boton boton--primario"
            type="submit"
            disabled={enviando}
          >
            {enviando ? texto("entrar.enviando") : texto("entrar.boton")}
          </button>
        </form>

        <p className="enlace-pie">
          <a className="enlace" href="/recuperar" onClick={alHacerClic}>
            {texto("entrar.olvido")}
          </a>
        </p>
      </main>
    </>
  );
}
