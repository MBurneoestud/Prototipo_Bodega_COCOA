import { useCallback, useEffect, useState } from "react";
import { texto } from "./textos/index.js";
import { navegar, useRuta } from "./navegacion.js";
import { resolverRuta } from "./rutas.js";
import { supabase } from "./supabase.js";
import { guardarAvisoPrivacidad, pedirSesion } from "./sesion/api.js";
import { BarraSuperior, MensajeCarga } from "./pantallas/Comunes.jsx";
import { Entrar } from "./pantallas/Entrar.jsx";
import { Privacidad } from "./pantallas/Privacidad.jsx";
import { Fechas, Panel, SinAcceso } from "./pantallas/Provisionales.jsx";
import { Cuentas } from "./pantallas/Cuentas.jsx";
import { CrearClave } from "./pantallas/CrearClave.jsx";
import { Recuperar } from "./pantallas/Recuperar.jsx";
import { NuevaClave } from "./pantallas/NuevaClave.jsx";
import "./App.css";

// Comprueba que la API responde (Spec 01). Devuelve el mensaje de error o null.
async function comprobarConexion() {
  try {
    const respuesta = await fetch("/api/salud");
    return respuesta.ok ? null : texto("conexion.error");
  } catch {
    return texto("conexion.error");
  }
}

// Sesión guardada por Supabase en el navegador, validada con GET /api/sesion.
async function leerSesionGuardada() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { sesion: null, mensaje: await comprobarConexion() };
  try {
    const r = await pedirSesion(token);
    if (r.status === 200) return { sesion: r.cuerpo, mensaje: null };
    if (r.status === 401 || r.status === 403) {
      await supabase.auth.signOut({ scope: "local" });
      return { sesion: null, mensaje: r.cuerpo?.error ?? null };
    }
  } catch {
    // sin conexión: se muestra el mensaje en la entrada
  }
  return { sesion: null, mensaje: texto("conexion.error") };
}

export default function App() {
  const ruta = useRuta();
  // undefined = cargando; null = sin sesión; objeto = respuesta de /api/sesion.
  const [sesion, setSesion] = useState(undefined);
  const [mensajeEntrada, setMensajeEntrada] = useState(null);

  useEffect(() => {
    let activo = true;
    leerSesionGuardada().then(({ sesion, mensaje }) => {
      if (!activo) return;
      setMensajeEntrada(mensaje);
      setSesion(sesion);
    });
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") setSesion(null);
    });
    return () => {
      activo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const resultado = sesion === undefined ? null : resolverRuta(ruta, sesion);

  useEffect(() => {
    if (resultado?.redirigir)
      navegar(resultado.redirigir, { reemplazar: true });
  }, [resultado?.redirigir]);

  const alEntrar = useCallback((nuevaSesion, destino) => {
    setMensajeEntrada(null);
    setSesion(nuevaSesion);
    navegar(destino);
  }, []);

  const alContinuarAviso = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const r = await guardarAvisoPrivacidad(data?.session?.access_token ?? "");
      if (r.status === 204) {
        setSesion((s) => ({ ...s, avisoPrivacidadPendiente: false }));
        navegar("/fechas");
        return null;
      }
      if (r.status === 401 || r.status === 403) {
        await supabase.auth.signOut({ scope: "local" });
        setMensajeEntrada(r.cuerpo?.error ?? null);
        setSesion(null);
        return null;
      }
    } catch {
      // sin conexión
    }
    return texto("conexion.error");
  }, []);

  if (!resultado || resultado.redirigir) {
    return (
      <>
        <BarraSuperior />
        <main className="contenido">
          <MensajeCarga>{texto("sesion.cargando")}</MensajeCarga>
        </main>
      </>
    );
  }

  switch (resultado.pantalla) {
    case "entrar":
      return <Entrar mensajeInicial={mensajeEntrada} alEntrar={alEntrar} />;
    case "privacidad":
      return <Privacidad alContinuar={alContinuarAviso} />;
    case "fechas":
      return <Fechas />;
    case "panel":
      return <Panel />;
    case "cuentas":
      return <Cuentas />;
    case "crearClave":
      return <CrearClave alGuardar={alEntrar} />;
    case "recuperar":
      return <Recuperar />;
    case "nuevaClave":
      return <NuevaClave alGuardar={alEntrar} />;
    default:
      return <SinAcceso />;
  }
}
