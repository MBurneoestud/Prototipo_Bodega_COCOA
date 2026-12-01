-- =====================================================================
--  004 · Bloqueo y baja de cuentas (Spec 06, HU-1.4)
--  Se corre después de 003_cuentas.sql. Se puede volver a ejecutar sin error.
--
--  · perfiles.dado_de_baja_en: fecha de la baja (nulo = cuenta activa). La baja
--    solo marca la fecha: no borra el perfil ni el usuario de auth.users, para
--    conservar sus reservas (CA-1.4.4).
--  · cuenta_activa(): false si el usuario actual está dado de baja o bloqueado
--    hoy en Ecuador (RN-06, S36). La usan las políticas de escritura de las
--    reservas (HU-3.4), para que el bloqueo valga también llamando a Supabase
--    directo (CA-1.4.1).
--
--  No cambia las políticas de perfiles: cada usuario lee su fila, el admin lee
--  todas y solo la API escribe, con la clave secreta.
-- =====================================================================

alter table public.perfiles
  add column if not exists dado_de_baja_en timestamptz;

-- security definer: la política que la use no depende de los permisos sobre
-- perfiles de quien la llama. Solo lee la fila de auth.uid() y devuelve un
-- booleano, así que no deja ver datos de otros perfiles.
-- El bloqueo incluye su fecha de fin: desde el día siguiente se vuelve a entrar.
create or replace function public.cuenta_activa()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
      from public.perfiles p
     where p.id = (select auth.uid())
       and (
         p.dado_de_baja_en is not null
         or p.bloqueado_hasta >= (now() at time zone 'America/Guayaquil')::date
       )
  )
$$;

-- Solo los usuarios con sesión la necesitan (las políticas de las reservas).
revoke execute on function public.cuenta_activa() from public, anon;
grant execute on function public.cuenta_activa() to authenticated;
