import { useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { bloquearCuenta } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { navegar, alHacerClic, useSalidaProtegida } from "../navegacion.js";
import { diaSiguiente, fechaLargaDia, hoyEnEcuador } from "../formato.js";
import { useCuenta } from "./useCuenta.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";

// Pantalla «Bloquear la cuenta de <nombre>» (HU-1.4, Spec 06): una fecha de fin,
// inclusive. La fecha se valida en el servidor (CA-1.4.2); con 200 vuelve a
// «Cuentas» con el mensaje de éxito (DD-06).
export function Bloquear({ id, alTerminar }) {
  const { cuenta, error: errorCarga } = useCuenta(id);
  const [hasta, setHasta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorCampo, setErrorCampo] = useState(null);
  const [error, setError] = useState(null);
  // Spec 43: el formulario se abre vacío; con una fecha elegida, hay cambios.
  const salida = useSalidaProtegida(hasta !== "");

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando || !cuenta) return;
    setEnviando(true);
    setErrorCampo(null);
    setError(null);
    let r;
    try {
      r = await bloquearCuenta(await tokenActual(), cuenta.id, hasta);
    } catch {
      r = null;
    }
    setEnviando(false);

    if (r?.status === 200) {
      const fin = r.cuerpo.bloqueadoHasta ?? hasta;
      alTerminar(
        textoCon("bloquear.exito", {
          nombre: r.cuerpo.nombre,
          fecha: fechaLargaDia(fin),
          siguiente: diaSiguiente(fin),
        }),
      );
      return;
    }
    if (r?.cuerpo?.detalles?.hasta) {
      setErrorCampo(r.cuerpo.detalles.hasta);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido">
        <MigaCuentas actual={texto("bloquear.miga")} />
        {!cuenta && !errorCarga && (
          <MensajeCarga>{texto("cuentas.cargandoCuenta")}</MensajeCarga>
        )}
        {errorCarga && <MensajeError>{errorCarga}</MensajeError>}
        {cuenta && (
          <div className="pantalla-cuenta">
            <h1 className="titulo-pantalla">
              {textoCon("bloquear.titulo", { nombre: cuenta.nombre })}
            </h1>
            <p className="subtitulo">
              {textoCon("bloquear.datos", {
                correo: cuenta.correo,
                semestre: textoCon("cuentas.semestreTexto", {
                  n: cuenta.semestre,
                }),
              })}
            </p>
            {error && <MensajeError>{error}</MensajeError>}
            <form className="formulario" onSubmit={enviar} noValidate>
              <div className="campo-fecha">
                <Campo
                  id="hasta"
                  etiqueta={texto("bloquear.hasta")}
                  ayuda={texto("bloquear.ayuda")}
                  error={errorCampo}
                  type="date"
                  min={hoyEnEcuador(new Date())}
                  value={hasta}
                  onChange={(evento) => setHasta(evento.target.value)}
                  disabled={enviando}
                />
              </div>
              {salida.preguntando ? (
                <ConfirmarSalida salida={salida} />
              ) : (
                <div className="botones-pantalla">
                  <button
                    className="boton boton--primario"
                    type="submit"
                    disabled={enviando}
                  >
                    {enviando
                      ? texto("bloquear.enviando")
                      : texto("bloquear.boton")}
                  </button>
                  <button
                    className="boton boton--secundario"
                    type="button"
                    onClick={() => navegar("/admin/cuentas")}
                    disabled={enviando}
                  >
                    {texto("bloquear.cancelar")}
                  </button>
                </div>
              )}
            </form>
          </div>
        )}
      </main>
    </>
  );
}

// Miga de pan «Cuentas › <actual>», solo en escritorio (wireframes de la Spec 06).
export function MigaCuentas({ actual }) {
  return (
    <nav className="miga" aria-label={texto("cuentas.titulo")}>
      <a className="enlace" href="/admin/cuentas" onClick={alHacerClic}>
        {texto("cuentas.titulo")}
      </a>
      <span aria-hidden="true"> › </span>
      <span aria-current="page">{actual}</span>
    </nav>
  );
}
