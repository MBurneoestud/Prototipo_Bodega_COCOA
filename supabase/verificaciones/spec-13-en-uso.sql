-- Spec 13 · CA-13.5 (RN-27): una unidad de una reserva `retirada` cuyo fin ya
-- pasó sigue «en uso» en un rango que empieza ahora; al marcarla `devuelta`,
-- deja de estarlo. Corre como service_role (como la API) dentro de una
-- transacción que termina en rollback: no deja usuarios, reservas ni eventos.
--
-- Esperado: una fila por clave con
--   13.5_aprobar                 = {"ok": true, "estado": "aprobada"}
--   13.5_retirar                 = {"ok": true, "estado": "retirada"}
--   13.5_retirada_vencida_ocupa  = 1
--   13.5_devolver                = {"ok": true, "estado": "devuelta"}
--   13.5_devuelta_no_ocupa       = 0
--   13.5_devolver_otra_vez       = transicion
--   13.5_eventos                 = null→pendiente|pendiente→aprobada|aprobada→retirada|retirada→devuelta
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000d1', 'verif.dora@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre)
values ('00000000-0000-4000-8000-0000000000d1', 'verif.dora@estud.usfq.edu.ec', 'Verif Dora', 4);

create temp table resultado (clave text primary key, valor text) on commit drop;

create temp table datos on commit drop as
select (select a.id from public.assets a where a.unit_number = 1 order by a.product_id limit 1) as unidad,
       '00000000-0000-4000-8000-0000000000d1'::uuid as dora,
       '00000000-0000-4000-8000-0000000000d3'::uuid as adm;

-- Retiró ayer y debía devolver hace dos horas.
create temp table r on commit drop as
select public.crear_reserva(d.dora, now() - interval '1 day', now() - interval '2 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)), null) as id
  from datos d;

insert into resultado
select '13.5_aprobar', public.cambiar_estado_reserva((select id from r), 'aprobada', d.adm)::text from datos d;
insert into resultado
select '13.5_retirar', public.cambiar_estado_reserva((select id from r), 'retirada', d.adm)::text from datos d;

insert into resultado
select '13.5_retirada_vencida_ocupa', count(*)::text
  from public.ocupacion(now(), now() + interval '1 hour') o, datos d
 where o.reserva_id = (select id from r) and o.asset_id = d.unidad;

insert into resultado
select '13.5_devolver', public.cambiar_estado_reserva((select id from r), 'devuelta', d.adm)::text from datos d;

insert into resultado
select '13.5_devuelta_no_ocupa', count(*)::text
  from public.ocupacion(now(), now() + interval '1 hour') o
 where o.reserva_id = (select id from r);

insert into resultado
select '13.5_devolver_otra_vez',
       public.cambiar_estado_reserva((select id from r), 'devuelta', d.adm)->>'motivo' from datos d;

insert into resultado
select '13.5_eventos',
       string_agg(coalesce(e.estado_anterior, 'null') || '→' || e.estado_nuevo, '|' order by e.id)
  from public.reserva_eventos e
 where e.reserva_id = (select id from r);

select clave, valor from resultado order by clave;

rollback;
