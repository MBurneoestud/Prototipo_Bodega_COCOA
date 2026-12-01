-- Verificación de 005_reservas.sql (Spec 07, CA-07.4 a CA-07.10).
-- Se ejecuta con el MCP de Supabase (execute_sql), una consulta (V1, V2, V3) por llamada.
-- V2 corre dentro de una transacción que termina en rollback: no deja usuarios,
-- perfiles ni reservas de prueba.
-- Usuarios simulados:
--   ana  = estudiante  (00000000-0000-4000-8000-0000000000c1)
--   beto = estudiante  (00000000-0000-4000-8000-0000000000c2)
--   adm  = admin       (00000000-0000-4000-8000-0000000000c3, @usfq.edu.ec, S54)
-- La unidad es la primera #2 del catálogo; el ítem por cantidad es
-- «Avenger Steel Baby Stand» (18 en total).

-- V1 · Estructura.
-- Esperado:
--   rls = 'configuracion_bodega:true,feriados:true,reserva_eventos:true,reserva_items:true,reservas:true';
--   politicas_escritura_reservas = 0 (ni insert, ni update, ni delete en las tres tablas);
--   escritura_authenticated = false; anon_lee = false;
--   funciones = 4 filas 'definer|search_path=""' y las cuatro con
--     anon = false, authenticated = false, service_role = true;
--   fks = 'reserva_items_asset_fk,reserva_items_kit_fk,reserva_items_product_fk,reserva_items_space_fk'.
select (select string_agg(c.relname || ':' || c.relrowsecurity, ',' order by c.relname)
          from pg_class c
         where c.relnamespace = 'public'::regnamespace
           and c.relname in ('configuracion_bodega', 'feriados', 'reservas',
                             'reserva_items', 'reserva_eventos')) as rls,
       (select count(*) from pg_policies p
         where p.schemaname = 'public'
           and p.tablename in ('reservas', 'reserva_items', 'reserva_eventos')
           and p.cmd <> 'SELECT') as politicas_escritura_reservas,
       (has_table_privilege('authenticated', 'public.reservas', 'insert,update,delete')
        or has_table_privilege('authenticated', 'public.reserva_items', 'insert,update,delete')
        or has_table_privilege('authenticated', 'public.reserva_eventos', 'insert,update,delete'))
         as escritura_authenticated,
       (has_table_privilege('anon', 'public.reservas', 'select')
        or has_table_privilege('anon', 'public.reserva_items', 'select')
        or has_table_privilege('anon', 'public.reserva_eventos', 'select')
        or has_table_privilege('anon', 'public.feriados', 'select')
        or has_table_privilege('anon', 'public.configuracion_bodega', 'select')) as anon_lee,
       (select string_agg(p.proname
                 || ':' || case when p.prosecdef then 'definer' else 'invoker' end
                 || '|' || array_to_string(p.proconfig, ',')
                 || '|anon=' || has_function_privilege('anon', p.oid, 'execute')
                 || '|authenticated=' || has_function_privilege('authenticated', p.oid, 'execute')
                 || '|service_role=' || has_function_privilege('service_role', p.oid, 'execute'),
                 ' ; ' order by p.proname)
          from pg_proc p
         where p.pronamespace = 'public'::regnamespace
           and p.proname in ('ocupacion', 'conflictos_reserva', 'crear_reserva',
                             'cambiar_estado_reserva')) as funciones,
       (select string_agg(conname, ',' order by conname)
          from pg_constraint
         where conrelid = 'public.reserva_items'::regclass and contype = 'f'
           and conname <> 'reserva_items_reserva_id_fkey') as fks;

-- V2 · CA-07.4 a CA-07.9 (y choque por cantidad), con datos de prueba y rollback.
-- Esperado: una fila por clave con
--   07.4_pendiente_no_ocupa       = 0
--   07.4_aprobada_ocupa           = Verif Ana
--   07.5_aprobar_primera          = {"ok": true, "estado": "aprobada"}
--   07.5_segunda_motivo           = conflicto
--   07.5_segunda_choca_con        = true   (el conflicto nombra la reserva de la primera y a Ana)
--   07.5_segunda_estado           = pendiente
--   07.6_pendiente_a_retirada     = {"ok": false, "estado": "pendiente", "motivo": "transicion"}
--   07.6_eventos_completos        = true   (cada cambio hecho tiene su evento con hecho_por y hecho_en)
--   07.6_eventos_por_reserva      = null→pendiente|pendiente→aprobada
--   07.7_misma_clave_mismo_id     = true
--   07.7_reservas_con_clave       = 1
--   07.8_ana_ve                   = solo_suyas
--   07.8_ana_inserta              = insufficient_privilege
--   07.8_ana_actualiza            = insufficient_privilege
--   07.8_ana_ocupacion            = insufficient_privilege
--   07.8_ana_conflictos           = insufficient_privilege
--   07.8_ana_crear                = insufficient_privilege
--   07.8_ana_cambiar              = insufficient_privilege
--   07.8_ana_eventos              = 0
--   07.8_ana_items_ajenos         = 0
--   07.8_admin_ve_todas           = true
--   07.8_anon_lee                 = insufficient_privilege
--   07.9_retirada_vencida_ocupa   = 1
--   cant_13_de_18_libres_aprueba  = true
--   cant_14_choca                 = conflicto
--   cant_items_duplicados         = unique_violation
begin;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000c1', 'verif.ana@estud.usfq.edu.ec', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-8000-0000000000c2', 'verif.beto@estud.usfq.edu.ec', 'authenticated', 'authenticated');

insert into public.perfiles (id, correo, nombre, semestre)
values ('00000000-0000-4000-8000-0000000000c1', 'verif.ana@estud.usfq.edu.ec', 'Verif Ana', 5),
       ('00000000-0000-4000-8000-0000000000c2', 'verif.beto@estud.usfq.edu.ec', 'Verif Beto', 3);

create temp table resultado (clave text primary key, valor text) on commit drop;
grant all on resultado to authenticated, anon;

create temp table datos on commit drop as
select (select a.id from public.assets a where a.unit_number = 2 order by a.product_id limit 1) as unidad,
       (select p.id from public.products p where p.name = 'Avenger Steel Baby Stand') as producto,
       (select k.id from public.kits k order by k.id limit 1) as kit,
       '00000000-0000-4000-8000-0000000000c1'::uuid as ana,
       '00000000-0000-4000-8000-0000000000c2'::uuid as beto,
       '00000000-0000-4000-8000-0000000000c3'::uuid as adm;

create temp table r (nombre text primary key, id bigint) on commit drop;
grant all on r, datos to authenticated, anon;

-- CA-07.4 / CA-07.5: Ana pide la unidad #2 el jue 3 dic 10:00–13:00; Beto, de 13:00 a 15:00.
insert into r
select 'ana', public.crear_reserva(d.ana, '2026-12-03 10:00-05', '2026-12-03 13:00-05',
         'Para el corto de Cine II', jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
         'aaaaaaaa-0000-4000-8000-000000000001')
  from datos d;
insert into r
select 'beto', public.crear_reserva(d.beto, '2026-12-03 13:00-05', '2026-12-03 15:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad)),
         'bbbbbbbb-0000-4000-8000-000000000001')
  from datos d;

insert into resultado
select '07.4_pendiente_no_ocupa', count(*)::text
  from public.ocupacion('2026-12-03 10:00-05', '2026-12-03 13:00-05') o
 where o.reserva_id = (select id from r where nombre = 'ana');

insert into resultado
select '07.5_aprobar_primera',
       public.cambiar_estado_reserva((select id from r where nombre = 'ana'), 'aprobada', d.adm)::text
  from datos d;

insert into resultado
select '07.4_aprobada_ocupa', string_agg(o.estudiante_nombre, ',')
  from public.ocupacion('2026-12-03 10:00-05', '2026-12-03 13:00-05') o
 where o.reserva_id = (select id from r where nombre = 'ana');

create temp table segunda on commit drop as
select public.cambiar_estado_reserva((select id from r where nombre = 'beto'), 'aprobada', d.adm) as j
  from datos d;

insert into resultado select '07.5_segunda_motivo', j ->> 'motivo' from segunda;
insert into resultado
select '07.5_segunda_choca_con',
       (j -> 'conflictos' -> 0 ->> 'reserva_id')::bigint = (select id from r where nombre = 'ana')
       and j -> 'conflictos' -> 0 ->> 'estudiante_nombre' = 'Verif Ana'
       and jsonb_array_length(j -> 'conflictos') = 1
  from segunda;
insert into resultado
select '07.5_segunda_estado', estado from public.reservas where id = (select id from r where nombre = 'beto');

-- CA-07.6: una pendiente no pasa a retirada; cada cambio hecho deja su evento.
insert into resultado
select '07.6_pendiente_a_retirada',
       public.cambiar_estado_reserva((select id from r where nombre = 'beto'), 'retirada', d.adm)::text
  from datos d;

insert into resultado
select '07.6_eventos_por_reserva',
       string_agg(coalesce(e.estado_anterior, 'null') || '→' || e.estado_nuevo, '|' order by e.id)
  from public.reserva_eventos e
 where e.reserva_id = (select id from r where nombre = 'ana');

-- CA-07.7: la misma clave del mismo estudiante devuelve la misma reserva.
insert into resultado
select '07.7_misma_clave_mismo_id',
       (public.crear_reserva(d.ana, '2026-12-03 10:00-05', '2026-12-03 13:00-05', null,
          jsonb_build_array(jsonb_build_object('tipo', 'kit', 'id', d.kit)),
          'aaaaaaaa-0000-4000-8000-000000000001') = (select id from r where nombre = 'ana'))::text
  from datos d;
insert into resultado
select '07.7_reservas_con_clave', count(*)::text
  from public.reservas
 where estudiante_id = (select ana from datos)
   and clave_envio = 'aaaaaaaa-0000-4000-8000-000000000001';

-- CA-07.9: una retirada cuyo fin ya pasó sigue ocupando el kit.
insert into r
select 'vencida', public.crear_reserva(d.beto, now() - interval '1 day', now() - interval '2 hours', null,
         jsonb_build_array(jsonb_build_object('tipo', 'kit', 'id', d.kit)), null)
  from datos d;
select public.cambiar_estado_reserva((select id from r where nombre = 'vencida'), 'aprobada', d.adm),
       public.cambiar_estado_reserva((select id from r where nombre = 'vencida'), 'retirada', d.adm)
  from datos d;
insert into resultado
select '07.9_retirada_vencida_ocupa', count(*)::text
  from public.ocupacion(now(), now() + interval '1 hour') o
 where o.reserva_id = (select id from r where nombre = 'vencida');

-- Choque por cantidad: 5 de 18 aprobados; 13 más caben, 14 no.
insert into r
select 'cant5', public.crear_reserva(d.ana, '2026-12-07 09:00-05', '2026-12-07 12:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'cantidad', 'id', d.producto, 'cantidad', 5)), null)
  from datos d;
insert into r
select 'cant13', public.crear_reserva(d.beto, '2026-12-07 10:00-05', '2026-12-07 11:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'cantidad', 'id', d.producto, 'cantidad', 13)), null)
  from datos d;
insert into r
select 'cant14', public.crear_reserva(d.beto, '2026-12-07 10:00-05', '2026-12-07 11:00-05', null,
         jsonb_build_array(jsonb_build_object('tipo', 'cantidad', 'id', d.producto, 'cantidad', 14)), null)
  from datos d;
select public.cambiar_estado_reserva((select id from r where nombre = 'cant5'), 'aprobada', d.adm) from datos d;
insert into resultado
select 'cant_14_choca',
       public.cambiar_estado_reserva((select id from r where nombre = 'cant14'), 'aprobada', d.adm) ->> 'motivo'
  from datos d;
insert into resultado
select 'cant_13_de_18_libres_aprueba',
       public.cambiar_estado_reserva((select id from r where nombre = 'cant13'), 'aprobada', d.adm) ->> 'ok'
  from datos d;

-- RN-13: una reserva no repite la misma unidad.
do $$
begin
  perform public.crear_reserva(d.ana, '2026-12-08 09:00-05', '2026-12-08 12:00-05', null,
            jsonb_build_array(jsonb_build_object('tipo', 'unidad', 'id', d.unidad),
                              jsonb_build_object('tipo', 'unidad', 'id', d.unidad)), null)
    from datos d;
  insert into resultado values ('cant_items_duplicados', 'se creó');
exception when unique_violation then
  insert into resultado values ('cant_items_duplicados', 'unique_violation');
end $$;

-- CA-07.6: todos los eventos tienen hecho_por y hecho_en, y hay uno por cada cambio hecho.
insert into resultado
select '07.6_eventos_completos',
       (bool_and(e.hecho_por is not null and e.hecho_en is not null)
        and count(*) = (select count(*) from r)              -- un null→pendiente por reserva
                     + 1                                       -- ana aprobada
                     + 2                                       -- vencida aprobada y retirada
                     + 2)::text                                -- cant5 y cant13 aprobadas
  from public.reserva_eventos e
 where e.reserva_id in (select id from r);

-- CA-07.8: RLS con la sesión de Ana.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c1","email":"verif.ana@estud.usfq.edu.ec","role":"authenticated"}';

insert into resultado
select '07.8_ana_ve',
       case when count(*) > 0 and bool_and(estudiante_id = '00000000-0000-4000-8000-0000000000c1')
            then 'solo_suyas' else 've_otras_o_ninguna' end
  from public.reservas;

do $$
begin
  insert into public.reservas (estudiante_id, inicio, fin)
  values ('00000000-0000-4000-8000-0000000000c1', '2026-12-09 09:00-05', '2026-12-09 10:00-05');
  insert into resultado values ('07.8_ana_inserta', 'insertó');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_inserta', 'insufficient_privilege');
end $$;

do $$
begin
  update public.reservas set estado = 'aprobada';
  insert into resultado values ('07.8_ana_actualiza', 'actualizó');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_actualiza', 'insufficient_privilege');
end $$;

do $$
begin
  perform * from public.ocupacion(now(), now() + interval '1 hour');
  insert into resultado values ('07.8_ana_ocupacion', 'ejecuta');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_ocupacion', 'insufficient_privilege');
end $$;

do $$
begin
  perform * from public.conflictos_reserva(1);
  insert into resultado values ('07.8_ana_conflictos', 'ejecuta');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_conflictos', 'insufficient_privilege');
end $$;

do $$
begin
  perform public.crear_reserva('00000000-0000-4000-8000-0000000000c1', now(), now() + interval '1 hour',
                               null, '[{"tipo":"kit","id":1}]'::jsonb, null);
  insert into resultado values ('07.8_ana_crear', 'ejecuta');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_crear', 'insufficient_privilege');
end $$;

do $$
begin
  perform public.cambiar_estado_reserva(1, 'aprobada', '00000000-0000-4000-8000-0000000000c1');
  insert into resultado values ('07.8_ana_cambiar', 'ejecuta');
exception when insufficient_privilege then
  insert into resultado values ('07.8_ana_cambiar', 'insufficient_privilege');
end $$;

insert into resultado select '07.8_ana_eventos', count(*)::text from public.reserva_eventos;

insert into resultado
select '07.8_ana_items_ajenos', count(*)::text
  from public.reserva_items i
 where i.reserva_id in (select id from r where nombre in ('beto', 'vencida', 'cant13', 'cant14'));

-- El admin lee todas.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000c3","email":"verif.admin@usfq.edu.ec","role":"authenticated"}';
insert into resultado
select '07.8_admin_ve_todas',
       ((select count(*) from public.reservas where id in (select id from r)) = (select count(*) from r))::text;

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
begin
  perform 1 from public.reservas;
  insert into resultado values ('07.8_anon_lee', 'lee');
exception when insufficient_privilege then
  insert into resultado values ('07.8_anon_lee', 'insufficient_privilege');
end $$;

reset role;
select clave, valor from resultado order by clave;

rollback;

-- V3 · CA-07.10 (HU-2.5): catálogo demo con las migraciones 001 a 005.
-- Esperado: productos = 30, unidades = 100, cantidad = 10, kits = 5, espacios = 5,
--   feriados = '2026-12-25 Navidad, 2027-01-01 Año Nuevo', configuracion = '1:2026-12-18'.
select (select count(*) from public.products)    as productos,
       (select count(*) from public.assets)      as unidades,
       (select count(*) from public.stock_items) as cantidad,
       (select count(*) from public.kits)        as kits,
       (select count(*) from public.spaces)      as espacios,
       (select string_agg(fecha || ' ' || nombre, ', ' order by fecha) from public.feriados) as feriados,
       (select string_agg(id || ':' || fin_semestre, ',') from public.configuracion_bodega) as configuracion;
