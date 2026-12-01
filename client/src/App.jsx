import { useEffect, useState } from "react";
import { texto } from "./textos/index.js";
import "./App.css";

export default function App() {
  const [sinConexion, setSinConexion] = useState(false);

  useEffect(() => {
    let activo = true;
    fetch("/api/salud")
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      })
      .catch(() => {
        if (activo) setSinConexion(true);
      });
    return () => {
      activo = false;
    };
  }, []);

  return (
    <>
      <header className="barra-superior">
        <p className="barra-superior__nombre">{texto("app.nombre")}</p>
      </header>
      <main className="contenido">
        {sinConexion && (
          <p className="mensaje-error" role="alert">
            <svg
              className="mensaje-error__icono"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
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
            <span>{texto("conexion.error")}</span>
          </p>
        )}
      </main>
    </>
  );
}
