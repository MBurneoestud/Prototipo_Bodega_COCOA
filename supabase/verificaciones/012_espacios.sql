-- Verificación de 012_espacios.sql (Spec 23, CA-23.9; CA-2.4.2, CA-2.4.4, S54).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja
-- productos, estaciones, usuarios ni perfiles. La función se llama como la
-- API (service_role). Los espacios se buscan por nombre (migración 001, S52).
-- Esperado: una fila por clave con
--   23.9_1_dos_estaciones = ok=true|1|ok=true|2
--   23.9_1_producto       = 1|Estación · Laboratorio MS-204|estacion-laboratorio-ms-204|categoria=null
--   23.9_1_unidades       = #1 disponible space=t, #2 disponible space=t
--   23.9_1_vista          = #1, #2
--   23.9_2_tras_baja      = 3
--   23.9_3_espacio_baja   = no_existe
--   23.9_3_no_hay         = no_existe
--   23.9_4_update_spaces  = filas=0|igual        (RLS: el estudiante no es admin)
--   23.9_4_ejecutar       = 42501
--   23.9_5_permisos       = service_role=t authenticated=f anon=f
--   23.9_5_api_status     = 42501                (la API no cambia el estado)
--   23.9_5_api_nombre     = ok
begin;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000002e3', 'verif.espacio@estud.usfq.edu.ec', 'authenticated', 'authenticated');
insert into public.perfiles (id, correo, nombre, semestre) values
  ('00000000-0000-4000-8000-0000000002e3', 'verif.espacio@estud.usfq.edu.ec', 'Verif Espacio', 5);

create temp table resultado (clave text primary key, valor text) on commit drop;
create temp table e on commit drop as
select (select id from public.spaces where name = 'Laboratorio MS-204') as lab,
       (select id from public.spaces where name = 'Sala de sonido') as sala;
grant all on resultado, e to service_role, authenticated;

-- Caso 1: dos estaciones en el laboratorio.
set local role service_role;
create temp table r1 on commit drop as
select public.agregar_estacion((select lab from e), '  ') as a,
       null::jsonb as b;
update r1 set b = public.agregar_estacion((select lab from e), 'SN-002');
reset role;

insert into resultado
select '23.9_1_dos_estaciones',
       concat_ws('|', 'ok=' || (a->>'ok'), a->>'numero', 'ok=' || (b->>'ok'), b->>'numero')
  from r1;

insert into resultado
select '23.9_1_producto',
       count(*) || '|' || min(p.name) || '|' || min(p.slug) || '|categoria=' ||
       coalesce(min(p.category_id)::text, 'null')
  from public.products p where p.space_id = (select lab from e);

insert into resultado
select '23.9_1_unidades',
       string_agg('#' || a.unit_number || ' ' || a.status || ' space=' ||
                  left((a.space_id = (select lab from e))::text, 1), ', ' order by a.unit_number)
  from public.assets a
  join public.products p on p.id = a.product_id
 where p.space_id = (select lab from e);

insert into resultado
select '23.9_1_vista', string_agg(v.etiqueta, ', ' order by v.unit_number)
  from public.v_unidades_estudiante v where v.space_id = (select lab from e);

-- Caso 2: con la #2 de baja, la siguiente es la #3 (S53).
update public.assets set status = 'baja' where id = (select (b->>'id')::bigint from r1);
set local role service_role;
create temp table r2 on commit drop as
select public.agregar_estacion((select lab from e), null) as r;
reset role;
insert into resultado select '23.9_2_tras_baja', r->>'numero' from r2;

-- Caso 3: un espacio de baja y uno que no existe.
update public.spaces set status = 'baja' where id = (select sala from e);
set local role service_role;
create temp table r3 on commit drop as
select public.agregar_estacion((select sala from e), null) as baja,
       public.agregar_estacion(999999999, null) as no_hay;
reset role;
insert into resultado select '23.9_3_espacio_baja', baja->>'motivo' from r3;
insert into resultado select '23.9_3_no_hay', no_hay->>'motivo' from r3;

-- Caso 4: un estudiante no cambia spaces ni ejecuta la función (S54).
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000002e3","email":"verif.espacio@estud.usfq.edu.ec","role":"authenticated"}';

do $$
declare n integer;
begin
  update public.spaces set solo_profesores_admin = true
   where name = 'Estudio de TV';
  get diagnostics n = row_count;
  insert into resultado values ('23.9_4_update_spaces', 'filas=' || n);

  begin
    perform public.agregar_estacion((select lab from e), null);
    insert into resultado values ('23.9_4_ejecutar', 'se ejecutó');
  exception when others then
    insert into resultado values ('23.9_4_ejecutar', sqlstate);
  end;
end $$;

reset role;

update resultado
   set valor = valor || '|' ||
       case when (select solo_profesores_admin from public.spaces where name = 'Estudio de TV')
            then 'cambió' else 'igual' end
 where clave = '23.9_4_update_spaces';

-- Caso 5: permisos de la función y de la API sobre spaces.
insert into resultado
select '23.9_5_permisos', string_agg(r || '=' ||
         left(has_function_privilege(r, 'public.agregar_estacion(bigint, text)', 'execute')::text, 1), ' ')
  from unnest(array['service_role', 'authenticated', 'anon']) r;

set local role service_role;
do $$
begin
  begin
    update public.spaces set status = 'mantenimiento' where name = 'H104';
    insert into resultado values ('23.9_5_api_status', 'se actualizó');
  exception when others then
    insert into resultado values ('23.9_5_api_status', sqlstate);
  end;

  begin
    update public.spaces set name_en = 'Verif' where name = 'H104';
    insert into resultado values ('23.9_5_api_nombre', 'ok');
  exception when others then
    insert into resultado values ('23.9_5_api_nombre', sqlstate);
  end;
end $$;
reset role;

select clave, valor from resultado order by clave;

rollback;
