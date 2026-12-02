-- Verificación de la Spec 10 (bandeja del admin) contra Supabase: lo que leen y
-- llaman las rutas de /api/admin/reservas y el choque real (criterio de éxito 7).
-- La Spec 10 no tiene migración: usa las funciones de 005_reservas.sql y los
-- permisos de 006_permisos_api.sql. Se ejecuta con el MCP de Supabase
-- (execute_sql), una consulta (V1, V2) por llamada.

-- V1 · service_role (la clave de la API) lee y llama todo lo que usa la ruta.
-- Esperado: 9 filas con permitido = true.
select objeto, permitido
  from (
    select t as objeto, has_table_privilege('service_role', t, 'select') as permitido
      from unnest(array[
        'public.reservas', 'public.reserva_items', 'public.perfiles',
        'public.products', 'public.v_unidades_estudiante', 'public.kits',
        'public.spaces'
      ]) as t
    union all
    select f, has_function_privilege('service_role', f, 'execute')
      from unnest(array[
        'public.conflictos_reserva(bigint)',
        'public.cambiar_estado_reserva(bigint, text, uuid)'
      ]) as f
  ) permisos
 order by objeto;

-- V2 · Choque real como service_role, en una transacción con rollback: Ana y
--   Bruno piden la misma unidad en rangos que se pisan. El admin aprueba la de
--   Ana; la de Bruno ya no se puede aprobar y la bandeja la marca con el choque.
-- Esperado: una fila por clave con
--   bandeja_antes      = 2                       (las dos pendientes, sin choques)
--   choques_antes      = 0
--   aprobar_ana        = {"ok": true, "estado": "aprobada"}
--   aprobar_bruno      = conflicto|<id de la reserva de Ana>|Verif Ana
--   bruno_sigue        = pendiente
--   choque_en_bandeja  = <id de la reserva de Ana>|Verif Ana
--   rechazar_bruno     = {"ok": true, "estado": "rechazada"}
--   rechazar_otra_vez  = transicion
--   evento_admin       = 2                       (aprobación y rechazo con el id del admin, S27)
--   y además id_ana e id_bruno, los ids de las dos reservas de prueba.
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000010a1', 'verif.ana@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000010b1', 'verif.bruno@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000010a1', 'verif.ana@estud.usfq.edu.ec', 'Verif Ana', 5),
  ('00000000-0000-4000-8000-0000000010b1', 'verif.bruno@estud.usfq.edu.ec', 'Verif Bruno', 4);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role;

-- Una unidad disponible que nadie ocupa el jue 10 dic.
create temp table unidad on commit drop as
select u.id from public.v_unidades_estudiante u
 where u.status = 'disponible'
   and not exists (
     select 1 from public.ocupacion('2026-12-10 08:00-05', '2026-12-10 18:00-05') o
      where o.tipo = 'unidad' and o.asset_id = u.id)
 order by u.id limit 1;
grant select on unidad to service_role;

set local role service_role;

insert into resultado
select 'id_ana', public.crear_reserva(
         '00000000-0000-4000-8000-0000000010a1',
         '2026-12-10 09:00-05', '2026-12-10 13:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', (select id from unidad))),
         null)::text;
insert into resultado
select 'id_bruno', public.crear_reserva(
         '00000000-0000-4000-8000-0000000010b1',
         '2026-12-10 13:00-05', '2026-12-10 15:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', (select id from unidad))),
         null)::text;

-- GET /api/admin/reservas?estado=pendiente: las dos, sin choques todavía (RN-17).
insert into resultado
select 'bandeja_antes', count(*)::text from public.reservas
 where estado = 'pendiente'
   and estudiante_id in ('00000000-0000-4000-8000-0000000010a1',
                         '00000000-0000-4000-8000-0000000010b1');
insert into resultado
select 'choques_antes', (
         (select count(*) from public.conflictos_reserva(
            (select valor::bigint from resultado where clave = 'id_ana')))
       + (select count(*) from public.conflictos_reserva(
            (select valor::bigint from resultado where clave = 'id_bruno'))))::text;

-- POST /:id/aprobar de Ana y después el de Bruno (fin de Ana = inicio de Bruno:
-- a menos de 30 min, RN-18).
insert into resultado
select 'aprobar_ana', public.cambiar_estado_reserva(
         (select valor::bigint from resultado where clave = 'id_ana'),
         'aprobada', '00000000-0000-4000-8000-00000000adad')::text;
insert into resultado
select 'aprobar_bruno', r ->> 'motivo' || '|' ||
       (r -> 'conflictos' -> 0 ->> 'reserva_id') || '|' ||
       (r -> 'conflictos' -> 0 ->> 'estudiante_nombre')
  from (select public.cambiar_estado_reserva(
          (select valor::bigint from resultado where clave = 'id_bruno'),
          'aprobada', '00000000-0000-4000-8000-00000000adad') as r) x;
insert into resultado
select 'bruno_sigue', estado from public.reservas
 where id = (select valor::bigint from resultado where clave = 'id_bruno');

-- La bandeja ahora marca el choque de Bruno con la reserva de Ana.
insert into resultado
select 'choque_en_bandeja', string_agg(c.reserva_id || '|' || c.estudiante_nombre, ',')
  from public.conflictos_reserva(
         (select valor::bigint from resultado where clave = 'id_bruno')) c;

-- POST /:id/rechazar de Bruno, y otra vez: ya no está pendiente (409).
insert into resultado
select 'rechazar_bruno', public.cambiar_estado_reserva(
         (select valor::bigint from resultado where clave = 'id_bruno'),
         'rechazada', '00000000-0000-4000-8000-00000000adad')::text;
insert into resultado
select 'rechazar_otra_vez', public.cambiar_estado_reserva(
         (select valor::bigint from resultado where clave = 'id_bruno'),
         'rechazada', '00000000-0000-4000-8000-00000000adad') ->> 'motivo';

reset role;

-- reserva_eventos no es de la API: se lee como el dueño.
insert into resultado
select 'evento_admin', count(*)::text from public.reserva_eventos
 where hecho_por = '00000000-0000-4000-8000-00000000adad'
   and reserva_id in (select valor::bigint from resultado where clave in ('id_ana', 'id_bruno'));

select clave, valor from resultado order by clave;

rollback;
