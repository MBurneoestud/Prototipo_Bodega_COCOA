-- =====================================================================
--  001 · Extensión del catálogo demo del profesor
--  Ejecutar en Supabase > SQL Editor DESPUÉS de catalogo_demo.sql.
--  Se puede volver a ejecutar sin problema. Si se restaura el catálogo
--  (volver a correr catalogo_demo.sql), hay que volver a correr este
--  archivo: la restauración borra las columnas, políticas y vistas de aquí.
--
--  No modifica catalogo_demo.sql (PRD, S48). Agrega:
--    · función es_admin()                         (S54)
--    · estados de la unidad de RN-27 + 'baja'     (S49)
--    · número de unidad correlativo (#1, #2…)     (S53)
--    · columnas *_en para el inglés               (S50)
--    · grupo de pestañas de cada categoría        (DD-08)
--    · tabla de espacios                          (S52)
--    · privacidad de las unidades y vistas para el estudiante (S51)
--    · permisos de escritura del admin            (alcance 22)
--  El estado "en uso" se calcula con las reservas (migración 002).
-- =====================================================================

begin;

-- ------------------------------------------------------------ admin (S54)
-- Admin = cualquier cuenta @usfq.edu.ec. Solo el admin crea cuentas (RN-01)
-- y una cuenta @usfq.edu.ec solo puede ser admin (RN-02, RN-03).
-- '%@usfq.edu.ec' no coincide con '@estud.usfq.edu.ec'.
create or replace function public.es_admin()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@usfq.edu.ec', false)
$$;

-- ------------------------------------------------------------ estados (S49)
-- RN-27: disponible, mantenimiento, dañado, extraviado (+ 'baja', alcance 22).
-- "en uso" no se guarda: se calcula con las reservas retiradas.
alter table public.assets drop constraint if exists assets_status_check;
alter table public.assets add constraint assets_status_check
  check (status in ('disponible', 'mantenimiento', 'dañado', 'extraviado', 'baja'));

-- ------------------------------------------------------------ número de unidad (S53)
alter table public.assets add column if not exists unit_number integer;

update public.assets a
   set unit_number = n.rn
  from (select id, row_number() over (partition by product_id order by id) as rn
          from public.assets) n
 where a.id = n.id
   and a.unit_number is null;

create or replace function public.asignar_numero_unidad()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.unit_number is null then
    select coalesce(max(a.unit_number), 0) + 1
      into new.unit_number
      from public.assets a
     where a.product_id = new.product_id;
  end if;
  return new;
end
$$;

drop trigger if exists assets_numero_unidad on public.assets;
create trigger assets_numero_unidad
  before insert on public.assets
  for each row execute function public.asignar_numero_unidad();

alter table public.assets alter column unit_number set not null;
create unique index if not exists assets_producto_numero_uk
  on public.assets (product_id, unit_number);

-- ------------------------------------------------------------ inglés (S50)
alter table public.categories add column if not exists name_en text;
alter table public.products   add column if not exists name_en text,
                              add column if not exists description_en text;
alter table public.kits       add column if not exists name_en text,
                              add column if not exists description_en text;

update public.categories c
   set name_en = t.name_en
  from (values
    ('accesorios-de-camara',     'Camera Accessories'),
    ('accesorios-de-video',      'Video Accessories'),
    ('camaras',                  'Cameras'),
    ('foto',                     'Photo'),
    ('grabadoras-y-mezcladoras', 'Recorders and Mixers'),
    ('grip',                     'Grip'),
    ('interactividad',           'Interactivity'),
    ('luces-y-accesorios',       'Lights and Accessories'),
    ('mojo',                     'MOJO'),
    ('medios-interactivos',      'Interactive Media'),
    ('microfonia-y-accesorios',  'Microphones and Accessories'),
    ('tripodes',                 'Tripods'),
    ('optica',                   'Optics')
  ) as t(slug, name_en)
 where c.slug = t.slug
   and c.name_en is null;

-- ------------------------------------------------------------ pestañas (DD-08)
alter table public.categories add column if not exists grupo text;
alter table public.categories drop constraint if exists categories_grupo_check;
alter table public.categories add constraint categories_grupo_check
  check (grupo in ('camaras', 'audio', 'luces', 'otros'));

update public.categories
   set grupo = case
         when slug in ('camaras', 'optica', 'accesorios-de-camara',
                       'accesorios-de-video', 'tripodes')          then 'camaras'
         when slug in ('microfonia-y-accesorios',
                       'grabadoras-y-mezcladoras')                 then 'audio'
         when slug in ('luces-y-accesorios', 'foto', 'grip')       then 'luces'
         else 'otros'
       end
 where grupo is null;

-- ------------------------------------------------------------ espacios (S52)
-- No los toca la restauración del catálogo.
create table if not exists public.spaces (
  id                    bigint generated by default as identity primary key,
  name                  text not null unique,
  name_en               text,
  description           text,
  description_en        text,
  solo_profesores_admin boolean not null default false,   -- RN-32
  status                text not null default 'disponible'
                        check (status in ('disponible', 'mantenimiento', 'baja')),
  image_path            text,
  created_at            timestamptz not null default now()
);

-- Los 5 espacios del Excel "Kits Bodega COCOA" (revisión de catálogos, P5).
insert into public.spaces (name) values
  ('Estudio de TV'), ('Estudio Podcast'), ('H104'),
  ('Laboratorio MS-204'), ('Sala de sonido')
on conflict (name) do nothing;

-- Estaciones de un laboratorio: cada computadora es una unidad (RN-33).
alter table public.assets add column if not exists space_id bigint
  references public.spaces(id) on delete set null;
create index if not exists assets_space_idx on public.assets (space_id);

-- ------------------------------------------------------------ seguridad (S51)
alter table public.spaces enable row level security;
drop policy if exists "lectura autenticados" on public.spaces;
create policy "lectura autenticados" on public.spaces
  for select to authenticated using (true);

-- Las unidades tienen costo, serie, AIN y notas internas: solo el admin las
-- lee directamente. El estudiante las ve por v_unidades_estudiante.
drop policy if exists "lectura publica" on public.assets;

-- Escritura del admin en todo el catálogo (alcance 22).
do $$
declare t text;
begin
  foreach t in array array['categories', 'products', 'assets', 'stock_items',
                           'product_images', 'kits', 'kit_items', 'spaces'] loop
    execute format('drop policy if exists "admin gestiona" on public.%I', t);
    execute format('create policy "admin gestiona" on public.%I for all '
                   'to authenticated using (public.es_admin()) '
                   'with check (public.es_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke all on public.assets, public.spaces from anon;

-- ------------------------------------------------------------ vistas del estudiante
-- Sin security_invoker: corren con los permisos del dueño y solo exponen
-- columnas públicas. Ocultan las unidades dañadas, extraviadas y de baja (RN-28).
-- Reemplazan a v_catalogo del profesor en la app, porque v_catalogo cuenta
-- unidades con los permisos del usuario y el estudiante ya no lee assets.
drop view if exists public.v_unidades_estudiante;
create view public.v_unidades_estudiante as
select a.id,
       a.product_id,
       a.unit_number,
       '#' || a.unit_number as etiqueta,
       a.status,
       a.space_id
  from public.assets a
 where a.status in ('disponible', 'mantenimiento');

drop view if exists public.v_catalogo_estudiante;
create view public.v_catalogo_estudiante as
select p.id,
       p.name,
       p.name_en,
       p.slug,
       p.description,
       p.description_en,
       c.name                    as category,
       c.name_en                 as category_en,
       coalesce(c.grupo, 'otros') as grupo,
       p.vendor,
       p.model_number,
       case when exists (select 1 from public.stock_items s where s.product_id = p.id)
            then 'cantidad' else 'unidad' end as tipo,                     -- S3, DD-09
       (select count(*) from public.assets a
         where a.product_id = p.id and a.status = 'disponible')::int    as unidades_disponibles,
       (select count(*) from public.assets a
         where a.product_id = p.id and a.status = 'mantenimiento')::int as unidades_mantenimiento,
       coalesce((select sum(s.quantity) from public.stock_items s
                  where s.product_id = p.id), 0)::int                   as cantidad_total,
       -- RN-34: como máximo dos fotos; null -> imagen por defecto (DD-07)
       (select i.url from public.product_images i where i.product_id = p.id
         order by i.is_primary desc, i.sort_order limit 1)              as image_url,
       (select i.url from public.product_images i where i.product_id = p.id
         order by i.is_primary desc, i.sort_order offset 1 limit 1)     as image_url_2
  from public.products p
  left join public.categories c on c.id = p.category_id
 where exists (select 1 from public.assets a
                where a.product_id = p.id and a.status in ('disponible', 'mantenimiento'))
    or exists (select 1 from public.stock_items s
                where s.product_id = p.id and s.quantity > 0);

revoke all on public.v_unidades_estudiante, public.v_catalogo_estudiante from anon, public;
grant select on public.v_unidades_estudiante, public.v_catalogo_estudiante to authenticated;

commit;

-- Comprobación:
--   select grupo, count(*) from v_catalogo_estudiante group by grupo;
--   select product_id, etiqueta, status from v_unidades_estudiante where product_id = 26;
