-- =====================================================================
--  021 · Catálogo completo del profesor (catalogo_completo_estudiantes/)
--  Se corre DESPUÉS de catalogo_completo_estudiantes/catalogo.sql y de la
--  001. Se puede volver a ejecutar sin error. Si se vuelve a restaurar el
--  catálogo, se corren otra vez la 001 y esta.
--
--  catalogo.sql borra y recrea las tablas del catálogo (drop ... cascade).
--  La 001 se puede volver a correr tal cual; de la 005 a la 014 no, porque
--  sus funciones cambiaron de firma después (la 005 falla con
--  conflictos_reserva). Aquí va solo lo que la restauración borra de ellas:
--    · llaves foráneas hacia el catálogo             (005, 013, 014)
--    · permisos de la API (service_role)             (006, 010)
--    · products.nivel y máximo dos fotos             (010)
--    · products.space_id                             (012)
--  Y lo propio del catálogo completo:
--    · inglés de las 4 categorías nuevas             (S50)
--    · las salas pasan a spaces                      (S52, RN-33)
-- =====================================================================

begin;

-- ------------------------------------------------------------ llaves (005)
alter table public.reserva_items drop constraint if exists reserva_items_asset_fk;
alter table public.reserva_items add constraint reserva_items_asset_fk
  foreign key (asset_id) references public.assets(id);
alter table public.reserva_items drop constraint if exists reserva_items_product_fk;
alter table public.reserva_items add constraint reserva_items_product_fk
  foreign key (product_id) references public.products(id);
alter table public.reserva_items drop constraint if exists reserva_items_kit_fk;
alter table public.reserva_items add constraint reserva_items_kit_fk
  foreign key (kit_id) references public.kits(id);

-- ------------------------------------------------------------ llaves (013)
alter table public.horarios_especiales drop constraint if exists horarios_especiales_product_fk;
delete from public.horarios_especiales h
 where h.product_id is not null
   and not exists (select 1 from public.products p where p.id = h.product_id);
alter table public.horarios_especiales add constraint horarios_especiales_product_fk
  foreign key (product_id) references public.products(id) on delete cascade;

-- ------------------------------------------------------------ llaves (014)
alter table public.reserva_kit_piezas drop constraint if exists reserva_kit_piezas_asset_fk;
alter table public.reserva_kit_piezas drop constraint if exists reserva_kit_piezas_product_fk;
delete from public.reserva_kit_piezas k
 where (k.asset_id is not null
        and not exists (select 1 from public.assets a where a.id = k.asset_id))
    or (k.product_id is not null
        and not exists (select 1 from public.products p where p.id = k.product_id));
alter table public.reserva_kit_piezas add constraint reserva_kit_piezas_asset_fk
  foreign key (asset_id) references public.assets(id) on delete cascade;
alter table public.reserva_kit_piezas add constraint reserva_kit_piezas_product_fk
  foreign key (product_id) references public.products(id) on delete cascade;

-- ------------------------------------------------------------ nivel y fotos (010)
alter table public.products add column if not exists nivel smallint;
alter table public.products drop constraint if exists products_nivel_check;
alter table public.products add constraint products_nivel_check
  check (nivel is null or nivel between 1 and 3);

drop trigger if exists product_images_maximo_dos on public.product_images;
create trigger product_images_maximo_dos
  before insert on public.product_images
  for each row execute function public.limitar_fotos_producto();

-- ------------------------------------------------------------ space_id (012)
alter table public.products add column if not exists space_id bigint
  references public.spaces(id);
create unique index if not exists products_space_uk
  on public.products (space_id) where space_id is not null;

-- ------------------------------------------------------------ permisos de la API (006, 010)
grant select on public.v_catalogo_estudiante, public.v_unidades_estudiante,
  public.v_kits, public.kits, public.kit_items, public.products
  to service_role;
grant select on public.categories, public.stock_items, public.product_images
  to service_role;
grant select (id, product_id, name, serial_number, status, unit_number, space_id)
  on public.assets to service_role;
grant insert (product_id, name, serial_number, status) on public.assets
  to service_role;
grant update (serial_number, status) on public.assets to service_role;
grant update (name, name_en, description, description_en, category_id, nivel)
  on public.products to service_role;
grant insert, update, delete on public.product_images to service_role;

-- ------------------------------------------------------------ categorías nuevas (S50)
update public.categories c
   set name_en = t.name_en
  from (values
    ('default',             'Other'),
    ('maquina',             'Machines'),
    ('sala-ms-204',         'Room MS-204'),
    ('salas-de-proyeccion', 'Screening Rooms')
  ) as t(slug, name_en)
 where c.slug = t.slug
   and c.name_en is null;

-- ------------------------------------------------------------ salas a spaces (S52)
-- «Editora» (sala-ms-204) son las 15 computadoras del Laboratorio MS-204: cada
-- una es una estación (RN-33), como las que crea agregar_estacion().
update public.products p
   set space_id = s.id
  from public.spaces s, public.categories c
 where s.name = 'Laboratorio MS-204'
   and c.slug = 'sala-ms-204'
   and p.category_id = c.id
   and p.slug = 'editora'
   and p.space_id is null;

update public.assets a
   set space_id = p.space_id
  from public.products p
 where p.id = a.product_id
   and p.slug = 'editora'
   and p.space_id is not null
   and a.space_id is null;

-- «MS-001-B» (salas-de-proyeccion) es un aula: pasa a spaces y su unidad sale
-- del catálogo de equipos con 'baja' (no se borra, S48).
insert into public.spaces (name, description)
select p.name, p.description
  from public.products p
  join public.categories c on c.id = p.category_id
 where c.slug = 'salas-de-proyeccion'
on conflict (name) do nothing;

update public.assets a
   set status = 'baja'
  from public.products p
  join public.categories c on c.id = p.category_id
 where p.id = a.product_id
   and c.slug = 'salas-de-proyeccion'
   and a.status <> 'baja';

commit;
