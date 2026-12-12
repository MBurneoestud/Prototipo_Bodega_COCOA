-- =====================================================================
--  016 · Carrera y nivel del estudiante (Spec 28; HU-1.6; RN-47; S54, S56;
--  DD-25)
--  Se corre después de 015_correos_pendientes.sql. Se puede volver a
--  ejecutar sin error. No toca el catálogo.
--
--  Agrega:
--    · perfiles_academicos   la carrera y, solo para Cine, el nivel (1 a 3)
--
--  Va aparte de `perfiles` porque su política «lectura propia o admin» deja
--  que cada estudiante lea su fila, y la carrera no se le muestra (CA-1.6.4).
--  Las cuentas que ya existen quedan sin fila: «Sin carrera» (CA-1.6.5).
-- =====================================================================

begin;

create table if not exists public.perfiles_academicos (
  perfil_id      uuid primary key references public.perfiles(id) on delete cascade,
  -- Códigos, no nombres: el cliente los muestra en español y en inglés (S56).
  carrera        text not null
                 check (carrera in ('cine', 'periodismo', 'comunicacion', 'otra')),
  nivel          smallint check (nivel between 1 and 3),
  actualizado_en timestamptz not null default now(),
  -- Cine exige un nivel y las demás carreras no lo aceptan (RN-47, CA-1.6.3).
  constraint perfiles_academicos_nivel_solo_cine
    check ((carrera = 'cine') = (nivel is not null))
);

-- Lectura solo del admin (S54); nadie escribe con authenticated. La API usa la
-- clave secreta.
alter table public.perfiles_academicos enable row level security;

drop policy if exists "admin lee" on public.perfiles_academicos;
create policy "admin lee" on public.perfiles_academicos for select
  to authenticated using ((select public.es_admin()));

revoke all on public.perfiles_academicos from anon, authenticated;
grant select on public.perfiles_academicos to authenticated;
-- service_role no recibe permisos automáticos en este proyecto (ver 006 y 007).
grant select, insert, update, delete on public.perfiles_academicos to service_role;

commit;
