-- =====================================================================
--  012 · Espacios y estaciones del panel (Spec 23; HU-2.4; RN-32, RN-33,
--  S48, S53, S54)
--  Se corre después de 011_kits.sql. Se puede volver a ejecutar sin error.
--  Si se restaura el catálogo (catalogo_demo.sql), hay que volver a correrlo
--  después de la 001, la 006, la 010 y la 011 (S48): la restauración recrea
--  products sin la columna space_id.
--
--  Agrega:
--    · products.space_id     el producto de las estaciones de un espacio
--    · agregar_estacion()    crea la estación (y el producto, la primera vez)
--    · permisos de la API (service_role) para escribir en spaces
--
--  La spec la llamaba 011, pero ese número ya lo usó la Spec 22.
--  No crea tablas ni cambia políticas: spaces ya tiene RLS, con lectura para
--  los usuarios con sesión y escritura solo del admin ("admin gestiona", 001).
-- =====================================================================

begin;

-- ------------------------------------------------------------ products.space_id
alter table public.products add column if not exists space_id bigint
  references public.spaces(id);
create unique index if not exists products_space_uk
  on public.products (space_id) where space_id is not null;

-- ------------------------------------------------------------ agregar_estacion
-- Responde { ok: true, id, numero } o { ok: false, motivo: 'no_existe' }.
create or replace function public.agregar_estacion(
  p_space_id bigint,
  p_serie    text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_nombre   text;
  v_producto bigint;
  v_base     text;
  v_slug     text;
  v_n        integer := 1;
  v_id       bigint;
  v_numero   integer;
begin
  -- 1. El espacio existe, no está de baja y queda bloqueado: dos admins
  --    agregando a la vez no crean dos productos.
  select s.name into v_nombre
    from public.spaces s
   where s.id = p_space_id
     and s.status <> 'baja'
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no_existe');
  end if;

  -- 2. El producto de las estaciones, o uno nuevo sin categoría.
  select p.id into v_producto
    from public.products p
   where p.space_id = p_space_id;

  if v_producto is null then
    -- Slug como en crear_producto: «Estación · Laboratorio MS-204» → estacion-laboratorio-ms-204.
    v_base := trim(both '-' from regexp_replace(
                lower(translate('Estación · ' || v_nombre,
                                'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')),
                '[^a-z0-9]+', '-', 'g'));
    if v_base = '' then v_base := 'estacion'; end if;
    v_slug := v_base;
    while exists (select 1 from public.products p where p.slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;

    insert into public.products (name, slug, category_id, space_id)
    values ('Estación · ' || v_nombre, v_slug, null, p_space_id)
    returning id into v_producto;
  end if;

  -- 3. El número lo pone asignar_numero_unidad, contando las de baja (S53).
  insert into public.assets (product_id, name, serial_number, status, space_id)
  values (v_producto, 'Estación', nullif(trim(p_serie), ''), 'disponible',
          p_space_id)
  returning id, unit_number into v_id, v_numero;

  -- 4.
  return jsonb_build_object('ok', true, 'id', v_id, 'numero', v_numero);
end
$$;

-- Solo la llama la API con la clave secreta.
revoke execute on function public.agregar_estacion(bigint, text)
  from public, anon, authenticated;
grant execute on function public.agregar_estacion(bigint, text)
  to service_role;

-- ------------------------------------------------------------ permisos de la API
-- service_role no recibe permisos automáticos en este proyecto (ver 006).
-- Nunca borra espacios ni cambia su estado desde la API (fuera de alcance).
grant insert (name, name_en, description, description_en,
              solo_profesores_admin)
  on public.spaces to service_role;
grant update (name, name_en, description, description_en,
              solo_profesores_admin, image_path)
  on public.spaces to service_role;

commit;
