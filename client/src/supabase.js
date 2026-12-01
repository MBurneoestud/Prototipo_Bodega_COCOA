import { createClient } from "@supabase/supabase-js";

// Cliente de Supabase del navegador. Usa solo la clave publicable:
// la clave secreta vive únicamente en el entorno de la API.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
