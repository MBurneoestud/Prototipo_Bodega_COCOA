// Espacios y estaciones (Spec 23; RN-32, RN-33; DD-20), sin React ni DOM.
import { texto, textoCon } from "../textos/index.js";
import { estaEnCarrito } from "../reserva/carrito.js";

// Por qué no se elige una talla: «en uso» o «mant.» (DESIGN.md, «Tarjeta de equipo»).
const MOTIVO = { "en uso": "catalogo.enUso", mantenimiento: "catalogo.mant" };
const MOTIVO_BOTON = {
  "en uso": "catalogo.boton.enUso",
  mantenimiento: "catalogo.boton.mant",
};
const motivoDe = (estado) => (MOTIVO[estado] ? texto(MOTIVO[estado]) : null);

// Selector «Qué reservas»: «Completo» (el espacio entero) y «Est. 1», «Est. 2»…
export const opcionesEspacio = (espacio) => [
  {
    valor: "completo",
    texto: texto("catalogo.completo"),
    motivo: motivoDe(espacio.estado),
  },
  ...espacio.estaciones.map((s) => ({
    valor: s.id,
    texto: textoCon("catalogo.estacionCorta", { n: s.numero }),
    motivo: motivoDe(s.estado),
  })),
];

// Spec 25 (CA-3.2.6): «Completo» ocupado y ninguna estación libre.
export const todoOcupado = (espacio) =>
  espacio.estado === "en uso" &&
  espacio.estaciones.every((s) => s.estado !== "disponible");

// El botón nombra lo elegido o, deshabilitado, dice por qué no se agrega.
export function botonEspacio(espacio, elegido, carrito) {
  const no = (clave) => ({ etiqueta: texto(clave), deshabilitado: true });
  if (todoOcupado(espacio)) return no("catalogo.boton.enUso");
  if (elegido === null) return no("catalogo.boton.eligeEspacio");
  if (elegido === "completo") {
    if (MOTIVO_BOTON[espacio.estado]) return no(MOTIVO_BOTON[espacio.estado]);
    if (estaEnCarrito(carrito, "espacio", espacio.id))
      return {
        ...no("catalogo.boton.yaEsta"),
        quitar: `espacio-${espacio.id}`,
      };
    return { etiqueta: texto("catalogo.boton.completo"), deshabilitado: false };
  }
  const estacion = espacio.estaciones.find((s) => s.id === elegido);
  if (!estacion || MOTIVO_BOTON[estacion.estado])
    return no(MOTIVO_BOTON[estacion?.estado] ?? "catalogo.boton.eligeEspacio");
  // `quitar` (Spec 29): la clave para «Quitar de la reserva» del admin.
  if (estaEnCarrito(carrito, "unidad", estacion.id))
    return { ...no("catalogo.boton.yaEsta"), quitar: `unidad-${estacion.id}` };
  return {
    etiqueta: textoCon("catalogo.boton.estacion", { n: estacion.numero }),
    deshabilitado: false,
  };
}

// Lo que va al carrito: el espacio completo, o la estación como unidad.
export function itemDeEspacio(espacio, elegido) {
  if (elegido === "completo") {
    return {
      tipo: "espacio",
      id: espacio.id,
      nombre: espacio.nombre,
      nombreEn: espacio.nombreEn ?? null, // Spec 42
    };
  }
  const estacion = espacio.estaciones.find((s) => s.id === elegido);
  return {
    tipo: "unidad",
    id: estacion.id,
    nombre: espacio.nombre,
    nombreEn: espacio.nombreEn ?? null,
    etiqueta: estacion.etiqueta,
    estacion: estacion.numero,
  };
}

// «Sin estaciones», «1 estación», «3 estaciones», en el idioma de la pantalla.
export const textoEstaciones = (n) =>
  n === 0
    ? texto("espacio.sinEstaciones")
    : n === 1
      ? texto("espacio.estacionesUna")
      : textoCon("espacio.estaciones", { n });

// «Guardaste los cambios de Estudio de TV.» y, si cambió la casilla, si el
// estudiante lo ve o no.
export function mensajeGuardado(nombre, antes, despues) {
  const base = textoCon("espacio.guardado", { nombre });
  if (antes === despues) return base;
  return `${base} ${texto(despues ? "espacio.yaNoAparece" : "espacio.yaAparece")}`;
}

// Pantalla de unidad (Spec 21) adaptada a una estación: título, a dónde vuelve.
export const tituloUnidad = (u) =>
  u.espacio
    ? textoCon("estacion.titulo", { espacio: u.espacio.nombre, n: u.numero })
    : textoCon("unidad.titulo", { producto: u.producto.nombre, n: u.numero });

export const rutaVolverUnidad = (u) =>
  u.espacio
    ? `/admin/espacios/${u.espacio.id}`
    : `/admin/catalogo/${u.producto.id}`;

export const nombreVolverUnidad = (u) =>
  u.espacio ? u.espacio.nombre : u.producto.nombre;
