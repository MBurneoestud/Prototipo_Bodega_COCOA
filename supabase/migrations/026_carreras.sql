-- Spec 44 (HU-1.6, RN-47, S56): la lista completa de carreras del cliente
-- (16 dic 2026) en vez de la provisional de la 016 (cine, periodismo,
-- comunicacion, otra). Solo cambia el check de `carrera`: el de nivel
-- (perfiles_academicos_nivel_solo_cine), las políticas y los permisos quedan igual.
-- Al aplicarla la tabla estaba vacía: ninguna fila queda fuera del check nuevo.

alter table public.perfiles_academicos
  drop constraint if exists perfiles_academicos_carrera_check;

alter table public.perfiles_academicos
  add constraint perfiles_academicos_carrera_check
  check (carrera in (
    'publicidad',
    'periodismo',
    'diseno_comunicacional',
    'diseno_medios_interactivos',
    'comunicacion',
    'cine',
    'diseno_modas',
    'artes_visuales',
    'animacion_digital'
  ));
