// Enrutador mínimo propio: history.pushState y popstate, sin librerías.
import { useEffect, useState } from "react";

const EVENTO = "navegacion";

export function navegar(ruta, { reemplazar = false } = {}) {
  if (ruta === window.location.pathname) return;
  if (reemplazar) window.history.replaceState(null, "", ruta);
  else window.history.pushState(null, "", ruta);
  window.dispatchEvent(new Event(EVENTO));
}

export function useRuta() {
  const [ruta, setRuta] = useState(window.location.pathname);
  useEffect(() => {
    const actualizar = () => setRuta(window.location.pathname);
    window.addEventListener("popstate", actualizar);
    window.addEventListener(EVENTO, actualizar);
    return () => {
      window.removeEventListener("popstate", actualizar);
      window.removeEventListener(EVENTO, actualizar);
    };
  }, []);
  return ruta;
}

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
  navegar(new URL(evento.currentTarget.href).pathname);
}
