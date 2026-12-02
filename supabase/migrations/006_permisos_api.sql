-- =====================================================================
--  006 · Permisos de lectura de la API (Spec 09, revisión)
--  Se corre después de 005_reservas.sql. Se puede volver a ejecutar sin error.
--  Si se restaura el catálogo (catalogo_demo.sql), hay que volver a correr
--  este archivo: la restauración recrea las tablas del catálogo sin estos permisos.
--
--  La API usa la clave secreta, que entra a la base como `service_role`. En este
--  proyecto las tablas nuevas no reciben permisos automáticos, así que
--  `service_role` no podía leer nada: salta RLS, pero sin GRANT PostgREST
--  responde «permission denied». Aquí va solo el SELECT que necesitan
--  `requerirSesion` (perfiles), GET /api/horario, GET /api/catalogo y
--  POST /api/reservas (Specs 03, 08 y 09).
--
--  v_kits es security_invoker: usa los permisos de quien la consulta, así que
--  también hace falta leer kits, kit_items y products. v_catalogo_estudiante y
--  v_unidades_estudiante corren con los permisos de su dueño (migración 001).
--
--  No cambia los permisos de anon ni de authenticated, ni las políticas de RLS.
--  Las escrituras de reservas siguen pasando solo por crear_reserva y
--  cambiar_estado_reserva (migración 005).
-- =====================================================================

grant select on
  public.perfiles,
  public.feriados,
  public.configuracion_bodega,
  public.v_catalogo_estudiante,
  public.v_unidades_estudiante,
  public.v_kits,
  public.kits,
  public.kit_items,
  public.products,
  public.spaces,
  public.reservas,
  public.reserva_items
to service_role;
