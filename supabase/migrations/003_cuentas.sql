-- =====================================================================
--  003 · Datos de la cuenta de estudiante (Spec 04, HU-1.2)
--  Se corre después de 002_perfiles.sql. Se puede volver a ejecutar sin error.
--
--  El admin da de alta al estudiante con su correo, nombre y semestre (S6);
--  el semestre guarda cuándo se actualizó por última vez (S23).
--  Las columnas admiten nulo: las filas que la Spec 03 crea al aceptar el aviso
--  de privacidad (cuentas creadas a mano, admins) no las tienen.
--
--  No cambia las políticas de 002: cada usuario lee su fila, el admin lee
--  todas y solo la API escribe, con la clave secreta.
-- =====================================================================

alter table public.perfiles
  add column if not exists correo                 text,
  add column if not exists nombre                 text,
  add column if not exists semestre               integer,
  add column if not exists semestre_actualizado_en timestamptz;

-- Semestre: entero de 1 en adelante, sin máximo (CA-1.2.4).
alter table public.perfiles drop constraint if exists perfiles_semestre_valido;
alter table public.perfiles
  add constraint perfiles_semestre_valido check (semestre >= 1);

-- El correo se guarda normalizado: así el índice único también impide
-- repetirlo con otras mayúsculas o espacios (CA-1.2.3).
alter table public.perfiles drop constraint if exists perfiles_correo_normalizado;
alter table public.perfiles
  add constraint perfiles_correo_normalizado check (correo = lower(btrim(correo)));

create unique index if not exists perfiles_correo_unico
  on public.perfiles (correo);
