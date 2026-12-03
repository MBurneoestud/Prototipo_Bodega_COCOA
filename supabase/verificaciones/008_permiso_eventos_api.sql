-- Verificación de 008_permiso_eventos_api.sql (Spec 19, CA-19.8).
-- Se ejecuta con el MCP de Supabase (execute_sql), una consulta (V1, V2, V3) por llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.

-- V1 · permisos de cada rol sobre public.reserva_eventos.
-- Esperado: 3 filas
--   anon           | select=f insert=f update=f delete=f truncate=f references=f trigger=f
--   authenticated  | select=t insert=f update=f delete=f truncate=f references=f trigger=f
--   service_role   | select=t insert=f update=f delete=f
--     (truncate, references y trigger como estaban antes de la migración: t)
-- Antes de la migración, service_role tenía select=f.
select r as rol,
       has_table_privilege(r, 'public.reserva_eventos', 'select')     as "select",
       has_table_privilege(r, 'public.reserva_eventos', 'insert')     as "insert",
       has_table_privilege(r, 'public.reserva_eventos', 'update')     as "update",
       has_table_privilege(r, 'public.reserva_eventos', 'delete')     as "delete",
       has_table_privilege(r, 'public.reserva_eventos', 'truncate')   as "truncate",
       has_table_privilege(r, 'public.reserva_eventos', 'references') as "references",
       has_table_privilege(r, 'public.reserva_eventos', 'trigger')    as "trigger"
  from unnest(array['anon', 'authenticated', 'service_role']) as r
 order by r;

-- V2 · RLS y políticas de public.reserva_eventos.
-- Esperado: la misma salida antes y después de la migración (rls_activado = true).
select c.relrowsecurity as rls_activado,
       p.policyname, p.cmd, p.roles::text, p.qual, p.with_check
  from pg_class c
  left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
 where c.oid = 'public.reserva_eventos'::regclass
 order by p.policyname;

-- V3 · la consulta de GET /api/admin/reservas?estado=cancelada como
--   service_role, sobre una aprobada que el estudiante cancela.
--   Transacción con rollback: no deja datos.
-- Esperado: lectura_service_role = aprobada→cancelada
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre)
values ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'Verif Eva', 5);

create temp table r on commit drop as
select public.crear_reserva('00000000-0000-4000-8000-0000000000e1', now() + interval '2 days',
         now() + interval '2 days 3 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id',
           (select a.id from public.assets a where a.unit_number = 1 order by a.product_id limit 1))),
         null) as id;
select public.cambiar_estado_reserva((select id from r), 'aprobada', '00000000-0000-4000-8000-0000000000e3');
select public.cambiar_estado_reserva((select id from r), 'cancelada', '00000000-0000-4000-8000-0000000000e1');

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado, r to service_role;

set local role service_role;

insert into resultado
select 'lectura_service_role', e.estado_anterior || '→' || e.estado_nuevo
  from public.reserva_eventos e
 where e.reserva_id = (select id from r) and e.estado_nuevo = 'cancelada';

reset role;
select clave, valor from resultado order by clave;

rollback;
