-- Verificación de 015_correos_pendientes.sql (Spec 27, CA-27.9; S54, DD-24).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja filas.
-- Cuatro correos de prueba, sin reserva: A vencido hace 1 min, B vencido hace
-- 2 min, C que vence en 5 min y D con siguiente_intento nulo (en el panel).
-- Esperado: una fila por clave con
--   27.9_1_toma                 = B,A|corridos=2
--   27.9_2_segunda_llamada      = 0
--   27.9_3_nulo_nunca_sale      = C|D fuera
--   27.9_4_estudiante_lee       = 0
--   27.9_5_estudiante_inserta   = falla
--   27.9_6_admin_lee            = 4
--   27.9_7_permisos             = service_role=true authenticated=false anon=false
begin;

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

create temp table ids (letra text primary key, id bigint) on commit drop;
grant all on ids to service_role, authenticated;

with nuevos as (
  insert into public.correos_pendientes
    (tipo, destino, estudiante_nombre, para, asunto, texto, siguiente_intento)
  values
    ('nueva solicitud', 'admins', 'Verif A', array['verif.a@usfq.edu.ec'], 'A', 'A', now() - interval '1 minute'),
    ('aprobación', 'estudiante', 'Verif B', array['verif.b@estud.usfq.edu.ec'], 'B', 'B', now() - interval '2 minutes'),
    ('rechazo', 'estudiante', 'Verif C', array['verif.c@estud.usfq.edu.ec'], 'C', 'C', now() + interval '5 minutes'),
    ('aprobación', 'seguridad', 'Verif D', array['verif.d@usfq.edu.ec'], 'D', 'D', null)
  returning id, asunto
)
insert into ids select asunto, id from nuevos;

-- Caso 1: devuelve los vencidos (B y A, en ese orden) y les corre 10 min.
with tomados as (
  select t.asunto, t.siguiente_intento
    from public.tomar_correos_para_reintentar(now(), 10) t
)
insert into resultado
select '27.9_1_toma',
       (select string_agg(asunto, ',' order by asunto desc) from tomados)
       || '|corridos=' || (select count(*) from tomados
                            where siguiente_intento = now() + interval '10 minutes');

-- Caso 2: una segunda llamada en el mismo momento ya no los devuelve.
insert into resultado
select '27.9_2_segunda_llamada', count(*)
  from public.tomar_correos_para_reintentar(now(), 10);

-- Caso 3: aun un año después, D (siguiente_intento nulo) no sale.
with tomados as (
  select t.asunto from public.tomar_correos_para_reintentar(now() + interval '1 year', 10) t
)
insert into resultado
select '27.9_3_nulo_nunca_sale',
       (select string_agg(asunto, ',' order by asunto) from tomados where asunto in ('C'))
       || case when exists (select 1 from tomados where asunto = 'D')
               then '|D sale' else '|D fuera' end;

-- Caso 4: un estudiante no lee la cola.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002f7", "email": "verif.correos@estud.usfq.edu.ec", "role": "authenticated"}';
insert into resultado select '27.9_4_estudiante_lee', count(*) from public.correos_pendientes;

-- Caso 5: ni inserta.
do $$
begin
  insert into public.correos_pendientes (tipo, destino, para, asunto, texto)
  values ('rechazo', 'estudiante', array['x@estud.usfq.edu.ec'], 'X', 'X');
  insert into resultado values ('27.9_5_estudiante_inserta', 'inserta');
exception when insufficient_privilege then
  insert into resultado values ('27.9_5_estudiante_inserta', 'falla');
end
$$;

-- Caso 6: el admin sí la lee (las cuatro filas de prueba).
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002f8", "email": "verif.admin@usfq.edu.ec", "role": "authenticated"}';
insert into resultado
select '27.9_6_admin_lee', count(*)
  from public.correos_pendientes where asunto in ('A', 'B', 'C', 'D');
reset role;

-- Caso 7: solo service_role ejecuta la función.
insert into resultado
select '27.9_7_permisos',
       'service_role=' || has_function_privilege('service_role', 'public.tomar_correos_para_reintentar(timestamptz, integer)', 'execute')
       || ' authenticated=' || has_function_privilege('authenticated', 'public.tomar_correos_para_reintentar(timestamptz, integer)', 'execute')
       || ' anon=' || has_function_privilege('anon', 'public.tomar_correos_para_reintentar(timestamptz, integer)', 'execute');

select clave, valor from resultado order by clave;

rollback;
