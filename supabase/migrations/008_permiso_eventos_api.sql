-- =====================================================================
--  008 · Permiso de lectura de la API en reserva_eventos (Spec 19)
--  Se corre después de 007_permisos_escritura_perfiles.sql. Se puede volver a
--  ejecutar sin error.
--
--  La API usa la clave secreta, que entra a la base como `service_role`, y la
--  006 no le dio SELECT sobre reserva_eventos. Sin él, PostgREST responde
--  «permission denied» y GET /api/admin/reservas?estado=cancelada da 500: la
--  bandeja lee ahí la hora de la cancelación y si la reserva estaba aprobada
--  (HU-4.9, S27, S58).
--
--  Solo SELECT: los eventos los escribe cambiar_estado_reserva (security
--  definer, Spec 07). No cambia el esquema, las políticas de RLS ni los
--  permisos de anon y authenticated.
-- =====================================================================

grant select on public.reserva_eventos to service_role;
