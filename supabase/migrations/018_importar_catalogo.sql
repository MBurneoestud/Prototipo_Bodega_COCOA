-- =====================================================================
--  018 · Importar el catálogo desde el Excel
--  (Spec 34; HU-2.7, CA-2.7.1 a CA-2.7.6; S46, S48, S49, S54; DD-20, DD-31)
--  Se corre después de 017_reserva_admin.sql. Se puede volver a ejecutar sin error.
--
--  Agrega:
--    · importar_catalogo(p_datos, p_aplicar)   revisa o aplica el Excel ya
--      validado por la API, todo o nada, en una sola transacción.
--  No crea tablas ni cambia políticas. Solo la ejecuta la API (service_role).
--
--  p_datos: { categorias: [{ slug, name }],
--             productos:  [{ slug, name, description, category_slug, vendor, model_number }],
--             unidades:   [{ legacy_id, product_slug, serial_number, notes }],
--             items:      [{ legacy_id, product_slug, name, quantity }],
--             kits:       [{ legacy_id, slug, name, description }],
--             contenido:  [{ kit_legacy_id, product_slug, quantity }] }
--  Las referencias (category_slug, product_slug, kit_legacy_id) ya vienen
--  validadas contra el mismo archivo (validarCatalogo).
--
--  Nunca borra productos, unidades, ítems ni kits (S49): una unidad que falta
--  pasa a `baja`. Solo reemplaza el contenido (kit_items) de los kits del archivo.
-- =====================================================================

begin;

create or replace function public.importar_catalogo(
  p_datos   jsonb,
  p_aplicar boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_resumen  jsonb;
  v_bajas    jsonb;
  v_ocupadas jsonb;
  v_u        record;
begin
  -- Nadie aprueba ni da de baja mientras tanto (el candado de 010), y nada
  -- del catálogo cambia a medias.
  perform pg_advisory_xact_lock(hashtext('reservas_aprobar'));
  lock table public.categories, public.products, public.assets,
             public.stock_items, public.kits, public.kit_items
    in share row exclusive mode;

  create temp table if not exists pg_temp.imp_categorias (slug text, name text) on commit drop;
  create temp table if not exists pg_temp.imp_productos (slug text, name text, description text,
    category_slug text, vendor text, model_number text) on commit drop;
  create temp table if not exists pg_temp.imp_unidades (legacy_id integer, product_slug text,
    serial_number text, notes text) on commit drop;
  create temp table if not exists pg_temp.imp_items (legacy_id integer, product_slug text,
    name text, quantity integer) on commit drop;
  create temp table if not exists pg_temp.imp_kits (legacy_id integer, slug text, name text,
    description text) on commit drop;
  create temp table if not exists pg_temp.imp_contenido (kit_legacy_id integer,
    product_slug text, quantity integer) on commit drop;
  truncate pg_temp.imp_categorias, pg_temp.imp_productos, pg_temp.imp_unidades, pg_temp.imp_items, pg_temp.imp_kits, pg_temp.imp_contenido;

  insert into pg_temp.imp_categorias select * from jsonb_to_recordset(
    coalesce(p_datos -> 'categorias', '[]')) as x(slug text, name text);
  insert into pg_temp.imp_productos select * from jsonb_to_recordset(
    coalesce(p_datos -> 'productos', '[]')) as x(slug text, name text,
    description text, category_slug text, vendor text, model_number text);
  insert into pg_temp.imp_unidades select * from jsonb_to_recordset(
    coalesce(p_datos -> 'unidades', '[]')) as x(legacy_id integer,
    product_slug text, serial_number text, notes text);
  insert into pg_temp.imp_items select * from jsonb_to_recordset(
    coalesce(p_datos -> 'items', '[]')) as x(legacy_id integer,
    product_slug text, name text, quantity integer);
  insert into pg_temp.imp_kits select * from jsonb_to_recordset(
    coalesce(p_datos -> 'kits', '[]')) as x(legacy_id integer, slug text,
    name text, description text);
  insert into pg_temp.imp_contenido select * from jsonb_to_recordset(
    coalesce(p_datos -> 'contenido', '[]')) as x(kit_legacy_id integer,
    product_slug text, quantity integer);

  -- Bajas: unidades del catálogo importado (con legacy_id) que no están en el
  -- archivo. Las creadas en la app y las estaciones (DD-20) no se tocan.
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'nombre', p.name || ' #' || a.unit_number)
           order by p.name, a.unit_number), '[]')
    into v_bajas
    from public.assets a
    join public.products p on p.id = a.product_id
   where a.legacy_id is not null
     and a.status <> 'baja'
     and a.space_id is null
     and p.space_id is null
     and not exists (select 1 from pg_temp.imp_unidades u where u.legacy_id = a.legacy_id);

  -- La regla de la baja manual (dar_de_baja_unidad, 010): una reserva activa
  -- o retirada la bloquea, suelta o como pieza de un kit (014).
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', o.asset_id, 'nombre', o.nombre, 'reserva_id', o.reserva_id,
           'inicio', o.inicio, 'estudiante_nombre', o.estudiante_nombre)
           order by o.inicio, o.asset_id), '[]')
    into v_ocupadas
    from (
      select distinct on (b.id)
             b.id as asset_id, b.nombre, r.id as reserva_id, r.inicio,
             coalesce(pf.nombre, r.nota) as estudiante_nombre
        from jsonb_to_recordset(v_bajas) as b(id bigint, nombre text)
        join (select ri.reserva_id, ri.asset_id
                from public.reserva_items ri
               where ri.asset_id is not null
              union
              select ri.reserva_id, kp.asset_id
                from public.reserva_kit_piezas kp
                join public.reserva_items ri on ri.id = kp.reserva_item_id
               where kp.asset_id is not null) u on u.asset_id = b.id
        join public.reservas r on r.id = u.reserva_id
        left join public.perfiles pf on pf.id = r.estudiante_id
       where (r.estado in ('pendiente', 'aprobada') and r.fin > now())
          or r.estado = 'retirada'
       order by b.id, r.inicio
    ) o;

  if jsonb_array_length(v_ocupadas) > 0 then
    return jsonb_build_object('ok', false, 'motivo', 'baja_con_reserva',
      'unidades', v_ocupadas);
  end if;

  v_resumen := jsonb_build_object(
    'categorias', jsonb_build_object(
      'nuevos', (select count(*) from pg_temp.imp_categorias i
                  where not exists (select 1 from public.categories c where c.slug = i.slug)),
      'actualizados', (select count(*) from pg_temp.imp_categorias i
                  where exists (select 1 from public.categories c where c.slug = i.slug))),
    'productos', jsonb_build_object(
      'nuevos', (select count(*) from pg_temp.imp_productos i
                  where not exists (select 1 from public.products p where p.slug = i.slug)),
      'actualizados', (select count(*) from pg_temp.imp_productos i
                  where exists (select 1 from public.products p where p.slug = i.slug))),
    'unidades', jsonb_build_object(
      'nuevos', (select count(*) from pg_temp.imp_unidades i
                  where not exists (select 1 from public.assets a where a.legacy_id = i.legacy_id)),
      'actualizados', (select count(*) from pg_temp.imp_unidades i
                  where exists (select 1 from public.assets a where a.legacy_id = i.legacy_id)),
      'bajas', jsonb_array_length(v_bajas)),
    'items', jsonb_build_object(
      'nuevos', (select count(*) from pg_temp.imp_items i
                  where not exists (select 1 from public.stock_items s where s.legacy_id = i.legacy_id)),
      'actualizados', (select count(*) from pg_temp.imp_items i
                  where exists (select 1 from public.stock_items s where s.legacy_id = i.legacy_id))),
    'kits', jsonb_build_object(
      'nuevos', (select count(*) from pg_temp.imp_kits i
                  where not exists (select 1 from public.kits k where k.legacy_id = i.legacy_id)),
      'actualizados', (select count(*) from pg_temp.imp_kits i
                  where exists (select 1 from public.kits k where k.legacy_id = i.legacy_id))));

  if not coalesce(p_aplicar, false) then
    return jsonb_build_object('ok', true, 'resumen', v_resumen, 'bajas', v_bajas);
  end if;

  -- Solo cambian las columnas del Excel: id, grupo, nivel, inglés, fotos,
  -- número y estado de la unidad se conservan.
  insert into public.categories (slug, name)
  select slug, name from pg_temp.imp_categorias
  on conflict (slug) do update set name = excluded.name;

  insert into public.products (slug, name, description, category_id, vendor, model_number)
  select i.slug, i.name, i.description, c.id, i.vendor, i.model_number
    from pg_temp.imp_productos i
    left join public.categories c on c.slug = i.category_slug
  on conflict (slug) do update
    set name = excluded.name,
        description = excluded.description,
        category_id = excluded.category_id,
        vendor = excluded.vendor,
        model_number = excluded.model_number;

  -- De una en una: asignar_numero_unidad (001) da el siguiente número de su
  -- producto a cada unidad nueva. Una unidad existente no cambia de producto,
  -- porque eso cambiaría su número.
  for v_u in
    select i.*, p.id as product_id, p.name as product_name
      from pg_temp.imp_unidades i
      join public.products p on p.slug = i.product_slug
     order by i.legacy_id
  loop
    update public.assets
       set serial_number = v_u.serial_number,
           notes = v_u.notes
     where legacy_id = v_u.legacy_id;
    if not found then
      insert into public.assets (legacy_id, product_id, name, serial_number, notes)
      values (v_u.legacy_id, v_u.product_id, v_u.product_name,
              v_u.serial_number, v_u.notes);
    end if;
  end loop;

  insert into public.stock_items (legacy_id, product_id, name, quantity)
  select i.legacy_id, p.id, i.name, i.quantity
    from pg_temp.imp_items i
    join public.products p on p.slug = i.product_slug
  on conflict (legacy_id) do update
    set product_id = excluded.product_id,
        name = excluded.name,
        quantity = excluded.quantity;

  insert into public.kits (legacy_id, slug, name, description)
  select legacy_id, slug, name, description from pg_temp.imp_kits
  on conflict (legacy_id) do update
    set slug = excluded.slug,
        name = excluded.name,
        description = excluded.description;

  -- El contenido de cada kit del archivo se reemplaza entero.
  delete from public.kit_items ki
   using public.kits k
   where ki.kit_id = k.id
     and k.legacy_id in (select legacy_id from pg_temp.imp_kits);

  insert into public.kit_items (kit_id, product_id, quantity, source)
  select k.id, p.id, i.quantity, 'excel'
    from pg_temp.imp_contenido i
    join public.kits k on k.legacy_id = i.kit_legacy_id
    join public.products p on p.slug = i.product_slug;

  update public.assets
     set status = 'baja'
   where id in (select (b ->> 'id')::bigint from jsonb_array_elements(v_bajas) b);

  return jsonb_build_object('ok', true, 'resumen', v_resumen, 'bajas', v_bajas);
end
$$;

-- Solo la llama la API con la clave secreta (S54).
revoke execute on function public.importar_catalogo(jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.importar_catalogo(jsonb, boolean)
  to service_role;

commit;
