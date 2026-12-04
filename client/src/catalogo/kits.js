// Componentes del formulario de kit (Spec 22; DD-19), sin React ni DOM.
// Nada llama a la API hasta guardar. Estado:
//   componentes: [{ productoId, producto, categoria, cantidad }]
//   quitados:    los que estaban en el kit guardado y se quitaron (línea gris)
//   originales:  ids del kit guardado (vacío en un kit nuevo)
import { texto, textoCon } from "../textos/index.js";

const MAXIMO = 50;

export const estadoInicial = (contenido) => ({
  componentes: contenido.map((c) => ({ ...c })),
  quitados: [],
  originales: contenido.map((c) => c.productoId),
});

// El producto elegido entra con cantidad 1, o sube la cantidad si ya está.
export function agregar(estado, producto) {
  const quitados = estado.quitados.filter((q) => q.productoId !== producto.id);
  if (estado.componentes.some((c) => c.productoId === producto.id)) {
    return cambiarCantidad({ ...estado, quitados }, producto.id, +1);
  }
  return {
    ...estado,
    quitados,
    componentes: [
      ...estado.componentes,
      {
        productoId: producto.id,
        producto: producto.nombre,
        categoria: producto.categoria,
        cantidad: 1,
      },
    ],
  };
}

export function cambiarCantidad(estado, productoId, delta) {
  return {
    ...estado,
    componentes: estado.componentes.map((c) =>
      c.productoId === productoId
        ? {
            ...c,
            cantidad: Math.min(MAXIMO, Math.max(1, c.cantidad + delta)),
          }
        : c,
    ),
  };
}

// Solo deja la línea «Quitaste…» si el producto estaba en el kit guardado.
export function quitar(estado, productoId) {
  const componente = estado.componentes.find(
    (c) => c.productoId === productoId,
  );
  if (!componente) return estado;
  return {
    ...estado,
    componentes: estado.componentes.filter((c) => c.productoId !== productoId),
    quitados: estado.originales.includes(productoId)
      ? [...estado.quitados, componente]
      : estado.quitados,
  };
}

export function deshacer(estado, productoId) {
  const componente = estado.quitados.find((q) => q.productoId === productoId);
  if (!componente) return estado;
  return {
    ...estado,
    componentes: [...estado.componentes, componente],
    quitados: estado.quitados.filter((q) => q.productoId !== productoId),
  };
}

export const cuerpoKit = (datos, estado) => ({
  nombre: datos.nombre,
  descripcion: datos.descripcion,
  descripcionEn: datos.descripcionEn,
  componentes: estado.componentes.map((c) => ({
    productoId: c.productoId,
    cantidad: c.cantidad,
  })),
});

// «1 × Sony PXW-Z90V, 1 × Trípode Manfrotto MVH500A» (tabla de escritorio).
export const textoContenido = (contenido) =>
  contenido
    .map((c) =>
      textoCon("catalogo.lineaKit", {
        cantidad: c.cantidad,
        producto: c.producto,
      }),
    )
    .join(", ");

const piezasDe = (contenido) => contenido.reduce((s, c) => s + c.cantidad, 0);

// «10 piezas» (tabla) y «2 productos» (mensaje de éxito), en el idioma de la
// pantalla: el `resumen` de la API viene en español.
export const textoPiezas = (n) =>
  n === 1 ? texto("kit.piezasUna") : textoCon("kit.piezas", { n });
export const textoProductos = (n) =>
  n === 1 ? texto("kit.productosUno") : textoCon("kit.productos", { n });

// «2 productos · 2 piezas». `contenido` ya viene con una línea por producto.
export const textoResumenKit = (contenido) =>
  textoCon("kit.resumen", {
    productos: textoProductos(contenido.length),
    piezas: textoPiezas(piezasDe(contenido)),
  });
