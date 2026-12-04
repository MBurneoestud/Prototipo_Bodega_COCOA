-- Verificación de 011_kits.sql (Spec 22, CA-22.9; CA-2.3.1 a CA-2.3.3, S54).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja kits,
-- contenido, usuarios ni perfiles. Las funciones se llaman como la API
-- (service_role). Los productos se buscan por nombre en el catálogo demo.
-- Esperado: una fila por clave con
--   22.9_1_creado          = ok=true|slug=kit-sony-pxw-z90v-3|name_en=null|1/1
--   22.9_1_v_kits          = Sony PXW-Z90V x1, Trípode Manfrotto MVH500A x1
--   22.9_1_source          = panel
--   22.9_2_quitados        = ["Trípode Manfrotto MVH500A"]
--   22.9_2_v_kits          = Sony PXW-Z90V x3   (dos líneas repetidas, sumadas)
--   22.9_3_sin_nombre      = incompleto|kits=igual
--   22.9_3_sin_componentes = incompleto|kits=igual
--   22.9_3_repetido        = nombre_repetido   («kit sony pxw-z90v #1», del demo)
--   22.9_3_invalido        = componente_invalido|componente_invalido|componente_invalido
--   22.9_4_unidades_fijas  = unidades_fijas|igual
--   22.9_4_no_existe       = no_existe
--   22.9_5_insert_kits     = 42501
--   22.9_5_insert_items    = 42501
--   22.9_5_guardar_kit     = 42501
--   22.9_5_cambiar_foto    = 42501
--   22.9_6_permisos        = service_role=t|t authenticated=f|f anon=f|f
--   22.9_6_foto            = 478365.jpg|kits/1/x.jpg|null
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000002e2', 'verif.kit@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000002e2', 'verif.kit@estud.usfq.edu.ec', 'Verif Kit', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;
create temp table p on commit drop as
select (select id from public.products where name = 'Sony PXW-Z90V') as camara,
       (select id from public.products where name = 'Trípode Manfrotto MVH500A') as tripode,
       (select count(*) from public.kits) as kits_antes;
grant all on resultado, p to service_role, authenticated;

-- Caso 1: crear «KIT Sony PXW-Z90V #3» con cámara y trípode.
set local role service_role;
create temp table r1 on commit drop as
select public.guardar_kit(null, '  KIT Sony PXW-Z90V #3 ', null, null,
         jsonb_build_array(
           jsonb_build_object('producto_id', (select camara from p), 'cantidad', 1),
           jsonb_build_object('producto_id', (select tripode from p), 'cantidad', 1))) as r;
reset role;

insert into resultado
select '22.9_1_creado',
       'ok=' || (r->>'ok') || '|slug=' || k.slug || '|name_en=' || coalesce(k.name_en, 'null')
       || '|' || k.total_count || '/' || k.available_count
  from r1 join public.kits k on k.id = (r->>'id')::bigint;

insert into resultado
select '22.9_1_v_kits', string_agg((i->>'product') || ' x' || (i->>'quantity'), ', ' order by i->>'product')
  from r1, public.v_kits v, jsonb_array_elements(v.items) i
 where v.id = (r->>'id')::bigint;

insert into resultado
select '22.9_1_source', string_agg(distinct source, ',')
  from public.kit_items where kit_id = (select (r->>'id')::bigint from r1);

-- Caso 2: guardarlo sin el trípode y con la cámara repetida (1 + 2).
set local role service_role;
create temp table r2 on commit drop as
select public.guardar_kit((select (r->>'id')::bigint from r1), 'KIT Sony PXW-Z90V #3', null, null,
         jsonb_build_array(
           jsonb_build_object('producto_id', (select camara from p), 'cantidad', 1),
           jsonb_build_object('producto_id', (select camara from p), 'cantidad', 2))) as r;
reset role;

insert into resultado select '22.9_2_quitados', (r->'quitados')::text from r2;

insert into resultado
select '22.9_2_v_kits', string_agg((i->>'product') || ' x' || (i->>'quantity'), ', ')
  from r1, public.v_kits v, jsonb_array_elements(v.items) i
 where v.id = (r->>'id')::bigint;

-- Caso 3: sin nombre, sin componentes, nombre repetido y componentes inválidos.
set local role service_role;
create temp table r3 on commit drop as
select public.guardar_kit(null, '   ', null, null,
         jsonb_build_array(jsonb_build_object('producto_id', (select camara from p), 'cantidad', 1))) as sin_nombre,
       public.guardar_kit(null, 'Verif sin componentes', null, null, '[]'::jsonb) as sin_comp,
       public.guardar_kit(null, 'kit sony pxw-z90v #1', null, null,
         jsonb_build_array(jsonb_build_object('producto_id', (select camara from p), 'cantidad', 1))) as repetido,
       public.guardar_kit(null, 'Verif inválido', null, null,
         '[{"producto_id": 999999999, "cantidad": 1}]'::jsonb) as inv_producto,
       public.guardar_kit(null, 'Verif inválido', null, null,
         jsonb_build_array(jsonb_build_object('producto_id', (select camara from p), 'cantidad', 0))) as inv_cero,
       public.guardar_kit(null, 'Verif inválido', null, null,
         '[{"producto_id": "abc", "cantidad": "x"}]'::jsonb) as inv_forma;
reset role;

insert into resultado
select '22.9_3_sin_nombre', (sin_nombre->>'motivo') || '|kits=' ||
       case when (select count(*) from public.kits) = (select kits_antes from p) + 1 then 'igual' else 'cambió' end
  from r3;
insert into resultado
select '22.9_3_sin_componentes', (sin_comp->>'motivo') || '|kits=' ||
       case when not exists (select 1 from public.kits where name = 'Verif sin componentes') then 'igual' else 'cambió' end
  from r3;
insert into resultado select '22.9_3_repetido', repetido->>'motivo' from r3;
insert into resultado
select '22.9_3_invalido', concat_ws('|', inv_producto->>'motivo', inv_cero->>'motivo', inv_forma->>'motivo') from r3;

-- Caso 4: un kit con una unidad fija (asset_id) no se edita; uno que no existe.
update public.kit_items
   set asset_id = (select min(a.id) from public.assets a where a.product_id = (select camara from p))
 where kit_id = (select (r->>'id')::bigint from r1);

set local role service_role;
create temp table r4 on commit drop as
select public.guardar_kit((select (r->>'id')::bigint from r1), 'Verif cambiado', null, null,
         jsonb_build_array(jsonb_build_object('producto_id', (select tripode from p), 'cantidad', 1))) as fijas,
       public.guardar_kit(999999999, 'Verif', null, null,
         jsonb_build_array(jsonb_build_object('producto_id', (select camara from p), 'cantidad', 1))) as no_existe;
reset role;

insert into resultado
select '22.9_4_unidades_fijas', (fijas->>'motivo') || '|' ||
       case when k.name = 'KIT Sony PXW-Z90V #3'
             and (select count(*) from public.kit_items ki where ki.kit_id = k.id and ki.product_id = (select camara from p)) = 1
            then 'igual' else 'cambió' end
  from r4, r1 join public.kits k on k.id = (r1.r->>'id')::bigint;
insert into resultado select '22.9_4_no_existe', no_existe->>'motivo' from r4;

-- Caso 5: un estudiante no escribe en kits ni kit_items, ni ejecuta las funciones (S54).
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000002e2","email":"verif.kit@estud.usfq.edu.ec","role":"authenticated"}';

do $$
begin
  begin
    insert into public.kits (name, slug) values ('Verif Hack', 'verif-hack');
    insert into resultado values ('22.9_5_insert_kits', 'se insertó');
  exception when others then
    insert into resultado values ('22.9_5_insert_kits', sqlstate);
  end;

  begin
    insert into public.kit_items (kit_id, product_id, quantity)
    select (select min(id) from public.kits), camara, 1 from p;
    insert into resultado values ('22.9_5_insert_items', 'se insertó');
  exception when others then
    insert into resultado values ('22.9_5_insert_items', sqlstate);
  end;

  begin
    perform public.guardar_kit(null, 'Verif Hack', null, null, '[]'::jsonb);
    insert into resultado values ('22.9_5_guardar_kit', 'se ejecutó');
  exception when others then
    insert into resultado values ('22.9_5_guardar_kit', sqlstate);
  end;

  begin
    perform public.cambiar_foto_kit(1, null, null);
    insert into resultado values ('22.9_5_cambiar_foto', 'se ejecutó');
  exception when others then
    insert into resultado values ('22.9_5_cambiar_foto', sqlstate);
  end;
end $$;

reset role;

-- Caso 6: permisos de las funciones y cambiar_foto_kit sobre el kit #1 del demo.
insert into resultado
select '22.9_6_permisos', string_agg(r || '=' ||
         left(has_function_privilege(r, 'public.guardar_kit(bigint, text, text, text, jsonb)', 'execute')::text, 1) || '|' ||
         left(has_function_privilege(r, 'public.cambiar_foto_kit(bigint, text, text)', 'execute')::text, 1), ' ')
  from unnest(array['service_role', 'authenticated', 'anon']) r;

set local role service_role;
create temp table r6 on commit drop as
select k.id,
       public.cambiar_foto_kit(k.id, 'kits/1/x.jpg', 'https://x/kits/1/x.jpg') as primera,
       null::text as segunda
  from public.kits k where k.name = 'KIT Sony PXW-Z90V #1';
update r6 set segunda = public.cambiar_foto_kit(id, null, 'ignorada');
reset role;

insert into resultado
select '22.9_6_foto', r6.primera || '|' || r6.segunda || '|' || coalesce(k.image_url, 'null')
  from r6 join public.kits k on k.id = r6.id;

select clave, valor from resultado order by clave;

rollback;
