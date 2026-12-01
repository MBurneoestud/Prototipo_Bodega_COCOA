import { supabase } from "../supabase.js";

// Token de la sesión de Supabase guardada en el navegador ("" si no hay).
export async function tokenActual() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token ?? "";
}
