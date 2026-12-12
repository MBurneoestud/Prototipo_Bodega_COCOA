import { texto } from "../textos/index.js";
import { navegar } from "../navegacion.js";
import { textoResumen } from "../reserva/carrito.js";
import { RUTA_REVISAR } from "../reserva/reservaAdmin.js";

// Barra inferior fija (DESIGN.md, «Pantallas del producto · Estudiante»):
// el resumen («3 ítems · mismas fechas», o «3 ítems · 2 no libres», Spec 26) y
// el único botón primario, «Revisar y enviar». Solo aparece con ítems en el
// carrito (Spec 09, CA-3.3.1). En la reserva del admin (Spec 29), «Revisar y
// crear».

export function BarraCarrito({ items, noLibres = 0, admin = false }) {
  if (items.length === 0) return null;
  return (
    <div className="barra-carrito">
      <div className="barra-carrito__interior">
        <p className="barra-carrito__resumen" aria-live="polite">
          {textoResumen(items, noLibres)}
        </p>
        <button
          type="button"
          className="boton boton--primario barra-carrito__boton"
          onClick={() => navegar(admin ? RUTA_REVISAR : "/revisar")}
        >
          {texto(admin ? "nueva.revisar" : "carrito.revisar")}
        </button>
      </div>
    </div>
  );
}
