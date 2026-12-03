// Cierra la sesión en este navegador (Spec 18, S61, DD-15): primero borra lo
// guardado de la reserva (fechas y carrito), después cierra la sesión de
// Supabase solo aquí. Si signOut falla, la sesión se da igual por cerrada.
// `auth` (supabase.auth) y `almacen` (localStorage) se inyectan para los tests.
import { borrarReserva } from "../reserva/almacen.js";

export async function salir({ auth, almacen }) {
  borrarReserva(almacen);
  try {
    await auth.signOut({ scope: "local" });
  } catch {
    // Sin red: supabase-js ya descarta la sesión local; no se espera a nada más.
  }
  return { destino: "/entrar" };
}
