-- =====================================================================
--  017 · Reserva hecha por el admin para un profesor o un estudiante
--  (Spec 29; HU-4.5, CA-4.5.1 a CA-4.5.7; RN-18, RN-49; S20, S27, S35, S36,
--  S54; DD-05, DD-14, DD-26)
--  Se corre después de 016_carrera_nivel.sql. Se puede volver a ejecutar sin error.
--
--  Cambia o agrega:
--    · reservas.estudiante_id   nulo en la reserva de un profesor
--    · reservas.creada_por      el admin que la creó (nulo si la envió un estudiante)
--    · reservas_profesor_con_nota   sin estudiante, la crea un admin y lleva nota
--    · reservas_admin_clave_uk  envío doble del admin (DD-05)
--    · ocupacion()              el nombre es la nota si no hay estudiante
--    · conflictos_reserva()     ídem
--    · crear_reserva_admin()    crea la reserva ya aprobada, de forma atómica
--  Las políticas de lectura no cambian: una reserva sin estudiante solo la lee
--  el admin (estudiante_id = auth.uid() nunca es cierto con un nulo).
-- =====================================================================

begin;

-- ------------------------------------------------------------ reservas
alter table public.reservas alter column estudiante_id drop not null;

alter table public.reservas
  add column if not exists creada_por uuid references auth.users(id);

alter table public.reservas drop constraint if exists reservas_profesor_con_nota;
alter table public.reservas add constraint reservas_profesor_con_nota check (
  estudiante_id is not null
  or (creada_por is not null and char_length(btrim(coalesce(nota, ''))) > 0)
);

create unique index if not exists reservas_admin_clave_uk
  on public.reservas (creada_por, clave_envio)
  where creada_por is not null;

-- ------------------------------------------------------------ ocupacion
-- Como en la 014; solo cambia el nombre: la nota de la reserva de un profesor.
create or replace function public.ocupacion(
  p_inicio  timestamptz,
  p_fin     timestamptz,
  p_excluir bigint default null
)
returns table (
  tipo              text,
  asset_id          bigint,
  product_id        bigint,
  kit_id            bigint,
  space_id          bigint,
  cantidad          integer,
  reserva_id        bigint,
  reserva_inicio    timestamptz,
  reserva_fin       timestamptz,
  estudiante_nombre text
)
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select r.id, r.inicio, r.fin, coalesce(p.nombre, r.nota) as nombre
      from public.reservas r
      left join public.perfiles p on p.id = r.estudiante_id
     where r.estado in ('aprobada', 'retirada')
       and (p_excluir is null or r.id <> p_excluir)
       and r.inicio < p_fin + interval '30 minutes'
       and (case when r.estado = 'retirada' then greatest(r.fin, now()) else r.fin end)
           + interval '30 minutes' > p_inicio
  )
  select i.tipo, i.asset_id, i.product_id, i.kit_id, i.space_id, i.cantidad,
         r.id, r.inicio, r.fin, r.nombre
    from r
    join public.reserva_items i on i.reserva_id = r.id
  union all
  select case when k.asset_id is null then 'cantidad' else 'unidad' end,
         k.asset_id, k.product_id, i.kit_id, null::bigint, k.cantidad,
         r.id, r.inicio, r.fin, r.nombre
    from r
    join public.reserva_items i on i.reserva_id = r.id and i.tipo = 'kit'
    join public.reserva_kit_piezas k on k.reserva_item_id = i.id
$$;

-- ------------------------------------------------------------ conflictos_reserva
-- Como en la 014. El nombre sale de ocupacion(), que ya usa la nota de la
-- reserva de un profesor: el cuerpo no cambia, pero se vuelve a crear aquí para
-- que la 017 deje las dos funciones juntas (CA-29.9).
create or replace function public.conflictos_reserva(p_reserva_id bigint)
returns table (
  item_id           bigint,
  reserva_id        bigint,
  estudiante_nombre text,
  kit_id            bigint,
  space_id          bigint,
  falta_product_id  bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with esta as (
    select r.inicio, r.fin from public.reservas r where r.id = p_reserva_id
  ),
  oc as (
    select o.*
      from esta, public.ocupacion(esta.inicio, esta.fin, p_reserva_id) o
  ),
  items as (
    select i.* from public.reserva_items i where i.reserva_id = p_reserva_id
  ),
  ocupadas as (
    select distinct oc.asset_id from oc where oc.tipo = 'unidad'
  ),
  comp as (
    select i.id as item_id, ki.id as ki_id, ki.product_id, ki.asset_id as fija,
           ki.quantity,
           exists (select 1 from public.stock_items s
                    where s.product_id = ki.product_id) as por_cantidad
      from items i
      join public.kit_items ki on ki.kit_id = i.kit_id
     where i.tipo = 'kit'
  ),
  pedido as (
    select d.product_id, sum(d.n)::integer as n
      from (
        select c.product_id, c.quantity as n from comp c where c.fija is null
        union all
        select a.product_id, 1
          from items i join public.assets a on a.id = i.asset_id
         where i.tipo = 'unidad'
        union all
        select i.product_id, i.cantidad from items i where i.tipo = 'cantidad'
      ) d
     group by d.product_id
  ),
  falta as (
    select c.item_id, c.ki_id, c.product_id
      from comp c
     where case
             when c.fija is not null then
                  not exists (select 1 from public.assets a
                               where a.id = c.fija and a.status = 'disponible')
               or exists (select 1 from ocupadas o where o.asset_id = c.fija)
               or exists (select 1 from items i2
                           where i2.tipo = 'unidad' and i2.asset_id = c.fija)
               or exists (select 1 from comp c2
                           where c2.fija = c.fija
                             and (c2.item_id, c2.ki_id) < (c.item_id, c.ki_id))
             when c.por_cantidad then
                  (select coalesce(sum(s.quantity), 0) from public.stock_items s
                    where s.product_id = c.product_id)
                - (select coalesce(sum(o.cantidad), 0) from oc o
                    where o.tipo = 'cantidad' and o.product_id = c.product_id)
                < (select p.n from pedido p where p.product_id = c.product_id)
             else
                  (select count(*) from public.assets a
                    where a.product_id = c.product_id
                      and a.status = 'disponible'
                      and not exists (select 1 from ocupadas o where o.asset_id = a.id)
                      and not exists (select 1 from comp c2 where c2.fija = a.id))
                < (select p.n from pedido p where p.product_id = c.product_id)
           end
  )
  select i.id, oc.reserva_id, oc.estudiante_nombre,
         case when i.tipo = 'unidad' then oc.kit_id end,
         null::bigint, null::bigint
    from items i
    join oc on oc.tipo = i.tipo
           and (   (i.tipo = 'unidad'  and oc.asset_id = i.asset_id)
                or (i.tipo = 'kit'     and oc.kit_id   = i.kit_id)
                or (i.tipo = 'espacio' and oc.space_id = i.space_id))
  union all
  select i.id, oc.reserva_id, oc.estudiante_nombre,
         null::bigint, null::bigint, null::bigint
    from items i
    left join oc on oc.tipo = 'cantidad' and oc.product_id = i.product_id
   where i.tipo = 'cantidad'
     and i.cantidad
         + (select coalesce(sum(o2.cantidad), 0) from oc o2
             where o2.tipo = 'cantidad' and o2.product_id = i.product_id)
         > (select coalesce(sum(s.quantity), 0) from public.stock_items s
             where s.product_id = i.product_id)
  union all
  select i.id, oc.reserva_id, oc.estudiante_nombre,
         null::bigint, a.space_id, null::bigint
    from items i
    join public.assets a on a.id = i.asset_id and a.space_id is not null
    join oc on oc.tipo = 'espacio' and oc.space_id = a.space_id
   where i.tipo = 'unidad'
  union all
  select distinct i.id, oc.reserva_id, oc.estudiante_nombre,
         null::bigint, i.space_id, null::bigint
    from items i
    join oc on oc.tipo = 'unidad'
    join public.assets a on a.id = oc.asset_id and a.space_id = i.space_id
   where i.tipo = 'espacio'
  union all
  select f.item_id, null::bigint, null::text,
         null::bigint, null::bigint, f.product_id
    from falta f
   where f.ki_id = (select min(f2.ki_id) from falta f2 where f2.item_id = f.item_id)
$$;

-- ------------------------------------------------------------ crear_reserva_admin
-- Crea en una transacción la reserva ya `aprobada` (S20), sus ítems, el evento
-- null → aprobada hecho por el admin (S27) y las piezas de sus kits (DD-22).
--   · Con una clave que el admin ya usó, devuelve esa reserva (DD-05).
--   · Con un estudiante: debe existir y no estar dado de baja ni bloqueado hoy
--     en Ecuador (S20, S36). Sin estudiante: la nota no puede quedar vacía.
--   · Con el candado de las aprobaciones (S35), revisa los choques; si hay,
--     deshace todo y los devuelve con la forma de modificar_reserva.
create or replace function public.crear_reserva_admin(
  p_admin      uuid,
  p_estudiante uuid,
  p_inicio     timestamptz,
  p_fin        timestamptz,
  p_nota       text,
  p_items      jsonb,
  p_clave      uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id         bigint;
  v_baja       timestamptz;
  v_bloqueo    date;
  v_conflictos jsonb;
begin
  if p_clave is not null then
    select r.id into v_id
      from public.reservas r
     where r.creada_por = p_admin and r.clave_envio = p_clave;
    if found then
      return jsonb_build_object('ok', true, 'id', v_id, 'repetida', true);
    end if;
  end if;

  if p_estudiante is not null then
    select p.dado_de_baja_en, p.bloqueado_hasta into v_baja, v_bloqueo
      from public.perfiles p
     where p.id = p_estudiante
       for update;
    if not found then
      return jsonb_build_object('ok', false, 'motivo', 'cuenta');
    end if;
    if v_baja is not null then
      return jsonb_build_object('ok', false, 'motivo', 'cuenta', 'estado', 'baja');
    end if;
    if v_bloqueo >= (now() at time zone 'America/Guayaquil')::date then
      return jsonb_build_object('ok', false, 'motivo', 'cuenta', 'estado', 'bloqueada');
    end if;
  elsif char_length(btrim(coalesce(p_nota, ''))) = 0 then
    return jsonb_build_object('ok', false, 'motivo', 'nota');
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'crear_reserva_admin: la reserva necesita al menos un ítem'
      using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('reservas_aprobar'));

  -- Dos envíos a la vez con la misma clave: el segundo espera el candado y
  -- aquí encuentra la reserva del primero.
  if p_clave is not null then
    select r.id into v_id
      from public.reservas r
     where r.creada_por = p_admin and r.clave_envio = p_clave;
    if found then
      return jsonb_build_object('ok', true, 'id', v_id, 'repetida', true);
    end if;
  end if;

  begin
    insert into public.reservas
      (estudiante_id, inicio, fin, estado, nota, clave_envio, creada_por)
    values
      (p_estudiante, p_inicio, p_fin, 'aprobada', p_nota, p_clave, p_admin)
    returning id into v_id;

    insert into public.reserva_items
      (reserva_id, tipo, asset_id, product_id, kit_id, space_id, cantidad)
    select v_id,
           e ->> 'tipo',
           case when e ->> 'tipo' = 'unidad'   then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'cantidad' then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'kit'      then (e ->> 'id')::bigint end,
           case when e ->> 'tipo' = 'espacio'  then (e ->> 'id')::bigint end,
           coalesce((e ->> 'cantidad')::integer, 1)
      from jsonb_array_elements(p_items) e;

    insert into public.reserva_eventos (reserva_id, estado_anterior, estado_nuevo, hecho_por)
    values (v_id, null, 'aprobada', p_admin);

    perform public.asignar_piezas_kit(v_id);

    select jsonb_agg(jsonb_build_object(
             'item_id', c.item_id,
             'reserva_id', c.reserva_id,
             'estudiante_nombre', c.estudiante_nombre,
             'kit_id', c.kit_id,
             'space_id', c.space_id,
             'falta_product_id', c.falta_product_id,
             'tipo', i.tipo,
             'id', coalesce(i.asset_id, i.product_id, i.kit_id, i.space_id),
             'reserva_inicio', o.inicio,
             'reserva_fin', o.fin)
           order by c.item_id, c.reserva_id)
      into v_conflictos
      from public.conflictos_reserva(v_id) c
      join public.reserva_items i on i.id = c.item_id
      left join public.reservas o on o.id = c.reserva_id;

    -- Deshace la reserva, sus ítems, el evento y las piezas; la variable
    -- conserva los conflictos.
    if v_conflictos is not null then
      raise exception 'crear_reserva_admin: conflicto' using errcode = 'RA001';
    end if;
  exception
    when sqlstate 'RA001' then
      null;
  end;

  if v_conflictos is not null then
    return jsonb_build_object('ok', false, 'motivo', 'conflicto', 'conflictos', v_conflictos);
  end if;

  return jsonb_build_object('ok', true, 'id', v_id);
end
$$;

-- ------------------------------------------------------------ permisos
-- Solo las llama la API con la clave secreta (como en la 005 y la 014).
revoke execute on function public.ocupacion(timestamptz, timestamptz, bigint)
  from public, anon, authenticated;
revoke execute on function public.conflictos_reserva(bigint)
  from public, anon, authenticated;
revoke execute on function
  public.crear_reserva_admin(uuid, uuid, timestamptz, timestamptz, text, jsonb, uuid)
  from public, anon, authenticated;

grant execute on function public.ocupacion(timestamptz, timestamptz, bigint) to service_role;
grant execute on function public.conflictos_reserva(bigint) to service_role;
grant execute on function
  public.crear_reserva_admin(uuid, uuid, timestamptz, timestamptz, text, jsonb, uuid)
  to service_role;

commit;
