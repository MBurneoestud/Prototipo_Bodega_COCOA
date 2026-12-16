-- Spec 39 · 023_resumen_diario. Todo dentro de una transacción con rollback:
-- no deja ultimo_resumen ni correos de prueba.
--
-- Esperado: una fila por clave con
--   39.1_primera_llamada        = true
--   39.1_segunda_mismo_dia      = false
--   39.1_dia_siguiente          = true
--   39.1_ultimo_resumen         = 2026-12-04
--   39.6_cola_acepta_resumen    = 1
--   seguridad_authenticated     = false
--   seguridad_anon              = false
--   seguridad_service_role      = true
begin;

create temp table resultados (clave text, valor text) on commit drop;

-- La fila puede traer el último resumen real: se parte de nulo.
update public.configuracion_bodega set ultimo_resumen = null where id = 1;

insert into resultados values
  ('39.1_primera_llamada', public.tomar_resumen('2026-12-03')::text);
insert into resultados values
  ('39.1_segunda_mismo_dia', public.tomar_resumen('2026-12-03')::text);
insert into resultados values
  ('39.1_dia_siguiente', public.tomar_resumen('2026-12-04')::text);
insert into resultados
  select '39.1_ultimo_resumen', ultimo_resumen::text
    from public.configuracion_bodega where id = 1;

-- CA-5.5.6: la cola acepta el tipo 'resumen' con destino 'admins' y vence_en.
with fila as (
  insert into public.correos_pendientes
    (tipo, destino, para, asunto, texto, intentos, ultimo_intento,
     siguiente_intento, ultimo_error, vence_en)
  values
    ('resumen', 'admins', array['admin@usfq.edu.ec'],
     'Resumen de la bodega · jue 3 dic', 'texto', 1, now(), now(), 'Error',
     '2026-12-03 22:20:00+00')
  returning 1
)
insert into resultados select '39.6_cola_acepta_resumen', count(*)::text from fila;

insert into resultados values
  ('seguridad_authenticated',
   has_function_privilege('authenticated', 'public.tomar_resumen(date)', 'execute')::text),
  ('seguridad_anon',
   has_function_privilege('anon', 'public.tomar_resumen(date)', 'execute')::text),
  ('seguridad_service_role',
   has_function_privilege('service_role', 'public.tomar_resumen(date)', 'execute')::text);

select clave, valor from resultados order by clave;

rollback;
