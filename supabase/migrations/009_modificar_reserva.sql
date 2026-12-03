-- =====================================================================
--  009 · Modificar los ítems de una reserva (Spec 20; HU-4.2)
--  Se corre después de 008_permiso_eventos_api.sql. Se puede volver a
--  ejecutar sin error.
--
--  Agrega:
--    · reserva_eventos.cambios     (S27: qué se quitó y qué se agregó)
--    · modificar_reserva()         (RN-19, S35, S38: cambio atómico)
--
--  La spec la llamaba 008, pero ese número ya lo usó la Spec 19.
--  No cambia RLS ni políticas: reserva_eventos sigue con las de la 005.
-- =====================================================================

begin;

-- Nula en los eventos de estado. En una modificación:
-- { "quitados": [{ "tipo", "id", "cantidad" }], "agregados": [...] }.
alter table public.reserva_eventos
  add column if not exists cambios jsonb;

-- ------------------------------------------------------------ modificar_reserva
-- Reemplaza en una sola transacción los ítems de una reserva pendiente o
-- aprobada por p_items (formato de crear_reserva: la lista completa después
-- del cambio). Toma el candado común de las aprobaciones y revisa los choques
-- con conflictos_reserva: si alguno choca, deshace el reemplazo y no deja
-- evento. Si no, deja un evento con el mismo estado antes y después, `cambios`
-- y quién lo hizo (S27). No cambia el estado, las fechas ni la nota.
--
-- Cada conflicto trae, además del formato de cambiar_estado_reserva
-- (item_id, reserva_id, estudiante_nombre), el `tipo` y el `id` del recurso
-- pedido y el rango de la otra reserva: el item_id ya no existe después de
-- deshacer el reemplazo.
create or replace function public.modificar_reserva(
  p_reserva_id bigint,
  p_items      jsonb,
  p_por        uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_estado     text;
  v_quitados   jsonb;
  v_agregados  jsonb;
  v_conflictos jsonb;
begin
  select r.estado into v_estado
    from public.reservas r
   where r.id = p_reserva_id
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no_existe');
  end if;

  -- S38: solo pendientes o aprobadas.
  if v_estado not in ('pendiente', 'aprobada') then
    return jsonb_build_object('ok', false, 'motivo', 'estado', 'estado', v_estado);
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'motivo', 'sin_items');
  end if;

  -- Diferencia entre lo que tiene y lo pedido. Un cambio de cantidad sale
  -- como quitado más agregado del mismo producto.
  with nuevos as (
    select e ->> 'tipo' as tipo,
           (e ->> 'id')::bigint as id,
           coalesce((e ->> 'cantidad')::integer, 1) as cantidad
      from jsonb_array_elements(p_items) e
  ),
  actuales as (
    select i.tipo,
           coalesce(i.asset_id, i.product_id, i.kit_id, i.space_id) as id,
           i.cantidad
      from public.reserva_items i
     where i.reserva_id = p_reserva_id
  ),
  quitados as (select * from actuales except select * from nuevos),
  agregados as (select * from nuevos except select * from actuales)
  select
    (select coalesce(jsonb_agg(jsonb_build_object('tipo', q.tipo, 'id', q.id, 'cantidad', q.cantidad)
                               order by q.tipo, q.id), '[]'::jsonb) from quitados q),
    (select coalesce(jsonb_agg(jsonb_build_object('tipo', a.tipo, 'id', a.id, 'cantidad', a.cantidad)
                               order by a.tipo, a.id), '[]'::jsonb) from agregados a)
    into v_quitados, v_agregados;

  if v_quitados = '[]'::jsonb and v_agregados = '[]'::jsonb then
    return jsonb_build_object('ok', true, 'sin_cambios', true);
  end if;

  -- El mismo candado que las aprobaciones (S35): nadie aprueba una reserva que
  -- choca con esta mientras se revisa.
  perform pg_advisory_xact_lock(hashtext('reservas_aprobar'));

  begin
    delete from public.reserva_items where reserva_id = p_reserva_id;

    insert into public.reserva_items
      (reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad)
    select p_reserva_id,
           e ->> 'tipo',
           case when e ->> 'tipo' = 'unidad'   then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'cantidad' then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'kit'      then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'espacio'  then (e ->> 'id')::bigint end,
           coalesce((e ->> 'cantidad')::integer, 1)
      from jsonb_array_elements(p_items) e;

    select jsonb_agg(jsonb_build_object(
             'item_id', c.item_id,
             'reserva_id', c.reserva_id,
             'estudiante_nombre', c.estudiante_nombre,
             'tipo', i.tipo,
             'id', coalesce(i.asset_id, i.product_id, i.kit_id, i.space_id),
             'reserva_inicio', o.inicio,
             'reserva_fin', o.fin)
           order by c.item_id, c.reserva_id)
      into v_conflictos
      from public.conflictos_reserva(p_reserva_id) c
      join public.reserva_items i on i.id = c.item_id
      left join public.reservas o on o.id = c.reserva_id;

    -- Deshace el reemplazo; la variable conserva los conflictos.
    if v_conflictos is not null then
      raise exception 'modificar_reserva: conflicto' using errcode = 'MR001';
    end if;
  exception
    when sqlstate 'MR001' then
      null;
  end;

  if v_conflictos is not null then
    return jsonb_build_object('ok', false, 'motivo', 'conflicto', 'conflictos', v_conflictos);
  end if;

  insert into public.reserva_eventos
    (reserva_id, estado_anterior, estado_nuevo, hecho_por, cambios)
  values
    (p_reserva_id, v_estado, v_estado, p_por,
     jsonb_build_object('quitados', v_quitados, 'agregados', v_agregados));

  return jsonb_build_object('ok', true);
end
$$;

-- Solo la llama la API con la clave secreta.
revoke execute on function public.modificar_reserva(bigint, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.modificar_reserva(bigint, jsonb, uuid) to service_role;

commit;
