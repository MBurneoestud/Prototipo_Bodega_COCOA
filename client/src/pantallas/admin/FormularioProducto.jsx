import { useEffect, useRef, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import {
  crearProducto,
  guardarProducto,
  pedirCategoriasAdmin,
} from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  alHacerClic,
  hayCambios,
  navegar,
  useSalidaProtegida,
} from "../../navegacion.js";
import { cuerpoProducto } from "../../catalogo/panel.js";
import { sincronizarFotos } from "../../catalogo/fotos.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";
import { useProducto } from "./Producto.jsx";

const TIPOS_FOTO = ["image/jpeg", "image/png"];
const VACIO = {
  nombre: "",
  nombreEn: "",
  descripcion: "",
  descripcionEn: "",
  categoria: "",
  nivel: "",
  unidades: "1",
};

// «Nuevo producto» y «Editar <producto>» (Spec 21, CA-2.2.1, CA-2.2.5,
// CA-2.2.7 a CA-2.2.9): el mismo formulario de una columna, como Cuentas.
// Sin `id` crea; con `id` edita (sin «Número de unidades»).
// `alTerminar(ruta, aviso)` lleva al producto con el mensaje.
export function FormularioProducto({ id = null, alTerminar }) {
  const crear = id === null;
  const [producto, , errorProducto] = useProducto(id);
  const [categorias, setCategorias] = useState(undefined);
  const [errorCarga, setErrorCarga] = useState(null);
  const [datos, setDatos] = useState(VACIO);
  // Fotos en pantalla: { id, url } las guardadas y { url, archivo } las nuevas.
  const [fotos, setFotos] = useState([]);
  const [quitadas, setQuitadas] = useState([]);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const selectorFoto = useRef(null);
  // Spec 43: con qué se abrió el formulario, para saber si hay cambios.
  const [inicial, setInicial] = useState({ datos: VACIO, fotos: [] });

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedirCategoriasAdmin(await tokenActual());
        if (!vigente) return;
        if (r.status === 200) {
          setCategorias(r.cuerpo.categorias);
          return;
        }
        setErrorCarga(r.cuerpo?.error ?? texto("conexion.error"));
      } catch {
        if (vigente) setErrorCarga(texto("conexion.error"));
      }
      if (vigente) setCategorias(null);
    })();
    return () => {
      vigente = false;
    };
  }, []);

  // Al editar, el formulario se llena con el producto cuando llega.
  useEffect(() => {
    if (!producto) return;
    const abierto = {
      nombre: producto.nombre,
      nombreEn: producto.nombreEn ?? "",
      descripcion: producto.descripcion ?? "",
      descripcionEn: producto.descripcionEn ?? "",
      categoria:
        producto.categoriaId == null ? "" : String(producto.categoriaId),
      nivel: producto.nivel == null ? "" : String(producto.nivel),
      unidades: "",
    };
    setDatos(abierto);
    setFotos(producto.fotos);
    setInicial({ datos: abierto, fotos: producto.fotos.map((f) => f.id) });
  }, [producto]);

  const cambiar = (campo) => (evento) =>
    setDatos((d) => ({ ...d, [campo]: evento.target.value }));

  const grupoElegido = categorias?.find(
    (c) => String(c.id) === datos.categoria,
  )?.grupo;

  function elegirFoto(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (!TIPOS_FOTO.includes(archivo.type)) {
      setErrores((e) => ({ ...e, fotos: texto("formProducto.tipoFoto") }));
      return;
    }
    setErrores(({ fotos: _, ...resto }) => resto);
    setFotos((f) =>
      f.length >= 2
        ? f
        : [...f, { url: URL.createObjectURL(archivo), archivo }],
    );
  }

  function quitar(foto) {
    setFotos((f) => f.filter((x) => x !== foto));
    if (foto.id) setQuitadas((q) => [...q, foto.id]);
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
      const cuerpo = cuerpoProducto(datos, { crear });
      r = crear
        ? await crearProducto(token, cuerpo)
        : await guardarProducto(token, id, cuerpo);
      if (r.status === 201 || r.status === 200) {
        const guardado = r.cuerpo;
        const fotosBien = await sincronizarFotos(token, guardado.id, {
          quitar: quitadas,
          archivos: fotos.filter((f) => f.archivo).map((f) => f.archivo),
        });
        const pestana = texto(`catalogo.pestana.${guardado.grupo}`);
        const n = guardado.unidades.length;
        const exito = crear
          ? textoCon(
              n === 1 ? "formProducto.creadoUno" : "formProducto.creado",
              {
                nombre: guardado.nombre,
                n,
                pestana,
              },
            )
          : textoCon("formProducto.guardado", { nombre: guardado.nombre });
        const errorFotos = fotosBien
          ? null
          : texto(
              crear ? "formProducto.fotoFallo" : "formProducto.fotoFalloEditar",
            );
        alTerminar(`/admin/catalogo/${guardado.id}`, {
          exito,
          error: errorFotos,
        });
        return;
      }
    } catch {
      r = null;
    }
    setEnviando(false);
    if (r?.cuerpo?.detalles) {
      setErrores(r.cuerpo.detalles);
      return;
    }
    setError(r?.cuerpo?.error ?? texto("conexion.error"));
  }

  const volver = crear ? "/admin/catalogo" : `/admin/catalogo/${id}`;
  const cargando = categorias === undefined || producto === undefined;
  const fallo =
    categorias === null
      ? errorCarga
      : !crear && producto === null
        ? errorProducto
        : null;
  const salida = useSalidaProtegida(
    !cargando &&
      !fallo &&
      hayCambios(inicial, {
        datos,
        fotos: fotos.map((f) => f.id ?? f.url),
      }),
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
              ? texto("producto.volver")
              : textoCon("formProducto.volver", {
                  nombre: producto?.nombre ?? "",
                })}
          </a>
          <h1 className="titulo-pantalla">
            {crear
              ? texto("formProducto.nuevo")
              : textoCon("formProducto.editar", {
                  nombre: producto?.nombre ?? "",
                })}
          </h1>
          {cargando && !fallo && (
            <MensajeCarga>{texto("formProducto.cargando")}</MensajeCarga>
          )}
          {fallo && <MensajeError>{fallo}</MensajeError>}
          {!cargando && !fallo && (
            <form className="formulario" onSubmit={enviar} noValidate>
              {error && <MensajeError>{error}</MensajeError>}
              <Campo
                id="nombre"
                etiqueta={texto("formProducto.nombre")}
                error={errores.nombre}
                type="text"
                autoComplete="off"
                value={datos.nombre}
                onChange={cambiar("nombre")}
                disabled={enviando}
              />
              <Campo
                id="nombre-en"
                etiqueta={texto("formProducto.nombreEn")}
                ayuda={texto("formProducto.nombreEnAyuda")}
                error={errores.nombreEn}
                type="text"
                autoComplete="off"
                value={datos.nombreEn}
                onChange={cambiar("nombreEn")}
                disabled={enviando}
              />
              <Campo
                id="descripcion"
                como="textarea"
                etiqueta={texto("formProducto.descripcion")}
                error={errores.descripcion}
                value={datos.descripcion}
                onChange={cambiar("descripcion")}
                disabled={enviando}
              />
              <Campo
                id="descripcion-en"
                como="textarea"
                etiqueta={texto("formProducto.descripcionEn")}
                error={errores.descripcionEn}
                value={datos.descripcionEn}
                onChange={cambiar("descripcionEn")}
                disabled={enviando}
              />
              <Campo
                id="categoria"
                como="select"
                etiqueta={texto("formProducto.categoria")}
                ayuda={
                  grupoElegido &&
                  textoCon("formProducto.categoriaAyuda", {
                    pestana: texto(`catalogo.pestana.${grupoElegido}`),
                  })
                }
                error={errores.categoria}
                value={datos.categoria}
                onChange={cambiar("categoria")}
                disabled={enviando}
              >
                <option value="">{texto("formProducto.eligeCategoria")}</option>
                {categorias.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nombre}
                  </option>
                ))}
              </Campo>
              <Campo
                id="nivel"
                como="select"
                etiqueta={texto("formProducto.nivel")}
                ayuda={texto("formProducto.nivelAyuda")}
                error={errores.nivel}
                value={datos.nivel}
                onChange={cambiar("nivel")}
                disabled={enviando}
              >
                <option value="">{texto("catalogoAdmin.sinNivel")}</option>
                {[1, 2, 3].map((n) => (
                  <option key={n} value={String(n)}>
                    {textoCon("catalogoAdmin.nivel", { n })}
                  </option>
                ))}
              </Campo>
              <fieldset className="campo campo-fotos">
                <legend className="campo__etiqueta">
                  {texto("formProducto.fotos")}
                </legend>
                {fotos.length > 0 && (
                  <ul className="fotos-form">
                    {fotos.map((f, i) => (
                      <li className="fotos-form__foto" key={f.id ?? f.url}>
                        <img className="tarjeta__foto" src={f.url} alt="" />
                        <button
                          className="boton-enlace enlace"
                          type="button"
                          onClick={() => quitar(f)}
                          disabled={enviando}
                          aria-label={textoCon("formProducto.quitarFotoN", {
                            n: i + 1,
                          })}
                        >
                          {texto("formProducto.quitarFoto")}
                        </button>
                      </li>
                    ))}
                  </ul>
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
                  disabled={enviando || fotos.length >= 2}
                  aria-describedby="fotos-nota"
                >
                  {fotos.length === 0
                    ? texto("formProducto.agregarFoto")
                    : texto("formProducto.agregarOtraFoto")}
                </button>
                {errores.fotos ? (
                  <p className="campo__error" id="fotos-nota" role="alert">
                    <IconoError className="campo__icono" />
                    <span>{errores.fotos}</span>
                  </p>
                ) : (
                  <p className="campo__ayuda" id="fotos-nota">
                    {fotos.length >= 2
                      ? texto("formProducto.maximoFotos")
                      : texto("formProducto.fotosAyuda")}
                  </p>
                )}
              </fieldset>
              {crear && (
                <div className="campo-corto">
                  <Campo
                    id="unidades"
                    etiqueta={texto("formProducto.unidades")}
                    ayuda={texto("formProducto.unidadesAyuda")}
                    error={errores.unidades}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={datos.unidades}
                    onChange={cambiar("unidades")}
                    disabled={enviando}
                  />
                </div>
              )}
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
                      ? texto(
                          enviando
                            ? "formProducto.creando"
                            : "formProducto.crear",
                        )
                      : texto(
                          enviando
                            ? "formProducto.guardando"
                            : "formProducto.guardar",
                        )}
                  </button>
                  <button
                    className="boton boton--secundario"
                    type="button"
                    onClick={() => navegar(volver)}
                    disabled={enviando}
                  >
                    {texto("formProducto.cancelar")}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </main>
    </>
  );
}
