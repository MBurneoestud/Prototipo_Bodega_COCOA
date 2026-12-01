import { useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { pedirEnlace } from "../sesion/recuperar.js";
import { pedirRecuperacion } from "../sesion/api.js";
import {
  BarraSuperior,
  Campo,
  MensajeError,
  MensajeExito,
} from "./Comunes.jsx";

// Pedir el enlace para crear una clave nueva (HU-1.3, Spec 05). Se llega desde
// «¿Olvidaste tu clave?». «Revisa tu correo» no dice si la cuenta existe (CA-1.3.2).
export function Recuperar() {
  const [correo, setCorreo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  // Correo normalizado al que se pidió el enlace; null mientras no se envía.
  const [enviadoA, setEnviadoA] = useState(null);

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    const r = await pedirEnlace({ correo }, { pedir: pedirRecuperacion });
    setEnviando(false);
    if (r.enviado) setEnviadoA(r.correo);
    else if (r.errores) setErrores(r.errores);
    else setError(r.error);
  }

  if (enviadoA !== null) {
    return (
      <>
        <BarraSuperior />
        <main className="contenido contenido--angosto">
          <h1 className="titulo-pantalla">
            {texto("recuperar.enviado.titulo")}
          </h1>
          <MensajeExito>
            {textoCon("recuperar.enviado.texto", { correo: enviadoA })}
          </MensajeExito>
          <button
            className="boton boton--secundario"
            type="button"
            onClick={() => navegar("/entrar")}
          >
            {texto("recuperar.volver")}
          </button>
        </main>
      </>
    );
  }

  return (
    <>
      <BarraSuperior />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("recuperar.titulo")}</h1>
        <p className="subtitulo">{texto("recuperar.subtitulo")}</p>

        {error && <MensajeError>{error}</MensajeError>}

        <form className="formulario" onSubmit={enviar} noValidate>
          <Campo
            id="correo"
            etiqueta={texto("recuperar.correo")}
            ayuda={texto("recuperar.correoAyuda")}
            error={errores.correo}
            type="email"
            autoComplete="username"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            disabled={enviando}
          />
          <button
            className="boton boton--primario"
            type="submit"
            disabled={enviando}
          >
            {enviando ? texto("recuperar.enviando") : texto("recuperar.boton")}
          </button>
        </form>

        <p className="enlace-pie">
          <a className="enlace" href="/entrar" onClick={alHacerClic}>
            {texto("recuperar.volver")}
          </a>
        </p>
      </main>
    </>
  );
}
