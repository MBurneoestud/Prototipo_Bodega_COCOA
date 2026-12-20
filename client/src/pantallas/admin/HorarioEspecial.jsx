import { useEffect, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import {
  guardarHorarioEspecial,
  pedirHorarioAdmin,
  quitarHorarioEspecial,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  alHacerClic,
  hayCambios,
  useSalidaProtegida,
} from "../../navegacion.js";
import { nombreDia, textoHorario, textoTramo } from "../../reserva/fechas.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";
import { useProducto } from "./Producto.jsx";
import { useEspacio } from "./Espacio.jsx";

// Horario especial de un producto o de un espacio (Spec 24; RN-11, S21, S57;
// DD-21). `tipo` es "productos" o "espacios", como en la ruta de la API.

const DIAS = [1, 2, 3, 4, 5, 6, 7];
const MAX_TRAMOS = 7;
const rutaItem = (tipo, id) =>
  tipo === "productos" ? `/admin/catalogo/${id}` : `/admin/espacios/${id}`;

// Horario general (GET /api/admin/horario): undefined mientras carga, null si falló.
export function useHorarioGeneral() {
  const [horario, setHorario] = useState(undefined);
  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedirHorarioAdmin(await tokenActual());
        if (vigente) setHorario(r.status === 200 ? r.cuerpo.horario : null);
      } catch {
        if (vigente) setHorario(null);
      }
    })();
    return () => {
      vigente = false;
    };
  }, []);
  return horario;
}

// Mensaje de error de un campo (DESIGN.md, «Campo»).
export function ErrorDeCampo({ id, mensaje }) {
  if (!mensaje) return null;
  return (
    <p className="campo__error" id={id} role="alert">
      <IconoError className="campo__icono" />
      <span>{mensaje}</span>
    </p>
  );
}

// Días como tallas, lun … dom, los marcados en negro. `bloqueados`: días que
// ya están en otro tramo (gris, no se marcan).
export function SelectorDias({
  id,
  dias,
  alCambiar,
  bloqueados = [],
  error,
  deshabilitado,
}) {
  const idError = `${id}-error`;
  return (
    <div className="campo">
      <p className="campo__etiqueta" id={`${id}-rotulo`}>
        {texto("horario.dias")}
      </p>
      <div
        className="tallas tallas--dias"
        role="group"
        aria-labelledby={`${id}-rotulo`}
        aria-describedby={error ? idError : undefined}
      >
        {DIAS.map((d) => (
          <button
            key={d}
            type="button"
            className="talla"
            aria-pressed={dias.includes(d)}
            disabled={deshabilitado || bloqueados.includes(d)}
            onClick={() =>
              alCambiar(
                dias.includes(d)
                  ? dias.filter((x) => x !== d)
                  : [...dias, d].sort((a, b) => a - b),
              )
            }
          >
            {nombreDia(d)}
          </button>
        ))}
      </div>
      <ErrorDeCampo id={idError} mensaje={error} />
    </div>
  );
}

// Inicio y Fin lado a lado, como texto «08:30» (la API valida las franjas).
export function CamposHoras({
  id,
  desde,
  hasta,
  alCambiar,
  errores = {},
  deshabilitado,
}) {
  return (
    <div className="horas-fila">
      <Campo
        id={`${id}-desde`}
        etiqueta={texto("horario.inicio")}
        error={errores.desde}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={desde}
        onChange={(e) => alCambiar({ desde: e.target.value })}
        disabled={deshabilitado}
      />
      <Campo
        id={`${id}-hasta`}
        etiqueta={texto("horario.fin")}
        error={errores.hasta}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={hasta}
        onChange={(e) => alCambiar({ hasta: e.target.value })}
        disabled={deshabilitado}
      />
    </div>
  );
}

// Sección «Horario especial» de la pantalla de un producto o de un espacio:
// sus tramos, o «Usa el horario general: …». `alCambiar(tramos, aviso)`
// actualiza la pantalla después de «Volver al horario general».
export function SeccionHorarioEspecial({ tipo, item, alCambiar }) {
  const general = useHorarioGeneral();
  const [quitando, setQuitando] = useState(false);
  const tramos = item.tramos ?? [];

  async function volverAlGeneral() {
    if (quitando) return;
    setQuitando(true);
    let r;
    try {
      r = await quitarHorarioEspecial(await tokenActual(), tipo, item.id);
    } catch {
      r = null;
    }
    setQuitando(false);
    if (r?.status === 204) {
      alCambiar([], {
        exito: textoCon("horarioEsp.vuelto", { nombre: item.nombre }),
      });
    } else {
      alCambiar(tramos, { error: r?.cuerpo?.error ?? texto("conexion.error") });
    }
  }

  return (
    <section
      className="horario-especial"
      aria-labelledby="titulo-horario-especial"
    >
      <h2 className="titulo-seccion" id="titulo-horario-especial">
        {texto("horarioEsp.titulo")}
      </h2>
      {tramos.length === 0 ? (
        <>
          {general && (
            <p>
              {textoCon("horarioEsp.usaGeneral", {
                horario: textoHorario([general]),
              })}
            </p>
          )}
          <a
            className="boton boton--secundario boton-ancla"
            href={`${rutaItem(tipo, item.id)}/horario`}
            onClick={alHacerClic}
          >
            {texto("horarioEsp.agregar")}
          </a>
        </>
      ) : (
        <>
          <p className="campo__ayuda">{texto(`horarioEsp.ayuda.${tipo}`)}</p>
          <div className="horario-especial__caja">
            <ul className="horario-especial__tramos">
              {[...tramos]
                .sort((a, b) => Math.min(...a.dias) - Math.min(...b.dias))
                .map((t) => (
                  <li key={textoTramo(t)}>{textoTramo(t)}</li>
                ))}
            </ul>
            <p className="campo__ayuda">{texto("horarioEsp.loVe")}</p>
          </div>
          <a
            className="boton boton--secundario boton-ancla"
            href={`${rutaItem(tipo, item.id)}/horario`}
            onClick={alHacerClic}
          >
            {texto("horarioEsp.editar")}
          </a>
          <button
            type="button"
            className="boton-enlace enlace"
            onClick={volverAlGeneral}
            disabled={quitando}
          >
            {texto("horarioEsp.volverGeneral")}
          </button>
        </>
      )}
    </section>
  );
}

// Primer tramo con error en los `detalles` de la API («tramo2.desde» → 2).
function primerTramo(detalles) {
  const n = Object.keys(detalles ?? {})
    .map((k) => Number(/^tramo(\d+)\./.exec(k)?.[1]))
    .filter(Boolean);
  return n.length ? Math.min(...n) : null;
}

const aTramo = ({ dias, desde, hasta }) => ({ dias: [...dias], desde, hasta });

// Formulario por tramos (/admin/catalogo/:id/horario y /admin/espacios/:id/horario).
// Sin horario especial, el tramo 1 empieza igual al horario general.
export function HorarioEspecial({ tipo, id, alTerminar }) {
  const [producto, , errorProducto] = useProducto(
    tipo === "productos" ? id : null,
  );
  const [espacio, , errorEspacio] = useEspacio(tipo === "espacios" ? id : null);
  const item = tipo === "productos" ? producto : espacio;
  const errorCarga = tipo === "productos" ? errorProducto : errorEspacio;
  const general = useHorarioGeneral();
  const [tramos, setTramos] = useState(null);
  const [detalles, setDetalles] = useState({});
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  // Spec 43: los tramos con que se abrió, para saber si hay cambios.
  const [inicial, setInicial] = useState(null);

  // Los tramos se arman cuando llegan el ítem y el horario general.
  useEffect(() => {
    if (tramos || !item || general === undefined) return;
    const abiertos = item.tramos?.length
      ? item.tramos.map(aTramo)
      : general
        ? [aTramo(general)]
        : [{ dias: [], desde: "", hasta: "" }];
    setTramos(abiertos);
    setInicial(abiertos);
  }, [item, general, tramos]);
  const salida = useSalidaProtegida(
    Boolean(tramos) && hayCambios(inicial, tramos),
  );

  const volver = item ? rutaItem(tipo, item.id) : rutaItem(tipo, id);

  function cambiar(i, cambio) {
    setTramos((ts) => ts.map((t, j) => (j === i ? { ...t, ...cambio } : t)));
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError(null);
    setDetalles({});
    let r;
    try {
      r = await guardarHorarioEspecial(
        await tokenActual(),
        tipo,
        item.id,
        tramos,
      );
    } catch {
      r = null;
    }
    if (r?.status === 200) {
      alTerminar(volver, {
        exito: textoCon("formHorario.guardado", { nombre: item.nombre }),
      });
      return;
    }
    setGuardando(false);
    if (r?.status === 400) {
      const n = primerTramo(r.cuerpo?.detalles);
      setDetalles(r.cuerpo?.detalles ?? {});
      setError(
        n
          ? textoCon("formHorario.error", { n })
          : texto("formHorario.errorGeneral"),
      );
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const cargando = item === undefined || (item && !tramos);
  const usados = (i) =>
    (tramos ?? []).flatMap((t, j) => (j === i ? [] : t.dias));

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido contenido--angosto">
        <a className="enlace enlace-volver" href={volver} onClick={alHacerClic}>
          {item ? textoCon("formHorario.volver", { nombre: item.nombre }) : "←"}
        </a>
        {cargando && <MensajeCarga>{texto("horario.cargando")}</MensajeCarga>}
        {item === null && <MensajeError>{errorCarga}</MensajeError>}
        {item && tramos && (
          <form className="formulario" onSubmit={guardar} noValidate>
            <h1 className="titulo-pantalla">
              {textoCon("formHorario.titulo", { nombre: item.nombre })}
            </h1>
            <p className="subtitulo">{texto(`formHorario.ayuda.${tipo}`)}</p>
            {error && <MensajeError>{error}</MensajeError>}
            {tramos.map((t, i) => {
              const n = i + 1;
              const de = (campo) => detalles[`tramo${n}.${campo}`];
              return (
                <section
                  className="tramo"
                  key={i}
                  aria-labelledby={`tramo${n}-titulo`}
                >
                  <div className="tramo__cabecera">
                    <h2 className="tramo__titulo" id={`tramo${n}-titulo`}>
                      {textoCon("formHorario.tramo", { n })}
                    </h2>
                    {i > 0 && (
                      <button
                        type="button"
                        className="boton-enlace enlace"
                        disabled={guardando}
                        onClick={() =>
                          setTramos((ts) => ts.filter((_, j) => j !== i))
                        }
                      >
                        {texto("formHorario.quitarTramo")}
                      </button>
                    )}
                  </div>
                  <SelectorDias
                    id={`tramo${n}-dias`}
                    dias={t.dias}
                    bloqueados={usados(i)}
                    error={de("dias")}
                    deshabilitado={guardando}
                    alCambiar={(dias) => cambiar(i, { dias })}
                  />
                  <CamposHoras
                    id={`tramo${n}`}
                    desde={t.desde}
                    hasta={t.hasta}
                    errores={{ desde: de("desde"), hasta: de("hasta") }}
                    deshabilitado={guardando}
                    alCambiar={(cambio) => cambiar(i, cambio)}
                  />
                </section>
              );
            })}
            <p className="campo__ayuda">{texto("formHorario.ayudaTramos")}</p>
            {tramos.length < MAX_TRAMOS && usados(-1).length < DIAS.length && (
              <button
                type="button"
                className="boton boton--secundario"
                disabled={guardando}
                onClick={() =>
                  setTramos((ts) => [
                    ...ts,
                    {
                      dias: [],
                      desde: general?.desde ?? "",
                      hasta: general?.hasta ?? "",
                    },
                  ])
                }
              >
                {texto("formHorario.agregarTramo")}
              </button>
            )}
            {salida.preguntando ? (
              <ConfirmarSalida salida={salida} />
            ) : (
              <>
                <button
                  className="boton boton--primario"
                  type="submit"
                  disabled={guardando}
                >
                  {guardando
                    ? texto("formHorario.guardando")
                    : texto("formHorario.guardar")}
                </button>
                <a className="enlace" href={volver} onClick={alHacerClic}>
                  {texto("formHorario.cancelar")}
                </a>
              </>
            )}
          </form>
        )}
      </main>
    </>
  );
}
