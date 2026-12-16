-- =====================================================================
--  023 · Resumen diario al admin (Spec 39; HU-5.5; RN-39; S30, S36, S40,
--  S66; DD-24)
--  Se corre después de 022_cancelar_reservas_catalogo_demo.sql. Se puede
--  volver a ejecutar sin error. No toca el catálogo.
--
--  La spec la llamaba 021, pero 021 y 022 ya los usó el catálogo completo.
--
--  Agrega:
--    · configuracion_bodega.ultimo_resumen  el día del último resumen enviado
--    · tomar_resumen                        marca el día; un solo true por día
--    · correos_pendientes                   tipo 'resumen'
--
--  El resumen sale con la misma tarea de la 020 (POST /api/tareas/avisos).
-- =====================================================================

begin;

-- ------------------------------------------------------------ configuracion_bodega
-- Nulo hasta el primer resumen. Fecha de Ecuador (S36), la que calcula la API.
alter table public.configuracion_bodega
  add column if not exists ultimo_resumen date;

-- ------------------------------------------------------------ tomar_resumen
-- Una sola sentencia: si dos llamadas llegan a la vez, la segunda espera el
-- candado de la fila, ve ultimo_resumen = p_hoy y no la cambia (CA-5.5.1).
create or replace function public.tomar_resumen(p_hoy date)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with marcada as (
    update public.configuracion_bodega
       set ultimo_resumen = p_hoy
     where id = 1
       and ultimo_resumen is distinct from p_hoy
    returning 1
  )
  select exists (select 1 from marcada)
$$;

-- Solo la llama la API con la clave secreta.
revoke execute on function public.tomar_resumen(date)
  from public, anon, authenticated;
grant execute on function public.tomar_resumen(date) to service_role;

-- ------------------------------------------------------------ correos_pendientes
-- El resumen también va a la cola si falla (CA-5.5.6), con destino 'admins'
-- y vence_en a las 17:20 de ese día.
alter table public.correos_pendientes
  drop constraint if exists correos_pendientes_tipo_check;
alter table public.correos_pendientes
  add constraint correos_pendientes_tipo_check
  check (tipo in ('nueva solicitud', 'aprobación', 'rechazo',
                  'recordatorio', 'retraso', 'resumen'));

commit;
