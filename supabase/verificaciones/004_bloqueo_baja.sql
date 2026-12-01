-- Verificación de 004_bloqueo_baja.sql (Spec 06, CA-06.9).
-- Se ejecuta con el MCP de Supabase (execute_sql). Las inserciones corren dentro
-- de una transacción que termina en rollback: no deja usuarios ni perfiles de prueba.
-- Usuarios simulados:
--   b1 = sin bloqueo           (00000000-0000-4000-8000-0000000000b1)
--   b2 = bloqueado hasta hoy   (00000000-0000-4000-8000-0000000000b2)
--   b3 = bloqueado hasta ayer  (00000000-0000-4000-8000-0000000000b3)
--   b4 = dado de baja          (00000000-0000-4000-8000-0000000000b4)
--   b5 = sin fila en perfiles  (00000000-0000-4000-8000-0000000000b5)
-- «Hoy» y «ayer» son los de Ecuador (S36).

-- V1 · Estructura.
-- Esperado: columna = 'dado_de_baja_en:timestamp with time zone:YES';
--   funcion = 'stable|definer|search_path=""|boolean|0 args';
--   anon_ejecuta = false; authenticated_ejecuta = true;
--   rls = true; politicas = 'SELECT' (sin cambios); escritura_authenticated = false.
select (select column_name || ':' || data_type || ':' || is_nullable
          from information_schema.columns
         where table_schema = 'public' and table_name = 'perfiles'
           and column_name = 'dado_de_baja_en') as columna,
       (select case p.provolatile when 's' then 'stable' else p.provolatile::text end
               || '|' || case when p.prosecdef then 'definer' else 'invoker' end
               || '|' || array_to_string(p.proconfig, ',')
               || '|' || format_type(p.prorettype, null)
               || '|' || p.pronargs || ' args'
          from pg_proc p
         where p.oid = 'public.cuenta_activa()'::regprocedure) as funcion,
       has_function_privilege('anon', 'public.cuenta_activa()', 'execute') as anon_ejecuta,
       has_function_privilege('authenticated', 'public.cuenta_activa()', 'execute') as authenticated_ejecuta,
       c.relrowsecurity as rls,
       (select string_agg(p.cmd, ',') from pg_policies p
         where p.schemaname = 'public' and p.tablename = 'perfiles') as politicas,
       has_table_privilege('authenticated', 'public.perfiles', 'insert,update,delete') as escritura_authenticated
  from pg_class c
 where c.oid = 'public.perfiles'::regclass;

-- V2 · CA-06.9: cuenta_activa() para cada estudiante simulado.
-- Esperado: una fila por clave con
--   b1_sin_bloqueo  = true
--   b2_hasta_hoy    = false
--   b3_hasta_ayer   = true
--   b4_de_baja      = false
--   b5_sin_fila     = true
--   b1_no_ve_otros  = true   (b1 sigue activo aunque b2 y b4 no lo estén: solo mira su fila)
--   anonimo         = insufficient_privilege
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000b1', 'verif.b1@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000b2', 'verif.b2@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000b3', 'verif.b3@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000b4', 'verif.b4@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000b5', 'verif.b5@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre, bloqueado_hasta, dado_de_baja_en)
values ('00000000-0000-4000-8000-0000000000b1', 'verif.b1@estud.usfq.edu.ec', 'Verif B1', 5, null, null),
       ('00000000-0000-4000-8000-0000000000b2', 'verif.b2@estud.usfq.edu.ec', 'Verif B2', 5,
        (now() at time zone 'America/Guayaquil')::date, null),
       ('00000000-0000-4000-8000-0000000000b3', 'verif.b3@estud.usfq.edu.ec', 'Verif B3', 5,
        (now() at time zone 'America/Guayaquil')::date - 1, null),
       ('00000000-0000-4000-8000-0000000000b4', 'verif.b4@estud.usfq.edu.ec', 'Verif B4', 5, null, now());

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to authenticated, anon;

set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b1","email":"verif.b1@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b1_sin_bloqueo', public.cuenta_activa()::text;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b2","email":"verif.b2@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b2_hasta_hoy', public.cuenta_activa()::text;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b3","email":"verif.b3@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b3_hasta_ayer', public.cuenta_activa()::text;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b4","email":"verif.b4@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b4_de_baja', public.cuenta_activa()::text;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b5","email":"verif.b5@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b5_sin_fila', public.cuenta_activa()::text;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000b1","email":"verif.b1@estud.usfq.edu.ec","role":"authenticated"}';
insert into resultado select 'b1_no_ve_otros', public.cuenta_activa()::text;

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
begin
  perform public.cuenta_activa();
  insert into resultado values ('anonimo', 'ejecuta');
exception when insufficient_privilege then
  insert into resultado values ('anonimo', 'insufficient_privilege');
end $$;

reset role;
select clave, valor from resultado order by clave;

rollback;
