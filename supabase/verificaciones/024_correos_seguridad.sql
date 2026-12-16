-- Spec 37 · 024_correos_seguridad. Todo dentro de una transacción con
-- rollback: no deja correos de prueba.
--
-- Esperado: una fila por clave con
--   37.6_cola_acepta_modificacion  = 1
--   37.6_cola_acepta_cancelacion   = 1
--   37.6_tipos_de_antes            = 6
--   37.6_tipo_desconocido          = rechazado
begin;

create temp table resultados (clave text, valor text) on commit drop;

-- CA-5.3.6: «Reserva modificada» y «Reserva cancelada» que fallan van a la cola.
with fila as (
  insert into public.correos_pendientes
    (tipo, destino, para, asunto, texto, intentos, ultimo_intento,
     siguiente_intento, ultimo_error)
  values
    ('modificación', 'seguridad', array['seguridad@usfq.edu.ec'],
     'Reserva modificada · n.º 128', 'texto', 1, now(), now(), 'Error')
  returning 1
)
insert into resultados select '37.6_cola_acepta_modificacion', count(*)::text from fila;

with fila as (
  insert into public.correos_pendientes
    (tipo, destino, para, asunto, texto, intentos, ultimo_intento,
     siguiente_intento, ultimo_error)
  values
    ('cancelación', 'admins', array['admin@usfq.edu.ec'],
     'Reserva cancelada · n.º 128', 'texto', 1, now(), now(), 'Error')
  returning 1
)
insert into resultados select '37.6_cola_acepta_cancelacion', count(*)::text from fila;

-- Los seis tipos de antes siguen valiendo.
with filas as (
  insert into public.correos_pendientes
    (tipo, destino, para, asunto, texto, intentos, ultimo_intento,
     siguiente_intento, ultimo_error)
  select t, 'admins', array['admin@usfq.edu.ec'], 'a', 't', 1, now(), now(), 'Error'
    from unnest(array['nueva solicitud', 'aprobación', 'rechazo',
                      'recordatorio', 'retraso', 'resumen']) as t
  returning 1
)
insert into resultados select '37.6_tipos_de_antes', count(*)::text from filas;

-- Un tipo que no existe sigue rechazado por el check.
do $$
begin
  insert into public.correos_pendientes
    (tipo, destino, para, asunto, texto, intentos, ultimo_intento,
     siguiente_intento, ultimo_error)
  values ('otro', 'admins', array['admin@usfq.edu.ec'], 'a', 't', 1, now(),
          now(), 'Error');
  insert into resultados values ('37.6_tipo_desconocido', 'aceptado');
exception when check_violation then
  insert into resultados values ('37.6_tipo_desconocido', 'rechazado');
end $$;

select clave, valor from resultados order by clave;

rollback;
