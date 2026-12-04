-- =====================================================================
--  011 · Kits del panel (Spec 22; HU-2.3; RN-31, S1, S50, S54)
--  Se corre después de 010_catalogo_admin.sql. Se puede volver a ejecutar
--  sin error. Si se restaura el catálogo (catalogo_demo.sql), hay que volver
--  a correrlo después de la 001, la 006 y la 010 (S48).
--
--  Agrega:
--    · guardar_kit()       crea o edita un kit y reescribe su contenido
--    · cambiar_foto_kit()  cambia o quita la foto y devuelve la anterior
--
--  La spec la llamaba 010, pero ese número ya lo usó la Spec 21.
--  No crea tablas ni cambia políticas: kits y kit_items ya tienen RLS, con
--  escritura solo del admin ("admin gestiona", 001). La API escribe solo a
--  través de estas funciones, que ejecuta solo service_role.
-- =====================================================================

begin;

-- ------------------------------------------------------------ guardar_kit
-- p_kit_id nulo crea el kit; si no, lo edita. p_componentes es
-- [{ "producto_id": 24, "cantidad": 1 }, …]; un producto repetido se suma.
-- Responde { ok: true, id, quitados: [nombres] } o { ok: false, motivo }.
create or replace function public.guardar_kit(
  p_kit_id         bigint,
  p_nombre         text,
  p_descripcion    text,
  p_descripcion_en text,
  p_componentes    jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_nombre   text := trim(coalesce(p_nombre, ''));
  v_base     text;
  v_slug     text;
  v_n        integer := 1;
  v_id       bigint := p_kit_id;
  v_quitados jsonb;
begin
  -- Dos admins creando o renombrando a la vez no repiten el nombre.
  perform pg_advisory_xact_lock(hashtext('kits_nombre'));

  -- 1. El kit editado existe y queda bloqueado.
  if v_id is not null then
    perform 1 from public.kits k where k.id = v_id for update;
    if not found then
      return jsonb_build_object('ok', false, 'motivo', 'no_existe');
    end if;
  end if;

  -- 2. Nombre y al menos un componente.
  if v_nombre = '' or length(v_nombre) > 120
     -- Entre paréntesis: PL/pgSQL corta la condición del IF en el primer THEN suelto.
     or (case when jsonb_typeof(p_componentes) = 'array'
              then jsonb_array_length(p_componentes) = 0
              else true end) then
    return jsonb_build_object('ok', false, 'motivo', 'incompleto');
  end if;

  -- 3. Nombre único (sin distinguir mayúsculas) y componentes válidos.
  if exists (select 1 from public.kits k
              where lower(trim(k.name)) = lower(v_nombre)
                and k.id is distinct from v_id) then
    return jsonb_build_object('ok', false, 'motivo', 'nombre_repetido');
  end if;

  -- Primero la forma (SQL no garantiza el orden de un OR), después los valores.
  if exists (
       select 1 from jsonb_array_elements(p_componentes) e
        where jsonb_typeof(e) <> 'object'
           or coalesce(e->>'producto_id', '') !~ '^[1-9][0-9]{0,17}$'
           or coalesce(e->>'cantidad', '') !~ '^[0-9]{1,3}$') then
    return jsonb_build_object('ok', false, 'motivo', 'componente_invalido');
  end if;
  if exists (
       select 1 from jsonb_array_elements(p_componentes) e
        where (e->>'cantidad')::integer not between 1 and 50
           or not exists (select 1 from public.products p
                           where p.id = (e->>'producto_id')::bigint))
     or exists (
       select 1 from jsonb_array_elements(p_componentes) e
        group by (e->>'producto_id')::bigint
       having sum((e->>'cantidad')::integer) > 50) then
    return jsonb_build_object('ok', false, 'motivo', 'componente_invalido');
  end if;

  -- 4. Las unidades fijas (asset_id, S1) todavía no se editan desde el panel.
  if v_id is not null and exists (select 1 from public.kit_items ki
                                   where ki.kit_id = v_id
                                     and ki.asset_id is not null) then
    return jsonb_build_object('ok', false, 'motivo', 'unidades_fijas');
  end if;

  -- 5. Slug único como en crear_producto: «KIT Sony PXW-Z90V #3» → kit-sony-pxw-z90v-3.
  v_base := trim(both '-' from regexp_replace(
              lower(translate(v_nombre, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')),
              '[^a-z0-9]+', '-', 'g'));
  if v_base = '' then v_base := 'kit'; end if;
  v_slug := v_base;
  while exists (select 1 from public.kits k
                 where k.slug = v_slug and k.id is distinct from v_id) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  if v_id is null then
    insert into public.kits
      (name, name_en, slug, description, description_en,
       total_count, available_count)
    values
      (v_nombre, null, v_slug, p_descripcion, p_descripcion_en, 1, 1)
    returning id into v_id;
  else
    update public.kits
       set name = v_nombre, slug = v_slug,
           description = p_descripcion, description_en = p_descripcion_en
     where id = v_id;
  end if;

  -- 6. Los productos que salen del kit, antes de reescribir su contenido.
  select coalesce(jsonb_agg(p.name order by p.name), '[]'::jsonb)
    into v_quitados
    from public.products p
   where p.id in (select ki.product_id from public.kit_items ki
                   where ki.kit_id = v_id)
     and p.id not in (select (e->>'producto_id')::bigint
                        from jsonb_array_elements(p_componentes) e);

  delete from public.kit_items where kit_id = v_id;
  -- En el orden del formulario: el panel lista el contenido por kit_items.id.
  insert into public.kit_items (kit_id, product_id, quantity, source)
  select v_id, x.producto, sum(x.cantidad), 'panel'
    from (select (t.e->>'producto_id')::bigint as producto,
                 (t.e->>'cantidad')::integer  as cantidad,
                 t.n
            from jsonb_array_elements(p_componentes) with ordinality as t(e, n)) x
   group by x.producto
   order by min(x.n);

  -- 7.
  return jsonb_build_object('ok', true, 'id', v_id, 'quitados', v_quitados);
end
$$;

-- ------------------------------------------------------------ cambiar_foto_kit
-- Guarda la foto nueva (o la quita, con p_ruta nula) y devuelve la ruta
-- anterior, para que la API borre el archivo si lo subió el panel.
create or replace function public.cambiar_foto_kit(
  p_kit_id bigint,
  p_ruta   text,
  p_url    text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_anterior text;
begin
  select k.image_path into v_anterior
    from public.kits k
   where k.id = p_kit_id
     for update;

  update public.kits
     set image_path = p_ruta,
         image_url  = case when p_ruta is null then null else p_url end
   where id = p_kit_id;

  return v_anterior;
end
$$;

-- Solo las llama la API con la clave secreta.
revoke execute on function
  public.guardar_kit(bigint, text, text, text, jsonb),
  public.cambiar_foto_kit(bigint, text, text)
  from public, anon, authenticated;
grant execute on function
  public.guardar_kit(bigint, text, text, text, jsonb),
  public.cambiar_foto_kit(bigint, text, text)
  to service_role;

commit;
