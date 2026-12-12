-- Verificación de 018_importar_catalogo.sql (Spec 34, CA-34.6; CA-2.7.2 a
-- CA-2.7.6; S46, S49, S54). Se ejecuta con el MCP de Supabase (execute_sql),
-- en una sola llamada. Después, get_advisors (security) no debe mostrar avisos
-- nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja filas.
-- El «archivo» se arma con el catálogo que ya está en la base (lo que traería
-- el Excel de ejemplo), y cada caso lo cambia. Usa un estudiante que ya existe,
-- la primera unidad de «Oculus quest» (en el proyecto solo queda la #1; el
-- criterio dice #2) y una reserva aprobada en un rango lejano
-- (lun 11 ene 2027). Solo devuelve conteos y textos.
-- Esperado: una fila por clave con
--   34.6_1_revision_igual        = ok productos_nuevos=0 unidades_nuevas=0 bajas=0 sin_cambios
--   34.6_2_baja_con_reserva      = baja_con_reserva reserva=la_creada sin_cambios
--   34.6_3_aplica_ids            = ok productos_iguales=si nombre_cambiado=si
--   34.6_4_unidad_nueva          = numero=siguiente legacy=999999 disponible
--   34.6_5_reserva_intacta       = misma_unidad misma_fecha aprobada
--   34.6_6_unidad_que_falta      = baja sigue_existiendo
--   34.6_7_estaciones_y_app      = sin_cambios
--   34.6_8_estudiante_ejecuta    = falla
begin;

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to authenticated;

create temp table d (estudiante uuid, oculus bigint, oculus_legacy integer,
                     oculus_producto bigint, oculus_slug text, quitada bigint,
                     quitada_legacy integer, reserva bigint, datos jsonb,
                     huella_antes text, intocables text) on commit drop;
grant all on d to authenticated;

-- Huella del catálogo: si no cambia, la función no escribió nada.
create temp view huella as
select md5(
  (select string_agg(concat_ws('|', p.id, p.name, p.slug, p.description, p.category_id), ',' order by p.id)
     from public.products p)
  || (select string_agg(concat_ws('|', a.id, a.product_id, a.unit_number, a.status, a.serial_number), ',' order by a.id)
     from public.assets a)
  || (select string_agg(concat_ws('|', s.id, s.name, s.quantity), ',' order by s.id)
     from public.stock_items s)
  || (select coalesce(string_agg(concat_ws('|', k.id, k.kit_id, k.product_id, k.quantity), ',' order by k.id), '')
     from public.kit_items k)) as valor;

-- Estaciones (DD-20) y unidades creadas en la app (sin legacy_id).
create temp view intocables as
select md5(coalesce(string_agg(concat_ws('|', a.id, a.status, a.unit_number), ',' order by a.id), '')) as valor
  from public.assets a
  join public.products p on p.id = a.product_id
 where a.legacy_id is null or a.space_id is not null or p.space_id is not null;

insert into d (estudiante, oculus, oculus_legacy, oculus_producto, oculus_slug)
select (select p.id from public.perfiles p where p.correo like '%@estud.usfq.edu.ec'
           and p.dado_de_baja_en is null order by p.id limit 1),
       a.id, a.legacy_id, p.id, p.slug
  from public.assets a
  join public.products p on p.id = a.product_id
 where p.name ilike 'oculus quest%'
 order by a.unit_number
 limit 1;

-- Una unidad disponible del catálogo importado, de otro producto y sin reservas.
update d set (quitada, quitada_legacy) = (
  select a.id, a.legacy_id
    from public.assets a
    join public.products p on p.id = a.product_id
   where a.legacy_id is not null and a.status = 'disponible'
     and a.space_id is null and p.space_id is null
     and a.product_id <> d.oculus_producto
     and not exists (select 1 from public.reserva_items ri where ri.asset_id = a.id)
     and not exists (select 1 from public.reserva_kit_piezas k where k.asset_id = a.id)
   order by a.id limit 1);

-- El archivo: el catálogo de hoy.
update d set datos = jsonb_build_object(
  'categorias', (select jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name))
                   from public.categories c),
  'productos', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'name', p.name,
                   'description', p.description, 'category_slug', c.slug,
                   'vendor', p.vendor, 'model_number', p.model_number))
                  from public.products p left join public.categories c on c.id = p.category_id),
  'unidades', (select jsonb_agg(jsonb_build_object('legacy_id', a.legacy_id,
                   'product_slug', p.slug, 'serial_number', a.serial_number, 'notes', a.notes))
                 from public.assets a join public.products p on p.id = a.product_id
                where a.legacy_id is not null),
  'items', (select coalesce(jsonb_agg(jsonb_build_object('legacy_id', s.legacy_id,
                   'product_slug', p.slug, 'name', s.name, 'quantity', s.quantity)), '[]')
              from public.stock_items s join public.products p on p.id = s.product_id
             where s.legacy_id is not null),
  'kits', (select coalesce(jsonb_agg(jsonb_build_object('legacy_id', k.legacy_id,
                   'slug', k.slug, 'name', k.name, 'description', k.description)), '[]')
             from public.kits k where k.legacy_id is not null),
  'contenido', (select coalesce(jsonb_agg(jsonb_build_object('kit_legacy_id', k.legacy_id,
                   'product_slug', p.slug, 'quantity', ki.quantity)), '[]')
                  from public.kit_items ki
                  join public.kits k on k.id = ki.kit_id
                  join public.products p on p.id = ki.product_id
                 where k.legacy_id is not null));

-- Reserva aprobada de «Oculus quest #2» (CA-2.7.3).
with r as (
  insert into public.reservas (estudiante_id, inicio, fin, estado)
  select estudiante, '2027-01-11 15:00+00', '2027-01-11 18:00+00', 'aprobada' from d
  returning id
)
update d set reserva = (select id from r);
insert into public.reserva_items (reserva_id, tipo, asset_id)
select reserva, 'unidad', oculus from d;

update d set huella_antes = (select valor from huella),
             intocables = (select valor from intocables);

-- Caso 1: revisar el catálogo tal como está no cambia nada.
insert into resultado
select '34.6_1_revision_igual',
       case when (r ->> 'ok')::boolean then 'ok' else 'falla' end
       || ' productos_nuevos=' || (r #>> '{resumen,productos,nuevos}')
       || ' unidades_nuevas=' || (r #>> '{resumen,unidades,nuevos}')
       || ' bajas=' || (r #>> '{resumen,unidades,bajas}')
       || case when (select valor from huella) = d.huella_antes
               then ' sin_cambios' else ' CAMBIÓ' end
  from d, lateral (select public.importar_catalogo(d.datos, false) as r) x;

-- Caso 2: sin «Oculus quest #2» en el archivo, su reserva bloquea todo.
insert into resultado
select '34.6_2_baja_con_reserva',
       (r ->> 'motivo')
       || case when (r #>> '{unidades,0,reserva_id}')::bigint = d.reserva
               then ' reserva=la_creada' else ' reserva=' || coalesce(r #>> '{unidades,0,reserva_id}', '-') end
       || case when (select valor from huella) = d.huella_antes
               then ' sin_cambios' else ' CAMBIÓ' end
  from d, lateral (select public.importar_catalogo(
         jsonb_set(d.datos, '{unidades}',
           (select jsonb_agg(u) from jsonb_array_elements(d.datos -> 'unidades') u
             where (u ->> 'legacy_id')::integer <> d.oculus_legacy)),
         true) as r) x;

-- Casos 3 a 7: el archivo con el producto renombrado, una unidad nueva y una
-- unidad que falta.
create temp table antes as
select (select count(*) from public.products) as productos,
       (select max(unit_number) from public.assets a, d where a.product_id = d.oculus_producto) as max_oculus,
       (select name from public.products p, d where p.id = d.oculus_producto) as nombre;

do $$
declare
  v_d d;
  v_datos jsonb;
  r jsonb;
begin
  select * into v_d from d;
  v_datos := jsonb_set(v_d.datos, '{productos}',
    (select jsonb_agg(case when p ->> 'slug' = v_d.oculus_slug
                           then jsonb_set(p, '{name}', to_jsonb((p ->> 'name') || ' (prueba)'))
                           else p end)
       from jsonb_array_elements(v_d.datos -> 'productos') p));
  v_datos := jsonb_set(v_datos, '{unidades}',
    (select jsonb_agg(u) from jsonb_array_elements(v_datos -> 'unidades') u
      where (u ->> 'legacy_id')::integer <> v_d.quitada_legacy)
    || jsonb_build_array(jsonb_build_object('legacy_id', 999999,
         'product_slug', v_d.oculus_slug, 'serial_number', 'PRUEBA-34', 'notes', null)));
  r := public.importar_catalogo(v_datos, true);
  insert into resultado values ('34.6_3_aplica_ids',
    case when (r ->> 'ok')::boolean then 'ok' else 'falla ' || r::text end
    || ' productos_iguales=' || case when (select count(*) from public.products)
                                        = (select productos from antes) then 'si' else 'no' end
    || ' nombre_cambiado=' || case when (select name from public.products where id = v_d.oculus_producto)
                                        = (select nombre from antes) || ' (prueba)' then 'si' else 'no' end);
end $$;

insert into resultado
select '34.6_4_unidad_nueva',
       'numero=' || case when a.unit_number = (select max_oculus from antes) + 1
                         then 'siguiente' else a.unit_number::text end
       || ' legacy=' || a.legacy_id || ' ' || a.status
  from public.assets a, d
 where a.legacy_id = 999999 and a.product_id = d.oculus_producto;

insert into resultado
select '34.6_5_reserva_intacta',
       case when ri.asset_id = d.oculus then 'misma_unidad' else 'OTRA_UNIDAD' end
       || case when r.inicio = '2027-01-11 15:00+00' and r.fin = '2027-01-11 18:00+00'
               then ' misma_fecha' else ' OTRA_FECHA' end
       || ' ' || r.estado
  from d
  join public.reservas r on r.id = d.reserva
  join public.reserva_items ri on ri.reserva_id = r.id;

insert into resultado
select '34.6_6_unidad_que_falta',
       coalesce((select a.status || ' sigue_existiendo' from public.assets a
                  where a.id = d.quitada), 'BORRADA')
  from d;

insert into resultado
select '34.6_7_estaciones_y_app',
       case when (select valor from intocables) = d.intocables then 'sin_cambios' else 'CAMBIARON' end
  from d;

-- Caso 8: un estudiante con sesión no ejecuta la función (S54).
select set_config('request.jwt.claims',
  json_build_object('sub', (select estudiante from d), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
begin
  begin
    perform public.importar_catalogo('{}'::jsonb, false);
    insert into resultado values ('34.6_8_estudiante_ejecuta', 'se ejecutó');
  exception when insufficient_privilege then
    insert into resultado values ('34.6_8_estudiante_ejecuta', 'falla');
  end;
end $$;

reset role;

select clave, valor from resultado order by clave;

rollback;
