import { texto } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { BarraSuperior } from "./Comunes.jsx";

// Un estudiante en una ruta del panel (CA-1.1.8). Única acción: secundaria.
export function SinAcceso() {
  return (
    <>
      <BarraSuperior misReservas salir />
      <main className="contenido contenido--angosto">
        <h1 className="titulo-pantalla">{texto("sinAcceso.titulo")}</h1>
        <p className="subtitulo">{texto("sinAcceso.texto")}</p>
        <button
          className="boton boton--secundario"
          type="button"
          onClick={() => navegar("/fechas")}
        >
          {texto("sinAcceso.boton")}
        </button>
      </main>
    </>
  );
}
