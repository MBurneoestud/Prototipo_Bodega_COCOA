// Enrutador mínimo propio: history.pushState y popstate, sin librerías.
import { useEffect, useState } from "react";

const EVENTO = "navegacion";
const actual = () => window.location.pathname + window.location.search;

// Guardián de salida (Spec 43, DD-36): un formulario con cambios sin guardar
// lo registra; mientras exista, navegar, «atrás» y recargar preguntan antes.
let guardian = null;
let rutaProtegida = null;

const avisarAlRecargar = (evento) => {
  evento.preventDefault();
  evento.returnValue = ""; // Chrome viejo lo pide para mostrar el aviso
};

// Se registra al cargar el módulo, antes que el de useRuta, para cortar el
// `popstate` antes de que la pantalla cambie.
globalThis.window?.addEventListener("popstate", (evento) => {
  if (!guardian) return;
  evento.stopImmediatePropagation();
  const destino = actual();
  window.history.pushState({ interno: true }, "", rutaProtegida);
  guardian(destino);
});

// Registra el guardián y devuelve la función que lo quita. Uno a la vez: el
// nuevo reemplaza al anterior, y quitar uno viejo no toca al vigente.
export function protegerSalida(alIntentarSalir) {
  if (!guardian) window.addEventListener("beforeunload", avisarAlRecargar);
  guardian = alIntentarSalir;
  rutaProtegida = actual();
  return () => {
    if (guardian !== alIntentarSalir) return;
    guardian = null;
    window.removeEventListener("beforeunload", avisarAlRecargar);
  };
}

// ¿El formulario cambió desde que se abrió o desde el último guardado?
// Compara los valores serializados: cambiar y volver al valor no cuenta.
export const hayCambios = (inicial, valores) =>
  JSON.stringify(inicial) !== JSON.stringify(valores);

// `ruta` puede llevar query (/admin/catalogo?pestana=kits, Spec 22).
// `forzar`: navega aunque haya un guardián (salir sin guardar, o tras guardar).
export function navegar(ruta, { reemplazar = false, forzar = false } = {}) {
  if (ruta === actual()) return;
  if (guardian && !forzar) {
    guardian(ruta);
    return;
  }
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

// Para un formulario del panel (Spec 43): protege la salida mientras
// `cambios` es verdadero. `preguntando` abre «¿Salir sin guardar?» en el
// lugar de los botones; `salir` va a la ruta pedida; `seguir` la cierra.
export function useSalidaProtegida(cambios) {
  const [destino, setDestino] = useState(null);
  useEffect(() => {
    if (!cambios) return;
    return protegerSalida(setDestino);
  }, [cambios]);
  return {
    preguntando: destino !== null,
    pedirSalida: (ruta) => (cambios ? setDestino(ruta) : navegar(ruta)),
    salir: () => {
      const ruta = destino;
      setDestino(null);
      navegar(ruta, { forzar: true });
    },
    seguir: () => setDestino(null),
  };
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
