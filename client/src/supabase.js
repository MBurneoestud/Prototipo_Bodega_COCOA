import { createClient } from "@supabase/supabase-js";

// Hash con el que se abrió la página. Se guarda antes de crear el cliente,
// porque Supabase lo borra al leer la sesión del enlace (detectSessionInUrl),
// y «Crea tu clave» necesita ver si traía un error (Spec 04).
export const hashInicial = window.location.hash;

// Cliente de Supabase del navegador. Usa solo la clave publicable:
// la clave secreta vive únicamente en el entorno de la API.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
