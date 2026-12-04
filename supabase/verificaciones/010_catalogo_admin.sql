-- Verificación de 010_catalogo_admin.sql (Spec 21, CA-21.9; CA-2.2.4 a
-- CA-2.2.8, S49, S53, S54). Se ejecuta con el MCP de Supabase (execute_sql),
-- en una sola llamada. Después, get_advisors (security) no debe mostrar
-- avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja
-- productos, unidades, fotos, usuarios ni reservas.
--   · «Verif Producto» se crea dos veces con crear_producto (el slug no choca).
--   · Su #1 tiene una reserva aprobada futura; su #2, solo una devuelta pasada.
--   · Las reservas se insertan directo, como dueño de las tablas.
-- Esperado: una fila por clave con
--   21.9_1_unidades          = 1:disponible,2:disponible,3:disponible,4:disponible
--   21.9_1_slug              = verif-producto|verif-producto-2
--   21.9_2_tercera_foto      = 23514|máximo dos fotos
--   21.9_3_baja_en_reserva   = en_reserva|reserva=true|Verif Eva
--   21.9_3_baja_pasadas      = {"ok": true}
--   21.9_3_estado            = baja
--   21.9_3_en_vista          = 0
--   21.9_3_items_intactos    = 1
--   21.9_3_otra_vez          = {"ok": false, "motivo": "ya_baja"}
--   21.9_3_no_existe         = {"ok": false, "motivo": "no_existe"}
--   21.9_4_serie_misma_res   = true
--   21.9_5_insert_products   = 42501
--   21.9_5_update_products   = 0 filas
--   21.9_5_update_assets     = 0 filas
--   21.9_5_insert_assets     = 42501
--   21.9_5_crear_producto    = 42501
--   21.9_5_dar_de_baja       = 42501
--   21.9_6_permisos          = service_role=t|t authenticated=f|f anon=f|f
--   21.9_6_costo_api         = false   (service_role no lee assets.cost_price)
--   21.9_6_nivel             = 23514   (products_nivel_check: nivel 4)
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000002e1', 'verif.eva@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000002e1', 'verif.eva@estud.usfq.edu.ec', 'Verif Eva', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

-- Caso 1: crear_producto con 4 unidades, como la API (service_role).
set local role service_role;
create temp table creado on commit drop as
select public.crear_producto('Verif Producto', null, 'Producto de prueba', null,
         (select min(id) from public.categories), 2::smallint, 4) as id,
       public.crear_producto('Verif Producto', null, 'Otro', null,
         null, null, 1) as id2;
reset role;

insert into resultado
select '21.9_1_unidades', string_agg(a.unit_number || ':' || a.status, ',' order by a.unit_number)
  from public.assets a where a.product_id = (select id from creado);

insert into resultado
select '21.9_1_slug', string_agg(p.slug, '|' order by p.id)
  from public.products p where p.id in ((select id from creado), (select id2 from creado));

-- Caso 2: una tercera foto falla.
insert into public.product_images (product_id, storage_path, url, is_primary, sort_order)
select id, 'verif/1.jpg', 'https://x/1.jpg', true, 0 from creado
union all
select id, 'verif/2.jpg', 'https://x/2.jpg', false, 1 from creado;

do $$
begin
  insert into public.product_images (product_id, storage_path, url, sort_order)
  select id, 'verif/3.jpg', 'https://x/3.jpg', 2 from creado;
  insert into resultado values ('21.9_2_tercera_foto', 'se insertó');
exception when others then
  insert into resultado values ('21.9_2_tercera_foto', sqlstate || '|' || sqlerrm);
end $$;

-- Caso 3: dar_de_baja_unidad.
create temp table u on commit drop as
select (select a.id from public.assets a where a.product_id = c.id and a.unit_number = 1) as u1,
       (select a.id from public.assets a where a.product_id = c.id and a.unit_number = 2) as u2
  from creado c;

with r as (
  insert into public.reservas (estudiante_id, inicio, fin, estado) values
    ('00000000-0000-4000-8000-0000000002e1', now() + interval '3 days', now() + interval '3 days 2 hours', 'aprobada'),
    ('00000000-0000-4000-8000-0000000002e1', now() - interval '9 days', now() - interval '9 days' + interval '2 hours', 'devuelta')
  returning id, estado
)
insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad)
select r.id, 'unidad', case r.estado when 'aprobada' then (select u1 from u) else (select u2 from u) end, 1
  from r;

grant select on u to service_role;
set local role service_role;

insert into resultado
select '21.9_3_baja_en_reserva',
       (j ->> 'motivo') || '|reserva=' || ((j ->> 'reserva_id') is not null) || '|' || (j ->> 'estudiante_nombre')
  from (select public.dar_de_baja_unidad((select u1 from u)) as j) x;

insert into resultado
select '21.9_3_baja_pasadas', public.dar_de_baja_unidad((select u2 from u))::text;

insert into resultado
select '21.9_3_otra_vez', public.dar_de_baja_unidad((select u2 from u))::text;

insert into resultado
select '21.9_3_no_existe', public.dar_de_baja_unidad(-1)::text;

reset role;

insert into resultado
select '21.9_3_estado', a.status from public.assets a where a.id = (select u2 from u);

insert into resultado
select '21.9_3_en_vista', count(*)::text
  from public.v_unidades_estudiante v where v.id = (select u2 from u);

insert into resultado
select '21.9_3_items_intactos', count(*)::text
  from public.reserva_items i where i.asset_id = (select u2 from u);

-- Caso 4: cambiar la serie no cambia el asset_id de sus reservas.
set local role service_role;
update public.assets set serial_number = 'VERIF-123' where id = (select u1 from u);
reset role;

insert into resultado
select '21.9_4_serie_misma_res',
       (exists (select 1 from public.reserva_items i where i.asset_id = (select u1 from u))
        and (select serial_number from public.assets where id = (select u1 from u)) = 'VERIF-123')::text;

-- Caso 5: un estudiante no escribe en el catálogo ni ejecuta las funciones (S54).
grant select on creado, u to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000002e1","email":"verif.eva@estud.usfq.edu.ec","role":"authenticated"}';

do $$
declare n int;
begin
  begin
    insert into public.products (name, slug) values ('Verif Hack', 'verif-hack');
    insert into resultado values ('21.9_5_insert_products', 'se insertó');
  exception when others then
    insert into resultado values ('21.9_5_insert_products', sqlstate);
  end;

  update public.products set name = 'Hack' where id = (select id from creado);
  get diagnostics n = row_count;
  insert into resultado values ('21.9_5_update_products', n || ' filas');

  update public.assets set status = 'disponible' where id = (select u2 from u);
  get diagnostics n = row_count;
  insert into resultado values ('21.9_5_update_assets', n || ' filas');

  begin
    insert into public.assets (product_id, name) select id, 'Hack' from creado;
    insert into resultado values ('21.9_5_insert_assets', 'se insertó');
  exception when others then
    insert into resultado values ('21.9_5_insert_assets', sqlstate);
  end;

  begin
    perform public.crear_producto('Hack', null, 'x', null, null, null, 1);
    insert into resultado values ('21.9_5_crear_producto', 'se ejecutó');
  exception when others then
    insert into resultado values ('21.9_5_crear_producto', sqlstate);
  end;

  begin
    perform public.dar_de_baja_unidad((select u1 from u));
    insert into resultado values ('21.9_5_dar_de_baja', 'se ejecutó');
  exception when others then
    insert into resultado values ('21.9_5_dar_de_baja', sqlstate);
  end;
end $$;

reset role;

-- Caso 6: permisos de las funciones y de las columnas de assets.
insert into resultado
select '21.9_6_permisos', string_agg(r || '=' ||
         left(has_function_privilege(r, 'public.crear_producto(text, text, text, text, bigint, smallint, integer)', 'execute')::text, 1) || '|' ||
         left(has_function_privilege(r, 'public.dar_de_baja_unidad(bigint)', 'execute')::text, 1), ' ')
  from unnest(array['service_role', 'authenticated', 'anon']) r;

insert into resultado
select '21.9_6_costo_api', has_column_privilege('service_role', 'public.assets', 'cost_price', 'select')::text;

do $$
begin
  update public.products set nivel = 4 where id = (select id from creado);
  insert into resultado values ('21.9_6_nivel', 'se guardó');
exception when others then
  insert into resultado values ('21.9_6_nivel', sqlstate);
end $$;

select clave, valor from resultado order by clave;

rollback;
