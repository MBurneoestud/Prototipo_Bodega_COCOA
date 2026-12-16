-- 021 · Catálogo completo: lo que borró catalogo.sql está de vuelta y las
-- salas están en spaces. Solo lectura.
--
-- Esperado (2026-12-16): catalogo_est=497, unidades_est=964, kits=81,
-- cat_incompletas=0, fks_7=7, assets_publica_0=0, admin_gestiona_8=8,
-- triggers_2=2, sr_cat=true, sr_costo_false=false, anon_assets_false=false,
-- estaciones_ms204=15, ms001b_en_equipos_0=0, espacio_ms001b=1.
select
 (select count(*) from public.v_catalogo_estudiante) catalogo_est,
 (select count(*) from public.v_unidades_estudiante) unidades_est,
 (select count(*) from public.v_kits) kits,
 (select count(*) from public.categories where name_en is null or grupo is null) cat_incompletas,
 (select count(*) from pg_constraint where conname in (
    'reserva_items_asset_fk', 'reserva_items_product_fk', 'reserva_items_kit_fk',
    'reserva_items_space_fk', 'horarios_especiales_product_fk',
    'reserva_kit_piezas_asset_fk', 'reserva_kit_piezas_product_fk')) fks_7,
 (select count(*) from pg_policies where tablename = 'assets' and policyname = 'lectura publica') assets_publica_0,
 (select count(*) from pg_policies where policyname = 'admin gestiona') admin_gestiona_8,
 (select count(*) from information_schema.triggers
   where trigger_name in ('assets_numero_unidad', 'product_images_maximo_dos')) triggers_2,
 has_table_privilege('service_role', 'public.v_catalogo_estudiante', 'select') sr_cat,
 has_column_privilege('service_role', 'public.assets', 'cost_price', 'select') sr_costo_false,
 has_table_privilege('anon', 'public.assets', 'select') anon_assets_false,
 (select count(*) from public.assets
   where space_id = (select id from public.spaces where name = 'Laboratorio MS-204')) estaciones_ms204,
 (select count(*) from public.v_catalogo_estudiante where name = 'MS-001-B') ms001b_en_equipos_0,
 (select count(*) from public.spaces where name = 'MS-001-B') espacio_ms001b;
