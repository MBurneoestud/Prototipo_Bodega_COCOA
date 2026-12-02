-- ============================================================================
--  Datos para la demo del primer avance (2 dic 2026, 10:00 en Ecuador)
--  Ver el guion de la demo. NO es una migración: lo ejecuta una persona en el
--  SQL Editor de Supabase. Se puede volver a ejecutar sin duplicar nada.
--  Para deshacerlo: supabase/demo/deshacer_demo.sql
--
--  Qué deja preparado (todas las horas en America/Guayaquil):
--    · Perfil del estudiante principal (el que ya entró y vio el aviso): nombre,
--      semestre y correo, para que la bandeja diga «Aprobar la de Ana».
--    · Perfil del segundo estudiante (el que todavía no entró).
--    · Sony PXW-Z90V #2 en mantenimiento y #3 dañada (criterio de éxito 4).
--    · R1 · segundo estudiante · Sony PXW-Z90V #1 · jue 3 dic 10:00–12:00 · aprobada
--      → en el catálogo, la #1 sale «en uso» (Parte 1, paso 4).
--    · R2 · segundo estudiante · Sony PXW-Z90V #4 · jue 3 dic 11:00–13:00 · pendiente
--      → choca con la de Ana cuando se aprueba (Parte 2, paso 3). En la demo,
--        Ana tiene que pedir la #4.
--    · R3 · estudiante principal · Tascam DR-40 #1 · hoy 09:00–13:00 · aprobada
--      → «Marcar retirada» y «Marcar devuelta» (Parte 2, paso 4).
--    · R4 · estudiante principal · Sony Lavalier UWP-D11 #1 · hoy 10:30–12:00 · aprobada
--      → a las 10:00 ya no se puede cancelar (Parte 1, paso 8) y sirve para
--        «No retirada» (Parte 2, paso 4).
--
--  Las reservas se crean con crear_reserva y se aprueban con
--  cambiar_estado_reserva, como lo hace la API, así que quedan sus eventos.
--  Cada una tiene una clave_envio fija: volver a ejecutar devuelve la misma.
-- ============================================================================

do $$
declare
  -- Nombres que se ven en la demo. Se pueden cambiar.
  c_nombre_principal  constant text    := 'Ana Pérez';
  c_semestre_principal constant integer := 5;
  c_nombre_segundo    constant text    := 'Bruno Andrade';
  c_semestre_segundo  constant integer := 4;

  v_principal uuid;
  v_segundo   uuid;
  v_admin     uuid;
  v_id        bigint;
  v_r         jsonb;
  v_n         integer;
  reserva     record;
begin
  -- -------------------------------------------------------------- cuentas
  select count(*) into v_n
    from auth.users u
   where lower(u.email) like '%@estud.usfq.edu.ec';
  if v_n <> 2 then
    raise exception 'Se esperaban 2 cuentas de estudiante y hay %.', v_n;
  end if;

  -- Principal: el estudiante que ya vio el aviso de privacidad.
  select u.id into v_principal
    from auth.users u
    join public.perfiles p on p.id = u.id
   where lower(u.email) like '%@estud.usfq.edu.ec'
     and p.aviso_privacidad_visto_en is not null;
  -- Segundo: el otro estudiante.
  select u.id into v_segundo
    from auth.users u
   where lower(u.email) like '%@estud.usfq.edu.ec'
     and u.id is distinct from v_principal;
  -- Admin: la cuenta @usfq.edu.ec (S54).
  select u.id into v_admin
    from auth.users u
   where lower(u.email) like '%@usfq.edu.ec'
     and lower(u.email) not like '%@estud.usfq.edu.ec'
   order by u.created_at
   limit 1;

  if v_principal is null or v_segundo is null or v_admin is null then
    raise exception 'Falta una cuenta: principal %, segundo %, admin %.',
      v_principal, v_segundo, v_admin;
  end if;

  update public.perfiles p
     set correo = lower(btrim(u.email)),
         nombre = c_nombre_principal,
         semestre = c_semestre_principal,
         semestre_actualizado_en = coalesce(p.semestre_actualizado_en, now())
    from auth.users u
   where u.id = p.id and p.id = v_principal;

  insert into public.perfiles (id, correo, nombre, semestre, semestre_actualizado_en)
  select u.id, lower(btrim(u.email)), c_nombre_segundo, c_semestre_segundo, now()
    from auth.users u
   where u.id = v_segundo
  on conflict (id) do update
     set correo = excluded.correo,
         nombre = excluded.nombre,
         semestre = excluded.semestre;

  -- -------------------------------------------------------------- unidades
  update public.assets set status = 'mantenimiento'
   where product_id = 24 and unit_number = 2;   -- Sony PXW-Z90V #2
  update public.assets set status = 'dañado'
   where product_id = 24 and unit_number = 3;   -- Sony PXW-Z90V #3

  -- -------------------------------------------------------------- reservas
  for reserva in
    select *
      from (values
        ('00000000-0000-4000-8000-00000000d001'::uuid, v_segundo,
         timestamptz '2026-12-03 10:00-05', timestamptz '2026-12-03 12:00-05',
         'Rodaje para Cine II', 24, 1, true),
        ('00000000-0000-4000-8000-00000000d002'::uuid, v_segundo,
         timestamptz '2026-12-03 11:00-05', timestamptz '2026-12-03 13:00-05',
         'Entrevista para Periodismo', 24, 4, false),
        ('00000000-0000-4000-8000-00000000d003'::uuid, v_principal,
         timestamptz '2026-12-02 09:00-05', timestamptz '2026-12-02 13:00-05',
         'Práctica de sonido', 26, 1, true),
        ('00000000-0000-4000-8000-00000000d004'::uuid, v_principal,
         timestamptz '2026-12-02 10:30-05', timestamptz '2026-12-02 12:00-05',
         'Podcast de la clase', 22, 1, true)
      ) as t(clave, estudiante, inicio, fin, nota, producto, unidad, aprobar)
  loop
    v_id := public.crear_reserva(
      reserva.estudiante, reserva.inicio, reserva.fin, reserva.nota,
      jsonb_build_array(jsonb_build_object(
        'tipo', 'unidad',
        'id', (select a.id from public.assets a
                where a.product_id = reserva.producto
                  and a.unit_number = reserva.unidad))),
      reserva.clave);

    if reserva.aprobar
       and (select r.estado from public.reservas r where r.id = v_id) = 'pendiente' then
      v_r := public.cambiar_estado_reserva(v_id, 'aprobada', v_admin);
      if not (v_r ->> 'ok')::boolean then
        raise exception 'No se pudo aprobar la reserva %: %', v_id, v_r;
      end if;
    end if;
  end loop;
end
$$;

-- Comprobación: debe mostrar 4 reservas y las 2 unidades cambiadas.
select r.id, p.nombre, a.name as unidad, r.inicio at time zone 'America/Guayaquil' as inicio,
       r.fin at time zone 'America/Guayaquil' as fin, r.estado
  from public.reservas r
  join public.perfiles p on p.id = r.estudiante_id
  join public.reserva_items i on i.reserva_id = r.id
  join public.assets a on a.id = i.asset_id
 where r.clave_envio::text like '00000000-0000-4000-8000-00000000d00%'
union all
select null, null, a.name, null, null, a.status
  from public.assets a
 where a.product_id = 24 and a.unit_number in (2, 3)
 order by 1 nulls last;
