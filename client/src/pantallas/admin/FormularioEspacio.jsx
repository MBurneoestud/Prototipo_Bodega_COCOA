import { useEffect, useRef, useState } from "react";
import { texto, textoCon } from "../../textos/index.js";
import { crearEspacio, guardarEspacio } from "../../sesion/api.js";
import { tokenActual } from "../../sesion/token.js";
import {
  alHacerClic,
  hayCambios,
  useSalidaProtegida,
} from "../../navegacion.js";
import { cambiarFotoEspacio } from "../../catalogo/fotos.js";
import { mensajeGuardado } from "../../catalogo/espacios.js";
import {
  BarraPanel,
  Campo,
  ConfirmarSalida,
  IconoError,
  MensajeCarga,
  MensajeError,
} from "../Comunes.jsx";
import { useEspacio } from "./Espacio.jsx";
import { rutaCatalogo } from "./CatalogoAdmin.jsx";

const TIPOS_FOTO = ["image/jpeg", "image/png"];
const VACIO = {
  nombre: "",
  nombreEn: "",
  descripcion: "",
  descripcionEn: "",
  soloProfesoresAdmin: false,
};

// «Nuevo espacio» y «Editar <espacio>» (Spec 23, CA-2.4.1, CA-2.4.2; DD-20):
// una columna como los formularios de producto y kit. Las estaciones no van
// aquí: se agregan en la pantalla del espacio. `alTerminar(ruta, aviso)` lleva
// a la pestaña Espacios (al crear) o al espacio (al guardar) con el mensaje.
export function FormularioEspacio({ id = null, alTerminar }) {
  const crear = id === null;
  const [espacio, , errorCarga] = useEspacio(id);
  const [datos, setDatos] = useState(VACIO);
  // La foto en pantalla: { url } la guardada o { url, archivo } una nueva.
  const [foto, setFoto] = useState(null);
  const [fotoQuitada, setFotoQuitada] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const selectorFoto = useRef(null);
  // Spec 43: con qué se abrió el formulario, para saber si hay cambios.
  const [inicial, setInicial] = useState({ datos: VACIO, foto: null });

  // Al editar, el formulario se llena con el espacio cuando llega.
  useEffect(() => {
    if (!espacio) return;
    const abierto = {
      nombre: espacio.nombre,
      nombreEn: espacio.nombreEn ?? "",
      descripcion: espacio.descripcion ?? "",
      descripcionEn: espacio.descripcionEn ?? "",
      soloProfesoresAdmin: espacio.soloProfesoresAdmin,
    };
    setDatos(abierto);
    setFoto(espacio.foto ? { url: espacio.foto } : null);
    setInicial({ datos: abierto, foto: espacio.foto ?? null });
  }, [espacio]);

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

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErrores({});
    setError(null);
    let r;
    try {
      const token = await tokenActual();
      r = crear
        ? await crearEspacio(token, datos)
        : await guardarEspacio(token, id, datos);
      if (r.status === 201 || r.status === 200) {
        const guardado = r.cuerpo;
        const fotoBien = await cambiarFotoEspacio(token, guardado.id, {
          archivo: foto?.archivo,
          quitar: fotoQuitada && !foto,
        });
        if (crear && fotoBien) {
          alTerminar(rutaCatalogo("espacios"), {
            exito: textoCon("espacio.creado", { nombre: guardado.nombre }),
            resaltar: guardado.id,
          });
          return;
        }
        alTerminar(`/admin/espacios/${guardado.id}`, {
          exito: crear
            ? null
            : mensajeGuardado(
                guardado.nombre,
                espacio.soloProfesoresAdmin,
                guardado.soloProfesoresAdmin,
              ),
          error: fotoBien
            ? null
            : texto(crear ? "espacio.fotoFallo" : "espacio.fotoFalloEditar"),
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

  const volver = crear ? rutaCatalogo("espacios") : `/admin/espacios/${id}`;
  const cargando = espacio === undefined;
  const fallo = !crear && espacio === null ? errorCarga : null;
  const salida = useSalidaProtegida(
    !cargando &&
      !fallo &&
      hayCambios(inicial, { datos, foto: foto?.url ?? null }),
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
              ? texto("espacio.volver")
              : textoCon("formEspacio.volver", {
                  nombre: espacio?.nombre ?? "",
                })}
          </a>
          <h1 className="titulo-pantalla">
            {crear
              ? texto("formEspacio.nuevo")
              : textoCon("formEspacio.editar", {
                  nombre: espacio?.nombre ?? "",
                })}
          </h1>
          {cargando && !fallo && (
            <MensajeCarga>{texto("formEspacio.cargando")}</MensajeCarga>
          )}
          {fallo && <MensajeError>{fallo}</MensajeError>}
          {!cargando && !fallo && (
            <form className="formulario" onSubmit={enviar} noValidate>
              {error && <MensajeError>{error}</MensajeError>}
              <Campo
                id="nombre"
                etiqueta={texto("formEspacio.nombre")}
                error={errores.nombre}
                type="text"
                autoComplete="off"
                value={datos.nombre}
                onChange={cambiar("nombre")}
                disabled={enviando}
              />
              <Campo
                id="nombre-en"
                etiqueta={texto("formEspacio.nombreEn")}
                ayuda={texto("formEspacio.nombreEnAyuda")}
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
                etiqueta={texto("formEspacio.descripcion")}
                error={errores.descripcion}
                value={datos.descripcion}
                onChange={cambiar("descripcion")}
                disabled={enviando}
              />
              <Campo
                id="descripcion-en"
                como="textarea"
                etiqueta={texto("formEspacio.descripcionEn")}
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
              <div className="campo casilla">
                <label className="casilla__etiqueta" htmlFor="solo">
                  <input
                    id="solo"
                    className="casilla__control"
                    type="checkbox"
                    checked={datos.soloProfesoresAdmin}
                    onChange={(e) =>
                      setDatos((d) => ({
                        ...d,
                        soloProfesoresAdmin: e.target.checked,
                      }))
                    }
                    aria-describedby="solo-nota"
                    disabled={enviando}
                  />
                  {texto("formEspacio.solo")}
                </label>
                {errores.soloProfesoresAdmin ? (
                  <p className="campo__error" id="solo-nota" role="alert">
                    <IconoError className="campo__icono" />
                    <span>{errores.soloProfesoresAdmin}</span>
                  </p>
                ) : (
                  <p className="campo__ayuda casilla__ayuda" id="solo-nota">
                    {texto("formEspacio.soloAyuda")}
                  </p>
                )}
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
                      ? texto(
                          enviando
                            ? "formEspacio.creando"
                            : "formEspacio.crear",
                        )
                      : texto(
                          enviando
                            ? "formEspacio.guardando"
                            : "formEspacio.guardar",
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
                    {texto("formEspacio.cancelar")}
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
