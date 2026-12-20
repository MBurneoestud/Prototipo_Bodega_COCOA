import { useCallback, useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { hayCambios, useSalidaProtegida } from "../../navegacion.js";
import {
  agregarFeriado,
  guardarFinSemestre,
  guardarHorarioGeneral,
  pedirHorarioAdmin,
  quitarFeriado,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import { fechaCortaDia, fechaLargaDia, hoyEnEcuador } from "../../formato.js";
import {
  BarraPanel,
  Campo,
  Confirmacion,
  ConfirmarSalida,
  MensajeCarga,
  MensajeError,
  MensajeExito,
} from "../Comunes.jsx";
import { CamposHoras, SelectorDias } from "./HorarioEspecial.jsx";

// Sección «Horario» del panel (Spec 24; HU-2.6; S8, S37; DD-21): horario
// general, fin de semestre y feriados. Cada bloque se guarda por separado, con
// su botón secundario, y muestra sus mensajes arriba del bloque.

// «vie 25 dic 2026».
const fechaConAnio = (f) => `${fechaCortaDia(f)} ${f.slice(0, 4)}`;

// Llama a la API y devuelve { status, cuerpo } o null sin conexión.
async function llamar(funcion, ...args) {
  try {
    return await funcion(await tokenActual(), ...args);
  } catch {
    return null;
  }
}

// Spec 43: cada bloque avisa a la pantalla si tiene cambios sin guardar
// (respecto de lo que se abrió o de lo último guardado), y muestra
// «¿Salir sin guardar?» en el lugar de su botón cuando `salida` le toca.
function useMarcarCambios(bloque, marcar, guardado, valores) {
  const cambios = hayCambios(guardado, valores);
  useEffect(() => marcar(bloque, cambios), [bloque, marcar, cambios]);
}

function BloqueGeneral({ inicial, marcar, salida }) {
  const [horario, setHorario] = useState(inicial);
  const [guardado, setGuardado] = useState(inicial);
  const [detalles, setDetalles] = useState({});
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);
  useMarcarCambios("general", marcar, guardado, horario);

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setAviso(null);
    setDetalles({});
    const r = await llamar(guardarHorarioGeneral, horario);
    setGuardando(false);
    if (r?.status === 200) {
      setHorario(r.cuerpo.horario);
      setGuardado(r.cuerpo.horario);
      setAviso({ exito: texto("horario.generalGuardado") });
    } else if (r?.status === 400) {
      setDetalles(r.cuerpo?.detalles ?? {});
      setAviso({ error: texto("horario.errorGeneral") });
    } else {
      setAviso({ error: r?.cuerpo?.error ?? texto("conexion.error") });
    }
  }

  return (
    <form className="horario-bloque" onSubmit={guardar} noValidate>
      {aviso?.error && <MensajeError>{aviso.error}</MensajeError>}
      <h2 className="titulo-seccion">{texto("horario.general")}</h2>
      <SelectorDias
        id="general-dias"
        dias={horario.dias}
        error={detalles.dias}
        deshabilitado={guardando}
        alCambiar={(dias) => setHorario((h) => ({ ...h, dias }))}
      />
      <CamposHoras
        id="general"
        desde={horario.desde}
        hasta={horario.hasta}
        errores={detalles}
        deshabilitado={guardando}
        alCambiar={(cambio) => setHorario((h) => ({ ...h, ...cambio }))}
      />
      <p className="campo__ayuda">{texto("horario.ayudaGeneral")}</p>
      {salida ? (
        <ConfirmarSalida salida={salida} />
      ) : (
        <button
          className="boton boton--secundario"
          type="submit"
          disabled={guardando}
        >
          {guardando
            ? texto("horario.guardando")
            : texto("horario.guardarGeneral")}
        </button>
      )}
      {aviso?.exito && <MensajeExito>{aviso.exito}</MensajeExito>}
    </form>
  );
}

function BloqueSemestre({ inicial, marcar, salida }) {
  const [fecha, setFecha] = useState(inicial ?? "");
  const [guardado, setGuardado] = useState(inicial ?? "");
  const [errorCampo, setErrorCampo] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);
  useMarcarCambios("semestre", marcar, guardado, fecha);

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setAviso(null);
    setErrorCampo(null);
    const r = await llamar(guardarFinSemestre, fecha);
    setGuardando(false);
    if (r?.status === 200) {
      setGuardado(fecha);
      setAviso({
        exito: textoCon("horario.semestreGuardado", {
          fecha: fechaLargaDia(r.cuerpo.finSemestre),
        }),
      });
    } else if (r?.cuerpo?.detalles?.finSemestre) {
      setErrorCampo(r.cuerpo.detalles.finSemestre);
    } else {
      setAviso({ error: r?.cuerpo?.error ?? texto("conexion.error") });
    }
  }

  return (
    <form className="horario-bloque" onSubmit={guardar} noValidate>
      {aviso?.error && <MensajeError>{aviso.error}</MensajeError>}
      <h2 className="titulo-seccion">{texto("horario.semestre")}</h2>
      <Campo
        id="fin-semestre"
        etiqueta={texto("horario.fecha")}
        ayuda={texto("horario.semestreAyuda")}
        error={errorCampo}
        type="date"
        min={hoyEnEcuador(new Date())}
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        disabled={guardando}
      />
      {salida ? (
        <ConfirmarSalida salida={salida} />
      ) : (
        <button
          className="boton boton--secundario"
          type="submit"
          disabled={guardando}
        >
          {guardando
            ? texto("horario.guardando")
            : texto("horario.guardarSemestre")}
        </button>
      )}
      {aviso?.exito && <MensajeExito>{aviso.exito}</MensajeExito>}
    </form>
  );
}

const FERIADO_VACIO = { fecha: "", nombre: "" };

function BloqueFeriados({ inicial, marcar, salida }) {
  const [feriados, setFeriados] = useState(inicial);
  const [nuevo, setNuevo] = useState(FERIADO_VACIO);
  const [detalles, setDetalles] = useState({});
  const [aviso, setAviso] = useState(null);
  const [agregando, setAgregando] = useState(false);
  // Spec 43: el feriado cuyo «Quitar» pregunta, y el que se está quitando.
  const [pregunta, setPregunta] = useState(null);
  const [quitando, setQuitando] = useState(null);
  useMarcarCambios("feriado", marcar, FERIADO_VACIO, nuevo);
  // El feriado recién agregado lleva un borde de 2 px hasta la siguiente acción.
  const [resaltado, setResaltado] = useState(null);

  async function agregar(evento) {
    evento.preventDefault();
    if (agregando) return;
    setAgregando(true);
    setAviso(null);
    setDetalles({});
    setResaltado(null);
    const r = await llamar(agregarFeriado, nuevo);
    setAgregando(false);
    if (r?.status === 201) {
      const f = r.cuerpo.feriado;
      setFeriados((lista) =>
        [...lista, f].sort((a, b) => a.fecha.localeCompare(b.fecha)),
      );
      setResaltado(f.fecha);
      setNuevo(FERIADO_VACIO);
      setAviso({
        exito: textoCon("horario.feriadoAgregado", {
          fecha: fechaLargaDia(f.fecha),
        }),
      });
    } else if (r?.status === 400 && r.cuerpo?.detalles) {
      setDetalles(r.cuerpo.detalles);
    } else {
      setAviso({ error: r?.cuerpo?.error ?? texto("conexion.error") });
    }
  }

  // «Quitar» pregunta antes (Spec 43, RN-50); esto corre al confirmar.
  async function quitar(fecha) {
    if (quitando) return;
    setQuitando(fecha);
    setAviso(null);
    setResaltado(null);
    const r = await llamar(quitarFeriado, fecha);
    setQuitando(null);
    setPregunta(null);
    if (r?.status === 204 || r?.status === 404) {
      setFeriados((lista) => lista.filter((f) => f.fecha !== fecha));
      if (r.status === 204) {
        setAviso({
          exito: textoCon("horario.feriadoQuitado", {
            fecha: fechaLargaDia(fecha),
          }),
        });
      }
      return;
    }
    setAviso({ error: r?.cuerpo?.error ?? texto("conexion.error") });
  }

  const botonQuitar = (f) =>
    pregunta === f.fecha ? (
      <Confirmacion
        pregunta={textoCon("confirmar.quitarFeriado", {
          fecha: fechaConAnio(f.fecha),
        })}
        si={texto("confirmar.quitarFeriadoSi")}
        deshabilitado={Boolean(quitando)}
        alConfirmar={() => quitar(f.fecha)}
        alVolver={() => setPregunta(null)}
      />
    ) : (
      <button
        type="button"
        className="boton-enlace enlace"
        data-origen={`quitar-feriado-${f.fecha}`}
        aria-label={textoCon("horario.quitarFeriado", {
          fecha: fechaConAnio(f.fecha),
        })}
        disabled={Boolean(quitando)}
        onClick={() => setPregunta(f.fecha)}
      >
        {texto("horario.quitar")}
      </button>
    );

  return (
    <section
      className="horario-bloque horario-admin__feriados"
      aria-labelledby="titulo-feriados"
    >
      {aviso?.error && <MensajeError>{aviso.error}</MensajeError>}
      <h2 className="titulo-seccion" id="titulo-feriados">
        {textoCon("horario.feriados", { n: feriados.length })}
      </h2>
      <p className="campo__ayuda">{texto("horario.feriadosAyuda")}</p>
      {aviso?.exito && <MensajeExito>{aviso.exito}</MensajeExito>}
      {feriados.length === 0 ? (
        <p className="lista-vacia">{texto("horario.sinFeriados")}</p>
      ) : (
        <>
          <ul className="unidades-admin">
            {feriados.map((f) => (
              <li
                key={f.fecha}
                className={[
                  "unidad-admin",
                  f.fecha === resaltado && "unidad-admin--nueva",
                  f.fecha === pregunta && "unidad-admin--confirmando",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span className="unidad-admin__datos">
                  <span className="unidad-admin__numero">
                    {fechaConAnio(f.fecha)}
                  </span>
                  <span className="unidad-admin__serie">{f.nombre}</span>
                </span>
                {botonQuitar(f)}
              </li>
            ))}
          </ul>
          <table className="tabla-unidades">
            <thead>
              <tr>
                <th scope="col">{texto("horario.columnaFecha")}</th>
                <th scope="col">{texto("horario.columnaNombre")}</th>
                <th scope="col" className="tabla-unidades__acciones">
                  <span className="oculto">
                    {texto("horario.columnaAcciones")}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {feriados.map((f) => (
                <tr
                  key={f.fecha}
                  className={f.fecha === resaltado ? "fila-nueva" : undefined}
                >
                  <td className="unidad-admin__numero">
                    {fechaConAnio(f.fecha)}
                  </td>
                  <td>{f.nombre}</td>
                  <td className="tabla-unidades__acciones">{botonQuitar(f)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <form className="agregar-feriado" onSubmit={agregar} noValidate>
        <h3 className="titulo-seccion">{texto("horario.agregarFeriado")}</h3>
        <div className="agregar-feriado__fila">
          <Campo
            id="feriado-fecha"
            etiqueta={texto("horario.fecha")}
            error={detalles.fecha}
            type="date"
            value={nuevo.fecha}
            onChange={(e) => setNuevo((n) => ({ ...n, fecha: e.target.value }))}
            disabled={agregando}
          />
          <Campo
            id="feriado-nombre"
            etiqueta={texto("horario.nombre")}
            error={detalles.nombre}
            type="text"
            maxLength={80}
            autoComplete="off"
            value={nuevo.nombre}
            onChange={(e) =>
              setNuevo((n) => ({ ...n, nombre: e.target.value }))
            }
            disabled={agregando}
          />
          {salida ? (
            <ConfirmarSalida salida={salida} />
          ) : (
            <button
              className="boton boton--secundario agregar-feriado__boton"
              type="submit"
              disabled={agregando}
            >
              {agregando
                ? texto("horario.agregando")
                : texto("horario.agregarFeriado")}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

const BLOQUES = ["general", "semestre", "feriado"];

export function Horario() {
  const [datos, setDatos] = useState(undefined);
  const [error, setError] = useState(null);
  // Spec 43: un solo guardián para los tres bloques; la pregunta va en el
  // primero que tiene cambios.
  const [cambios, setCambios] = useState({});
  const marcar = useCallback(
    (bloque, valor) =>
      setCambios((c) => (c[bloque] === valor ? c : { ...c, [bloque]: valor })),
    [],
  );
  const salida = useSalidaProtegida(BLOQUES.some((b) => cambios[b]));
  const preguntaEn = salida.preguntando && BLOQUES.find((b) => cambios[b]);
  const props = (bloque) => ({
    marcar,
    salida: preguntaEn === bloque ? salida : null,
  });

  useEffect(() => {
    let vigente = true;
    llamar(pedirHorarioAdmin).then((r) => {
      if (!vigente) return;
      if (r?.status === 200) setDatos(r.cuerpo);
      else {
        setError(r?.cuerpo?.error ?? texto("conexion.error"));
        setDatos(null);
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <>
      <BarraPanel activa="horario" />
      <main className="contenido contenido--ancho">
        <h1 className="titulo-pantalla">{texto("horario.titulo")}</h1>
        <p className="subtitulo">{texto("horario.subtitulo")}</p>
        {datos === undefined && (
          <MensajeCarga>{texto("horario.cargando")}</MensajeCarga>
        )}
        {datos === null && <MensajeError>{error}</MensajeError>}
        {datos && (
          <div className="horario-admin">
            <div className="horario-admin__columna">
              <BloqueGeneral inicial={datos.horario} {...props("general")} />
              <BloqueSemestre
                inicial={datos.finSemestre}
                {...props("semestre")}
              />
            </div>
            <BloqueFeriados inicial={datos.feriados} {...props("feriado")} />
          </div>
        )}
      </main>
    </>
  );
}
