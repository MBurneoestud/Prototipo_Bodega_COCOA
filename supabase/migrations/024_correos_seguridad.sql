-- =====================================================================
--  024 · Correos a seguridad: modificación y cancelación (Spec 37; HU-5.3;
--  RN-36; S39, S64; DD-24)
--  Se corre después de 023_resumen_diario.sql. Se puede volver a ejecutar
--  sin error. No toca el catálogo.
--
--  La spec decía «sin migración», pero «Reserva modificada» y «Reserva
--  cancelada» también van a la cola si fallan (CA-5.3.6, DD-24), y el check
--  de tipo no los aceptaba.
--
--  Agrega:
--    · correos_pendientes   tipos 'modificación' y 'cancelación'
-- =====================================================================

begin;

alter table public.correos_pendientes
  drop constraint if exists correos_pendientes_tipo_check;
alter table public.correos_pendientes
  add constraint correos_pendientes_tipo_check
  check (tipo in ('nueva solicitud', 'aprobación', 'rechazo',
                  'recordatorio', 'retraso', 'resumen',
                  'modificación', 'cancelación'));

commit;
