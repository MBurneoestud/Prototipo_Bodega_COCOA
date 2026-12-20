import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cambiarIdioma, idioma, texto, textoCon } from "../textos/index.js";
import { alHacerClic } from "../navegacion.js";
import { fechaCorta } from "../formato.js";

// Icono mínimo en SVG en línea (DESIGN.md, «No hacemos»).
export function IconoError({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <circle
        cx="10"
        cy="10"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M10 5v6M10 14v1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Mensaje de error general (DESIGN.md): fondo rosado, borde e icono rojos, texto negro.
export function MensajeError({ children }) {
  return (
    <p className="mensaje-error" role="alert">
      <IconoError className="mensaje-error__icono" />
      <span>{children}</span>
    </p>
  );
}

// Icono de visto en SVG en línea, para el mensaje de éxito.
function IconoVisto({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <circle
        cx="10"
        cy="10"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M6 10.5l2.5 2.5L14 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Mensaje de éxito (DESIGN.md): par de color de «aprobada» e icono de visto (DD-06).
export function MensajeExito({ children }) {
  return (
    <p className="mensaje-exito" role="status">
      <IconoVisto className="mensaje-exito__icono" />
      <span>{children}</span>
    </p>
  );
}

// Mensaje de carga (DD-05): solo texto en gris, sin spinners.
export function MensajeCarga({ children }) {
  return (
    <p className="mensaje-carga" role="status">
      {children}
    </p>
  );
}

// Confirmación en su lugar (Spec 12; Spec 43, DD-36): reemplaza las acciones
// de la tarjeta, fila o formulario. Al abrirse, el foco pasa a la pregunta;
// con «No», vuelve al botón que la abrió o, si se volvió a dibujar, al visible
// con su mismo `data-origen` (la tarjeta y la fila de la tabla repiten los
// botones). `enviando`: el texto de carga del primario, y todo deshabilitado.
export function Confirmacion({
  pregunta,
  detalle,
  si,
  no = texto("confirmar.no"),
  enviando = null,
  deshabilitado = false,
  alConfirmar,
  alVolver,
}) {
  const id = useId();
  const refPregunta = useRef(null);
  // En el render, el botón que la abrió todavía tiene el foco.
  const [origen] = useState(() => globalThis.document?.activeElement);
  useEffect(() => {
    refPregunta.current?.scrollIntoView({ block: "nearest" });
    refPregunta.current?.focus({ preventScroll: true });
  }, []);
  const volver = () => {
    const clave = origen?.dataset?.origen;
    alVolver();
    setTimeout(() => {
      const otro =
        clave &&
        [...document.querySelectorAll("[data-origen]")].find(
          (e) => e.dataset.origen === clave && e.offsetParent,
        );
      (origen?.isConnected ? origen : otro)?.focus();
    });
  };
  const bloqueado = Boolean(enviando) || deshabilitado;
  return (
    <div className="confirmar" role="group" aria-labelledby={id}>
      <p
        className="confirmar__pregunta"
        id={id}
        tabIndex={-1}
        ref={refPregunta}
      >
        {pregunta}
      </p>
      {detalle && <p>{detalle}</p>}
      <button
        type="button"
        className="boton boton--primario"
        disabled={bloqueado}
        onClick={alConfirmar}
      >
        {enviando || si}
      </button>
      <button
        type="button"
        className="boton-enlace enlace confirmar__no"
        disabled={bloqueado}
        onClick={volver}
      >
        {no}
      </button>
    </div>
  );
}

// «¿Salir sin guardar?» de un formulario del panel (Spec 43), con lo que
// devuelve useSalidaProtegida. Va en el lugar de la fila de botones.
export function ConfirmarSalida({ salida, alSalir = salida.salir }) {
  return (
    <Confirmacion
      pregunta={texto("confirmar.salir")}
      detalle={texto("confirmar.salirDetalle")}
      si={texto("confirmar.salirSi")}
      no={texto("confirmar.seguir")}
      alConfirmar={alSalir}
      alVolver={salida.seguir}
    />
  );
}

// Acción de cerrar la sesión (Spec 18). App.jsx la provee para que las barras
// la usen sin que cada pantalla la pase a mano.
export const ContextoSalir = createContext(() => {});

// «Salir» (DD-15): un botón con el aspecto de los enlaces de la barra, porque
// es una acción y no lleva a otra página. Va siempre último en la barra.
function BotonSalir() {
  const salir = useContext(ContextoSalir);
  return (
    <button className="barra__salir" type="button" onClick={salir}>
      {texto("barra.salir")}
    </button>
  );
}

// Enlace de idioma (Spec 42, S68): nombra el otro idioma en ese idioma, con su
// `lang`. Es una acción, como «Salir»: guarda el idioma y recarga la misma
// ruta; las fechas y el carrito viven en el navegador y se conservan.
function EnlaceIdioma() {
  const otro = idioma === "en" ? "es" : "en";
  return (
    <button
      className="barra__idioma"
      type="button"
      lang={otro}
      onClick={() => {
        cambiarIdioma(otro);
        globalThis.location.reload();
      }}
    >
      {texto("barra.otroIdioma")}
    </button>
  );
}

// Barra negra con el logo reducido. «Mis reservas» solo para el estudiante
// que ya puede usar el catálogo. `activa`: en «Mis reservas» el enlace va en
// negrita y subrayado, como los del panel (DD-10; Spec 12). `salir`: con
// sesión iniciada, «Salir» al final de la barra (DD-15; Spec 18). El enlace de
// idioma va siempre, justo antes de «Salir» (S68).
export function BarraSuperior({
  misReservas = false,
  activa = false,
  salir = false,
}) {
  return (
    <header className="barra-superior">
      <p className="barra-superior__nombre">{texto("barra.logo")}</p>
      <nav className="barra-superior__enlaces">
        {misReservas && (
          <a
            className={
              activa
                ? "barra-superior__enlace barra-superior__enlace--activo"
                : "barra-superior__enlace"
            }
            href="/mis-reservas"
            aria-current={activa ? "page" : undefined}
            onClick={alHacerClic}
          >
            {texto("barra.misReservas")}
          </a>
        )}
        <EnlaceIdioma />
        {salir && <BotonSalir />}
      </nav>
    </header>
  );
}

// Barra del panel de la bodega (DD-10, DD-18, DD-21): logo y los enlaces
// «Solicitudes», «Catálogo», «Cuentas» y «Horario», con el activo en negrita y subrayado.
// En escritorio, además, «Panel de la bodega» y la fecha de hoy en Ecuador.
// El enlace de idioma y «Salir» van al final (DD-15, S68). En el celular, dos
// filas: arriba el logo, el idioma y «Salir»; abajo los enlaces (lo ordena el CSS).
export function BarraPanel({ activa }) {
  const enlaces = [
    {
      id: "solicitudes",
      href: "/admin/solicitudes",
      clave: "barraPanel.solicitudes",
    },
    { id: "catalogo", href: "/admin/catalogo", clave: "barraPanel.catalogo" },
    { id: "cuentas", href: "/admin/cuentas", clave: "barraPanel.cuentas" },
    // DD-21: cuarto enlace, después de Cuentas.
    { id: "horario", href: "/admin/horario", clave: "barraPanel.horario" },
  ];
  return (
    <header className="barra-superior barra-panel">
      <p className="barra-superior__nombre">{texto("barra.logo")}</p>
      <p className="barra-panel__titulo">{texto("barraPanel.titulo")}</p>
      <nav className="barra-panel__enlaces">
        {enlaces.map((enlace) => (
          <a
            key={enlace.id}
            className={
              enlace.id === activa
                ? "barra-panel__enlace barra-panel__enlace--activo"
                : "barra-panel__enlace"
            }
            href={enlace.href}
            aria-current={enlace.id === activa ? "page" : undefined}
            onClick={alHacerClic}
          >
            {texto(enlace.clave)}
          </a>
        ))}
      </nav>
      <p className="barra-panel__fecha">{fechaCorta(new Date())}</p>
      <EnlaceIdioma />
      <BotonSalir />
    </header>
  );
}

// Campo de DESIGN.md: etiqueta arriba, control con borde de 1 px y, debajo,
// la ayuda o, si hay error, el error con icono (que reemplaza a la ayuda).
// `como` cambia el control: "select" (con sus <option> como hijos) o "textarea".
export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  como: Control = "input",
  ...entrada
}) {
  const idNota = `${id}-nota`;
  const clase =
    Control === "textarea"
      ? "campo__control campo__control--area"
      : "campo__control";
  return (
    <div className="campo">
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <Control
        id={id}
        className={error ? `${clase} campo__control--error` : clase}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? idNota : undefined}
        {...entrada}
      />
      {error ? (
        <p className="campo__error" id={idNota} role="alert">
          <IconoError className="campo__icono" />
          <span>{error}</span>
        </p>
      ) : (
        ayuda && (
          <p className="campo__ayuda" id={idNota}>
            {ayuda}
          </p>
        )
      )}
    </div>
  );
}

// Campo de búsqueda (Spec 31, DD-28; Spec 32, DD-29): filtra en cada
// pulsación. Con texto, borde de 2 px y «×» de 44 px; Escape lo vacía (lo
// hace el navegador en un campo de búsqueda).
export function CampoBusqueda({
  id,
  etiqueta,
  ejemplo,
  valor,
  alCambiar,
  alBorrar,
  campoRef,
  panel = false,
}) {
  return (
    <div
      className={panel ? "campo busqueda busqueda--panel" : "campo busqueda"}
    >
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <div className="busqueda__fila">
        <input
          ref={campoRef}
          id={id}
          type="search"
          className={
            valor
              ? "campo__control busqueda__campo--con-texto"
              : "campo__control"
          }
          placeholder={ejemplo}
          autoComplete="off"
          // La API acepta hasta 100 caracteres (Spec 32).
          maxLength={100}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
        />
        {valor && (
          <button
            type="button"
            className="busqueda__borrar"
            aria-label={texto("busqueda.borrar")}
            onClick={alBorrar}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

// «3 resultados para «bruno»», o el título en negrita si no hay ninguno.
// Siempre en la página, para que el lector anuncie cada cambio; vacío sin
// búsqueda. `n` null: todavía no hay resultados (Buscando…).
// `vaciaEnNegrita`: en el panel, «No hay …» es un título (Spec 32). `titulo`
// reemplaza al contador («Unidades #3 (15)»).
export function ContadorBusqueda({
  buscado,
  n,
  sinResultados,
  vaciaEnNegrita = false,
  titulo = null,
}) {
  const valor = buscado.trim();
  return (
    <p
      className={
        n === 0 && !vaciaEnNegrita
          ? "busqueda__contador busqueda__contador--vacia"
          : "busqueda__contador"
      }
      aria-live="polite"
    >
      {valor &&
        n != null &&
        (n > 0 && titulo
          ? titulo
          : n === 0
            ? textoCon(sinResultados, { texto: valor })
            : textoCon(
                n === 1 ? "busqueda.unResultado" : "busqueda.resultados",
                {
                  n,
                  texto: valor,
                },
              ))}
    </p>
  );
}

// Sin resultados: la ayuda en gris y el secundario que vacía la búsqueda.
export function SinResultados({ ayuda, verTodo, alVerTodo }) {
  return (
    <div className="lista-vacia-accion">
      <p className="lista-vacia">{ayuda}</p>
      <button
        type="button"
        className="boton boton--secundario"
        onClick={alVerTodo}
      >
        {verTodo}
      </button>
    </div>
  );
}
