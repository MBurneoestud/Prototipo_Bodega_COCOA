-- Verificaciones de la migración 026 (Spec 44).

-- CA-44.6: debe devolver 3 filas:
--   perfiles_academicos_carrera_check con los nueve códigos de la Spec 44;
--   perfiles_academicos_nivel_check y perfiles_academicos_nivel_solo_cine, sin cambios.
select conname, pg_get_constraintdef(oid) as definicion
from pg_constraint
where conrelid = 'public.perfiles_academicos'::regclass and contype = 'c'
order by conname;

-- CA-44.6: cada código de la tabla entra y «otra» no. Escribe dentro de una
-- transacción que termina en rollback, con el primer perfil que exista.
-- Debe devolver 10 filas: los nueve códigos con entra = true y otra con entra = false.
begin;
create temp table resultado (codigo text, entra boolean) on commit drop;
do $$
declare
  c text;
  pid uuid := (select id from public.perfiles order by id limit 1);
begin
  foreach c in array array[
    'publicidad', 'periodismo', 'diseno_comunicacional',
    'diseno_medios_interactivos', 'comunicacion', 'cine', 'diseno_modas',
    'artes_visuales', 'animacion_digital', 'otra'
  ] loop
    begin
      insert into public.perfiles_academicos (perfil_id, carrera, nivel)
      values (pid, c, case when c = 'cine' then 2 end);
      delete from public.perfiles_academicos where perfil_id = pid;
      insert into resultado values (c, true);
    exception when check_violation then
      insert into resultado values (c, false);
    end;
  end loop;
end $$;
select * from resultado;
rollback;

-- Políticas sin cambios (016). Debe devolver 1 fila: «admin lee», SELECT.
select policyname, cmd from pg_policies
where schemaname = 'public' and tablename = 'perfiles_academicos'
order by policyname;
