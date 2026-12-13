-- Verificación de 019_incidencias.sql (Spec 35, CA-35.6; RN-23, RN-40; S36,
-- S54, S62). Se ejecuta con el MCP de Supabase (execute_sql), en una sola
-- llamada. Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja filas.
-- Usa un admin (auth.users @usfq.edu.ec) y un estudiante sin baja que ya
-- existen. Las reservas de prueba se insertan a mano, sin ítems, con el fin
-- relativo a now() (la hora de la transacción, que es el hecho_en del evento).
-- Solo devuelve conteos y textos.
-- Esperado: una fila por clave con
--   35.6_01_no_retiro            = no_retiro autor=si
--   35.6_02_devuelta_1h          = entrega_tardia dias=1
--   35.6_03_devuelta_30h         = entrega_tardia dias=2
--   35.6_04_devuelta_a_tiempo    = 0
--   35.6_05_profesor_no_retirada = ok sin_incidencia
--   35.6_06_bloquear             = ok hasta=2027-01-01 bloqueos=1
--   35.6_07_bloquear_de_baja     = de_baja sin_cambios
--   35.6_08_dano_sin_nota        = falla
--   35.6_09_tardia_sin_dias      = falla
--   35.6_10_dano_con_anula       = falla
--   35.6_11_segunda_anulacion    = falla
--   35.6_12_service_update       = falla
--   35.6_13_service_delete       = falla
--   35.6_14_estudiante_lee       = 0
--   35.6_15_estudiante_inserta   = falla
--   35.6_16_admin_lee            = si
begin;

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

create temp table d (admin uuid, admin_correo text, estudiante uuid,
                     otro uuid, dano bigint) on commit drop;
grant all on d to service_role, authenticated;

insert into d (admin, admin_correo, estudiante, otro)
select u.id, u.email,
       (select p.id from public.perfiles p where p.correo like '%@estud.usfq.edu.ec'
           and p.dado_de_baja_en is null order by p.id limit 1),
       (select p.id from public.perfiles p where p.correo like '%@estud.usfq.edu.ec'
           and p.dado_de_baja_en is null order by p.id offset 1 limit 1)
  from auth.users u where lower(u.email) like '%@usfq.edu.ec'
 order by u.created_at limit 1;

-- Crea una reserva del estudiante (o de un profesor) en el estado dado, con el
-- fin a la distancia de now() indicada, y la pasa a p_nuevo.
create function pg_temp.probar(p_estudiante uuid, p_estado text, p_fin interval,
                               p_nuevo text)
returns bigint language plpgsql as $$
declare
  v_id bigint;
  r jsonb;
begin
  insert into public.reservas (estudiante_id, inicio, fin, estado, nota, creada_por)
  values (p_estudiante, now() + p_fin - interval '2 hours', now() + p_fin, p_estado,
          case when p_estudiante is null then 'Prof. de prueba' end,
          case when p_estudiante is null then (select admin from d) end)
  returning id into v_id;
  r := public.cambiar_estado_reserva(v_id, p_nuevo, (select admin from d));
  if not (r ->> 'ok')::boolean then
    raise exception 'cambiar_estado_reserva: %', r;
  end if;
  return v_id;
end $$;

-- Las reservas de los casos 1 a 5 se crean en una sentencia y se leen en otra:
-- una sentencia no ve lo que insertan las funciones que llama.
create temp table p (caso text primary key, reserva bigint) on commit drop;
insert into p
select '01', pg_temp.probar(d.estudiante, 'aprobada', interval '-1 hour', 'no retirada') from d
union all
select '02', pg_temp.probar(d.estudiante, 'retirada', interval '-1 hour', 'devuelta') from d
union all
select '03', pg_temp.probar(d.estudiante, 'retirada', interval '-30 hours', 'devuelta') from d
union all
select '04', pg_temp.probar(d.estudiante, 'retirada', interval '1 hour', 'devuelta') from d
union all
select '05', pg_temp.probar(null, 'aprobada', interval '-1 hour', 'no retirada');

-- Caso 1: «No retirada» agrega un no_retiro con su autor.
insert into resultado
select '35.6_01_no_retiro', i.tipo || ' autor='
       || case when i.registrada_por = d.admin then 'si' else 'no' end
  from d, p, public.incidencias i
 where p.caso = '01' and i.reserva_id = p.reserva;

-- Casos 2 a 4: «Devuelta» 1 h y 30 h tarde, y antes del fin.
insert into resultado
select '35.6_02_devuelta_1h', i.tipo || ' dias=' || i.dias_retraso
  from p, public.incidencias i where p.caso = '02' and i.reserva_id = p.reserva;

insert into resultado
select '35.6_03_devuelta_30h', i.tipo || ' dias=' || i.dias_retraso
  from p, public.incidencias i where p.caso = '03' and i.reserva_id = p.reserva;

insert into resultado
select '35.6_04_devuelta_a_tiempo', count(i.id)::text
  from p left join public.incidencias i on i.reserva_id = p.reserva
 where p.caso = '04';

-- Caso 5: la reserva de un profesor (sin estudiante) cambia de estado sin incidencia.
insert into resultado
select '35.6_05_profesor_no_retirada', 'ok '
       || case when count(i.id) = 0 then 'sin_incidencia' else 'con_incidencia' end
  from p left join public.incidencias i on i.reserva_id = p.reserva
 where p.caso = '05';

-- Caso 6: bloquear_cuenta cambia bloqueado_hasta y agrega un bloqueo.
create temp table b (r jsonb) on commit drop;
insert into b select public.bloquear_cuenta(d.estudiante, '2027-01-01', d.admin) from d;
insert into resultado
select '35.6_06_bloquear',
       case when (r ->> 'ok')::boolean then 'ok' else 'falla' end
       || ' hasta=' || (r -> 'cuenta' ->> 'bloqueado_hasta')
       || ' bloqueos=' || (select count(*) from public.incidencias i, d
                             where i.perfil_id = d.estudiante and i.tipo = 'bloqueo'
                               and i.bloqueado_hasta = '2027-01-01'
                               and i.registrada_por = d.admin)
  from b;

-- Caso 7: con la cuenta dada de baja, responde de_baja y no cambia nada.
update public.perfiles set dado_de_baja_en = now(), bloqueado_hasta = null
 where id = (select otro from d);
do $$
declare
  antes int;
  r jsonb;
begin
  select count(*) into antes from public.incidencias;
  select public.bloquear_cuenta(d.otro, '2027-02-01', d.admin) into r from d;
  insert into resultado values ('35.6_07_bloquear_de_baja', (r ->> 'motivo') ||
    case when (select count(*) from public.incidencias) = antes
          and (select p.bloqueado_hasta from public.perfiles p, d where p.id = d.otro) is null
         then ' sin_cambios' else ' cambió' end);
end $$;

-- Casos 8 a 11: las restricciones.
insert into public.incidencias (perfil_id, tipo, fecha, nota, registrada_por)
select d.estudiante, 'dano', '2026-12-09', 'Devolvió el trípode con el plato roto.', d.admin
  from d;
update d set dano = (select max(id) from public.incidencias i where i.tipo = 'dano'
                      and i.perfil_id = d.estudiante);

do $$
begin
  begin
    insert into public.incidencias (perfil_id, tipo, fecha, nota)
    select d.estudiante, 'dano', '2026-12-09', '   ' from d;
    insert into resultado values ('35.6_08_dano_sin_nota', 'se insertó');
  exception when check_violation then
    insert into resultado values ('35.6_08_dano_sin_nota', 'falla');
  end;
  begin
    insert into public.incidencias (perfil_id, tipo, fecha)
    select d.estudiante, 'entrega_tardia', '2026-12-09' from d;
    insert into resultado values ('35.6_09_tardia_sin_dias', 'se insertó');
  exception when check_violation then
    insert into resultado values ('35.6_09_tardia_sin_dias', 'falla');
  end;
  begin
    insert into public.incidencias (perfil_id, tipo, fecha, nota, anula_id)
    select d.estudiante, 'dano', '2026-12-10', 'x', d.dano from d;
    insert into resultado values ('35.6_10_dano_con_anula', 'se insertó');
  exception when check_violation then
    insert into resultado values ('35.6_10_dano_con_anula', 'falla');
  end;
  insert into public.incidencias (perfil_id, tipo, fecha, nota, anula_id)
  select d.estudiante, 'otra', '2026-12-10', 'El plato ya venía roto.', d.dano from d;
  begin
    insert into public.incidencias (perfil_id, tipo, fecha, nota, anula_id)
    select d.estudiante, 'otra', '2026-12-10', 'Otra vez.', d.dano from d;
    insert into resultado values ('35.6_11_segunda_anulacion', 'se insertó');
  exception when unique_violation then
    insert into resultado values ('35.6_11_segunda_anulacion', 'falla');
  end;
end $$;

-- Casos 12 y 13: service_role no edita ni borra.
set local role service_role;
do $$
begin
  begin
    update public.incidencias set nota = 'editada' where id = (select dano from d);
    insert into resultado values ('35.6_12_service_update', 'se editó');
  exception when insufficient_privilege then
    insert into resultado values ('35.6_12_service_update', 'falla');
  end;
  begin
    delete from public.incidencias where id = (select dano from d);
    insert into resultado values ('35.6_13_service_delete', 'se borró');
  exception when insufficient_privilege then
    insert into resultado values ('35.6_13_service_delete', 'falla');
  end;
end $$;
reset role;

-- Casos 14 y 15: un estudiante con sesión no lee ni inserta.
select set_config('request.jwt.claims',
  json_build_object('sub', (select estudiante from d), 'role', 'authenticated',
                    'email', (select p.correo from public.perfiles p, d
                               where p.id = d.estudiante))::text, true);
set local role authenticated;

insert into resultado
select '35.6_14_estudiante_lee', count(*)::text from public.incidencias;

do $$
begin
  begin
    insert into public.incidencias (perfil_id, tipo, fecha, nota)
    select d.estudiante, 'otra', '2026-12-10', 'x' from d;
    insert into resultado values ('35.6_15_estudiante_inserta', 'se insertó');
  exception when insufficient_privilege then
    insert into resultado values ('35.6_15_estudiante_inserta', 'falla');
  end;
end $$;
reset role;

-- Caso 16: con el correo de un admin, la lectura devuelve las filas.
select set_config('request.jwt.claims',
  json_build_object('sub', (select admin from d), 'role', 'authenticated',
                    'email', (select admin_correo from d))::text, true);
set local role authenticated;

insert into resultado
select '35.6_16_admin_lee',
       -- no_retiro, 2 entregas tardías, bloqueo, daño y la «otra»: 6.
       case when count(*) >= 6 then 'si' else 'no (' || count(*) || ')' end
  from public.incidencias i where i.perfil_id = (select estudiante from d);
reset role;

select clave, valor from resultado order by clave;

rollback;
