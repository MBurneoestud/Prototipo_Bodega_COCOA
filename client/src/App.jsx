import { useCallback, useEffect, useState } from "react";
import { texto } from "./textos/index.js";
import { navegar, parametro, useRuta } from "./navegacion.js";
import { resolverRuta } from "./rutas.js";
import { supabase } from "./supabase.js";
import {
  alPerderSesion,
  guardarAvisoPrivacidad,
  pedirSesion,
} from "./sesion/api.js";
import { salir } from "./sesion/salir.js";
import { marcarVencido, olvidarMemoria } from "./reserva/memoria.js";
import { vencerSiHaceFalta } from "./reserva/almacen.js";
import {
  BarraSuperior,
  ContextoSalir,
  MensajeCarga,
} from "./pantallas/Comunes.jsx";
import { Entrar } from "./pantallas/Entrar.jsx";
import { Privacidad } from "./pantallas/Privacidad.jsx";
import { SinAcceso } from "./pantallas/Provisionales.jsx";
import { Solicitudes } from "./pantallas/Solicitudes.jsx";
import { EditarReserva } from "./pantallas/EditarReserva.jsx";
import { AgregarItem } from "./pantallas/AgregarItem.jsx";
import { Fechas } from "./pantallas/Fechas.jsx";
import { Catalogo } from "./pantallas/Catalogo.jsx";
import { Revisar } from "./pantallas/Revisar.jsx";
import { ParaQuien } from "./pantallas/ParaQuien.jsx";
import { Enviada } from "./pantallas/Enviada.jsx";
import { MisReservas } from "./pantallas/MisReservas.jsx";
import { Politicas } from "./pantallas/Politicas.jsx";
import { Cuentas } from "./pantallas/Cuentas.jsx";
import { Perfil } from "./pantallas/Perfil.jsx";
import { RegistrarIncidencia } from "./pantallas/admin/RegistrarIncidencia.jsx";
import { Correos } from "./pantallas/admin/Correos.jsx";
import { CrearClave } from "./pantallas/CrearClave.jsx";
import { Recuperar } from "./pantallas/Recuperar.jsx";
import { NuevaClave } from "./pantallas/NuevaClave.jsx";
import { Bloquear } from "./pantallas/Bloquear.jsx";
import { ConfirmarBaja } from "./pantallas/ConfirmarBaja.jsx";
import { CatalogoAdmin } from "./pantallas/admin/CatalogoAdmin.jsx";
import { ImportarCatalogo } from "./pantallas/admin/ImportarCatalogo.jsx";
import { ReporteUso } from "./pantallas/admin/ReporteUso.jsx";
import { FormularioProducto } from "./pantallas/admin/FormularioProducto.jsx";
import { Producto } from "./pantallas/admin/Producto.jsx";
import { Unidad } from "./pantallas/admin/Unidad.jsx";
import { BajaUnidad } from "./pantallas/admin/BajaUnidad.jsx";
import { FormularioKit } from "./pantallas/admin/FormularioKit.jsx";
import { Kit } from "./pantallas/admin/Kit.jsx";
import { FormularioEspacio } from "./pantallas/admin/FormularioEspacio.jsx";
import { Espacio } from "./pantallas/admin/Espacio.jsx";
import { Horario } from "./pantallas/admin/Horario.jsx";
import { HorarioEspecial } from "./pantallas/admin/HorarioEspecial.jsx";
import "./App.css";

const RUTAS_RESERVA = new Set(["/fechas", "/catalogo", "/revisar"]);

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
  // Mensaje de éxito con el que se vuelve a «Cuentas» (Spec 06).
  const [avisoCuentas, setAvisoCuentas] = useState(null);
  // Mensaje de éxito con el que se vuelve a «Solicitudes» (Spec 20) y, al
  // crear una reserva (Spec 29), el id que se resalta: { mensaje, resaltar }.
  const [avisoSolicitudes, setAvisoSolicitudes] = useState(null);
  // Mensajes con los que se llega a un producto (Spec 21), a un kit o a la
  // pestaña Kits (Spec 22), o a un espacio o a la pestaña Espacios (Spec 23):
  // { exito, error, quitados, resaltar }.
  const [avisoProducto, setAvisoProducto] = useState(null);
  // Mensaje con el que se vuelve al perfil al registrar una incidencia
  // (Spec 35): { mensaje, resaltar }.
  const [avisoPerfil, setAvisoPerfil] = useState(null);
  // Sube cada vez que vence el carrito, para volver a montar la pantalla.
  const [vencimientos, setVencimientos] = useState(0);

  // Spec 26 (CA-3.3.6, DD-23): el carrito se revisa al abrir la app y al volver
  // a ella. Si vence en una pantalla de la reserva, se va al catálogo.
  useEffect(() => {
    const revisar = () => {
      if (document.visibilityState === "hidden") return;
      if (!vencerSiHaceFalta(Date.now())) return;
      marcarVencido();
      setVencimientos((n) => n + 1);
      if (RUTAS_RESERVA.has(window.location.pathname)) {
        navegar("/catalogo", { reemplazar: true });
      }
    };
    revisar();
    document.addEventListener("visibilitychange", revisar);
    return () => document.removeEventListener("visibilitychange", revisar);
  }, []);

  // Si una llamada a la API corta la sesión (401, cuenta bloqueada o dada de
  // baja), se cierra la de Supabase y se vuelve a /entrar con el mensaje de la
  // API (Spec 06, CA-1.4.5). Sin sesión, resolverRuta redirige a /entrar.
  useEffect(
    () =>
      alPerderSesion(async (mensaje) => {
        // El mensaje va antes que signOut: signOut dispara SIGNED_OUT, que monta
        // «Entrar», y «Entrar» lee el mensaje solo al montarse.
        setMensajeEntrada(mensaje);
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {
          // Aunque falle la red, la sesión local se descarta.
        }
        setSesion(null);
      }),
    [],
  );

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
      navegar(resultado.redirigir, { reemplazar: true, forzar: true });
  }, [resultado?.redirigir]);

  const alEntrar = useCallback((nuevaSesion, destino) => {
    setMensajeEntrada(null);
    setSesion(nuevaSesion);
    navegar(destino);
  }, []);

  // «Salir» (Spec 18): borra lo guardado y la sesión de este navegador, y va a
  // /entrar reemplazando la entrada del historial, para que «atrás» no vuelva
  // a una pantalla con sesión. Sin confirmación ni mensaje de éxito (DD-15).
  const alSalir = useCallback(async () => {
    const { destino } = await salir({
      auth: supabase.auth,
      almacen:
        typeof window.localStorage === "undefined"
          ? undefined
          : window.localStorage,
    });
    olvidarMemoria();
    setMensajeEntrada(null);
    setAvisoCuentas(null);
    setAvisoSolicitudes(null);
    setAvisoProducto(null);
    setAvisoPerfil(null);
    setSesion(null);
    navegar(destino, { reemplazar: true, forzar: true });
  }, []);

  const volverACuentas = useCallback((mensaje) => {
    setAvisoCuentas(mensaje);
    navegar("/admin/cuentas", { forzar: true });
  }, []);
  const leerAvisoCuentas = useCallback(() => setAvisoCuentas(null), []);

  const volverASolicitudes = useCallback((mensaje, resaltar = null) => {
    setAvisoSolicitudes({ mensaje, resaltar });
    navegar("/admin/solicitudes", { forzar: true });
  }, []);
  const leerAvisoSolicitudes = useCallback(() => setAvisoSolicitudes(null), []);

  const irAProducto = useCallback((ruta, aviso) => {
    setAvisoProducto(aviso);
    navegar(ruta, { forzar: true });
  }, []);
  const leerAvisoProducto = useCallback(() => setAvisoProducto(null), []);

  const volverAPerfil = useCallback((id, aviso) => {
    setAvisoPerfil(aviso);
    navegar(`/admin/cuentas/${encodeURIComponent(id)}`, { forzar: true });
  }, []);
  const leerAvisoPerfil = useCallback(() => setAvisoPerfil(null), []);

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

  return (
    <ContextoSalir.Provider value={alSalir}>
      {elegirPantalla()}
    </ContextoSalir.Provider>
  );

  function elegirPantalla() {
    switch (resultado.pantalla) {
      case "entrar":
        return <Entrar mensajeInicial={mensajeEntrada} alEntrar={alEntrar} />;
      case "privacidad":
        return <Privacidad alContinuar={alContinuarAviso} />;
      case "fechas":
        return <Fechas key={vencimientos} />;
      case "catalogo":
        return <Catalogo key={vencimientos} />;
      case "revisar":
        return <Revisar key={vencimientos} />;
      // Spec 29: el mismo flujo, en modo admin.
      case "nuevaReserva":
        return <ParaQuien />;
      case "nuevaFechas":
        return <Fechas key="admin" admin />;
      case "nuevaCatalogo":
        return <Catalogo key="admin" admin />;
      case "nuevaRevisar":
        return <Revisar key="admin" admin alCrear={volverASolicitudes} />;
      case "enviada":
        return <Enviada />;
      case "misReservas":
        return <MisReservas />;
      case "politicas":
        return <Politicas />;
      case "solicitudes":
        return (
          <Solicitudes
            aviso={avisoSolicitudes}
            alLeerAviso={leerAvisoSolicitudes}
          />
        );
      case "editarReserva":
        return (
          <EditarReserva
            key={resultado.id}
            id={resultado.id}
            alGuardar={volverASolicitudes}
          />
        );
      case "agregarItem":
        return <AgregarItem key={resultado.id} id={resultado.id} />;
      case "cuentas":
        return <Cuentas aviso={avisoCuentas} alLeerAviso={leerAvisoCuentas} />;
      case "perfil":
        return (
          <Perfil
            key={resultado.id}
            id={resultado.id}
            aviso={avisoPerfil}
            alLeerAviso={leerAvisoPerfil}
          />
        );
      case "incidencia":
        return (
          <RegistrarIncidencia
            key={resultado.id}
            id={resultado.id}
            alTerminar={volverAPerfil}
          />
        );
      case "correos":
        return <Correos />;
      case "bloquear":
        return (
          <Bloquear
            key={resultado.id}
            id={resultado.id}
            alTerminar={volverACuentas}
          />
        );
      case "baja":
        return (
          <ConfirmarBaja
            key={resultado.id}
            id={resultado.id}
            alTerminar={volverACuentas}
          />
        );
      case "catalogoAdmin":
        return (
          <CatalogoAdmin
            pestana={parametro("pestana")}
            aviso={avisoProducto}
            alLeerAviso={leerAvisoProducto}
          />
        );
      case "importarCatalogo":
        return (
          <ImportarCatalogo
            alTerminar={(exito) =>
              irAProducto("/admin/catalogo", { exito, arriba: true })
            }
          />
        );
      case "reporteUso":
        return <ReporteUso />;
      case "nuevoKit":
        return <FormularioKit key="nuevo-kit" alTerminar={irAProducto} />;
      case "editarKit":
        return (
          <FormularioKit
            key={`editar-kit-${resultado.id}`}
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
      case "kit":
        return (
          <Kit
            key={resultado.id}
            id={resultado.id}
            aviso={avisoProducto}
            alLeerAviso={leerAvisoProducto}
          />
        );
      case "nuevoEspacio":
        return (
          <FormularioEspacio key="nuevo-espacio" alTerminar={irAProducto} />
        );
      case "editarEspacio":
        return (
          <FormularioEspacio
            key={`editar-espacio-${resultado.id}`}
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
      case "espacio":
        return (
          <Espacio
            key={resultado.id}
            id={resultado.id}
            aviso={avisoProducto}
            alLeerAviso={leerAvisoProducto}
          />
        );
      case "horario":
        return <Horario />;
      case "horarioProducto":
      case "horarioEspacio":
        return (
          <HorarioEspecial
            key={`${resultado.pantalla}-${resultado.id}`}
            tipo={
              resultado.pantalla === "horarioProducto"
                ? "productos"
                : "espacios"
            }
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
      case "nuevoProducto":
        return <FormularioProducto key="nuevo" alTerminar={irAProducto} />;
      case "editarProducto":
        return (
          <FormularioProducto
            key={`editar-${resultado.id}`}
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
      case "producto":
        return (
          <Producto
            key={resultado.id}
            id={resultado.id}
            aviso={avisoProducto}
            alLeerAviso={leerAvisoProducto}
          />
        );
      case "unidad":
        return (
          <Unidad
            key={resultado.id}
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
      case "bajaUnidad":
        return (
          <BajaUnidad
            key={resultado.id}
            id={resultado.id}
            alTerminar={irAProducto}
          />
        );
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
}
