// Lo que el estudiante va armando para su reserva, guardado en el teléfono
// (localStorage, clave «cocoa.reserva»). La Spec 08 guarda el rango; la Spec 09
// agrega el carrito en el mismo objeto, por eso se conserva lo demás.
// `almacen` se inyecta para los tests; si no hay localStorage, no se guarda nada.

const CLAVE = "cocoa.reserva";

const almacenPorDefecto = () =>
  typeof globalThis.localStorage === "undefined"
    ? undefined
    : globalThis.localStorage;

function leerTodo(almacen) {
  try {
    const valor = JSON.parse(almacen?.getItem(CLAVE) ?? "null");
    return valor && typeof valor === "object" ? valor : {};
  } catch {
    return {};
  }
}

// { inicio, fin } en ISO 8601, o null.
export function leerRango(almacen = almacenPorDefecto()) {
  const rango = leerTodo(almacen).rango;
  if (
    rango &&
    typeof rango.inicio === "string" &&
    typeof rango.fin === "string"
  ) {
    return { inicio: rango.inicio, fin: rango.fin };
  }
  return null;
}

export function guardarRango(rango, almacen = almacenPorDefecto()) {
  if (!almacen) return;
  const todo = leerTodo(almacen);
  try {
    almacen.setItem(
      CLAVE,
      JSON.stringify({
        ...todo,
        rango: { inicio: rango.inicio, fin: rango.fin },
        actualizadoEn: new Date().toISOString(),
      }),
    );
  } catch {
    // Sin espacio o en modo privado: el rango vive solo en esta pantalla.
  }
}
