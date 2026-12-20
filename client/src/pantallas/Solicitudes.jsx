import { useCallback, useEffect, useRef, useState } from "react";
import { filtrarReservas } from "../catalogo/busqueda.js";
import { texto, textoCon } from "../textos/index.js";
import { actuarReserva, pedirBandeja } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { formatoMomento, formatoRango } from "../reserva/fechas.js";
import { alHacerClic } from "../navegacion.js";
import { olvidarEdicion } from "../reserva/memoria.js";
import { textoModificada } from "../reserva/edicion.js";
import { textoAvisoCorreos } from "../reserva/correos.js";
import { RUTA_NUEVA, empezarReservaAdmin } from "../reserva/reservaAdmin.js";
import {
  aplicarCambio,
  conservarScore,
  nombreCompleto,
  mensajeExito,
  pideConfirmacion,
  sePuedeAprobar,
  textoAprobar,
  textoConfirmar,
  textoChoque,
  textoSemestre,
  etiquetaItem,
} from "../reserva/bandeja.js";
import {
  BarraPanel,
  CampoBusqueda,
  Confirmacion,
  ContadorBusqueda,
  IconoError,
  MensajeCarga,
  MensajeError,
  MensajeExito,
  SinResultados,
} from "./Comunes.jsx";

// Bandeja del admin (Spec 10; HU-4.1, HU-4.3): solicitudes pendientes por
// inicio, con sus choques marcados (S35) y las vencidas resaltadas (S18).
// Se aprueba o se rechaza la reserva completa (RN-20), sin motivo (RN-21).
// Spec 13 (HU-4.4): los cuatro contadores y, debajo de las pendientes, «Por
// retirar» (aprobadas) y «Retiradas», con las atrasadas resaltadas. Solo el
// admin marca una reserva como no retirada (RN-23).
// Spec 19 (HU-4.9, DD-16): entre «Por retirar» y «Retiradas», «Canceladas»
// (aprobadas que el estudiante canceló, hasta su inicio), solo si hay alguna,
// sin acciones (S19).
// Spec 20 (HU-4.2, DD-17): «Editar unidades» en las pendientes y en las
// aprobadas, y «Modificada por…» debajo del rango y de la nota.
// En el celular, tarjetas; en escritorio, una tabla por sección (DESIGN.md).
// Spec 27 (DD-24): arriba de los contadores, el aviso de correos sin enviar.

const ESTADOS = ["pendiente", "aprobada", "retirada", "cancelada"];

// `aviso`: el mensaje de éxito con el que se vuelve de «Editar la reserva»
// (Spec 20); `alLeerAviso` lo borra para que no se repita.
export function Solicitudes({ aviso = null, alLeerAviso } = {}) {
  // undefined = cargando; null = no se pudo cargar;
  // { contadores, pendientes, aprobadas, retiradas, canceladas } = respuestas
  // de la API.
  const [datos, setDatos] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  // { id, accion } mientras se envía una acción (DD-05).
  const [enviando, setEnviando] = useState(null);
  const [exito, setExito] = useState(aviso?.mensaje ?? null);
  // La reserva recién creada (Spec 29): borde de 2 px hasta la siguiente acción.
  const [resaltar, setResaltar] = useState(aviso?.resaltar ?? null);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const token = await tokenActual();
      const respuestas = await Promise.all(
        ESTADOS.map((estado) => pedirBandeja(token, estado)),
      );
      const fallida = respuestas.find(
        (r) => r.status !== 200 || !Array.isArray(r.cuerpo?.reservas),
      );
      if (!fallida) {
        const [pendientes, aprobadas, retiradas, canceladas] = respuestas.map(
          (r) => r.cuerpo.reservas,
        );
        setDatos({
          contadores: respuestas[0].cuerpo.contadores,
          correosSinEnviar: respuestas[0].cuerpo.correosSinEnviar ?? 0,
          pendientes,
          aprobadas,
          retiradas,
          canceladas,
        });
        return;
      }
      setErrorCarga(fallida.cuerpo?.error ?? texto("conexion.error"));
    } catch {
      setErrorCarga(texto("conexion.error"));
    }
    setDatos(null);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (aviso) alLeerAviso?.();
    // Solo al montar: el aviso ya se copió en `exito`.
  }, []);

  function actualizar() {
    setDatos(undefined);
    setExito(null);
    setResaltar(null);
    setError(null);
    cargar();
  }

  async function actuar(reserva, accion) {
    if (enviando) return;
    setEnviando({ id: reserva.id, accion });
    setExito(null);
    setResaltar(null);
    setError(null);
    let r;
    try {
      r = await actuarReserva(await tokenActual(), reserva.id, accion);
    } catch {
      r = null;
    }
    setEnviando(null);
    setPregunta(null);
    if (r?.status === 200) {
      const nueva = conservarScore(r.cuerpo?.reserva ?? reserva, reserva);
      setDatos((d) => (d ? aplicarCambio(d, accion, nueva, new Date()) : d));
      setExito(mensajeExito(accion, reserva));
      // Spec 36: «No retirada» y una «Devuelta» tarde crean incidencias que
      // cambian el score de las otras tarjetas del estudiante.
      cargar();
      return;
    }
    // 409 (choque o transición no válida), 404 o sin conexión: el mensaje de
    // la API y la bandeja recargada, para ver el estado real.
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
    cargar();
  }

  // Spec 43 (CA-43.5): una sola pregunta abierta en toda la pantalla
  // ({ id, accion }); abrir otra cierra la anterior sin aplicarla.
  const [pregunta, setPregunta] = useState(null);
  const acciones = { enviando, actuar, resaltar, pregunta, setPregunta };

  // Spec 32 (CA-4.10.1): sigue después de una acción, con la bandeja
  // recargada; no se guarda al cambiar de sección del panel.
  const [busqueda, setBusqueda] = useState("");
  const campoRef = useRef(null);
  const secciones =
    datos && busqueda.trim() ? seccionesBuscadas(datos, busqueda) : null;
  function borrarBusqueda() {
    setBusqueda("");
    campoRef.current?.focus();
  }

  return (
    <>
      <BarraPanel activa="solicitudes" />
      <main className="contenido contenido--ancho">
        <div className="titulo-con-accion">
          <h1 className="titulo-pantalla">{texto("solicitudes.titulo")}</h1>
          {/* Spec 29: secundario, porque el primario es «Aprobar la de …». */}
          <a
            className="boton boton--secundario titulo-con-accion__boton"
            href={RUTA_NUEVA}
            onClick={(evento) => {
              empezarReservaAdmin();
              alHacerClic(evento);
            }}
          >
            {texto("nueva.titulo")}
          </a>
        </div>
        <CampoBusqueda
          id="busqueda-solicitudes"
          etiqueta={texto("busquedaPanel.solicitudes")}
          valor={busqueda}
          alCambiar={setBusqueda}
          alBorrar={borrarBusqueda}
          campoRef={campoRef}
          panel
        />
        {/* Siempre en la página, para que el lector anuncie cada cambio. */}
        <ContadorBusqueda
          buscado={busqueda}
          n={secciones ? contar(secciones) : null}
          sinResultados="busquedaPanel.sinSolicitudes"
          vaciaEnNegrita
        />
        {exito && <MensajeExito>{exito}</MensajeExito>}
        {error && <MensajeError>{error}</MensajeError>}
        {/* DD-24: también mientras se busca (Spec 32). */}
        {datos?.correosSinEnviar > 0 && (
          <MensajeError>
            {textoAvisoCorreos(datos.correosSinEnviar)}
            <br />
            <a
              className="enlace mensaje-error__accion"
              href="/admin/correos"
              onClick={alHacerClic}
            >
              {texto("correos.verTodos")}
            </a>
          </MensajeError>
        )}
        {datos === undefined ? (
          <MensajeCarga>{texto("solicitudes.cargando")}</MensajeCarga>
        ) : datos === null ? (
          <MensajeError>{errorCarga}</MensajeError>
        ) : secciones ? (
          <ResultadosBusqueda
            secciones={secciones}
            alVerTodo={borrarBusqueda}
            acciones={acciones}
          />
        ) : (
          <>
            <Contadores contadores={datos.contadores} />
            {datos.pendientes.length === 0 ? (
              <div className="bandeja-vacia">
                <p className="bandeja-vacia__texto">
                  {texto("solicitudes.vacia")}
                </p>
                <button
                  className="boton boton--secundario bandeja-vacia__boton"
                  type="button"
                  onClick={actualizar}
                >
                  {texto("solicitudes.actualizar")}
                </button>
              </div>
            ) : (
              <Lista
                tipo="pendiente"
                reservas={datos.pendientes}
                {...acciones}
              />
            )}
            <Seccion
              titulo={texto("solicitudes.porRetirar")}
              vacia={texto("solicitudes.porRetirarVacia")}
              tipo="aprobada"
              reservas={datos.aprobadas}
              {...acciones}
            />
            {datos.canceladas.length > 0 && (
              <section className="seccion-bandeja">
                <h2 className="titulo-seccion">
                  {texto("solicitudes.seccionCanceladas")}
                </h2>
                <p className="seccion-bandeja__aviso">
                  {texto("solicitudes.canceladasAviso")}
                </p>
                <Lista tipo="cancelada" reservas={datos.canceladas} />
              </section>
            )}
            <Seccion
              titulo={texto("solicitudes.seccionRetiradas")}
              vacia={texto("solicitudes.retiradasVacia")}
              tipo="retirada"
              reservas={datos.retiradas}
              {...acciones}
            />
          </>
        )}
      </main>
    </>
  );
}

// Spec 32: las secciones de la bandeja, en su orden, con lo que coincide.
function seccionesBuscadas(datos, busqueda) {
  return [
    ["pendiente", "busquedaPanel.seccionPendientes", datos.pendientes],
    ["aprobada", "solicitudes.porRetirar", datos.aprobadas],
    ["cancelada", "solicitudes.seccionCanceladas", datos.canceladas],
    ["retirada", "solicitudes.seccionRetiradas", datos.retiradas],
  ].map(([tipo, titulo, reservas]) => ({
    tipo,
    titulo,
    reservas: filtrarReservas(reservas, busqueda),
  }));
}

const contar = (secciones) =>
  secciones.reduce((s, x) => s + x.reservas.length, 0);

// Sin contadores (cuentan toda la bandeja), solo las secciones con
// resultados, con su título.
function ResultadosBusqueda({ secciones, alVerTodo, acciones }) {
  return (
    <>
      {contar(secciones) === 0 ? (
        <SinResultados
          ayuda={texto("busquedaPanel.ayudaSolicitudes")}
          verTodo={texto("busquedaPanel.verSolicitudes")}
          alVerTodo={alVerTodo}
        />
      ) : (
        secciones
          .filter((s) => s.reservas.length > 0)
          .map(({ tipo, titulo, reservas }) => (
            <section className="seccion-bandeja" key={tipo}>
              <h2 className="titulo-seccion">{texto(titulo)}</h2>
              {tipo === "cancelada" ? (
                <>
                  <p className="seccion-bandeja__aviso">
                    {texto("solicitudes.canceladasAviso")}
                  </p>
                  <Lista tipo={tipo} reservas={reservas} />
                </>
              ) : (
                <Lista tipo={tipo} reservas={reservas} {...acciones} />
              )}
            </section>
          ))
      )}
    </>
  );
}

// Las cuatro píldoras, solo informativas (no filtran).
function Contadores({ contadores }) {
  const claves = [
    ["solicitudes.pendientes", contadores.pendientes],
    ["solicitudes.hoy", contadores.hoy],
    ["solicitudes.retiradas", contadores.retiradas],
    ["solicitudes.atrasadas", contadores.atrasadas],
  ];
  return (
    <ul
      className="contadores-panel"
      aria-label={texto("solicitudes.contadores")}
    >
      {claves.map(([clave, n]) => (
        <li className="contador-panel" key={clave}>
          {textoCon(clave, { n: n ?? 0 })}
        </li>
      ))}
    </ul>
  );
}

// «Por retirar» y «Retiradas»: el título siempre, y una línea gris si está vacía.
function Seccion({ titulo, vacia, reservas, ...resto }) {
  return (
    <section className="seccion-bandeja">
      <h2 className="titulo-seccion">{titulo}</h2>
      {reservas.length === 0 ? (
        <p className="seccion-bandeja__vacia">{vacia}</p>
      ) : (
        <Lista reservas={reservas} {...resto} />
      )}
    </section>
  );
}

// Celular: tarjetas. Escritorio: tabla a todo el ancho.
// `resaltar` no llega a las acciones: solo marca la tarjeta o la fila.
function Lista({ tipo, reservas, resaltar, ...acciones }) {
  return (
    <>
      <ul className="tarjetas-solicitud">
        {reservas.map((reserva) => (
          <TarjetaSolicitud
            key={reserva.id}
            tipo={tipo}
            reserva={reserva}
            nueva={reserva.id === resaltar}
            {...acciones}
          />
        ))}
      </ul>
      <TablaSolicitudes
        tipo={tipo}
        reservas={reservas}
        resaltar={resaltar}
        {...acciones}
      />
    </>
  );
}

// S18 (pendiente vencida) y Spec 13 (retirada atrasada): fondo y borde de 2 px.
const resaltada = (tipo, reserva) =>
  (tipo === "pendiente" && reserva.vencida) ||
  (tipo === "retirada" && reserva.atrasada);

const CLASE_ESTADO = {
  pendiente: ["estado-reserva--pendiente", "solicitudes.estado"],
  aprobada: ["estado-reserva--aprobada", "solicitudes.estadoAprobada"],
  retirada: ["estado-reserva--retirada", "solicitudes.estadoRetirada"],
  cancelada: ["estado-reserva--cancelada", "solicitudes.estadoCancelada"],
};

// «Cancelada el mié 2 dic · 16:40» (Spec 19), en hora de Ecuador (S36).
function CanceladaEl({ reserva }) {
  return (
    <p className="cancelada-solicitud">
      {textoCon("solicitudes.canceladaEl", {
        fecha: formatoMomento(reserva.canceladaEn),
      })}
    </p>
  );
}

// Spec 20 (S27): «Modificada por Santiago · mié 2 dic · 15:20», si se modificó.
function Modificada({ reserva }) {
  const linea = textoModificada(reserva.modificada);
  return linea ? <p className="modificada-solicitud">{linea}</p> : null;
}

// La etiqueta de estado y, en una atrasada, «Atrasada» con icono y el par de
// error, nunca solo color.
function Etiquetas({ tipo, reserva }) {
  const [clase, clave] = CLASE_ESTADO[tipo];
  return (
    <span className="etiquetas-solicitud">
      <span className={`estado-reserva ${clase}`}>{texto(clave)}</span>
      {tipo === "retirada" && reserva.atrasada && (
        <span className="estado-reserva estado-reserva--atrasada">
          <IconoError className="estado-reserva__icono" />
          {texto("solicitudes.atrasada")}
        </span>
      )}
    </span>
  );
}

function Vencida() {
  return (
    <p className="aviso-solicitud aviso-solicitud--vencida">
      <IconoError className="aviso-solicitud__icono" />
      <span>{texto("solicitudes.vencida")}</span>
    </p>
  );
}

// Un ítem y, debajo de un kit aprobado, sus piezas en gris (Spec 25, DD-22).
function ItemSolicitud({ item }) {
  return (
    <li>
      {etiquetaItem(item.etiqueta)}
      {item.piezas?.length > 0 && (
        <ul className="piezas-kit">
          {item.piezas.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

// Una línea por ítem con su etiqueta y, debajo, la nota si la hay.
function ItemsYNota({ reserva }) {
  return (
    <>
      <ul className="items-solicitud">
        {reserva.items.map((item, i) => (
          <ItemSolicitud key={i} item={item} />
        ))}
      </ul>
      <Nota reserva={reserva} />
    </>
  );
}

// La nota, salvo en la de un profesor: ya es su título (Spec 29).
function Nota({ reserva }) {
  if (!reserva.nota || reserva.profesor) return null;
  return (
    <p className="nota-solicitud">
      {textoCon("solicitudes.nota", { nota: reserva.nota })}
    </p>
  );
}

// S35: cada choque con icono y texto, nunca solo color.
function Choques({ reserva }) {
  if (sePuedeAprobar(reserva)) return null;
  return (
    <ul className="choques-solicitud">
      {reserva.conflictos.map((conflicto, i) => (
        <li className="aviso-solicitud aviso-solicitud--choque" key={i}>
          <IconoError className="aviso-solicitud__icono" />
          <span>{textoChoque(conflicto)}</span>
        </li>
      ))}
    </ul>
  );
}

// Botón o enlace de una acción: mientras se envía cualquiera, todos quedan
// deshabilitados (DD-05), y el que se envía cambia su texto. Las que no se
// deshacen abren la pregunta en vez de llamar a la API (Spec 43).
function BotonAccion({
  reserva,
  accion,
  enviando,
  actuar,
  setPregunta,
  clase,
  normal,
  cargando,
}) {
  const esta = enviando?.id === reserva.id && enviando.accion === accion;
  return (
    <button
      className={clase}
      type="button"
      data-origen={`${accion}-${reserva.id}`}
      disabled={Boolean(enviando)}
      onClick={() =>
        pideConfirmacion(accion)
          ? setPregunta({ id: reserva.id, accion })
          : actuar(reserva, accion)
      }
    >
      {esta ? cargando : normal}
    </button>
  );
}

const CARGANDO = {
  rechazar: "solicitudes.rechazando",
  retirada: "solicitudes.marcando",
  devuelta: "solicitudes.marcando",
  "no-retirada": "solicitudes.marcando",
};

// La pregunta reemplaza todas las acciones de la tarjeta o la celda (DD-36).
function PreguntaAccion({ reserva, accion, enviando, actuar, setPregunta }) {
  const { pregunta, si } = textoConfirmar(reserva, accion);
  return (
    <Confirmacion
      pregunta={pregunta}
      si={si}
      enviando={enviando ? texto(CARGANDO[accion]) : null}
      alConfirmar={() => actuar(reserva, accion)}
      alVolver={() => setPregunta(null)}
    />
  );
}

const PRIMARIO = "boton boton--primario acciones-solicitud__aprobar";
const ENLACE = "boton-enlace enlace acciones-solicitud__rechazar";

// Spec 20 (DD-17): «Editar unidades» abre su propia pantalla, sin cambios
// viejos de otra edición.
function EditarUnidades({ reserva }) {
  return (
    <a
      className="boton boton--secundario acciones-solicitud__editar"
      href={`/admin/solicitudes/${reserva.id}/editar`}
      onClick={(evento) => {
        olvidarEdicion();
        alHacerClic(evento);
      }}
    >
      {texto("solicitudes.editar")}
    </a>
  );
}

// Pendiente: primario «Aprobar la de Bruno» (sin choque, RN-18), «Editar
// unidades» y el enlace «Rechazar». Aprobada: «Marcar retirada», «Editar
// unidades» y el enlace «No retirada». Retirada: «Marcar devuelta» (una
// retirada no se marca no retirada, RN-16, ni se modifica, S38).
// En el celular, el primario va solo en su fila, a todo el ancho, y debajo,
// «Editar unidades» y el enlace (DD-17). En la tabla, todo en una fila.
function Acciones({ tipo, reserva, pregunta, ...envio }) {
  if (pregunta?.id === reserva.id) {
    return (
      <PreguntaAccion reserva={reserva} accion={pregunta.accion} {...envio} />
    );
  }
  const marcando = texto("solicitudes.marcando");
  let primario = null;
  let enlace = null;
  if (tipo === "pendiente") {
    primario = sePuedeAprobar(reserva) && (
      <BotonAccion
        reserva={reserva}
        accion="aprobar"
        clase={PRIMARIO}
        normal={textoAprobar(reserva)}
        cargando={texto("solicitudes.aprobando")}
        {...envio}
      />
    );
    enlace = (
      <BotonAccion
        reserva={reserva}
        accion="rechazar"
        clase={ENLACE}
        normal={texto("solicitudes.rechazar")}
        cargando={texto("solicitudes.rechazando")}
        {...envio}
      />
    );
  } else if (tipo === "aprobada") {
    primario = (
      <BotonAccion
        reserva={reserva}
        accion="retirada"
        clase={PRIMARIO}
        normal={texto("solicitudes.marcarRetirada")}
        cargando={marcando}
        {...envio}
      />
    );
    enlace = (
      <BotonAccion
        reserva={reserva}
        accion="no-retirada"
        clase={ENLACE}
        normal={texto("solicitudes.noRetirada")}
        cargando={marcando}
        {...envio}
      />
    );
  } else if (tipo === "retirada") {
    primario = (
      <BotonAccion
        reserva={reserva}
        accion="devuelta"
        clase={PRIMARIO}
        normal={texto("solicitudes.marcarDevuelta")}
        cargando={marcando}
        {...envio}
      />
    );
  }
  return (
    <div className="acciones-solicitud">
      {primario}
      {enlace && (
        <div className="acciones-solicitud__fila">
          <EditarUnidades reserva={reserva} />
          {enlace}
        </div>
      )}
    </div>
  );
}

// Spec 36 (DD-33): el nombre del estudiante enlaza a su perfil. La reserva de
// un profesor (DD-26) se nombra con su nota, sin enlace.
function NombreSolicitud({ reserva, className }) {
  const id = reserva.estudiante?.id;
  if (reserva.profesor || !id) {
    return <span className={className}>{nombreCompleto(reserva)}</span>;
  }
  return (
    <a
      className={`enlace ${className}`}
      href={`/admin/cuentas/${encodeURIComponent(id)}`}
      onClick={alHacerClic}
    >
      {nombreCompleto(reserva)}
    </a>
  );
}

function TarjetaSolicitud({ tipo, reserva, nueva, ...acciones }) {
  return (
    <li
      className={[
        "tarjeta-solicitud",
        resaltada(tipo, reserva) && "tarjeta-solicitud--vencida",
        nueva && "tarjeta-solicitud--nueva",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <p className="tarjeta-solicitud__fila">
        <NombreSolicitud
          reserva={reserva}
          className="tarjeta-solicitud__nombre"
        />
        <span className="tarjeta-solicitud__semestre">
          {textoSemestre(reserva)}
        </span>
      </p>
      <p className="tarjeta-solicitud__estado">
        <Etiquetas tipo={tipo} reserva={reserva} />
      </p>
      {tipo === "pendiente" && reserva.vencida && <Vencida />}
      <ul className="items-solicitud">
        {reserva.items.map((item, i) => (
          <ItemSolicitud key={i} item={item} />
        ))}
      </ul>
      <p className="rango-solicitud">
        {formatoRango(reserva.inicio, reserva.fin)}
      </p>
      {tipo === "cancelada" && <CanceladaEl reserva={reserva} />}
      <Nota reserva={reserva} />
      <Modificada reserva={reserva} />
      {tipo === "pendiente" && <Choques reserva={reserva} />}
      {tipo !== "cancelada" && (
        <Acciones tipo={tipo} reserva={reserva} {...acciones} />
      )}
    </li>
  );
}

// En la tabla, el rango solo se parte en el guion: un rango de varios días
// va en dos líneas (Spec 20).
const rangoEnTabla = (reserva) =>
  formatoRango(reserva.inicio, reserva.fin)
    .split(" – ")
    .map((parte) => parte.replace(/ /g, "\u00a0"))
    .join(" – ");

function TablaSolicitudes({ tipo, reservas, resaltar, ...acciones }) {
  return (
    <table className="tabla-solicitudes">
      <thead>
        <tr>
          <th scope="col">{texto("solicitudes.columnaEstudiante")}</th>
          <th scope="col">{texto("solicitudes.columnaItems")}</th>
          <th scope="col">{texto("solicitudes.columnaFechas")}</th>
          <th scope="col">{texto("solicitudes.columnaEstado")}</th>
          <th scope="col" className="tabla-solicitudes__acciones">
            {texto(
              tipo === "cancelada"
                ? "solicitudes.columnaCancelada"
                : "solicitudes.columnaAcciones",
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {reservas.map((reserva) => (
          <tr
            key={reserva.id}
            className={
              [
                resaltada(tipo, reserva) && "fila-vencida",
                reserva.id === resaltar && "fila-nueva",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
          >
            <td>
              <NombreSolicitud
                reserva={reserva}
                className="tabla-solicitudes__nombre"
              />
              <span className="tabla-solicitudes__semestre">
                {textoSemestre(reserva)}
              </span>
            </td>
            <td>
              <ItemsYNota reserva={reserva} />
              {tipo === "pendiente" && <Choques reserva={reserva} />}
            </td>
            <td className="tabla-solicitudes__fechas">
              {rangoEnTabla(reserva)}
              <Modificada reserva={reserva} />
            </td>
            <td>
              <Etiquetas tipo={tipo} reserva={reserva} />
              {tipo === "pendiente" && reserva.vencida && <Vencida />}
            </td>
            <td className="tabla-solicitudes__acciones">
              {tipo === "cancelada" ? (
                <span className="tabla-solicitudes__cancelada">
                  {formatoMomento(reserva.canceladaEn)}
                </span>
              ) : (
                <Acciones tipo={tipo} reserva={reserva} {...acciones} />
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
