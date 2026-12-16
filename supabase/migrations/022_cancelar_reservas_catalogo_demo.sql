-- =====================================================================
--  022 · Cancelar las reservas del catálogo demo
--  Se corre después de la 021. Se puede volver a ejecutar sin error.
--
--  catalogo.sql (catálogo completo, cargado el 2026-12-15 15:15 UTC) recreó
--  las tablas con otros ids: las reservas activas de antes apuntan a otros
--  equipos. Se cancelan con cambiar_estado_reserva (RN-16), así queda el
--  evento → cancelada (S27). hecho_por nulo: lo hizo el sistema, no una
--  persona. Cancelar no registra incidencias (019) ni manda correos (los
--  manda la API). Una «retirada» no se puede cancelar: se queda como está.
-- =====================================================================

begin;

select r.id, public.cambiar_estado_reserva(r.id, 'cancelada', null)
  from public.reservas r
 where r.estado in ('pendiente', 'aprobada')
   and r.creada_en < '2026-12-15 15:15:45+00'
 order by r.id;

commit;
