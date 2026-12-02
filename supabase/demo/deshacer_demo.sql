-- ============================================================================
--  Deshace supabase/demo/datos_demo.sql. Se ejecuta en el SQL Editor después
--  de la demo. Se puede volver a ejecutar sin error.
--
--  · Borra las 4 reservas preparadas (por su clave_envio fija), con sus ítems
--    y eventos. No toca las reservas que se crearon en vivo durante la demo.
--  · Devuelve a «disponible» las Sony PXW-Z90V #2 y #3.
--  · Quita el perfil del segundo estudiante si ya no tiene reservas, y deja
--    sin nombre ni semestre al principal, como estaba antes.
-- ============================================================================

begin;

delete from public.reservas
 where clave_envio in (
   '00000000-0000-4000-8000-00000000d001',
   '00000000-0000-4000-8000-00000000d002',
   '00000000-0000-4000-8000-00000000d003',
   '00000000-0000-4000-8000-00000000d004');

update public.assets set status = 'disponible'
 where product_id = 24 and unit_number in (2, 3)
   and status in ('mantenimiento', 'dañado');

delete from public.perfiles p
 where p.nombre = 'Bruno Andrade'
   and p.aviso_privacidad_visto_en is null
   and not exists (select 1 from public.reservas r where r.estudiante_id = p.id);

update public.perfiles
   set nombre = null, semestre = null, semestre_actualizado_en = null
 where nombre = 'Ana Pérez';

commit;
