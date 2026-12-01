-- Verificación de 003_cuentas.sql (Spec 04, CA-04.11).
-- Se ejecuta con el MCP de Supabase (execute_sql). Las inserciones corren dentro
-- de una transacción que termina en rollback: no deja usuarios ni perfiles de prueba.
-- Usuarios simulados:
--   a1 = estudiante uno   (00000000-0000-4000-8000-0000000000a1)
--   a2 = estudiante dos   (00000000-0000-4000-8000-0000000000a2)

-- V1 · Estructura.
-- Esperado: 4 columnas nuevas, todas nullable; los dos checks y el índice único;
-- RLS sigue activo con 1 sola política (select) y authenticated sin permisos de escritura.
select (select string_agg(column_name || ':' || data_type || ':' || is_nullable, ', ' order by column_name)
          from information_schema.columns
         where table_schema = 'public' and table_name = 'perfiles'
           and column_name in ('correo', 'nombre', 'semestre', 'semestre_actualizado_en')) as columnas,
       (select string_agg(conname, ', ' order by conname)
          from pg_constraint
         where conrelid = 'public.perfiles'::regclass and contype = 'c') as checks,
       (select indexdef from pg_indexes
         where schemaname = 'public' and indexname = 'perfiles_correo_unico') as indice,
       c.relrowsecurity as rls,
       (select string_agg(p.cmd, ',') from pg_policies p
         where p.schemaname = 'public' and p.tablename = 'perfiles') as politicas,
       has_table_privilege('authenticated', 'public.perfiles', 'insert,update,delete') as escritura_authenticated
  from pg_class c
 where c.oid = 'public.perfiles'::regclass;

-- V2 · CA-04.11: la base de datos rechaza correo repetido, correo sin normalizar y semestre 0;
-- un estudiante sigue leyendo solo su fila y no puede insertar perfiles.
-- Esperado: una fila por clave con
--   repetido       = unique_violation
--   mayusculas     = check_violation
--   espacios       = check_violation
--   semestre_cero  = check_violation
--   semestre_neg   = check_violation
--   fila_sin_datos = ok   (una fila de la Spec 03, sin correo ni semestre, sigue siendo válida)
--   ve_a1          = 1    (el estudiante uno solo ve su fila)
--   insert_a1      = insufficient_privilege
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000a1', 'verif.uno@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000a2', 'verif.dos@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre, semestre_actualizado_en)
values ('00000000-0000-4000-8000-0000000000a1', 'verif.uno@estud.usfq.edu.ec', 'Verif Uno', 5, now());

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to authenticated;

do $$
begin
  begin
    insert into public.perfiles (id, correo, nombre, semestre)
    values ('00000000-0000-4000-8000-0000000000a2', 'verif.uno@estud.usfq.edu.ec', 'Otra', 3);
    insert into resultado values ('repetido', 'aceptado');
  exception when unique_violation then insert into resultado values ('repetido', 'unique_violation');
            when check_violation  then insert into resultado values ('repetido', 'check_violation');
  end;
  begin
    insert into public.perfiles (id, correo, nombre, semestre)
    values ('00000000-0000-4000-8000-0000000000a2', 'Verif.Dos@estud.usfq.edu.ec', 'Verif Dos', 3);
    insert into resultado values ('mayusculas', 'aceptado');
  exception when check_violation then insert into resultado values ('mayusculas', 'check_violation');
  end;
  begin
    insert into public.perfiles (id, correo, nombre, semestre)
    values ('00000000-0000-4000-8000-0000000000a2', ' verif.dos@estud.usfq.edu.ec', 'Verif Dos', 3);
    insert into resultado values ('espacios', 'aceptado');
  exception when check_violation then insert into resultado values ('espacios', 'check_violation');
  end;
  begin
    insert into public.perfiles (id, correo, nombre, semestre)
    values ('00000000-0000-4000-8000-0000000000a2', 'verif.dos@estud.usfq.edu.ec', 'Verif Dos', 0);
    insert into resultado values ('semestre_cero', 'aceptado');
  exception when check_violation then insert into resultado values ('semestre_cero', 'check_violation');
  end;
  begin
    insert into public.perfiles (id, correo, nombre, semestre)
    values ('00000000-0000-4000-8000-0000000000a2', 'verif.dos@estud.usfq.edu.ec', 'Verif Dos', -1);
    insert into resultado values ('semestre_neg', 'aceptado');
  exception when check_violation then insert into resultado values ('semestre_neg', 'check_violation');
  end;
  begin
    insert into public.perfiles (id, aviso_privacidad_visto_en)
    values ('00000000-0000-4000-8000-0000000000a2', now());
    insert into resultado values ('fila_sin_datos', 'ok');
  exception when others then insert into resultado values ('fila_sin_datos', sqlstate);
  end;
end $$;

-- Estudiante uno
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","email":"verif.uno@estud.usfq.edu.ec","role":"authenticated"}';

insert into resultado select 've_a1', count(*)::text from public.perfiles;

do $$
begin
  insert into public.perfiles (id, correo, nombre, semestre)
  values ('00000000-0000-4000-8000-0000000000a1', 'otro@estud.usfq.edu.ec', 'Otro', 2);
  insert into resultado values ('insert_a1', 'aceptado');
exception when insufficient_privilege then
  insert into resultado values ('insert_a1', 'insufficient_privilege');
          when others then
  insert into resultado values ('insert_a1', sqlstate);
end $$;

reset role;
select clave, valor from resultado order by clave;

rollback;
