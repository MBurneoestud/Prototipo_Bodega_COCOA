-- Verificaciones de la migración 025 (Spec 42). Solo lectura.

-- CA-42.12: debe devolver 1 fila con tiene_description_en = true y security_invoker = true.
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'v_kits'
      and column_name = 'description_en'
  ) as tiene_description_en,
  coalesce('security_invoker=true' = any (c.reloptions), false) as security_invoker
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'v_kits';

-- CA-42.12: debe devolver 0 filas (todo elemento de items tiene la clave product_en).
select k.id, e
from public.v_kits k, jsonb_array_elements(k.items) e
where not (e ? 'product_en');

-- CA-42.12: columnas en el mismo orden que catalogo.sql, más description_en al final.
-- Debe devolver: id, name, slug, description, image_url, available_count, items, description_en.
select string_agg(column_name, ', ' order by ordinal_position) as columnas
from information_schema.columns
where table_schema = 'public' and table_name = 'v_kits';

-- Permisos sin cambios (006 y 021). Debe devolver lo mismo que antes de la migración:
-- anon, authenticated y service_role: REFERENCES,SELECT,TRIGGER,TRUNCATE;
-- postgres: DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE.
select grantee, string_agg(privilege_type, ',' order by privilege_type) as permisos
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'v_kits'
group by grantee
order by grantee;
