-- =====================================================================
--  002 · Perfiles de las cuentas (Spec 03, HU-1.1)
--  Se corre después de 001_extension_catalogo.sql (usa public.es_admin()).
--  Se puede volver a ejecutar sin error. No toca el catálogo.
--
--  Una fila por usuario de Supabase Auth con lo que la API necesita saber
--  en cada petición:
--    · bloqueado_hasta            fecha de fin del bloqueo, inclusive (S4, RN-06)
--    · aviso_privacidad_visto_en  primer ingreso del estudiante (S28)
--  HU-1.2 y HU-1.4 le agregan sus columnas (nombre, semestre, baja).
--
--  Solo la API escribe, con la clave secreta: no hay políticas de escritura
--  y authenticated/anon no tienen permisos de insert, update ni delete.
-- =====================================================================

create table if not exists public.perfiles (
  id                        uuid primary key references auth.users(id) on delete cascade,
  bloqueado_hasta           date,
  aviso_privacidad_visto_en timestamptz,
  creado_en                 timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- Cada usuario lee su fila; el admin lee todas (S54).
drop policy if exists "lectura propia o admin" on public.perfiles;
create policy "lectura propia o admin" on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

revoke all on public.perfiles from anon, authenticated;
grant select on public.perfiles to authenticated;
