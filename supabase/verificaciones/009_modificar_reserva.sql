-- Verificación de 009_modificar_reserva.sql (Spec 20, CA-20.8; CA-4.2.1 a
-- CA-4.2.4, S27, S35, S38). Se ejecuta con el MCP de Supabase (execute_sql),
-- una consulta (V1, V2) por llamada. Después, get_advisors (security) no debe
-- mostrar avisos nuevos.

-- V1 · modificar_reserva sobre datos de prueba, como service_role (la API),
--   dentro de una transacción que termina en rollback: no deja usuarios,
--   reservas, ítems ni eventos.
--   Eva tiene una pendiente con la unidad A; Fer, una aprobada con la unidad B
--   que termina 15 min antes (menos de 30 min, RN-18). C está libre. A, B y C
--   son unidades del mismo producto.
-- Esperado: una fila por clave con
--   20.8_1_cambiar_libre     = {"ok": true}
--   20.8_1_items             = unidad:C
--   20.8_1_evento            = pendiente→pendiente|por_admin=true|quitados=unidad:A|agregados=unidad:C
--   20.8_2_poner_ocupada     = conflicto|reserva_fer=true|tipo=unidad|id=B|con_rango=true
--   20.8_2_items             = unidad:C
--   20.8_2_eventos           = 2   (creación y la modificación del caso 1)
--   20.8_3_lista_vacia       = {"ok": false, "motivo": "sin_items"}
--   20.8_4_retirada          = estado|retirada
--   20.8_5_misma_lista       = {"ok": true, "sin_cambios": true}
--   20.8_5_eventos           = 2   (sin evento nuevo)
--   20.8_9_no_existe         = {"ok": false, "motivo": "no_existe"}
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000e2', 'verif.fer@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'Verif Eva', 5),
  ('00000000-0000-4000-8000-0000000000e2', 'verif.fer@estud.usfq.edu.ec', 'Verif Fer', 3);

create temp table resultado (clave text primary key, valor text) on commit drop;

-- Tres unidades de un mismo producto.
create temp table datos on commit drop as
with producto as (
  select a.product_id from public.assets a
   group by a.product_id having count(*) >= 3
   order by a.product_id limit 1
),
u as (
  select a.id, row_number() over (order by a.id) as n
    from public.assets a where a.product_id = (select product_id from producto)
)
select (select id from u where n = 1) as a,
       (select id from u where n = 2) as b,
       (select id from u where n = 3) as c,
       '00000000-0000-4000-8000-0000000000e1'::uuid as eva,
       '00000000-0000-4000-8000-0000000000e2'::uuid as fer,
       '00000000-0000-4000-8000-0000000000e3'::uuid as adm,
       date_trunc('hour', now()) + interval '3 days' as t0;

create temp table p on commit drop as
select public.crear_reserva(d.eva, d.t0 + interval '4 hours', d.t0 + interval '8 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.a)), null) as id
  from datos d;

create temp table q on commit drop as
select public.crear_reserva(d.fer, d.t0, d.t0 + interval '3 hours 45 minutes', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.b)), null) as id
  from datos d;
select public.cambiar_estado_reserva((select id from q), 'aprobada', d.adm) from datos d;

grant all on resultado, datos, p, q to service_role;
set local role service_role;

-- Caso 1: A por C, que está libre.
insert into resultado
select '20.8_1_cambiar_libre',
       public.modificar_reserva((select id from p),
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.c)), d.adm)::text
  from datos d;

insert into resultado
select '20.8_1_items', string_agg(i.tipo || ':' || case i.asset_id when d.c then 'C' when d.a then 'A' when d.b then 'B' end, ',')
  from public.reserva_items i, datos d where i.reserva_id = (select id from p) group by d.a;

insert into resultado
select '20.8_1_evento',
       e.estado_anterior || '→' || e.estado_nuevo
       || '|por_admin=' || (e.hecho_por = d.adm)::text
       || '|quitados=' || (e.cambios -> 'quitados' -> 0 ->> 'tipo') || ':'
         || case (e.cambios -> 'quitados' -> 0 ->> 'id')::bigint when d.a then 'A' else '?' end
       || '|agregados=' || (e.cambios -> 'agregados' -> 0 ->> 'tipo') || ':'
         || case (e.cambios -> 'agregados' -> 0 ->> 'id')::bigint when d.c then 'C' else '?' end
  from public.reserva_eventos e, datos d
 where e.reserva_id = (select id from p) and e.cambios is not null;

-- Caso 2: poner B, ocupada por la aprobada de Fer.
insert into resultado
select '20.8_2_poner_ocupada',
       (x.r ->> 'motivo')
       || '|reserva_fer=' || ((x.r -> 'conflictos' -> 0 ->> 'reserva_id')::bigint = (select id from q))::text
       || '|tipo=' || (x.r -> 'conflictos' -> 0 ->> 'tipo')
       || '|id=' || case (x.r -> 'conflictos' -> 0 ->> 'id')::bigint when d.b then 'B' else '?' end
       || '|con_rango=' || (x.r -> 'conflictos' -> 0 ->> 'reserva_inicio' is not null
                            and x.r -> 'conflictos' -> 0 ->> 'reserva_fin' is not null)::text
  from datos d,
       lateral (select public.modificar_reserva((select id from p),
                  jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.b)), d.adm) as r) x;

insert into resultado
select '20.8_2_items', string_agg(i.tipo || ':' || case i.asset_id when d.c then 'C' when d.a then 'A' when d.b then 'B' end, ',')
  from public.reserva_items i, datos d where i.reserva_id = (select id from p) group by d.a;

insert into resultado
select '20.8_2_eventos', count(*)::text from public.reserva_eventos e where e.reserva_id = (select id from p);

-- Caso 3: lista vacía.
insert into resultado
select '20.8_3_lista_vacia', public.modificar_reserva((select id from p), '[]'::jsonb, d.adm)::text from datos d;

-- Caso 5: la misma lista que ya tiene.
insert into resultado
select '20.8_5_misma_lista',
       public.modificar_reserva((select id from p),
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.c, 'cantidad', 1)), d.adm)::text
  from datos d;

insert into resultado
select '20.8_5_eventos', count(*)::text from public.reserva_eventos e where e.reserva_id = (select id from p);

-- Caso 4: la de Fer, ya retirada.
select public.cambiar_estado_reserva((select id from q), 'retirada', d.adm) from datos d;
insert into resultado
select '20.8_4_retirada', (x.r ->> 'motivo') || '|' || (x.r ->> 'estado')
  from datos d,
       lateral (select public.modificar_reserva((select id from q),
                  jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.a)), d.adm) as r) x;

-- Una reserva que no existe.
insert into resultado
select '20.8_9_no_existe',
       public.modificar_reserva(-1, jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.a)), d.adm)::text
  from datos d;

reset role;
select clave, valor from resultado order by clave;

rollback;

-- V2 · Caso 6: quién puede ejecutar la función, y la columna nueva.
-- Esperado: 4 filas
--   anon           | false
--   authenticated  | false
--   public_puede   | false   (PUBLIC no tiene EXECUTE en la ACL)
--   service_role   | true
-- y, en una segunda consulta, cambios | jsonb | YES.
select r as rol, has_function_privilege(r, 'public.modificar_reserva(bigint, jsonb, uuid)', 'execute') as puede
  from unnest(array['anon', 'authenticated', 'service_role']) as r
union all
select 'public_puede',
       exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                where p.oid = 'public.modificar_reserva(bigint, jsonb, uuid)'::regprocedure
                  and a.grantee = 0 and a.privilege_type = 'EXECUTE')
 order by 1;

select column_name, data_type, is_nullable
  from information_schema.columns
 where table_schema = 'public' and table_name = 'reserva_eventos' and column_name = 'cambios';
