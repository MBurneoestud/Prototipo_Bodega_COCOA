-- Verificación de 006_permisos_api.sql (Spec 09, recorrido real del criterio de éxito 3).
-- Se ejecuta con el MCP de Supabase (execute_sql), una consulta (V1, V2) por llamada.

-- V1 · service_role lee lo que usa la API, y nada más cambió para anon.
-- Esperado: 12 filas con lee = true;
--   anon_lee_reservas = false; authenticated_escribe_reservas = false.
select t as objeto,
       has_table_privilege('service_role', t, 'select') as lee,
       has_table_privilege('anon', 'public.reservas', 'select') as anon_lee_reservas,
       has_table_privilege('authenticated', 'public.reservas', 'insert,update,delete')
         as authenticated_escribe_reservas
  from unnest(array[
    'public.perfiles', 'public.feriados', 'public.configuracion_bodega',
    'public.v_catalogo_estudiante', 'public.v_unidades_estudiante', 'public.v_kits',
    'public.kits', 'public.kit_items', 'public.products', 'public.spaces',
    'public.reservas', 'public.reserva_items'
  ]) as t;

-- V2 · Recorrido de POST /api/reservas como service_role, en una transacción con rollback:
--   las mismas lecturas que hace la ruta y una solicitud con una unidad, un kit
--   y un espacio creada con crear_reserva.
-- Esperado: una fila por clave con
--   lee_perfil        = 1
--   lee_catalogo      = true   (productos, unidades, kits y espacios > 0)
--   lee_calendario    = 2|2026-12-18
--   reserva_estado    = pendiente
--   reserva_items     = espacio,kit,unidad
--   lee_por_clave     = true   (la ruta encuentra la reserva por su clave)
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000d1', 'verif.recorrido@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre)
values ('00000000-0000-4000-8000-0000000000d1', 'verif.recorrido@estud.usfq.edu.ec', 'Verif Recorrido', 4);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role;

set local role service_role;

insert into resultado
select 'lee_perfil', count(*)::text from public.perfiles
 where id = '00000000-0000-4000-8000-0000000000d1';

insert into resultado
select 'lee_catalogo',
       ((select count(*) from public.v_catalogo_estudiante) > 0
        and (select count(*) from public.v_unidades_estudiante) > 0
        and (select count(*) from public.v_kits) > 0
        and (select count(*) from public.spaces) > 0)::text;

insert into resultado
select 'lee_calendario',
       (select count(*) from public.feriados) || '|' ||
       (select fin_semestre from public.configuracion_bodega where id = 1);

insert into resultado
select 'reserva_id', public.crear_reserva(
         '00000000-0000-4000-8000-0000000000d1',
         '2026-12-03 09:00-05', '2026-12-04 17:00-05', 'Para el corto de Cine II',
         jsonb_build_array(
           jsonb_build_object('tipo', 'unidad', 'id',
             (select id from public.v_unidades_estudiante where status = 'disponible' order by id limit 1)),
           jsonb_build_object('tipo', 'kit', 'id', (select id from public.v_kits order by id limit 1)),
           jsonb_build_object('tipo', 'espacio', 'id',
             (select id from public.spaces where not solo_profesores_admin and status = 'disponible' order by id limit 1))),
         'dddddddd-0000-4000-8000-000000000001')::text;

insert into resultado
select 'reserva_estado', estado from public.reservas
 where id = (select valor::bigint from resultado where clave = 'reserva_id');

insert into resultado
select 'reserva_items', string_agg(tipo, ',' order by tipo) from public.reserva_items
 where reserva_id = (select valor::bigint from resultado where clave = 'reserva_id');

insert into resultado
select 'lee_por_clave', (count(*) = 1)::text from public.reservas
 where estudiante_id = '00000000-0000-4000-8000-0000000000d1'
   and clave_envio = 'dddddddd-0000-4000-8000-000000000001';

reset role;
select clave, valor from resultado where clave <> 'reserva_id' order by clave;

rollback;
