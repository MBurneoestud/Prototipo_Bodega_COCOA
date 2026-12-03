import { useState } from "react";
import { texto } from "../textos/index.js";
import { BarraSuperior, MensajeError } from "./Comunes.jsx";

const PARRAFOS = [
  "privacidad.parrafo1",
  "privacidad.parrafo2",
  "privacidad.parrafo3",
  "privacidad.parrafo4",
];

// Aviso de privacidad del primer ingreso del estudiante (S28, CA-1.1.9).
// Pantalla completa; la barra no tiene «Mis reservas».
// `alContinuar` guarda que lo vio y devuelve un mensaje de error si no pudo.
export function Privacidad({ alContinuar }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function continuar() {
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const mensaje = await alContinuar();
    if (mensaje) {
      setError(mensaje);
      setEnviando(false);
    }
  }

  return (
    <>
      <BarraSuperior salir />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("privacidad.titulo")}</h1>
        {error && <MensajeError>{error}</MensajeError>}
        <div className="texto-largo">
          {PARRAFOS.map((clave) => (
            <p key={clave}>{texto(clave)}</p>
          ))}
        </div>
        <button
          className="boton boton--primario"
          type="button"
          onClick={continuar}
          disabled={enviando}
        >
          {enviando ? texto("privacidad.enviando") : texto("privacidad.boton")}
        </button>
      </main>
    </>
  );
}
