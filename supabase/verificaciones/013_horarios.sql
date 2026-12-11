-- Verificación de 013_horarios.sql (Spec 24, CA-24.10; CA-2.6.1, CA-2.6.5, S54).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja tramos,
-- feriados, usuarios ni perfiles. La función se llama como la API
-- (service_role). Los espacios se buscan por nombre (migración 001, S52).
-- Esperado: una fila por clave con
--   24.10_1_defecto          = {1,2,3,4,5}|08:30|17:00
--   24.10_1_desde_0845       = 23514
--   24.10_1_hasta_0800       = 23514
--   24.10_2_dos_tramos       = ok=true|2
--   24.10_2_vacio            = ok=true|0
--   24.10_3_espacio_baja     = no_existe
--   24.10_3_estaciones       = no_existe
--   24.10_4_insert_tramo     = 42501
--   24.10_4_insert_feriado   = 42501
--   24.10_4_ejecutar         = 42501
--   24.10_5_permisos         = service_role=t authenticated=f anon=f
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000002f4', 'verif.horario@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000002f4', 'verif.horario@estud.usfq.edu.ec', 'Verif Horario', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;
create temp table e on commit drop as
select (select id from public.spaces where name = 'Estudio Podcast') as podcast,
       (select id from public.spaces where name = 'Sala de sonido') as sala,
       (select id from public.products where space_id is not null limit 1) as estaciones;
grant all on resultado, e to service_role, authenticated;

-- Caso 1: valores por defecto y horas que no son franjas válidas.
insert into resultado
select '24.10_1_defecto', concat_ws('|', dias::text, desde, hasta)
  from public.configuracion_bodega where id = 1;

do $$
begin
  begin
    update public.configuracion_bodega set desde = '08:45' where id = 1;
    insert into resultado values ('24.10_1_desde_0845', 'se guardó');
  exception when others then
    insert into resultado values ('24.10_1_desde_0845', sqlstate);
  end;
  begin
    update public.configuracion_bodega set hasta = '08:00' where id = 1;
    insert into resultado values ('24.10_1_hasta_0800', 'se guardó');
  exception when others then
    insert into resultado values ('24.10_1_hasta_0800', sqlstate);
  end;
end $$;

-- Caso 2: dos tramos en el Podcast y luego [] (vuelve al general).
set local role service_role;
create temp table r2 on commit drop as
select public.guardar_horario_especial(null, (select podcast from e),
         '[{"dias":[1,2,3,4,5],"desde":"08:30","hasta":"17:00"},
           {"dias":[6],"desde":"09:00","hasta":"13:00"}]'::jsonb) as r;
reset role;
insert into resultado
select '24.10_2_dos_tramos', 'ok=' || (r->>'ok') || '|' ||
       (select count(*) from public.horarios_especiales where space_id = (select podcast from e))
  from r2;

set local role service_role;
create temp table r2b on commit drop as
select public.guardar_horario_especial(null, (select podcast from e), '[]'::jsonb) as r;
reset role;
insert into resultado
select '24.10_2_vacio', 'ok=' || (r->>'ok') || '|' ||
       (select count(*) from public.horarios_especiales where space_id = (select podcast from e))
  from r2b;

-- Caso 3: un espacio de baja y el producto de las estaciones.
update public.spaces set status = 'baja' where id = (select sala from e);
set local role service_role;
create temp table r3 on commit drop as
select public.guardar_horario_especial(null, (select sala from e), '[]'::jsonb) as baja,
       public.guardar_horario_especial((select estaciones from e), null, '[]'::jsonb) as est;
reset role;
insert into resultado select '24.10_3_espacio_baja', baja->>'motivo' from r3;
insert into resultado select '24.10_3_estaciones', est->>'motivo' from r3;

-- Caso 4: un estudiante no escribe tramos ni feriados ni ejecuta la función (S54).
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000002f4","email":"verif.horario@estud.usfq.edu.ec","role":"authenticated"}';

do $$
begin
  begin
    insert into public.horarios_especiales (space_id, dias, desde, hasta)
    values ((select podcast from e), '{6}', '09:00', '13:00');
    insert into resultado values ('24.10_4_insert_tramo', 'se insertó');
  exception when others then
    insert into resultado values ('24.10_4_insert_tramo', sqlstate);
  end;
  begin
    insert into public.feriados (fecha, nombre) values ('2026-12-29', 'Verif');
    insert into resultado values ('24.10_4_insert_feriado', 'se insertó');
  exception when others then
    insert into resultado values ('24.10_4_insert_feriado', sqlstate);
  end;
  begin
    perform public.guardar_horario_especial(null, (select podcast from e), '[]'::jsonb);
    insert into resultado values ('24.10_4_ejecutar', 'se ejecutó');
  exception when others then
    insert into resultado values ('24.10_4_ejecutar', sqlstate);
  end;
end $$;

reset role;

-- Caso 5: solo la API ejecuta la función.
insert into resultado
select '24.10_5_permisos', string_agg(r || '=' ||
         left(has_function_privilege(r, 'public.guardar_horario_especial(bigint, bigint, jsonb)', 'execute')::text, 1), ' ')
  from unnest(array['service_role', 'authenticated', 'anon']) r;

select clave, valor from resultado order by clave;

rollback;
