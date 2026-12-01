-- Verificación de 002_perfiles.sql (Spec 03, CA-03.10).
-- Se ejecuta con el MCP de Supabase (execute_sql). Todo corre dentro de una
-- transacción que termina en rollback: no deja usuarios ni perfiles de prueba.
-- Usuarios simulados:
--   a1 = estudiante uno   (00000000-0000-4000-8000-0000000000a1)
--   a2 = estudiante dos   (00000000-0000-4000-8000-0000000000a2)
--   ad = admin            (00000000-0000-4000-8000-0000000000ad)

-- V1 · Estructura y RLS.
-- Esperado: una fila con rls = true, politicas = 1 (select) y sin permisos
-- de escritura para authenticated ni anon (escritura_authenticated = false, escritura_anon = false).
select c.relrowsecurity as rls,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = 'perfiles') as politicas,
       (select string_agg(p.cmd, ',') from pg_policies p
         where p.schemaname = 'public' and p.tablename = 'perfiles') as comandos,
       has_table_privilege('authenticated', 'public.perfiles', 'insert,update,delete') as escritura_authenticated,
       has_table_privilege('anon', 'public.perfiles', 'select,insert,update,delete') as escritura_anon
  from pg_class c
 where c.oid = 'public.perfiles'::regclass;

-- V2 · CA-03.10: lecturas y escrituras como cada usuario.
-- Esperado: una sola fila con
--   ve_a1 = 1  (el estudiante uno solo ve su fila)
--   ve_a2_desde_a1 = 0
--   update_propio = 0  (no puede cambiar su bloqueado_hasta: 0 filas o permiso denegado)
--   bloqueo_intacto = true
--   ve_admin = 2  (el admin ve las dos filas de estudiantes)
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000a1', 'verif.uno@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000a2', 'verif.dos@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000ad', 'verif.admin@usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, bloqueado_hasta)
values ('00000000-0000-4000-8000-0000000000a1', '2026-12-18'),
       ('00000000-0000-4000-8000-0000000000a2', null);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to authenticated;

-- Estudiante uno
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","email":"verif.uno@estud.usfq.edu.ec","role":"authenticated"}';

insert into resultado select 've_a1', count(*)::text from public.perfiles;
insert into resultado select 've_a2_desde_a1', count(*)::text from public.perfiles
 where id = '00000000-0000-4000-8000-0000000000a2';

do $$
declare n int;
begin
  update public.perfiles set bloqueado_hasta = null
   where id = '00000000-0000-4000-8000-0000000000a1';
  get diagnostics n = row_count;
  insert into resultado values ('update_propio', n::text);
exception when insufficient_privilege then
  insert into resultado values ('update_propio', '0');
end $$;

-- Admin
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000ad","email":"verif.admin@usfq.edu.ec","role":"authenticated"}';
insert into resultado select 've_admin', count(*)::text from public.perfiles
 where id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2');

reset role;
insert into resultado select 'bloqueo_intacto', (bloqueado_hasta = '2026-12-18')::text
  from public.perfiles where id = '00000000-0000-4000-8000-0000000000a1';

select max(valor) filter (where clave = 've_a1')           as ve_a1,
       max(valor) filter (where clave = 've_a2_desde_a1')  as ve_a2_desde_a1,
       max(valor) filter (where clave = 'update_propio')   as update_propio,
       max(valor) filter (where clave = 'bloqueo_intacto') as bloqueo_intacto,
       max(valor) filter (where clave = 've_admin')        as ve_admin
  from resultado;

rollback;

-- V3 · Al borrar un usuario de Auth se borra su perfil (on delete cascade).
-- Esperado: perfiles_restantes = 0.
begin;
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000a1', 'verif.uno@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id) values ('00000000-0000-4000-8000-0000000000a1');
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a1';
select count(*) as perfiles_restantes from public.perfiles
 where id = '00000000-0000-4000-8000-0000000000a1';
rollback;
