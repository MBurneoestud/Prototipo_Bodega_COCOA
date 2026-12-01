import { useEffect, useState } from "react";
import { texto } from "../textos/index.js";
import { pedirCuentas } from "../sesion/api.js";
import { tokenActual } from "../sesion/token.js";

// Datos de una cuenta de estudiante para «Bloquear» y «Confirmar la baja»
// (Spec 06). La API no tiene GET de una sola cuenta: se busca en la lista.
// Devuelve { cuenta, error }: los dos nulos mientras carga.
export function useCuenta(id) {
  const [estado, setEstado] = useState({ cuenta: null, error: null });

  useEffect(() => {
    let activo = true;
    (async () => {
      let error = texto("conexion.error");
      try {
        const r = await pedirCuentas(await tokenActual());
        if (!activo) return;
        if (r.status === 200 && Array.isArray(r.cuerpo)) {
          const cuenta = r.cuerpo.find((c) => c.id === id);
          if (cuenta) {
            setEstado({ cuenta, error: null });
            return;
          }
          error = texto("cuentas.noEncontrada");
        } else if (r.cuerpo?.error) {
          error = r.cuerpo.error;
        }
      } catch {
        // sin conexión
      }
      if (activo) setEstado({ cuenta: null, error });
    })();
    return () => {
      activo = false;
    };
  }, [id]);

  return estado;
}
