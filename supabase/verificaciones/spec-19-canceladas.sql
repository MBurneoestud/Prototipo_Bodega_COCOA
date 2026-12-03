-- Spec 19 · CA-19.6 (CA-4.9.3 «queda en el historial»; S27, S58): una reserva
-- aprobada que el estudiante cancela con cambiar_estado_reserva sigue en
-- `reservas` como `cancelada`, y `reserva_eventos` guarda el evento
-- aprobada → cancelada con quién (el estudiante) y cuándo. Además, la consulta
-- de la bandeja (canceladas con inicio posterior a ahora y su evento →
-- cancelada) la encuentra, y no encuentra una pendiente cancelada.
-- Corre como service_role (como la API) dentro de una transacción que termina
-- en rollback: no deja usuarios, reservas ni eventos.
--
-- Esperado: una fila por clave con
--   19.6_aprobar                = {"ok": true, "estado": "aprobada"}
--   19.6_cancelar               = {"ok": true, "estado": "cancelada"}
--   19.6_sigue_en_reservas      = cancelada
--   19.6_evento_cancelacion     = aprobada→cancelada|por_estudiante=true|con_hora=true
--   19.6_eventos                = null→pendiente|pendiente→aprobada|aprobada→cancelada
--   19.6_bandeja_aprobada       = aprobada
--   19.6_bandeja_pendiente      = pendiente
--   19.6_marcar_retirada        = transicion|cancelada
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre)
values ('00000000-0000-4000-8000-0000000000e1', 'verif.eva@estud.usfq.edu.ec', 'Verif Eva', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;

create temp table datos on commit drop as
select (select a.id from public.assets a where a.unit_number = 1 order by a.product_id limit 1) as unidad,
       (select a.id from public.assets a where a.unit_number = 1 order by a.product_id offset 1 limit 1) as otra,
       '00000000-0000-4000-8000-0000000000e1'::uuid as eva,
       '00000000-0000-4000-8000-0000000000e3'::uuid as adm;

-- Aprobada para pasado mañana, que Eva cancela.
create temp table r on commit drop as
select public.crear_reserva(d.eva, now() + interval '2 days', now() + interval '2 days 3 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)), null) as id
  from datos d;

-- Pendiente que Eva cancela sin que nadie la apruebe (CA-4.9.4).
create temp table p on commit drop as
select public.crear_reserva(d.eva, now() + interval '3 days', now() + interval '3 days 2 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.otra)), null) as id
  from datos d;

insert into resultado
select '19.6_aprobar', public.cambiar_estado_reserva((select id from r), 'aprobada', d.adm)::text from datos d;
insert into resultado
select '19.6_cancelar', public.cambiar_estado_reserva((select id from r), 'cancelada', d.eva)::text from datos d;
select public.cambiar_estado_reserva((select id from p), 'cancelada', d.eva) from datos d;

insert into resultado
select '19.6_sigue_en_reservas', x.estado from public.reservas x where x.id = (select id from r);

insert into resultado
select '19.6_evento_cancelacion',
       e.estado_anterior || '→' || e.estado_nuevo
       || '|por_estudiante=' || (e.hecho_por = d.eva)::text
       || '|con_hora=' || (e.hecho_en is not null and e.hecho_en <= now())::text
  from public.reserva_eventos e, datos d
 where e.reserva_id = (select id from r) and e.estado_nuevo = 'cancelada';

insert into resultado
select '19.6_eventos',
       string_agg(coalesce(e.estado_anterior, 'null') || '→' || e.estado_nuevo, '|' order by e.id)
  from public.reserva_eventos e
 where e.reserva_id = (select id from r);

-- Lo que lee GET /api/admin/reservas?estado=cancelada: canceladas que no
-- empiezan y su evento → cancelada (canceladasVisibles mira estado_anterior).
insert into resultado
select case when x.id = (select id from r) then '19.6_bandeja_aprobada' else '19.6_bandeja_pendiente' end,
       e.estado_anterior
  from public.reservas x
  join public.reserva_eventos e on e.reserva_id = x.id and e.estado_nuevo = 'cancelada'
 where x.estado = 'cancelada'
   and x.inicio > now()
   and x.id in ((select id from r), (select id from p));

-- CA-4.9.2: el admin ya no puede marcarla retirada.
insert into resultado
select '19.6_marcar_retirada', (j->>'motivo') || '|' || (j->>'estado')
  from (select public.cambiar_estado_reserva((select id from r), 'retirada', d.adm) as j from datos d) t;

select clave, valor from resultado order by clave;

rollback;
