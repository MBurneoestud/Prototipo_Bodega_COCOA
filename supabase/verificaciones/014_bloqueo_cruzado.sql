-- Verificación de 014_bloqueo_cruzado.sql (Spec 25, CA-25.9; también CA-25.2,
-- CA-25.4 y CA-25.7 en la base de datos; S1, S2, S54).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja
-- reservas, piezas, estaciones, usuarios ni perfiles. Las reservas van en
-- fechas de enero de 2027, sin otras reservas. Datos del catálogo demo:
-- KIT Sony PXW-Z90V #1 (id 1) y #2 (id 2), con 1 Sony PXW-Z90V (producto 24:
-- #1 id 70 disponible, #2 mantenimiento, #3 dañada, #4 id 73, #5 id 74…) y
-- 1 Trípode Manfrotto MVH500A (producto 28: ids 91 a 96); KIT GODOX foto
-- estudio #1 (id 3), con 5 componentes por cantidad. Las dos estaciones del
-- Laboratorio MS-204 se crean aquí.
-- Esperado: una fila por clave con
--   25.9_1_piezas            = 2|70,91
--   25.9_1_ocupacion         = 2
--   25.9_2_unidad_en_kit     = kit_id=1
--   25.9_3_estacion_espacio  = space_id=4 (Laboratorio MS-204)
--   25.9_3_espacio_estacion  = space_id=4 (Laboratorio MS-204)
--   25.9_4_falta_tripode     = falta_product_id=28
--   25.4_pendiente_sin_piezas = 0
--   25.9_5_cancelada         = 0
--   25.2_asignacion          = 74,91
--   25.7_modificar           = ok=true|74|5
--   25.9_6_estudiante_lee    = 0
--   25.9_7_permisos          = service_role=true authenticated=false anon=false
--   25.9_8_antes             = 0
--   25.9_8_kits_sin_piezas   = 0
--   25.9_9_baja_pieza        = en_reserva|disponible
--   25.9_10_dos_kits         = ok=true|1:70,1:91,2:73,2:92
--   25.9_11_fija             = ok=true|1:73,2:70
--   25.9_11_fija_suelta      = falta_product_id=24
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000002f5', 'verif.bloqueo@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000002f5', 'verif.bloqueo@estud.usfq.edu.ec', 'Verif Bloqueo', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

do $$
declare
  v_est  uuid := '00000000-0000-4000-8000-0000000002f5';
  v_lab  bigint := (select id from public.spaces where name = 'Laboratorio MS-204');
  v_prod bigint := (select id from public.products where space_id = v_lab limit 1);
  v_st1  bigint;
  v_st2  bigint;
  v_r    bigint;
  v_r2   bigint;
  v_res  jsonb;
begin
  insert into public.assets (product_id, name, status, unit_number, space_id)
  values (v_prod, 'Verif estación 1', 'disponible', 901, v_lab) returning id into v_st1;
  insert into public.assets (product_id, name, status, unit_number, space_id)
  values (v_prod, 'Verif estación 2', 'disponible', 902, v_lab) returning id into v_st2;

  -- Caso 1: aprobar una reserva con el KIT Sony PXW-Z90V #1 (5 ene 2027).
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-05 09:00-05', '2027-01-05 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad) values (v_r, 'kit', 1, 1);
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into resultado
  select '25.9_1_piezas', count(*) || '|' || string_agg(k.asset_id::text, ',' order by k.asset_id)
    from public.reserva_kit_piezas k join public.reserva_items i on i.id = k.reserva_item_id
   where i.reserva_id = v_r;
  insert into resultado
  select '25.9_1_ocupacion', count(*)
    from public.ocupacion('2027-01-05 09:00-05', '2027-01-05 13:00-05') o
   where o.kit_id = 1 and o.tipo = 'unidad';

  -- Caso 2: una pendiente con la Sony PXW-Z90V #1, que es pieza del kit.
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-05 10:00-05', '2027-01-05 12:00-05') returning id into v_r2;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad) values (v_r2, 'unidad', 70, 1);
  insert into resultado
  select '25.9_2_unidad_en_kit', 'kit_id=' || string_agg(c.kit_id::text, ',')
    from public.conflictos_reserva(v_r2) c;

  -- Caso 9: la Sony PXW-Z90V #1, pieza del kit aprobado, no se da de baja (S49).
  -- La reserva es de 2027, así que no terminó.
  insert into resultado
  select '25.9_9_baja_pieza', (public.dar_de_baja_unidad(70) ->> 'motivo')
         || '|' || (select status from public.assets where id = 70);

  -- Caso 5: al cancelar la reserva del kit, sus unidades dejan de ocupar.
  perform public.cambiar_estado_reserva(v_r, 'cancelada', v_est);
  insert into resultado
  select '25.9_5_cancelada', count(*)
    from public.ocupacion('2027-01-05 09:00-05', '2027-01-05 13:00-05') o
   where o.kit_id = 1;

  -- Caso 3a: espacio completo aprobado (6 ene); una pendiente con la estación 2.
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-06 09:00-05', '2027-01-06 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, space_id, cantidad) values (v_r, 'espacio', v_lab, 1);
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-06 10:00-05', '2027-01-06 11:00-05') returning id into v_r2;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad) values (v_r2, 'unidad', v_st2, 1);
  insert into resultado
  select '25.9_3_estacion_espacio', 'space_id=' || string_agg(c.space_id::text, ',')
    from public.conflictos_reserva(v_r2) c where c.space_id is not null;

  -- Caso 3b: estación 1 aprobada (7 ene); una pendiente con el espacio completo.
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-07 09:00-05', '2027-01-07 11:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad) values (v_r, 'unidad', v_st1, 1);
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-07 09:00-05', '2027-01-07 13:00-05') returning id into v_r2;
  insert into public.reserva_items (reserva_id, tipo, space_id, cantidad) values (v_r2, 'espacio', v_lab, 1);
  insert into resultado
  select '25.9_3_espacio_estacion', 'space_id=' || string_agg(c.space_id::text, ',')
    from public.conflictos_reserva(v_r2) c where c.space_id is not null;

  -- Caso 4: los seis trípodes aprobados (8 ene); una pendiente con el KIT #2.
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-08 09:00-05', '2027-01-08 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad)
  select v_r, 'unidad', a.id, 1 from public.assets a where a.product_id = 28;
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-08 09:00-05', '2027-01-08 13:00-05') returning id into v_r2;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad) values (v_r2, 'kit', 2, 1);
  insert into resultado
  select '25.9_4_falta_tripode', 'falta_product_id=' || string_agg(c.falta_product_id::text, ',')
    from public.conflictos_reserva(v_r2) c where c.falta_product_id is not null;
  -- CA-25.4: la pendiente no tiene piezas asignadas.
  insert into resultado
  select '25.4_pendiente_sin_piezas', count(*)
    from public.reserva_kit_piezas k join public.reserva_items i on i.id = k.reserva_item_id
   where i.reserva_id = v_r2;

  -- CA-25.2 (11 ene): la #1 aprobada suelta y la #4 en otra pendiente; el kit
  -- recibe la #5 (la #2 está en mantenimiento y la #3 dañada) y el trípode #1.
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-11 09:00-05', '2027-01-11 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad) values (v_r, 'unidad', 70, 1);
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-11 09:00-05', '2027-01-11 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, asset_id, cantidad) values (v_r, 'unidad', 73, 1);
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-11 09:00-05', '2027-01-11 13:00-05') returning id into v_r2;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad) values (v_r2, 'kit', 1, 1);
  perform public.cambiar_estado_reserva(v_r2, 'aprobada', v_est);
  insert into resultado
  select '25.2_asignacion', string_agg(k.asset_id::text, ',' order by k.asset_id)
    from public.reserva_kit_piezas k join public.reserva_items i on i.id = k.reserva_item_id
   where i.reserva_id = v_r2;

  -- CA-25.7: se le agrega el KIT GODOX; el KIT Sony conserva la #5.
  v_res := public.modificar_reserva(
    v_r2, '[{"tipo":"kit","id":1,"cantidad":1},{"tipo":"kit","id":3,"cantidad":1}]'::jsonb, v_est);
  insert into resultado
  select '25.7_modificar', concat_ws('|',
           'ok=' || (v_res ->> 'ok'),
           (select string_agg(k.asset_id::text, ',') from public.reserva_kit_piezas k
              join public.reserva_items i on i.id = k.reserva_item_id
             where i.reserva_id = v_r2 and i.kit_id = 1 and k.asset_id in (70, 73, 74, 75, 76, 77)),
           (select count(*) from public.reserva_kit_piezas k
              join public.reserva_items i on i.id = k.reserva_item_id
             where i.reserva_id = v_r2 and i.kit_id = 3 and k.product_id is not null));
end
$$;

-- Caso 8 (piezas que faltan): una reserva con el KIT Sony PXW-Z90V #2 ya
-- aprobada sin piezas (como antes de la 014) las recibe con el bloque final de
-- la migración, que se repite aquí tal cual. Después, ningún ítem kit de una
-- aprobada o retirada queda sin piezas.
do $$
declare
  v_r bigint;
begin
  insert into public.reservas (estudiante_id, inicio, fin, estado)
  values ('00000000-0000-4000-8000-0000000002f5', '2027-01-12 09:00-05',
          '2027-01-12 13:00-05', 'aprobada') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad) values (v_r, 'kit', 2, 1);
  insert into resultado
  select '25.9_8_antes', count(*)
    from public.reserva_kit_piezas k join public.reserva_items i on i.id = k.reserva_item_id
   where i.reserva_id = v_r;

  for v_r in
    select r.id
      from public.reservas r
     where r.estado in ('aprobada', 'retirada')
       and exists (select 1 from public.reserva_items i
                    where i.reserva_id = r.id and i.tipo = 'kit'
                      and not exists (select 1 from public.reserva_kit_piezas k
                                       where k.reserva_item_id = i.id))
     order by r.inicio, r.id
  loop
    perform public.asignar_piezas_kit(v_r);
  end loop;

  insert into resultado
  select '25.9_8_kits_sin_piezas', count(*)
    from public.reserva_items i join public.reservas r on r.id = i.reserva_id
   where r.estado in ('aprobada', 'retirada') and i.tipo = 'kit'
     and not exists (select 1 from public.reserva_kit_piezas k where k.reserva_item_id = i.id);
end
$$;

-- Caso 10: una aprobada con el KIT Sony #1 y el #2 (13 ene) recibe 70,91 y
-- 73,92. Al editarla con el #2 primero (su ítem queda con el id menor), cada
-- kit conserva sus unidades: el #2 no se lleva la #1 de la Sony.
-- Caso 11: con la Sony #1 (70) como unidad fija del componente del KIT #2, una
-- aprobada con el #1 y el #2 (14 ene) le da al #1 otra Sony; y una pendiente
-- con el KIT #2 y la misma #1 suelta (15 ene) marca la falta.
do $$
declare
  v_est uuid := '00000000-0000-4000-8000-0000000002f5';
  v_r   bigint;
  v_res jsonb;
begin
  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-13 09:00-05', '2027-01-13 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad)
  values (v_r, 'kit', 1, 1), (v_r, 'kit', 2, 1);
  perform public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  v_res := public.modificar_reserva(v_r,
    '[{"tipo":"kit","id":2,"cantidad":1},{"tipo":"kit","id":1,"cantidad":1},{"tipo":"kit","id":3,"cantidad":1}]'::jsonb,
    v_est);
  insert into resultado
  select '25.9_10_dos_kits', concat_ws('|', 'ok=' || (v_res ->> 'ok'),
           (select string_agg(i.kit_id || ':' || k.asset_id, ',' order by i.kit_id, k.asset_id)
              from public.reserva_kit_piezas k join public.reserva_items i on i.id = k.reserva_item_id
             where i.reserva_id = v_r and i.kit_id in (1, 2)));

  update public.kit_items set asset_id = 70 where kit_id = 2 and product_id = 24;

  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-14 09:00-05', '2027-01-14 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, kit_id, cantidad)
  values (v_r, 'kit', 1, 1), (v_r, 'kit', 2, 1);
  v_res := public.cambiar_estado_reserva(v_r, 'aprobada', v_est);
  insert into resultado
  select '25.9_11_fija', concat_ws('|', 'ok=' || (v_res ->> 'ok'),
           (select string_agg(i.kit_id || ':' || k.asset_id, ',' order by i.kit_id, k.asset_id)
              from public.reserva_kit_piezas k
              join public.reserva_items i on i.id = k.reserva_item_id
              join public.assets a on a.id = k.asset_id
             where i.reserva_id = v_r and a.product_id = 24));

  insert into public.reservas (estudiante_id, inicio, fin)
  values (v_est, '2027-01-15 09:00-05', '2027-01-15 13:00-05') returning id into v_r;
  insert into public.reserva_items (reserva_id, tipo, kit_id, asset_id, cantidad)
  values (v_r, 'kit', 2, null, 1), (v_r, 'unidad', null, 70, 1);
  insert into resultado
  select '25.9_11_fija_suelta', 'falta_product_id=' || string_agg(c.falta_product_id::text, ',')
    from public.conflictos_reserva(v_r) c where c.falta_product_id is not null;
end
$$;

-- Caso 6: un estudiante no lee las piezas (hay filas de los casos de arriba).
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002f5", "email": "verif.bloqueo@estud.usfq.edu.ec", "role": "authenticated"}';
insert into resultado select '25.9_6_estudiante_lee', count(*) from public.reserva_kit_piezas;
reset role;

-- Caso 7: solo service_role ejecuta las funciones.
insert into resultado
select '25.9_7_permisos',
       'service_role=' || has_function_privilege('service_role', 'public.asignar_piezas_kit(bigint)', 'execute')
       || ' authenticated=' || has_function_privilege('authenticated', 'public.conflictos_reserva(bigint)', 'execute')
       || ' anon=' || has_function_privilege('anon', 'public.asignar_piezas_kit(bigint)', 'execute');

select clave, valor from resultado order by clave;

rollback;
