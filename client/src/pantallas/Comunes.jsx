import { texto } from "../textos/index.js";
import { alHacerClic } from "../navegacion.js";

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

// Mensaje de carga (DD-05): solo texto en gris, sin spinners.
export function MensajeCarga({ children }) {
  return (
    <p className="mensaje-carga" role="status">
      {children}
    </p>
  );
}

// Barra negra con el logo reducido. «Mis reservas» solo para el estudiante
// que ya puede usar el catálogo.
export function BarraSuperior({ misReservas = false }) {
  return (
    <header className="barra-superior">
      <p className="barra-superior__nombre">{texto("barra.logo")}</p>
      {misReservas && (
        <nav>
          <a
            className="barra-superior__enlace"
            href="/mis-reservas"
            onClick={alHacerClic}
          >
            {texto("barra.misReservas")}
          </a>
        </nav>
      )}
    </header>
  );
}

// Campo de DESIGN.md: etiqueta arriba, control con borde de 1 px y, debajo,
// la ayuda o, si hay error, el error con icono (que reemplaza a la ayuda).
export function Campo({ id, etiqueta, ayuda, error, ...entrada }) {
  const idNota = `${id}-nota`;
  return (
    <div className="campo">
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        className={
          error ? "campo__control campo__control--error" : "campo__control"
        }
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
