import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { pedirPerfil, registrarIncidencia } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  navegar,
  alHacerClic,
  hayCambios,
  useSalidaProtegida,
} from "../../navegacion.js";
import { hoyEnEcuador } from "../../formato.js";
import { formatoRango } from "../../reserva/fechas.js";
import {
  anulables,
  avisoErrores,
  errorIncidencia,
  opcionAnula,
  textoRegistrada,
} from "../../cuentas/incidencias.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";

const TIPOS = ["dano", "extravio", "multa", "otra"];

// «Registrar incidencia» (Spec 35; HU-4.7, CA-4.7.1 a CA-4.7.3; S62; DD-32;
// wireframes de docs/specs/35-incidencias/wireframes/). Una columna de 480 px;
// la API valida y, con 201, vuelve al perfil con el mensaje de éxito.
export function RegistrarIncidencia({ id, alTerminar }) {
  // undefined = cargando; null = no se pudo cargar; objeto = perfil.
  const [perfil, setPerfil] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  const [inicial] = useState(() => ({
    tipo: "",
    fecha: hoyEnEcuador(new Date()),
    reservaId: "",
    anulaId: "",
    nota: "",
  }));
  const [datos, setDatos] = useState(inicial);
  // Spec 43: se abre con hoy y lo demás vacío.
  const salida = useSalidaProtegida(hayCambios(inicial, datos));
  const [enviando, setEnviando] = useState(false);
  const [detalles, setDetalles] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedirPerfil(await tokenActual(), id);
        if (!vigente) return;
        if (r.status === 200) {
          setPerfil(r.cuerpo);
          return;
        }
        setErrorCarga(
          r.status === 404
            ? texto("cuentas.noEncontrada")
            : (r.cuerpo?.error ?? texto("conexion.error")),
        );
      } catch {
        if (vigente) setErrorCarga(texto("conexion.error"));
      }
      if (vigente) setPerfil(null);
    })();
    return () => {
      vigente = false;
    };
  }, [id]);

  const rutaPerfil = `/admin/cuentas/${encodeURIComponent(id)}`;
  const cambiar = (campo) => (evento) =>
    setDatos((d) => ({ ...d, [campo]: evento.target.value }));

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando || !perfil) return;
    setEnviando(true);
    setDetalles({});
    setError(null);
    let r;
    try {
      r = await registrarIncidencia(await tokenActual(), perfil.id, {
        ...datos,
        // «Anula» solo existe con «Otra».
        anulaId: datos.tipo === "otra" ? datos.anulaId : "",
      });
    } catch {
      r = null;
    }
    setEnviando(false);

    if (r?.status === 201) {
      alTerminar(perfil.id, {
        mensaje: textoRegistrada(datos.tipo, perfil.nombre),
        resaltar: r.cuerpo.id,
      });
      return;
    }
    if (r?.cuerpo?.detalles) {
      setDetalles(r.cuerpo.detalles);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const errorDe = (campo) =>
    detalles[campo] ? errorIncidencia(detalles[campo]) : null;
  const hayErrores = Object.keys(detalles).length > 0;

  return (
    <>
      <BarraPanel activa="cuentas" />
      <main className="contenido">
        <div className="pantalla-cuenta">
          <a
            className="enlace enlace-volver"
            href={rutaPerfil}
            onClick={alHacerClic}
          >
            {perfil
              ? textoCon("incidencia.volver", { nombre: perfil.nombre })
              : texto("perfil.volver")}
          </a>
          {perfil === undefined && (
            <MensajeCarga>{texto("perfil.cargando")}</MensajeCarga>
          )}
          {perfil === null && <MensajeError>{errorCarga}</MensajeError>}
          {perfil && (
            <>
              <h1 className="titulo-pantalla">{texto("incidencia.titulo")}</h1>
              <p className="subtitulo">
                {textoCon("incidencia.subtitulo", { nombre: perfil.nombre })}
              </p>
              {hayErrores && (
                <MensajeError>{avisoErrores(detalles)}</MensajeError>
              )}
              {error && <MensajeError>{error}</MensajeError>}
              <form className="formulario" onSubmit={enviar} noValidate>
                <fieldset
                  className="campo"
                  aria-describedby={detalles.tipo ? "tipo-nota" : undefined}
                >
                  <legend className="campo__etiqueta">
                    {texto("incidencia.tipo")}
                  </legend>
                  <div className="opciones-tipo">
                    {TIPOS.map((t) => (
                      <label
                        key={t}
                        className={
                          t === datos.tipo
                            ? "opcion-tipo opcion-tipo--elegida"
                            : "opcion-tipo"
                        }
                      >
                        <input
                          type="radio"
                          name="tipo"
                          value={t}
                          checked={t === datos.tipo}
                          onChange={cambiar("tipo")}
                          disabled={enviando}
                        />
                        {texto(`incidencias.tipo.${t}`)}
                      </label>
                    ))}
                  </div>
                  {detalles.tipo && (
                    <p className="campo__error" id="tipo-nota" role="alert">
                      <IconoError className="campo__icono" />
                      <span>{errorDe("tipo")}</span>
                    </p>
                  )}
                </fieldset>
                <div className="campo-fecha">
                  <Campo
                    id="fecha"
                    etiqueta={texto("incidencia.fecha")}
                    ayuda={texto("incidencia.fechaAyuda")}
                    error={errorDe("fecha")}
                    type="date"
                    max={hoyEnEcuador(new Date())}
                    value={datos.fecha}
                    onChange={cambiar("fecha")}
                    disabled={enviando}
                  />
                </div>
                <Campo
                  id="reserva"
                  como="select"
                  etiqueta={texto("incidencia.reserva")}
                  ayuda={textoCon("incidencia.reservaAyuda", {
                    nombre: perfil.nombre,
                  })}
                  error={errorDe("reservaId")}
                  value={datos.reservaId}
                  onChange={cambiar("reservaId")}
                  disabled={enviando}
                >
                  <option value="">{texto("incidencia.sinReserva")}</option>
                  {perfil.reservas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatoRango(r.inicio, r.fin)}
                    </option>
                  ))}
                </Campo>
                {datos.tipo === "otra" && (
                  <Campo
                    id="anula"
                    como="select"
                    etiqueta={texto("incidencia.anula")}
                    error={errorDe("anulaId")}
                    value={datos.anulaId}
                    onChange={cambiar("anulaId")}
                    disabled={enviando}
                  >
                    <option value="">{texto("incidencia.noAnula")}</option>
                    {anulables(perfil.incidencias).map((i) => (
                      <option key={i.id} value={i.id}>
                        {opcionAnula(i)}
                      </option>
                    ))}
                  </Campo>
                )}
                <Campo
                  id="nota"
                  como="textarea"
                  etiqueta={texto("incidencia.nota")}
                  ayuda={texto("incidencia.notaAyuda")}
                  error={errorDe("nota")}
                  value={datos.nota}
                  onChange={cambiar("nota")}
                  disabled={enviando}
                />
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
                        ? texto("incidencia.enviando")
                        : texto("incidencia.boton")}
                    </button>
                    <button
                      className="boton-enlace enlace"
                      type="button"
                      onClick={() => navegar(rutaPerfil)}
                      disabled={enviando}
                    >
                      {texto("incidencia.cancelar")}
                    </button>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}
