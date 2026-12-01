import { CrearClave } from "./CrearClave.jsx";

// Textos de la pantalla a la que lleva el enlace de recuperación (HU-1.3, Spec 05).
const TEXTOS_RECUPERACION = {
  titulo: "nuevaClave.titulo",
  subtitulo: "nuevaClave.subtitulo",
  clave: "nuevaClave.clave",
  vencidoTexto: "nuevaClave.vencido.texto",
  vencidoBoton: "nuevaClave.vencido.boton",
  // Aquí el estudiante puede pedir otro enlace sin pasar por la bodega.
  vencidoDestino: "/recuperar",
};

// Mismo comportamiento que «Crea tu clave» (Spec 04): estadoEnlace y guardarClave,
// las dos claves se vacían con un error y, al guardar, sigue el flujo de la Spec 03.
export function NuevaClave({ alGuardar }) {
  return <CrearClave alGuardar={alGuardar} textos={TEXTOS_RECUPERACION} />;
}
