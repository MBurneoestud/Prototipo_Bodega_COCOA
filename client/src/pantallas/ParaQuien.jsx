import { useState } from "react";
import { texto } from "../textos/index.js";
import { alHacerClic, navegar } from "../navegacion.js";
import { pedirDestinatario } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import {
  RUTA_FECHAS,
  RUTA_NUEVA,
  borrarReservaAdmin,
  elegirDestinatario,
  leerReservaAdmin,
  rutaOrigen,
  textoReservaPara,
} from "../reserva/reservaAdmin.js";
import { BarraPanel, Campo, ConfirmarSalida } from "./Comunes.jsx";

// Reserva hecha por el admin (Spec 29; HU-4.5, DD-26; wireframes
// para-quien-*, para-estudiante-*, correo-no-sirve-* y nota-vacia-movil.svg).
// «¿Para quién es?»: un estudiante (su correo, comprobado con la API al seguir)
// o un profesor (la nota con el profesor y la clase). «Cambiar», desde las
// pantallas siguientes, vuelve aquí y conserva fechas e ítems.

// La pestaña activa del panel: donde se empezó (Solicitudes o Cuentas).
export const pestanaDe = (reserva) =>
  reserva?.origen === "cuentas" ? "cuentas" : "solicitudes";

export function BarraAdmin({ reserva }) {
  return <BarraPanel activa={pestanaDe(reserva)} />;
}

// «← Solicitudes» o «← Cuentas».
export function VolverAlOrigen({ reserva }) {
  return (
    <a
      className="enlace enlace-volver"
      href={rutaOrigen(reserva)}
      onClick={alHacerClic}
    >
      {texto(
        reserva?.origen === "cuentas"
          ? "nueva.volverCuentas"
          : "nueva.volverSolicitudes",
      )}
    </a>
  );
}

// «Cancelar» descarta todo y vuelve a donde se empezó. Con ítems elegidos,
// antes pregunta «¿Salir sin guardar?» en su lugar (Spec 43, CA-43.12). Las
// pantallas del flujo no protegen la salida: lo elegido vive en sessionStorage.
export function CancelarReservaAdmin({ reserva, disabled = false }) {
  const [preguntando, setPreguntando] = useState(false);
  const descartar = () => {
    borrarReservaAdmin();
    navegar(rutaOrigen(reserva));
  };
  if (preguntando) {
    return (
      <ConfirmarSalida
        salida={{ salir: descartar, seguir: () => setPreguntando(false) }}
      />
    );
  }
  return (
    <button
      type="button"
      className="boton boton--secundario reserva-admin__cancelar"
      disabled={disabled}
      onClick={() =>
        leerReservaAdmin()?.items?.length ? setPreguntando(true) : descartar()
      }
    >
      {texto("nueva.cancelar")}
    </button>
  );
}

// El recuadro «Reserva para», con «Cambiar».
export function ReservaPara({ reserva }) {
  const { nombre, detalle } = textoReservaPara(reserva);
  return (
    <section className="bloque-fechas reserva-para" aria-labelledby="para">
      <div className="bloque-fechas__fila">
        <h2 className="bloque-fechas__rotulo" id="para">
          {texto("nueva.reservaPara")}
        </h2>
        <a className="enlace" href={RUTA_NUEVA} onClick={alHacerClic}>
          {texto("nueva.cambiar")}
        </a>
      </div>
      <p className="reserva-para__nombre">{nombre}</p>
      <p className="reserva-para__detalle">{detalle}</p>
    </section>
  );
}

const OPCIONES = [
  { valor: "estudiante", clave: "nueva.unEstudiante" },
  { valor: "profesor", clave: "nueva.unProfesor" },
];

export function ParaQuien() {
  const [reserva] = useState(leerReservaAdmin);
  const [para, setPara] = useState(reserva.para ?? null);
  const [correo, setCorreo] = useState(reserva.estudiante?.correo ?? "");
  const [nota, setNota] = useState(
    reserva.para === "profesor" ? (reserva.nota ?? "") : "",
  );
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  function elegir(valor) {
    setPara(valor);
    setError(null);
  }

  async function seguir(evento) {
    evento.preventDefault();
    if (!para || enviando) return;
    setError(null);
    if (para === "profesor") {
      if (nota.trim() === "") {
        setError(texto("nueva.profesorVacio"));
        return;
      }
      elegirDestinatario({ para, nota });
      navegar(RUTA_FECHAS);
      return;
    }
    setEnviando(true);
    try {
      const r = await pedirDestinatario(await tokenActual(), correo);
      if (r.status === 200) {
        elegirDestinatario({ para, estudiante: r.cuerpo });
        navegar(RUTA_FECHAS);
        return;
      }
      if (r.status !== 401 && r.status !== 403) {
        setError(r.cuerpo?.error ?? texto("conexion.error"));
      }
    } catch {
      setError(texto("conexion.error"));
    }
    setEnviando(false);
  }

  return (
    <>
      <BarraAdmin reserva={reserva} />
      <main className="contenido contenido--angosto">
        <VolverAlOrigen reserva={reserva} />
        <h1 className="titulo-pantalla">{texto("nueva.titulo")}</h1>
        <p className="subtitulo">{texto("nueva.subtitulo")}</p>
        <form className="formulario" onSubmit={seguir} noValidate>
          <fieldset className="campo">
            <legend className="campo__etiqueta">
              {texto("nueva.paraQuien")}
            </legend>
            <div className="opciones-para">
              {OPCIONES.map(({ valor, clave }) => (
                <label
                  key={valor}
                  className={
                    para === valor
                      ? "opcion-para opcion-para--elegida"
                      : "opcion-para"
                  }
                >
                  <input
                    type="radio"
                    name="para"
                    value={valor}
                    checked={para === valor}
                    disabled={enviando}
                    onChange={() => elegir(valor)}
                  />
                  <span className="opcion-para__texto">
                    <span className="opcion-para__titulo">{texto(clave)}</span>
                    <span className="opcion-para__ayuda">
                      {texto(`${clave}Ayuda`)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {para === "estudiante" && (
            <Campo
              id="correo"
              etiqueta={texto("nueva.correo")}
              ayuda={texto("nueva.correoAyuda")}
              error={error}
              type="email"
              autoComplete="off"
              value={correo}
              disabled={enviando}
              onChange={(e) => {
                setCorreo(e.target.value);
                setError(null);
              }}
            />
          )}
          {para === "profesor" && (
            <Campo
              id="nota-profesor"
              etiqueta={texto("nueva.profesor")}
              ayuda={texto("nueva.profesorAyuda")}
              error={error}
              maxLength={500}
              value={nota}
              onChange={(e) => {
                setNota(e.target.value);
                setError(null);
              }}
            />
          )}

          <button
            type="submit"
            className="boton boton--primario"
            disabled={!para || enviando}
            aria-describedby={para ? undefined : "para-ayuda"}
          >
            {enviando
              ? texto("nueva.comprobando")
              : texto("nueva.elegirFechas")}
          </button>
          {!para && (
            <p className="campo__ayuda" id="para-ayuda">
              {texto("nueva.eligePara")}
            </p>
          )}
          <CancelarReservaAdmin reserva={reserva} disabled={enviando} />
        </form>
      </main>
    </>
  );
}
