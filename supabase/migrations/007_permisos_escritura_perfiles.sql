-- =====================================================================
--  007 · Permisos de escritura de la API en perfiles (Spec 15)
--  Se corre después de 006_permisos_api.sql. Se puede volver a ejecutar sin error.
--
--  La API usa la clave secreta, que entra a la base como `service_role`, y la
--  006 solo le dio SELECT sobre perfiles. Sin INSERT ni UPDATE, PostgREST
--  responde 403 a lo que la API ya intenta guardar:
--    · POST /api/sesion/aviso-privacidad   upsert y update del aviso (HU-1.1)
--    · POST /api/admin/cuentas             insert del perfil nuevo (Spec 04)
--    · bloquear, desbloquear y dar de baja update (Spec 06)
--
--  Sin DELETE: la API no borra perfiles (se borran en cascada con auth.users).
--  No cambia los permisos de anon ni de authenticated, ni las políticas de RLS:
--  el estudiante sigue sin poder escribir su perfil.
-- =====================================================================

grant insert, update on public.perfiles to service_role;
