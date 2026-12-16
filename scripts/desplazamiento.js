// --sin-desplazamiento de captura.js (Spec 41, CA-41.5): compara el ancho de
// la página con el de la ventana. Va aparte para probarla sin el navegador.
function revisarDesplazamiento(anchoPagina, anchoVentana) {
  if (anchoPagina <= anchoVentana) return null;
  return `Hay desplazamiento horizontal: la página mide ${anchoPagina} px y la ventana ${anchoVentana} px.`;
}

module.exports = { revisarDesplazamiento };
