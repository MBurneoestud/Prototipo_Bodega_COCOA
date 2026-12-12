-- Verificación de 017_reserva_admin.sql (Spec 29, CA-29.9; RN-18, RN-49,
-- S20, S35, S54, DD-05). Se ejecuta con el MCP de Supabase (execute_sql), en
-- una sola llamada. Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja filas.
-- Usa un admin (auth.users @usfq.edu.ec), un estudiante que ya existe y una
-- unidad disponible, en un rango lejano (lun 11 ene 2027, 10:00 a 13:00 en
-- Ecuador) para no chocar con reservas reales. Solo devuelve conteos y textos.
-- Esperado: una fila por clave con
--   29.9_1_profesor_crea        = ok aprobada eventos=1 creada_por=si estudiante=nulo
--   29.9_2_sin_nota             = nota
--   29.9_3_estudiante_bloqueado = cuenta bloqueada
--   29.9_4_conflicto            = conflicto filas_nuevas=0
--   29.9_5_misma_clave          = repetida reservas_con_la_clave=1
--   29.9_6_insert_sin_nota      = falla
--   29.9_7_ocupacion_nombre     = Prof. López · Cine II
--   29.9_8_estudiante_lee       = 0
--   29.9_9_estudiante_ejecuta   = falla
begin;

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

create temp table d (admin uuid, estudiante uuid, unidad bigint, clave uuid,
                     inicio timestamptz, fin timestamptz, reserva bigint) on commit drop;
grant all on d to service_role, authenticated;

insert into d (admin, estudiante, unidad, clave, inicio, fin)
select (select u.id from auth.users u where lower(u.email) like '%@usfq.edu.ec'
         order by u.created_at limit 1),
       (select p.id from public.perfiles p where p.correo like '%@estud.usfq.edu.ec'
           and p.dado_de_baja_en is null order by p.id limit 1),
       (select a.id from public.assets a where a.status = 'disponible'
           and a.space_id is null order by a.id limit 1),
       gen_random_uuid(),
       '2027-01-11 15:00+00', '2027-01-11 18:00+00';

-- Caso 1: la de un profesor, con nota, queda aprobada con su evento.
do $$
declare
  r jsonb;
  v record;
begin
  select public.crear_reserva_admin(d.admin, null, d.inicio, d.fin,
           'Prof. López · Cine II',
           jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
           d.clave)
    into r from d;
  update d set reserva = (r ->> 'id')::bigint;
  select x.estado, x.creada_por is not null as con_admin, x.estudiante_id is null as sin_est,
         (select count(*) from public.reserva_eventos e
           where e.reserva_id = x.id and e.estado_anterior is null
             and e.estado_nuevo = 'aprobada') as eventos
    into v
    from public.reservas x where x.id = (r ->> 'id')::bigint;
  insert into resultado values ('29.9_1_profesor_crea',
    case when (r ->> 'ok')::boolean then 'ok ' else 'falla ' end
    || v.estado || ' eventos=' || v.eventos
    || ' creada_por=' || case when v.con_admin then 'si' else 'no' end
    || ' estudiante=' || case when v.sin_est then 'nulo' else 'con' end);
end $$;

-- Caso 2: sin estudiante y con la nota en blanco.
insert into resultado
select '29.9_2_sin_nota',
       public.crear_reserva_admin(d.admin, null, d.inicio, d.fin, '   ',
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
         gen_random_uuid()) ->> 'motivo'
  from d;

-- Caso 3: un estudiante bloqueado hasta dentro de 3 días.
update public.perfiles set bloqueado_hasta = (now() at time zone 'America/Guayaquil')::date + 3
 where id = (select estudiante from d);
insert into resultado
select '29.9_3_estudiante_bloqueado', r ->> 'motivo' || ' ' || coalesce(r ->> 'estado', '')
  from (select public.crear_reserva_admin(d.admin, d.estudiante, d.inicio, d.fin, null,
                 jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
                 gen_random_uuid()) as r
          from d) x;
update public.perfiles set bloqueado_hasta = null where id = (select estudiante from d);

-- Caso 4: la misma unidad, ya aprobada en esas horas (caso 1), choca y no deja filas.
do $$
declare
  antes int;
  despues int;
  r jsonb;
begin
  select (select count(*) from public.reservas) + (select count(*) from public.reserva_items)
       + (select count(*) from public.reserva_eventos) into antes;
  select public.crear_reserva_admin(d.admin, d.estudiante, d.inicio, d.fin, null,
           jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
           gen_random_uuid())
    into r from d;
  select (select count(*) from public.reservas) + (select count(*) from public.reserva_items)
       + (select count(*) from public.reserva_eventos) into despues;
  insert into resultado values ('29.9_4_conflicto',
    (r ->> 'motivo') || ' filas_nuevas=' || (despues - antes));
end $$;

-- Caso 5: la misma clave del caso 1 devuelve esa reserva y no crea otra.
insert into resultado
select '29.9_5_misma_clave',
       case when (r ->> 'repetida')::boolean then 'repetida' else 'nueva' end
       || ' reservas_con_la_clave='
       || (select count(*) from public.reservas x, d where x.clave_envio = d.clave)
  from (select public.crear_reserva_admin(d.admin, null, d.inicio, d.fin,
                 'Prof. López · Cine II',
                 jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
                 d.clave) as r
          from d) x;

-- Caso 6: insertar a mano una reserva sin estudiante ni nota falla por el check.
do $$
begin
  begin
    insert into public.reservas (estudiante_id, inicio, fin, estado, creada_por)
    select null, d.inicio, d.fin, 'aprobada', d.admin from d;
    insert into resultado values ('29.9_6_insert_sin_nota', 'se insertó');
  exception when check_violation then
    insert into resultado values ('29.9_6_insert_sin_nota', 'falla');
  end;
end $$;

-- Caso 7: ocupacion nombra la reserva del profesor con su nota.
insert into resultado
select '29.9_7_ocupacion_nombre', o.estudiante_nombre
  from d, public.ocupacion(d.inicio, d.fin) o
 where o.reserva_id = d.reserva
 limit 1;

-- Casos 8 y 9: un estudiante con sesión no lee la reserva del profesor ni
-- ejecuta crear_reserva_admin.
select set_config('request.jwt.claims',
  json_build_object('sub', (select estudiante from d), 'role', 'authenticated',
                    'email', (select p.correo from public.perfiles p, d
                               where p.id = d.estudiante))::text, true);
set local role authenticated;

insert into resultado
select '29.9_8_estudiante_lee', count(*)::text
  from public.reservas x where x.id = (select reserva from d);

do $$
begin
  begin
    perform public.crear_reserva_admin(d.estudiante, null, d.inicio, d.fin, 'x',
              '[]'::jsonb, gen_random_uuid())
      from d;
    insert into resultado values ('29.9_9_estudiante_ejecuta', 'se ejecutó');
  exception when insufficient_privilege then
    insert into resultado values ('29.9_9_estudiante_ejecuta', 'falla');
  end;
end $$;

reset role;

select clave, valor from resultado order by clave;

rollback;
