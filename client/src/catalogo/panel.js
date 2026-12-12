// Textos y clases del catálogo del panel (Spec 21), sin React ni DOM.
import { texto, textoCon } from "../textos/index.js";

// RN-27: «En uso» lo calcula el sistema (la unidad está en una reserva retirada).
export const estadoVisible = (unidad) =>
  unidad.enUsoPor && unidad.estado === "disponible" ? "en uso" : unidad.estado;

// Par de color de DESIGN.md («Estados de la unidad»).
const CLASE = {
  disponible: "aprobada",
  "en uso": "retirada",
  mantenimiento: "pendiente",
  dañado: "rechazada",
  extraviado: "rechazada",
  baja: "cancelada",
};
export const claseEstadoUnidad = (estado) =>
  `estado-reserva estado-reserva--${CLASE[estado] ?? "cancelada"}`;

export const textoEstadoUnidad = (estado) => texto(`estadoUnidad.${estado}`);

export const textoNivel = (nivel) =>
  nivel
    ? textoCon("catalogoAdmin.nivel", { n: nivel })
    : texto("catalogoAdmin.sinNivel");

// «En 4 reservas (1 aprobada, 3 pasadas)» o «Sin reservas».
export function textoReservasUnidad(reservas) {
  if (!reservas?.total) return texto("unidad.sinReservas");
  const partes = ["pendiente", "aprobada", "retirada", "pasadas"]
    .filter((clave) => reservas[clave] > 0)
    .map((clave) =>
      reservas[clave] === 1
        ? texto(`unidad.parte.${clave}.uno`)
        : textoCon(`unidad.parte.${clave}.varios`, { n: reservas[clave] }),
    )
    .join(", ");
  return reservas.total === 1
    ? textoCon("unidad.reservasUna", { partes })
    : textoCon("unidad.reservas", { n: reservas.total, partes });
}

// La consecuencia de la baja según cuántas reservas pasadas tiene (S49).
export function textoHistorial(pasadas) {
  if (!pasadas) return texto("bajaUnidad.historialCero");
  if (pasadas === 1) return texto("bajaUnidad.historialUna");
  return textoCon("bajaUnidad.historial", { n: pasadas });
}

// Valores del formulario → cuerpo de la API. Los campos numéricos vacíos o no
// numéricos van tal cual para que la API diga qué falta.
export function cuerpoProducto(datos, { crear }) {
  const numero = (v) => (/^\d+$/.test(v) ? Number(v) : v === "" ? null : v);
  const cuerpo = {
    nombre: datos.nombre,
    nombreEn: datos.nombreEn,
    descripcion: datos.descripcion,
    descripcionEn: datos.descripcionEn,
    categoria: numero(datos.categoria),
    nivel: numero(datos.nivel),
  };
  if (crear) cuerpo.unidades = numero(datos.unidades);
  return cuerpo;
}

// Spec 32 (RN-42): el resumen que arma la API en español (resumenUnidades en
// src/dominio/productos.js) en el idioma de la pantalla. Lo que no reconoce
// queda igual.
const PARTES_RESUMEN = [
  [/^(\d+) unidad(es)?$/, "unidad"],
  [/^(\d+) en mantenimiento$/, "mantenimiento"],
  [/^(\d+) dañadas?$/, "danada"],
  [/^(\d+) extraviadas?$/, "extraviada"],
];
export function textoResumenProducto(resumen) {
  if (typeof resumen !== "string") return resumen;
  if (resumen === "Sin unidades") return texto("resumen.sinUnidades");
  const cantidad = /^Por cantidad · (\d+)$/.exec(resumen);
  if (cantidad) return textoCon("resumen.cantidad", { n: cantidad[1] });
  const partes = resumen.split(" · ").map((parte) => {
    for (const [patron, clave] of PARTES_RESUMEN) {
      const m = patron.exec(parte);
      if (m) {
        const n = Number(m[1]);
        return textoCon(`resumen.${clave}.${n === 1 ? "uno" : "varios"}`, {
          n,
        });
      }
    }
    return null;
  });
  return partes.includes(null) ? resumen : partes.join(" · ");
}
