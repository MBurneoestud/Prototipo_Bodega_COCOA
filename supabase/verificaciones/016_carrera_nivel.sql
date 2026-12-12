-- Verificación de 016_carrera_nivel.sql (Spec 28, CA-28.7; RN-47, S54, DD-25).
-- Se ejecuta con el MCP de Supabase (execute_sql), en una sola llamada.
-- Después, get_advisors (security) no debe mostrar avisos nuevos.
--
-- Todo va dentro de una transacción que termina en rollback: no deja filas.
-- Usa dos perfiles de estudiante que ya existen (E1 y E2, los dos primeros por
-- id) sin devolver sus datos: solo conteos y «ok»/«falla».
-- Esperado: una fila por clave con
--   28.7_1_cine_sin_nivel        = falla
--   28.7_2_periodismo_con_nivel  = falla
--   28.7_3_cine_nivel_4          = falla
--   28.7_4_carrera_fuera         = falla
--   28.7_5_validas               = ok (2 filas)
--   28.7_6_estudiante_lee        = 0
--   28.7_7_estudiante_inserta    = falla
--   28.7_8_admin_lee             = 2
--   28.7_9_permisos              = service_role=true authenticated_insert=false anon_select=false
begin;

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to service_role, authenticated;

create temp table e (n int primary key, id uuid, correo text) on commit drop;
grant all on e to service_role, authenticated;

insert into e
select row_number() over (order by p.id), p.id, p.correo
  from public.perfiles p
 where p.correo like '%@estud.usfq.edu.ec'
   and not exists (select 1 from public.perfiles_academicos a where a.perfil_id = p.id)
 order by p.id
 limit 2;

-- Casos 1 a 4: las restricciones rechazan cada combinación no válida.
do $$
declare
  casos text[][] := array[
    ['28.7_1_cine_sin_nivel', 'cine', null],
    ['28.7_2_periodismo_con_nivel', 'periodismo', '2'],
    ['28.7_3_cine_nivel_4', 'cine', '4'],
    ['28.7_4_carrera_fuera', 'arquitectura', null]
  ];
  i int;
begin
  for i in 1 .. array_length(casos, 1) loop
    begin
      insert into public.perfiles_academicos (perfil_id, carrera, nivel)
      values ((select id from e where n = 1), casos[i][2], casos[i][3]::smallint);
      insert into resultado values (casos[i][1], 'se insertó');
      delete from public.perfiles_academicos where perfil_id = (select id from e where n = 1);
    exception when check_violation then
      insert into resultado values (casos[i][1], 'falla');
    end;
  end loop;
end $$;

-- Caso 5: ('cine', 2) y ('otra', null) se insertan.
insert into public.perfiles_academicos (perfil_id, carrera, nivel)
values ((select id from e where n = 1), 'cine', 2),
       ((select id from e where n = 2), 'otra', null);
insert into resultado
select '28.7_5_validas', 'ok (' || count(*) || ' filas)'
  from public.perfiles_academicos where perfil_id in (select id from e);

-- Caso 6: el estudiante E1, con su sub y su correo, no lee ni su propia fila.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', id, 'email', correo, 'role', 'authenticated')::text,
  true)
  from e where n = 1;
set local role authenticated;
insert into resultado
select '28.7_6_estudiante_lee', count(*) from public.perfiles_academicos;

-- Caso 7: ni inserta.
do $$
begin
  insert into public.perfiles_academicos (perfil_id, carrera, nivel)
  values ((select id from e where n = 1), 'otra', null);
  insert into resultado values ('28.7_7_estudiante_inserta', 'se insertó');
exception when insufficient_privilege then
  insert into resultado values ('28.7_7_estudiante_inserta', 'falla');
end $$;

-- Caso 8: un admin sí la lee.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000ad", "email": "verif.admin@usfq.edu.ec", "role": "authenticated"}';
insert into resultado
select '28.7_8_admin_lee', count(*) from public.perfiles_academicos
 where perfil_id in (select id from e);

reset role;

-- Caso 9: permisos de la tabla.
insert into resultado
select '28.7_9_permisos',
       'service_role=' || has_table_privilege('service_role', 'public.perfiles_academicos', 'insert')
       || ' authenticated_insert=' || has_table_privilege('authenticated', 'public.perfiles_academicos', 'insert')
       || ' anon_select=' || has_table_privilege('anon', 'public.perfiles_academicos', 'select');

select clave, valor from resultado order by clave;

rollback;
