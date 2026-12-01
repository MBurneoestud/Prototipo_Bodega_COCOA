import { useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { darDeBajaCuenta } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { navegar } from "../navegacion.js";
import { useCuenta } from "./useCuenta.js";
import { BarraPanel, MensajeCarga, MensajeError } from "./Comunes.jsx";

// Pantalla «¿Dar de baja esta cuenta?» (HU-1.4, Spec 06). La baja es definitiva
// en el MVP: el correo va resaltado para que el admin confirme a quién da de baja.
// Con 200 vuelve a «Cuentas» con el mensaje de éxito.
export function ConfirmarBaja({ id, alTerminar }) {
  const { cuenta, error: errorCarga } = useCuenta(id);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function confirmar() {
    if (enviando || !cuenta) return;
    setEnviando(true);
    setError(null);
    let r;
    try {
      r = await darDeBajaCuenta(await tokenActual(), cuenta.id);
    } catch {
      r = null;
    }
    setEnviando(false);
    if (r?.status === 200) {
      alTerminar(textoCon("baja.exito", { correo: r.cuerpo.correo }));
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido">
        {!cuenta && !errorCarga && (
          <MensajeCarga>{texto("cuentas.cargandoCuenta")}</MensajeCarga>
        )}
        {errorCarga && <MensajeError>{errorCarga}</MensajeError>}
        {cuenta && (
          <div className="pantalla-cuenta">
            <h1 className="titulo-pantalla">{texto("baja.titulo")}</h1>
            {error && <MensajeError>{error}</MensajeError>}
            <div className="recuadro-baja">
              <p className="recuadro-baja__etiqueta">
                {texto("baja.etiquetaCorreo")}
              </p>
              <p className="recuadro-baja__correo">{cuenta.correo}</p>
              <p className="recuadro-baja__datos">
                {textoCon("baja.datos", {
                  nombre: cuenta.nombre,
                  semestre: textoCon("cuentas.semestreTexto", {
                    n: cuenta.semestre,
                  }),
                })}
              </p>
            </div>
            <p className="texto-baja">{texto("baja.texto")}</p>
            <p className="texto-baja texto-baja--definitiva">
              {texto("baja.definitiva")}
            </p>
            <div className="botones-pantalla">
              <button
                className="boton boton--primario"
                type="button"
                onClick={confirmar}
                disabled={enviando}
              >
                {enviando ? texto("baja.enviando") : texto("baja.boton")}
              </button>
              <button
                className="boton boton--secundario"
                type="button"
                onClick={() => navegar("/admin/cuentas")}
                disabled={enviando}
              >
                {texto("baja.cancelar")}
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
