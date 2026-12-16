-- Spec 42 (HU-1.8, RN-42, S50): v_kits con los textos en inglés.
-- Igual a la de catalogo_completo_estudiantes/catalogo.sql, con dos cambios:
-- `description_en` al final y `product_en` en cada elemento de `items`.
-- Si se vuelve a correr catalogo.sql, recrea v_kits sin ellos: aplicar esta otra vez.
-- `create or replace view` conserva los permisos de la 006 y la 021.

create or replace view public.v_kits with (security_invoker = true) as
select k.id, k.name, k.slug, k.description, k.image_url, k.available_count,
       coalesce(jsonb_agg(jsonb_build_object(
         'product_id', ki.product_id, 'product', p.name,
         'asset_id', ki.asset_id, 'quantity', ki.quantity,
         'product_en', p.name_en) order by p.name)
         filter (where ki.id is not null), '[]') as items,
       k.description_en
from public.kits k
left join public.kit_items ki on ki.kit_id = k.id
left join public.products p on p.id = ki.product_id
group by k.id;
