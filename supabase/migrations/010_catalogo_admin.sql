-- =====================================================================
--  010 · Catálogo del panel: productos y unidades (Spec 21; HU-2.2)
--  Se corre después de 009_modificar_reserva.sql. Se puede volver a
--  ejecutar sin error. Si se restaura el catálogo (catalogo_demo.sql), hay
--  que volver a correrlo después de la 001 y la 006 (S48): la restauración
--  borra la columna, el trigger y los permisos de aquí.
--
--  Agrega:
--    · products.nivel                     (S55, de 1 a 3 o nulo)
--    · máximo dos fotos por producto      (RN-34; no toca las 3 del demo, S13)
--    · crear_producto()                   (CA-2.2.1, CA-2.2.8; S53)
--    · dar_de_baja_unidad()               (CA-2.2.4; S49)
--    · permisos de la API (service_role) sobre el catálogo
--
--  La spec la llamaba 009, pero ese número ya lo usó la Spec 20.
--  No crea tablas ni cambia políticas: el admin ya escribe en el catálogo con
--  "admin gestiona" (001) y el estudiante sigue sin poder escribir (S54).
-- =====================================================================

begin;

-- ------------------------------------------------------------ nivel (S55)
alter table public.products add column if not exists nivel smallint;
alter table public.products drop constraint if exists products_nivel_check;
alter table public.products add constraint products_nivel_check
  check (nivel is null or nivel between 1 and 3);

-- ------------------------------------------------------------ fotos (RN-34)
-- Solo al insertar: los tres productos del demo con tres fotos quedan igual.
create or replace function public.limitar_fotos_producto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serializa las fotos del mismo producto: dos inserciones a la vez no pasan de dos.
  perform pg_advisory_xact_lock(hashtext('product_images'), new.product_id::int);
  if (select count(*) from public.product_images i
       where i.product_id = new.product_id) >= 2 then
    raise exception 'máximo dos fotos' using errcode = '23514';
  end if;
  return new;
end
$$;

drop trigger if exists product_images_maximo_dos on public.product_images;
create trigger product_images_maximo_dos
  before insert on public.product_images
  for each row execute function public.limitar_fotos_producto();

-- ------------------------------------------------------------ crear_producto
-- Crea el producto con un slug único y sus p_unidades unidades, #1 a #N,
-- todas disponibles (el número lo pone asignar_numero_unidad, S53).
create or replace function public.crear_producto(
  p_nombre         text,
  p_nombre_en      text,
  p_descripcion    text,
  p_descripcion_en text,
  p_categoria      bigint,
  p_nivel          smallint,
  p_unidades       integer
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  v_n    integer := 1;
  v_id   bigint;
begin
  if p_unidades is null or p_unidades not between 1 and 50 then
    raise exception 'crear_producto: entre 1 y 50 unidades' using errcode = '23514';
  end if;

  -- «Grabadora Zoom H6» → grabadora-zoom-h6 (sin tildes, con guiones).
  v_base := trim(both '-' from regexp_replace(
              lower(translate(trim(p_nombre), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')),
              '[^a-z0-9]+', '-', 'g'));
  if v_base = '' then v_base := 'producto'; end if;
  v_slug := v_base;
  while exists (select 1 from public.products p where p.slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.products
    (name, name_en, slug, description, description_en, category_id, nivel)
  values
    (trim(p_nombre), p_nombre_en, v_slug, p_descripcion, p_descripcion_en,
     p_categoria, p_nivel)
  returning id into v_id;

  -- Una por fila, en orden, para que el trigger numere #1, #2…
  for i in 1 .. p_unidades loop
    insert into public.assets (product_id, name, status)
    values (v_id, trim(p_nombre), 'disponible');
  end loop;

  return v_id;
end
$$;

-- ------------------------------------------------------------ dar_de_baja_unidad
-- Pone la unidad en 'baja' si no está en una reserva pendiente o aprobada que
-- no terminó, ni en una retirada. La fila y sus reserva_items se conservan (S49).
create or replace function public.dar_de_baja_unidad(p_asset_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_res    record;
begin
  -- El mismo candado que las aprobaciones: nadie la aprueba mientras tanto.
  perform pg_advisory_xact_lock(hashtext('reservas_aprobar'));

  select a.status into v_status
    from public.assets a
   where a.id = p_asset_id
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no_existe');
  end if;
  if v_status = 'baja' then
    return jsonb_build_object('ok', false, 'motivo', 'ya_baja');
  end if;

  select r.id, r.inicio, pf.nombre
    into v_res
    from public.reserva_items ri
    join public.reservas r on r.id = ri.reserva_id
    left join public.perfiles pf on pf.id = r.estudiante_id
   where ri.asset_id = p_asset_id
     and ((r.estado in ('pendiente', 'aprobada') and r.fin > now())
          or r.estado = 'retirada')
   order by r.inicio
   limit 1;

  if found then
    return jsonb_build_object('ok', false, 'motivo', 'en_reserva',
      'reserva_id', v_res.id, 'inicio', v_res.inicio,
      'estudiante_nombre', v_res.nombre);
  end if;

  update public.assets set status = 'baja' where id = p_asset_id;
  return jsonb_build_object('ok', true);
end
$$;

-- Solo las llama la API con la clave secreta.
revoke execute on function
  public.crear_producto(text, text, text, text, bigint, smallint, integer),
  public.dar_de_baja_unidad(bigint)
  from public, anon, authenticated;
grant execute on function
  public.crear_producto(text, text, text, text, bigint, smallint, integer),
  public.dar_de_baja_unidad(bigint)
  to service_role;

-- ------------------------------------------------------------ permisos de la API
-- service_role no recibe permisos automáticos en este proyecto (ver 006). Las
-- unidades solo con las columnas que usa el panel: nunca costo, AIN ni notas.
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

commit;
