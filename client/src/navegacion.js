// Enrutador mínimo propio: history.pushState y popstate, sin librerías.
import { useEffect, useState } from "react";

const EVENTO = "navegacion";
const actual = () => window.location.pathname + window.location.search;

// `ruta` puede llevar query (/admin/catalogo?pestana=kits, Spec 22).
export function navegar(ruta, { reemplazar = false } = {}) {
  if (ruta === actual()) return;
  // `interno`: se llegó desde otra pantalla de la app, así que «Volver» puede
  // usar history.back() (Spec 33).
  if (reemplazar) window.history.replaceState(window.history.state, "", ruta);
  else window.history.pushState({ interno: true }, "", ruta);
  window.dispatchEvent(new Event(EVENTO));
}

// Devuelve el pathname, pero vuelve a dibujar también si solo cambia el query.
export function useRuta() {
  const [ruta, setRuta] = useState(actual);
  useEffect(() => {
    const actualizar = () => setRuta(actual());
    window.addEventListener("popstate", actualizar);
    window.addEventListener(EVENTO, actualizar);
    return () => {
      window.removeEventListener("popstate", actualizar);
      window.removeEventListener(EVENTO, actualizar);
    };
  }, []);
  return ruta.split("?")[0];
}

// Valor de un parámetro del query de la URL actual, o null.
export const parametro = (nombre) =>
  new URLSearchParams(window.location.search).get(nombre);

// Para los <a href> internos: navega sin recargar la página.
export function alHacerClic(evento) {
  if (
    evento.defaultPrevented ||
    evento.button !== 0 ||
    evento.metaKey ||
    evento.ctrlKey ||
    evento.shiftKey ||
    evento.altKey
  ) {
    return;
  }
  evento.preventDefault();
  const { pathname, search } = new URL(evento.currentTarget.href);
  navegar(pathname + search);
}
