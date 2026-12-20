import { useEffect, useRef, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import {
  crearKit,
  guardarKit,
  pedirProductosParaKit,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  alHacerClic,
  hayCambios,
  navegar,
  useSalidaProtegida,
} from "../../navegacion.js";
import {
  agregar,
  cambiarCantidad,
  cuerpoKit,
  deshacer,
  estadoInicial,
  quitar,
  textoProductos,
} from "../../catalogo/kits.js";
import { cambiarFotoKit } from "../../catalogo/fotos.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";
import { useKit } from "./Kit.jsx";
import { rutaCatalogo } from "./CatalogoAdmin.jsx";

const TIPOS_FOTO = ["image/jpeg", "image/png"];
const VACIO = { nombre: "", descripcion: "", descripcionEn: "" };

// Spec 43: lo que cuenta como cambio. Los componentes, por producto, sin
// importar el orden («Quitar» y «Deshacer» lo cambian).
const valores = (datos, estado, foto) => ({
  datos,
  componentes: cuerpoKit(datos, estado).componentes.sort(
    (a, b) => a.productoId - b.productoId,
  ),
  foto: foto?.url ?? null,
});

// «Nuevo kit» y «Editar <kit>» (Spec 22, CA-2.3.1 a CA-2.3.3, DD-19): el
// mismo formulario de una columna, como el de producto. Los componentes se
// arman aquí y se envían al guardar; separar es «Quitar» y guardar (RN-31).
// `alTerminar(ruta, aviso)` lleva a la pestaña Kits o al kit con el mensaje.
export function FormularioKit({ id = null, alTerminar }) {
  const crear = id === null;
  const [kit, errorKit] = useKit(id);
  const [productos, setProductos] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  const [datos, setDatos] = useState(VACIO);
  const [estado, setEstado] = useState(estadoInicial([]));
  const [elegido, setElegido] = useState("");
  // La foto en pantalla: { url } la guardada o { url, archivo } una nueva.
  const [foto, setFoto] = useState(null);
  const [fotoQuitada, setFotoQuitada] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const selectorFoto = useRef(null);
  const [inicial, setInicial] = useState(() =>
    valores(VACIO, estadoInicial([]), null),
  );

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedirProductosParaKit(await tokenActual());
        if (!vigente) return;
        if (r.status === 200) {
          setProductos(r.cuerpo.productos);
          return;
        }
        setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setErrorCarga(texto("conexion.error"));
      }
      if (vigente) setProductos(null);
    })();
    return () => {
      vigente = false;
    };
  }, []);

  // Al editar, el formulario se llena con el kit cuando llega.
  useEffect(() => {
    if (!kit) return;
    const abierto = {
      nombre: kit.nombre,
      descripcion: kit.descripcion ?? "",
      descripcionEn: kit.descripcionEn ?? "",
    };
    const estadoAbierto = estadoInicial(kit.contenido);
    const fotoAbierta = kit.foto ? { url: kit.foto } : null;
    setDatos(abierto);
    setEstado(estadoAbierto);
    setFoto(fotoAbierta);
    setInicial(valores(abierto, estadoAbierto, fotoAbierta));
  }, [kit]);

  const cambiar = (campo) => (evento) =>
    setDatos((d) => ({ ...d, [campo]: evento.target.value }));

  function elegirFoto(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (!TIPOS_FOTO.includes(archivo.type)) {
      setErrores((e) => ({ ...e, foto: texto("formKit.tipoFoto") }));
      return;
    }
    setErrores(({ foto: _, ...resto }) => resto);
    setFoto({ url: URL.createObjectURL(archivo), archivo });
  }

  function quitarFoto() {
    if (foto && !foto.archivo) setFotoQuitada(true);
    setFoto(null);
  }

  function agregarElegido() {
    const producto = productos?.find((p) => String(p.id) === elegido);
    if (!producto) return;
    setEstado((e) => agregar(e, producto));
    setErrores(({ componentes: _, ...resto }) => resto);
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    let r;
    try {
      const token = await tokenActual();
      const cuerpo = cuerpoKit(datos, estado);
      r = crear
        ? await crearKit(token, cuerpo)
        : await guardarKit(token, id, cuerpo);
      if (r.status === 201 || r.status === 200) {
        const guardado = r.cuerpo;
        const fotoBien = await cambiarFotoKit(token, guardado.id, {
          archivo: foto?.archivo,
          quitar: fotoQuitada && !foto,
        });
        if (crear && fotoBien) {
          alTerminar(rutaCatalogo("kits"), {
            exito: textoCon("kit.creado", {
              nombre: guardado.nombre,
              productos: textoProductos(guardado.contenido.length),
            }),
            resaltar: guardado.id,
          });
          return;
        }
        const exito = crear
          ? null
          : [
              textoCon("kit.guardado", { nombre: guardado.nombre }),
              ...guardado.quitados.map((producto) =>
                textoCon("kit.suelto", { producto }),
              ),
            ].join(" ");
        alTerminar(`/admin/kits/${guardado.id}`, {
          exito,
          error: fotoBien
            ? null
            : texto(crear ? "kit.fotoFallo" : "kit.fotoFalloEditar"),
          quitados: guardado.quitados,
        });
        return;
      }
    } catch {
      r = null;
    }
    setEnviando(false);
    if (r?.cuerpo?.detalles) setErrores(r.cuerpo.detalles);
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const volver = crear ? rutaCatalogo("kits") : `/admin/kits/${id}`;
  const cargando = productos === undefined || kit === undefined;
  const fallo =
    productos === null ? errorCarga : !crear && kit === null ? errorKit : null;
  const { componentes, quitados } = estado;
  const salida = useSalidaProtegida(
    !cargando && !fallo && hayCambios(inicial, valores(datos, estado, foto)),
  );

  return (
    <>
      <BarraPanel activa="catalogo" />
      <main className="contenido">
        <div className="pantalla-cuenta">
          <a
            className="enlace enlace-volver"
            href={volver}
            onClick={alHacerClic}
          >
            {crear
              ? texto("kit.volver")
              : textoCon("formKit.volver", { nombre: kit?.nombre ?? "" })}
          </a>
          <h1 className="titulo-pantalla">
            {crear
              ? texto("formKit.nuevo")
              : textoCon("formKit.editar", { nombre: kit?.nombre ?? "" })}
          </h1>
          {cargando && !fallo && (
            <MensajeCarga>{texto("formKit.cargando")}</MensajeCarga>
          )}
          {fallo && <MensajeError>{fallo}</MensajeError>}
          {!cargando && !fallo && (
            <form className="formulario" onSubmit={enviar} noValidate>
              {error && <MensajeError>{error}</MensajeError>}
              <Campo
                id="nombre"
                etiqueta={texto("formKit.nombre")}
                ayuda={texto("formKit.nombreAyuda")}
                error={errores.nombre}
                type="text"
                autoComplete="off"
                value={datos.nombre}
                onChange={cambiar("nombre")}
                disabled={enviando}
              />
              <Campo
                id="descripcion"
                como="textarea"
                etiqueta={texto("formKit.descripcion")}
                error={errores.descripcion}
                value={datos.descripcion}
                onChange={cambiar("descripcion")}
                disabled={enviando}
              />
              <Campo
                id="descripcion-en"
                como="textarea"
                etiqueta={texto("formKit.descripcionEn")}
                error={errores.descripcionEn}
                value={datos.descripcionEn}
                onChange={cambiar("descripcionEn")}
                disabled={enviando}
              />
              <fieldset className="campo campo-fotos">
                <legend className="campo__etiqueta">
                  {texto("formKit.foto")}
                </legend>
                {foto && (
                  <div className="fotos-form__foto">
                    <img className="tarjeta__foto" src={foto.url} alt="" />
                    <button
                      className="boton-enlace enlace"
                      type="button"
                      onClick={quitarFoto}
                      disabled={enviando}
                    >
                      {texto("formKit.quitarFoto")}
                    </button>
                  </div>
                )}
                <input
                  ref={selectorFoto}
                  className="oculto"
                  type="file"
                  accept={TIPOS_FOTO.join(",")}
                  onChange={elegirFoto}
                  tabIndex={-1}
                  aria-hidden="true"
                />
                <button
                  className="boton boton--secundario fotos-form__agregar"
                  type="button"
                  onClick={() => selectorFoto.current?.click()}
                  disabled={enviando}
                >
                  {texto(foto ? "formKit.cambiarFoto" : "formKit.agregarFoto")}
                </button>
                {errores.foto && (
                  <p className="campo__error" role="alert">
                    <IconoError className="campo__icono" />
                    <span>{errores.foto}</span>
                  </p>
                )}
              </fieldset>
              <fieldset
                className="campo componentes-kit"
                aria-describedby="componentes-nota"
              >
                <legend className="campo__etiqueta">
                  {textoCon("formKit.componentes", { n: componentes.length })}
                </legend>
                <p className="campo__ayuda">
                  {texto("formKit.componentesAyuda")}
                </p>
                {componentes.length > 0 && (
                  <ul className="componentes-kit__lista">
                    {componentes.map((c) => (
                      <Componente
                        key={c.productoId}
                        componente={c}
                        enviando={enviando}
                        alCambiar={(delta) =>
                          setEstado((e) =>
                            cambiarCantidad(e, c.productoId, delta),
                          )
                        }
                        alQuitar={() =>
                          setEstado((e) => quitar(e, c.productoId))
                        }
                      />
                    ))}
                  </ul>
                )}
                {quitados.map((q) => (
                  <p className="componentes-kit__quitado" key={q.productoId}>
                    <span>
                      {textoCon("formKit.quitaste", { producto: q.producto })}
                    </span>
                    <button
                      className="boton-enlace enlace"
                      type="button"
                      onClick={() =>
                        setEstado((e) => deshacer(e, q.productoId))
                      }
                      disabled={enviando}
                      aria-label={textoCon("formKit.deshacerDe", {
                        producto: q.producto,
                      })}
                    >
                      {texto("formKit.deshacer")}
                    </button>
                  </p>
                ))}
                {errores.componentes && (
                  <div id="componentes-nota">
                    <p className="campo__error" role="alert">
                      <IconoError className="campo__icono" />
                      <span>{errores.componentes}</span>
                    </p>
                    {componentes.length === 0 && (
                      <p className="campo__ayuda">
                        {texto("formKit.sinComponentes")}
                      </p>
                    )}
                  </div>
                )}
              </fieldset>
              <div className="agregar-componente">
                <Campo
                  id="producto-nuevo"
                  como="select"
                  etiqueta={texto("formKit.agregarProducto")}
                  value={elegido}
                  onChange={(e) => setElegido(e.target.value)}
                  disabled={enviando}
                >
                  <option value="">{texto("formKit.eligeProducto")}</option>
                  {productos.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.categoria ? `${p.nombre} · ${p.categoria}` : p.nombre}
                    </option>
                  ))}
                </Campo>
                <button
                  className="boton boton--secundario"
                  type="button"
                  onClick={agregarElegido}
                  disabled={enviando || !elegido}
                >
                  {texto("formKit.agregarComponente")}
                </button>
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
                    {crear
                      ? texto(enviando ? "formKit.creando" : "formKit.crear")
                      : texto(
                          enviando ? "formKit.guardando" : "formKit.guardar",
                        )}
                  </button>
                  <a
                    className="enlace enlace-cancelar"
                    href={volver}
                    onClick={(e) => {
                      if (enviando) e.preventDefault();
                      else alHacerClic(e);
                    }}
                    aria-disabled={enviando || undefined}
                  >
                    {texto("formKit.cancelar")}
                  </a>
                </div>
              )}
            </form>
          )}
        </div>
      </main>
    </>
  );
}

// Un componente: nombre, categoría, «−» cantidad «+» (44 px, DD-09) y «Quitar».
function Componente({ componente: c, enviando, alCambiar, alQuitar }) {
  return (
    <li className="componente-kit">
      <span className="componente-kit__datos">
        <span className="componente-kit__producto">{c.producto}</span>
        <span className="producto-admin__categoria">
          {c.categoria ?? texto("catalogoAdmin.sinCategoria")}
        </span>
      </span>
      <span
        className="contador"
        role="group"
        aria-label={textoCon("formKit.cantidadDe", { producto: c.producto })}
      >
        <button
          className="contador__boton"
          type="button"
          onClick={() => alCambiar(-1)}
          disabled={enviando || c.cantidad <= 1}
          aria-label={textoCon("formKit.menos", { producto: c.producto })}
        >
          −
        </button>
        <output className="contador__numero" aria-live="polite">
          {c.cantidad}
        </output>
        <button
          className="contador__boton"
          type="button"
          onClick={() => alCambiar(+1)}
          disabled={enviando || c.cantidad >= 50}
          aria-label={textoCon("formKit.mas", { producto: c.producto })}
        >
          +
        </button>
      </span>
      <button
        className="boton-enlace enlace componente-kit__quitar"
        type="button"
        onClick={alQuitar}
        disabled={enviando}
        aria-label={textoCon("formKit.quitarDe", { producto: c.producto })}
      >
        {texto("formKit.quitar")}
      </button>
    </li>
  );
}
