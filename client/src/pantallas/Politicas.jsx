import { useEffect, useState } from "react";
import { texto } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { pedirHorario } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";
import { hoyEnEcuador } from "../formato.js";
import { textosPoliticas } from "../reserva/politicas.js";
import { BarraSuperior } from "./Comunes.jsx";

// «Políticas de la bodega» (Spec 33; HU-3.7; DD-30; wireframe politicas-movil.svg).
// El horario y los feriados salen de GET /api/horario. Mientras carga, solo el
// primer apartado lo dice; si falla, se usa el texto de respaldo.

// Vuelve a la pantalla anterior de la app; si se entró directo, al catálogo.
function volver(evento) {
  evento.preventDefault();
  if (window.history.state?.interno) window.history.back();
  else navegar("/catalogo", { reemplazar: true });
}

export function Politicas() {
  // undefined: cargando; null: falló.
  const [calendario, setCalendario] = useState(undefined);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const r = await pedirHorario(await tokenActual());
        if (activo) setCalendario(r.status === 200 ? r.cuerpo : null);
      } catch {
        if (activo) setCalendario(null);
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  const apartados = textosPoliticas({
    horario: calendario?.horario ?? null,
    feriados: calendario?.feriados,
    hoy: hoyEnEcuador(new Date()),
  });

  return (
    <>
      <BarraSuperior misReservas salir />
      <main className="contenido contenido--angosto politicas">
        <a className="enlace enlace-volver" href="/catalogo" onClick={volver}>
          {texto("politicas.volverArriba")}
        </a>
        <h1 className="titulo-pantalla">{texto("politicas.titulo")}</h1>
        <p className="subtitulo">{texto("politicas.entrada")}</p>
        {apartados.map(({ titulo, texto: parrafo }, i) => (
          <section key={titulo} className="politicas__apartado">
            <h2 className="titulo-seccion">{titulo}</h2>
            <p>
              {i === 0 && calendario === undefined
                ? texto("politicas.cargando")
                : parrafo}
            </p>
          </section>
        ))}
        <button
          type="button"
          className="boton boton--secundario"
          onClick={volver}
        >
          {texto("politicas.volver")}
        </button>
      </main>
    </>
  );
}
