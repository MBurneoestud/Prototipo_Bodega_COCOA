import { useCallback, useEffect, useState } from "react";
import { texto, textoCon } from "../textos/index.js";
import { hayCambios, navegar, useSalidaProtegida } from "../navegacion.js";
import {
  guardarItemsReserva,
  pedirCatalogoReserva,
  pedirReservaAdmin,
} from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { formatoRango } from "../reserva/fechas.js";
import {
  etiquetaItem,
  nombreCompleto,
  textoSemestre,
} from "../reserva/bandeja.js";
import {
  olvidarEdicion,
  recordarEdicion,
  tomarEdicion,
} from "../reserva/memoria.js";
import {
  cambiarCantidad,
  cambiarUnidad,
  crearBorrador,
  maximoCantidad,
  mensajeGuardada,
  opcionesDe,
  paraGuardar,
  quitarItem,
  sePuedeQuitar,
  textoCambio,
  textoChoqueElegida,
  textoEstado,
  textoNoEditable,
  textoUltimoItem,
  tituloEditar,
} from "../reserva/edicion.js";
import {
  BarraPanel,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "./Comunes.jsx";

// «Editar la reserva de Bruno» (Spec 20; HU-4.2, RN-19, S27, S38, DD-17).
// Un recuadro por ítem: las unidades y los kits con su selector como tallas,
// con el primer nombre de quien tiene cada una ocupada; los ítems por cantidad
// con «−» y «+»; los espacios solo con su nombre. Nada se guarda hasta
// «Guardar cambios», que envía la lista completa (PUT); «Cancelar» con cambios
// pregunta «¿Salir sin guardar?» (Spec 43). El borrador vive en memoria (reserva/memoria.js) para ir a
// «Agregar un ítem» y volver. Una reserva que no está pendiente ni aprobada se
// muestra sin controles, como «Reserva de Elena» (CA-4.2.4).

const SOLICITUDES = "/admin/solicitudes";

const CLASE_ESTADO = {
  pendiente: "estado-reserva--pendiente",
  aprobada: "estado-reserva--aprobada",
  retirada: "estado-reserva--retirada",
  devuelta: "estado-reserva--devuelta",
  cancelada: "estado-reserva--cancelada",
  rechazada: "estado-reserva--rechazada",
  "no retirada": "estado-reserva--no-retirada",
};

async function leerCatalogo(id) {
  try {
    const r = await pedirCatalogoReserva(await tokenActual(), id);
    return r.status === 200 ? r.cuerpo : null;
  } catch {
    return null;
  }
}

export function EditarReserva({ id, alGuardar }) {
  const reservaId = Number(id);
  // { reserva, catalogo, borrador }, null si no se pudo cargar, o undefined.
  const [datos, setDatos] = useState(
    () => tomarEdicion(reservaId) ?? undefined,
  );
  const [errorCarga, setErrorCarga] = useState(null);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (datos !== undefined) return undefined;
    let vigente = true;
    (async () => {
      try {
        const r = await pedirReservaAdmin(await tokenActual(), reservaId);
        if (!vigente) return;
        if (r.status !== 200) {
          setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
          setDatos(null);
          return;
        }
        const reserva = r.cuerpo.reserva;
        const catalogo = reserva.editable
          ? await leerCatalogo(reservaId)
          : null;
        if (!vigente) return;
        setDatos({ reserva, catalogo, borrador: crearBorrador(reserva) });
      } catch {
        if (!vigente) return;
        setErrorCarga(texto("conexion.error"));
        setDatos(null);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [datos, reservaId]);

  // El borrador se recuerda en cada cambio, para «Agregar un ítem».
  useEffect(() => {
    if (datos) recordarEdicion(datos);
  }, [datos]);

  const cambiar = useCallback(
    (cambio) =>
      setDatos((d) => (d ? { ...d, borrador: cambio(d.borrador) } : d)),
    [],
  );

  // Spec 43: hay cambios si lo que se guardaría no es lo que tenía la reserva.
  const cambios =
    Boolean(datos?.reserva?.editable !== false && datos?.borrador) &&
    hayCambios(
      paraGuardar(crearBorrador(datos.reserva)),
      paraGuardar(datos.borrador),
    );
  const salida = useSalidaProtegida(cambios);

  function salir(evento) {
    evento?.preventDefault();
    if (guardando) return;
    if (cambios) {
      salida.pedirSalida(SOLICITUDES);
      return;
    }
    olvidarEdicion();
    navegar(SOLICITUDES);
  }

  // «Sí, salir sin guardar»: el borrador se olvida, vaya a donde vaya.
  function salirSinGuardar() {
    olvidarEdicion();
    salida.salir();
  }

  function irAAgregar() {
    recordarEdicion(datos);
    // «Agregar un ítem» es parte de la edición: no pregunta.
    navegar(`/admin/solicitudes/${reservaId}/agregar`, { forzar: true });
  }

  async function guardar() {
    if (guardando || !datos) return;
    setGuardando(true);
    setError(null);
    let r = null;
    try {
      r = await guardarItemsReserva(
        await tokenActual(),
        reservaId,
        paraGuardar(datos.borrador),
      );
    } catch {
      r = null;
    }
    if (r?.status === 200) {
      olvidarEdicion();
      alGuardar(mensajeGuardada(datos.reserva));
      return;
    }
    // 409 o 400: el mensaje de la API arriba; los cambios siguen y se recarga
    // el catálogo, para ver quién tiene ahora cada unidad. Sin conexión, el
    // mensaje de conexión (CA-4.2.2).
    setError(r?.cuerpo?.error ?? texto("editar.sinConexion"));
    const catalogo = r ? await leerCatalogo(reservaId) : null;
    setDatos((d) => (d && catalogo ? { ...d, catalogo } : d));
    setGuardando(false);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <BarraPanel activa="solicitudes" />
      <main className="contenido contenido--ancho editar-reserva">
        {error && <MensajeError>{error}</MensajeError>}
        <a className="enlace enlace-volver" href={SOLICITUDES} onClick={salir}>
          {texto("editar.volver")}
        </a>
        {datos === undefined ? (
          <MensajeCarga>{texto("editar.cargando")}</MensajeCarga>
        ) : datos === null ? (
          <MensajeError>{errorCarga}</MensajeError>
        ) : (
          <Edicion
            {...datos}
            guardando={guardando}
            cambiar={cambiar}
            alAgregar={irAAgregar}
            alGuardar={guardar}
            alSalir={salir}
            salida={salida}
            alSalirSinGuardar={salirSinGuardar}
          />
        )}
      </main>
    </>
  );
}

function Edicion({
  reserva,
  catalogo,
  borrador,
  guardando,
  cambiar,
  alAgregar,
  alGuardar,
  alSalir,
  salida,
  alSalirSinGuardar,
}) {
  const editable = reserva.editable !== false;
  const semestre = textoSemestre(reserva);
  return (
    <>
      <h1 className="titulo-pantalla">{tituloEditar(reserva)}</h1>
      <div className="editar-reserva__datos">
        <span
          className={`estado-reserva ${CLASE_ESTADO[reserva.estado] ?? ""}`}
        >
          {textoEstado(reserva.estado)}
        </span>
        <span className="editar-reserva__rango">
          {formatoRango(reserva.inicio, reserva.fin)}
        </span>
        <span className="editar-reserva__estudiante">
          {semestre
            ? textoCon("editar.datos", {
                nombre: nombreCompleto(reserva),
                semestre,
              })
            : nombreCompleto(reserva)}
        </span>
      </div>
      {!editable && (
        <p className="aviso-solicitud aviso-solicitud--choque editar-reserva__aviso">
          <IconoError className="aviso-solicitud__icono" />
          <span>{textoNoEditable(reserva.estado)}</span>
        </p>
      )}
      <div className="editar-reserva__columnas">
        <section className="editar-reserva__items">
          <h2 className="titulo-seccion">{texto("editar.items")}</h2>
          {editable ? (
            <fieldset className="editar-reserva__form" disabled={guardando}>
              <ul className="items-editar">
                {borrador.items.map((item, indice) => (
                  <ItemEditable
                    key={`${item.tipo}-${item.id}-${indice}`}
                    item={item}
                    indice={indice}
                    catalogo={catalogo}
                    borrador={borrador}
                    estado={reserva.estado}
                    cambiar={cambiar}
                  />
                ))}
              </ul>
              <button
                type="button"
                className="boton boton--secundario editar-reserva__agregar"
                onClick={alAgregar}
              >
                {texto("editar.agregar")}
              </button>
              {salida.preguntando ? (
                <ConfirmarSalida salida={salida} alSalir={alSalirSinGuardar} />
              ) : (
                <div className="editar-reserva__acciones">
                  <button
                    type="button"
                    className="boton boton--primario editar-reserva__guardar"
                    onClick={alGuardar}
                  >
                    {guardando
                      ? texto("editar.guardando")
                      : texto("editar.guardar")}
                  </button>
                  <button
                    type="button"
                    className="boton-enlace enlace editar-reserva__cancelar"
                    onClick={alSalir}
                  >
                    {texto("editar.cancelar")}
                  </button>
                </div>
              )}
            </fieldset>
          ) : (
            <>
              <ul className="items-editar">
                {reserva.items.map((item, i) => (
                  <li className="item-editar" key={i}>
                    <p className="item-editar__nombre">
                      {etiquetaItem(item.etiqueta)}
                    </p>
                    <Piezas piezas={item.piezas} />
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="boton boton--secundario editar-reserva__agregar"
                onClick={alSalir}
              >
                {texto("editar.volverBoton")}
              </button>
            </>
          )}
        </section>
        <Cambios cambios={reserva.cambios ?? []} />
      </div>
    </>
  );
}

// Las unidades asignadas a un kit, en gris y con sangría (Spec 25, DD-22).
function Piezas({ piezas }) {
  if (!piezas?.length) return null;
  return (
    <ul className="piezas-kit">
      {piezas.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  );
}

function ItemEditable({ item, indice, catalogo, borrador, estado, cambiar }) {
  const unico = !sePuedeQuitar(borrador);
  const nombre =
    item.tipo === "espacio"
      ? etiquetaItem(item.etiqueta)
      : (item.grupo ?? item.etiqueta);
  return (
    <li className="item-editar">
      <div className="item-editar__encabezado">
        <p className="item-editar__nombre">
          {nombre}
          {item.nuevo && (
            <span className="item-editar__nuevo">{texto("editar.nuevo")}</span>
          )}
        </p>
        <button
          type="button"
          className="boton-enlace enlace item-editar__quitar"
          disabled={unico}
          onClick={() => cambiar((b) => quitarItem(b, indice))}
        >
          {texto("editar.quitar")}
        </button>
      </div>
      <Piezas piezas={item.piezas} />
      {(item.tipo === "unidad" || item.tipo === "kit") && (
        <SelectorUnidad
          item={item}
          indice={indice}
          catalogo={catalogo}
          cambiar={cambiar}
        />
      )}
      {item.tipo === "cantidad" && (
        <SelectorCantidad
          item={item}
          indice={indice}
          catalogo={catalogo}
          cambiar={cambiar}
        />
      )}
      {unico && <p className="campo__ayuda">{textoUltimoItem(estado)}</p>}
    </li>
  );
}

// Tallas: la elegida en negro, las ocupadas con el nombre de quien las tiene
// y, si no están elegidas, deshabilitadas (CA-4.2.2).
function SelectorUnidad({ item, indice, catalogo, cambiar }) {
  const opciones = opcionesDe(catalogo, item);
  const choque = textoChoqueElegida(catalogo, item);
  const idRotulo = `rotulo-${item.tipo}-${item.id}`;
  return (
    <>
      <p className="selector__rotulo" id={idRotulo}>
        {texto(item.tipo === "kit" ? "editar.kit" : "editar.unidad")}
      </p>
      <div className="tallas" role="group" aria-labelledby={idRotulo}>
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            className="talla"
            aria-pressed={o.elegida}
            disabled={o.deshabilitada}
            onClick={() =>
              !o.elegida && cambiar((b) => cambiarUnidad(b, indice, o))
            }
          >
            <span>{o.etiqueta}</span>
            {o.nota && <span className="talla__nota">{o.nota}</span>}
          </button>
        ))}
      </div>
      {choque && (
        <p className="aviso-solicitud aviso-solicitud--choque item-editar__choque">
          <IconoError className="aviso-solicitud__icono" />
          <span>{choque}</span>
        </p>
      )}
    </>
  );
}

function SelectorCantidad({ item, indice, catalogo, cambiar }) {
  const maximo = Math.max(maximoCantidad(catalogo, item), item.cantidad);
  const idRotulo = `rotulo-cantidad-${item.id}`;
  return (
    <>
      <p className="selector__rotulo" id={idRotulo}>
        {texto("editar.cantidad")}
      </p>
      <div className="contador" role="group" aria-labelledby={idRotulo}>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("editar.menos")}
          disabled={item.cantidad <= 1}
          onClick={() =>
            cambiar((b) => cambiarCantidad(b, indice, item.cantidad - 1))
          }
        >
          −
        </button>
        <output className="contador__numero" aria-live="polite">
          {item.cantidad}
        </output>
        <button
          type="button"
          className="contador__boton"
          aria-label={texto("editar.mas")}
          disabled={item.cantidad >= maximo || !catalogo}
          onClick={() =>
            cambiar((b) => cambiarCantidad(b, indice, item.cantidad + 1))
          }
        >
          +
        </button>
      </div>
    </>
  );
}

// «Cambios» (S27): quién hizo cada cambio y cuándo, del más nuevo al más viejo.
function Cambios({ cambios }) {
  return (
    <section className="editar-reserva__cambios">
      <h2 className="titulo-seccion">{texto("editar.cambios")}</h2>
      <ol className="cambios-reserva">
        {cambios.map((cambio, i) => (
          <li className="cambios-reserva__linea" key={i}>
            <p className="cambios-reserva__cuando">{textoCambio(cambio)}</p>
            <p className="cambios-reserva__texto">{cambio.texto}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
