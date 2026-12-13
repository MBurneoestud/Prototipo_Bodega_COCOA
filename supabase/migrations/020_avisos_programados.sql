-- =====================================================================
--  020 · Recordatorio antes de la reserva y aviso de retraso (Spec 38;
--  HU-5.4; RN-37, RN-38; S30, S36, S40, S65; DD-24)
--  Se corre después de 019_incidencias.sql. Se puede volver a ejecutar sin
--  error. No toca el catálogo.
--
--  Agrega:
--    · pg_cron y pg_net
--    · reservas.recordatorio_en, reservas.aviso_retraso_en  cuándo se envió cada aviso
--    · tomar_avisos               las reservas a las que toca avisar, ya marcadas
--    · correos_pendientes         tipos 'recordatorio' y 'retraso', y vence_en
--    · tarea 'avisos-programados' cada 5 min llama a POST /api/tareas/avisos
--
--  La URL de la API y la clave de la tarea NO van aquí: se guardan una vez en
--  Vault como 'url_tareas' y 'clave_tareas' (README.md, «Despliegue»). Sin
--  ellas, la tarea corre y falla sin hacer nada (cron.job_run_details).
-- =====================================================================

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

begin;

-- ------------------------------------------------------------ reservas
-- Nulos hasta que sale cada aviso: así no se repiten (CA-5.4.2, S65).
alter table public.reservas
  add column if not exists recordatorio_en  timestamptz,
  add column if not exists aviso_retraso_en timestamptz;

-- ------------------------------------------------------------ tomar_avisos
-- Marca y devuelve las reservas a las que toca avisar en p_ahora. Una sentencia
-- por tipo, con `skip locked`: dos llamadas a la vez no toman la misma reserva.
--   · recordatorio (RN-37, S40): aprobadas que empiezan en 10 min o menos y que
--     no se aprobaron cuando ya faltaban menos de 10 min (CA-5.4.3);
--   · retraso (RN-38): retiradas que vencieron hace 30 min o más.
-- Las reservas de profesor (sin estudiante, migración 017) no tienen a quién
-- avisar: no se toman.
create or replace function public.tomar_avisos(p_ahora timestamptz)
returns table (reserva_id bigint, tipo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return query
  with elegidas as (
    select r.id
      from public.reservas r
     where r.estado = 'aprobada'
       and r.estudiante_id is not null
       and r.recordatorio_en is null
       and r.inicio > p_ahora
       and r.inicio <= p_ahora + interval '10 minutes'
       and not exists (
         select 1
           from public.reserva_eventos e
          where e.reserva_id = r.id
            and e.estado_nuevo = 'aprobada'
            -- Una modificación de una ya aprobada (014) no es aprobarla tarde.
            and e.estado_anterior is distinct from 'aprobada'
            and e.hecho_en > r.inicio - interval '10 minutes'
       )
       for update of r skip locked
  )
  update public.reservas r
     set recordatorio_en = p_ahora
    from elegidas el
   where r.id = el.id
  returning r.id, 'recordatorio'::text;

  return query
  with elegidas as (
    select r.id
      from public.reservas r
     where r.estado = 'retirada'
       and r.estudiante_id is not null
       and r.aviso_retraso_en is null
       and r.fin <= p_ahora - interval '30 minutes'
       for update of r skip locked
  )
  update public.reservas r
     set aviso_retraso_en = p_ahora
    from elegidas el
   where r.id = el.id
  returning r.id, 'retraso'::text;
end;
$$;

-- Solo la llama la API con la clave secreta.
revoke execute on function public.tomar_avisos(timestamptz)
  from public, anon, authenticated;
grant execute on function public.tomar_avisos(timestamptz) to service_role;

-- ------------------------------------------------------------ correos_pendientes
-- Los dos avisos también van a la cola si fallan (CA-5.4.6). Un recordatorio
-- vence al inicio de su reserva: después ya no sirve y la API lo borra.
alter table public.correos_pendientes
  drop constraint if exists correos_pendientes_tipo_check;
alter table public.correos_pendientes
  add constraint correos_pendientes_tipo_check
  check (tipo in ('nueva solicitud', 'aprobación', 'rechazo',
                  'recordatorio', 'retraso'));

alter table public.correos_pendientes
  add column if not exists vence_en timestamptz;

commit;

-- ------------------------------------------------------------ tarea cada 5 min
-- La API de Render duerme sin tráfico; esta llamada la despierta (S65). El
-- timeout de 60 s le da tiempo a arrancar. La URL y la clave salen de Vault.
select cron.unschedule(jobid)
  from cron.job
 where jobname = 'avisos-programados';

select cron.schedule(
  'avisos-programados',
  '*/5 * * * *',
  $tarea$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets
             where name = 'url_tareas'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-clave-tarea', (select decrypted_secret from vault.decrypted_secrets
                         where name = 'clave_tareas')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $tarea$
);
