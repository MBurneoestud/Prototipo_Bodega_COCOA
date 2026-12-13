-- =====================================================================
--  Verificación de 020_avisos_programados.sql (Spec 38, CA-38.1 a CA-38.6).
--  Se ejecuta entera con execute_sql. Todo va dentro de una transacción que
--  termina en rollback: no deja reservas ni correos de prueba.
--  Fechas del jue 3 dic 2026 en hora de Ecuador (-05). El resultado esperado
--  de cada caso está en su comentario y en la columna `esperado`.
-- =====================================================================

begin;

create temp table v (clave text, esperado text, obtenido text) on commit drop;
-- Lo que devolvió cada llamada a tomar_avisos, solo de las reservas de prueba.
create temp table t (momento text, reserva_id bigint, tipo text) on commit drop;
create temp table r (nombre text, id bigint) on commit drop;

-- Reservas de prueba de un estudiante real (no se guardan: rollback).
with est as (
  select id from public.perfiles where correo like '%@estud.usfq.edu.ec' limit 1
), adm as (
  select id from auth.users where email like '%@usfq.edu.ec' limit 1
), nuevas as (
  insert into public.reservas (estudiante_id, creada_por, estado, inicio, fin, nota)
  select case when x.nombre = 'profesor' then null else (select id from est) end,
         case when x.nombre = 'profesor' then (select id from adm) else null end,
         x.estado, x.inicio::timestamptz, x.fin::timestamptz,
         'Prueba Spec 38 · ' || x.nombre
    from (values
      ('recordatorio', 'aprobada',  '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('pendiente',    'pendiente', '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('rechazada',    'rechazada', '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('cancelada',    'cancelada', '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('retirada9',    'retirada',  '2026-12-03 09:00-05', '2026-12-03 18:00-05'),
      ('tarde',        'aprobada',  '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('modificada',   'aprobada',  '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('profesor',     'aprobada',  '2026-12-03 09:00-05', '2026-12-03 13:00-05'),
      ('retraso',      'retirada',  '2026-12-02 09:00-05', '2026-12-03 13:00-05'),
      ('devuelta',     'devuelta',  '2026-12-02 09:00-05', '2026-12-03 13:00-05')
    ) as x(nombre, estado, inicio, fin)
  returning id, nota
)
-- El nombre de cada caso va en la nota.
insert into r
select replace(n.nota, 'Prueba Spec 38 · ', ''), n.id from nuevas n;

-- La «tarde» se aprobó a las 08:55, cuando faltaban 5 min (CA-5.4.3).
insert into public.reserva_eventos (reserva_id, estado_anterior, estado_nuevo, hecho_en)
select id, 'pendiente', 'aprobada', '2026-12-03 08:55-05' from r where nombre = 'tarde';
-- La «modificada» se aprobó días antes y el admin la editó a las 08:55
-- (modificar_reserva, 014: aprobada → aprobada). Sí lleva recordatorio.
insert into public.reserva_eventos (reserva_id, estado_anterior, estado_nuevo, hecho_en)
select id, 'pendiente', 'aprobada', '2026-11-30 10:00-05'::timestamptz from r where nombre = 'modificada'
union all
select id, 'aprobada', 'aprobada', '2026-12-03 08:55-05'::timestamptz from r where nombre = 'modificada';

-- Cada llamada guarda lo que devolvió, solo de las reservas de prueba.
insert into t select '08:45', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 08:45-05') a where a.reserva_id in (select id from r);
insert into t select '08:52', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 08:52-05') a where a.reserva_id in (select id from r);
-- CA-38.2: una segunda llamada en el mismo momento (dos a la vez) no repite.
insert into t select '08:52 bis', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 08:52-05') a where a.reserva_id in (select id from r);
insert into t select '08:57', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 08:57-05') a where a.reserva_id in (select id from r);
insert into t select '13:25', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 13:25-05') a where a.reserva_id in (select id from r);
insert into t select '13:32', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 13:32-05') a where a.reserva_id in (select id from r);
insert into t select '13:37', a.reserva_id, a.tipo
  from public.tomar_avisos('2026-12-03 13:37-05') a where a.reserva_id in (select id from r);

-- 01 · CA-38.1: a las 08:45 no hay recordatorio.
insert into v select '38.1_08:45', '0', count(*)::text from t where momento = '08:45';
-- 02 · CA-38.1: a las 08:52, solo la aprobada «recordatorio».
insert into v select '38.1_08:52', 'recordatorio:recordatorio',
  string_agg(r.nombre || ':' || t.tipo, ',') from t join r on r.id = t.reserva_id
 where momento = '08:52' and r.nombre <> 'modificada';
-- 02b · CA-38.1: la aprobada antes y modificada a las 08:55 recibe su
-- recordatorio, una sola vez (editarla no es aprobarla tarde).
insert into v select '38.1_modificada', '08:52:recordatorio',
  string_agg(t.momento || ':' || t.tipo, ',') from t join r on r.id = t.reserva_id
 where r.nombre = 'modificada';
-- 03 · CA-38.2: la segunda llamada y la de las 08:57 no la devuelven.
insert into v select '38.2_repetida', '0', count(*)::text from t join r on r.id = t.reserva_id
 where momento in ('08:52 bis', '08:57') and r.nombre <> 'modificada';
-- 04 · CA-38.2: queda marcada una vez, con la hora de la primera llamada.
insert into v select '38.2_marca', '2026-12-03 13:52:00+00',
  recordatorio_en::text from public.reservas where id = (select id from r where nombre = 'recordatorio');
-- 05 · CA-38.3: pendiente, rechazada, cancelada, retirada, aprobada tarde y de profesor: nunca.
insert into v select '38.3_ninguna', '0', count(*)::text from t join r on r.id = t.reserva_id
 where r.nombre in ('pendiente','rechazada','cancelada','retirada9','tarde','profesor');
-- 06 · CA-38.4: a las 13:25, ningún aviso de retraso.
insert into v select '38.4_13:25', '0', count(*)::text from t where momento = '13:25';
-- 07 · CA-38.4: a las 13:32, la retirada «retraso».
insert into v select '38.4_13:32', 'retraso:retraso',
  string_agg(r.nombre || ':' || t.tipo, ',') from t join r on r.id = t.reserva_id
 where momento = '13:32';
-- 08 · CA-38.4: a las 13:37, ya no; y la devuelta nunca.
insert into v select '38.4_13:37_y_devuelta', '0', count(*)::text from t join r on r.id = t.reserva_id
 where momento = '13:37' or r.nombre = 'devuelta';
-- 09 · CA-38.5: la tarea corre cada 5 min.
insert into v select '38.5_cron', '*/5 * * * * activa',
  schedule || case when active then ' activa' else ' inactiva' end
  from cron.job where jobname = 'avisos-programados';
-- 10 · Permisos: solo service_role ejecuta tomar_avisos.
insert into v select '38.5_permisos', 'service_role=si authenticated=no anon=no',
  'service_role=' || case when has_function_privilege('service_role', 'public.tomar_avisos(timestamptz)', 'execute') then 'si' else 'no' end ||
  ' authenticated=' || case when has_function_privilege('authenticated', 'public.tomar_avisos(timestamptz)', 'execute') then 'si' else 'no' end ||
  ' anon=' || case when has_function_privilege('anon', 'public.tomar_avisos(timestamptz)', 'execute') then 'si' else 'no' end;
-- 11 · CA-38.6: la cola acepta 'retraso' y un 'recordatorio' con vence_en.
insert into public.correos_pendientes (tipo, destino, para, asunto, texto, siguiente_intento, vence_en)
values ('retraso', 'estudiante', array['prueba@estud.usfq.edu.ec'], 'Prueba', 'Prueba', now(), null),
       ('recordatorio', 'estudiante', array['prueba@estud.usfq.edu.ec'], 'Prueba', 'Prueba', now(), '2026-12-03 09:00-05');
insert into v select '38.6_cola', 'retraso,recordatorio', string_agg(tipo, ',' order by id)
  from public.correos_pendientes where asunto = 'Prueba' and texto = 'Prueba';

select clave, esperado, obtenido, esperado = obtenido as ok from v order by clave;

rollback;
