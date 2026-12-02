-- Verificación de 007_permisos_escritura_perfiles.sql (Spec 15).
-- Se ejecuta con el MCP de Supabase (execute_sql), una consulta (V1, V2, V3) por llamada.

-- V1 · CA-15.1 y CA-15.2: permisos de cada rol sobre public.perfiles.
-- Esperado: 3 filas
--   anon           | select=f insert=f update=f delete=f truncate=f references=f trigger=f
--   authenticated  | select=t insert=f update=f delete=f truncate=f references=f trigger=f
--   service_role   | select=t insert=t update=t delete=f
--     (truncate, references y trigger como estaban antes de la migración: t)
select r as rol,
       has_table_privilege(r, 'public.perfiles', 'select')     as "select",
       has_table_privilege(r, 'public.perfiles', 'insert')     as "insert",
       has_table_privilege(r, 'public.perfiles', 'update')     as "update",
       has_table_privilege(r, 'public.perfiles', 'delete')     as "delete",
       has_table_privilege(r, 'public.perfiles', 'truncate')   as "truncate",
       has_table_privilege(r, 'public.perfiles', 'references') as "references",
       has_table_privilege(r, 'public.perfiles', 'trigger')    as "trigger"
  from unnest(array['anon', 'authenticated', 'service_role']) as r
 order by r;

-- V2 · CA-15.2: políticas de public.perfiles.
-- Esperado: la misma fila antes y después de la migración:
--   rls_activado = true | "lectura propia o admin" | SELECT | {authenticated}
--   | ((id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin)) | null
--   (ninguna política de escritura).
select c.relrowsecurity as rls_activado,
       p.policyname, p.cmd, p.roles::text, p.qual, p.with_check
  from pg_class c
  left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
 where c.oid = 'public.perfiles'::regclass
 order by p.policyname;

-- V3 · CA-15.3: las dos escrituras de POST /api/sesion/aviso-privacidad como
--   service_role, sobre un estudiante de prueba con el aviso en null.
--   Transacción con rollback: no deja datos.
-- Esperado: una fila por clave con
--   insert_sin_conflicto = 1     (perfil nuevo creado por el upsert)
--   insert_con_conflicto = 0     (el perfil ya existía: on conflict do nothing)
--   update_aviso         = 1     (aviso guardado en el perfil que lo tenía en null)
--   aviso_guardado       = true
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000e1', 'verif.aviso1@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000e2', 'verif.aviso2@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre, aviso_privacidad_visto_en)
values ('00000000-0000-4000-8000-0000000000e2', 'verif.aviso2@estud.usfq.edu.ec', 'Verif Aviso', 3, null);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role;

set local role service_role;

-- Estudiante sin perfil: el upsert lo crea.
with fila as (
  insert into public.perfiles (id, aviso_privacidad_visto_en)
  values ('00000000-0000-4000-8000-0000000000e1', now())
  on conflict (id) do nothing
  returning 1)
insert into resultado select 'insert_sin_conflicto', count(*)::text from fila;

-- Estudiante con perfil y aviso en null: el upsert no hace nada y el update guarda el aviso.
with fila as (
  insert into public.perfiles (id, aviso_privacidad_visto_en)
  values ('00000000-0000-4000-8000-0000000000e2', now())
  on conflict (id) do nothing
  returning 1)
insert into resultado select 'insert_con_conflicto', count(*)::text from fila;

with fila as (
  update public.perfiles set aviso_privacidad_visto_en = now()
   where id = '00000000-0000-4000-8000-0000000000e2'
     and aviso_privacidad_visto_en is null
  returning 1)
insert into resultado select 'update_aviso', count(*)::text from fila;

insert into resultado
select 'aviso_guardado', (aviso_privacidad_visto_en is not null)::text
  from public.perfiles where id = '00000000-0000-4000-8000-0000000000e2';

reset role;
select clave, valor from resultado order by clave;

rollback;
