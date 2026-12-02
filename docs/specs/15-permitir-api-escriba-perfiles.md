# Spec 15 · Permitir que la API escriba en `perfiles`

- **Historia:** corrige HU-1.1 (CA-1.1.9, aviso de privacidad), la creación de cuentas de la Spec 04 y el bloqueo y la baja de la Spec 06. **Reglas:** AGENTS.md (toda modificación del esquema va en una migración nueva; la clave secreta solo en la API); S54.
- **Objetivo:** que la API pueda guardar en `perfiles` lo que ya intenta guardar: el aviso de privacidad visto, el perfil de una cuenta nueva y el bloqueo o la baja de un estudiante. Hoy Supabase rechaza esas escrituras con 403 y el estudiante se queda trabado en el aviso de privacidad.
- **Depende de:** la Spec 14 (se encontró al probar el despliegue).
- **Pantallas:** no tiene pantallas nuevas.

### Contexto

La API usa la clave secreta, que entra a la base como `service_role`. En este proyecto las tablas nuevas no reciben permisos automáticos, y `006_permisos_api.sql` le dio a `service_role` solo `SELECT` sobre `perfiles`. Las escrituras de la API en `perfiles` fallan con 403 en PostgREST:

- `POST /api/sesion/aviso-privacidad` (`src/routes/sesion.js`): `upsert` y `update` de `aviso_privacidad_visto_en`.
- `POST /api/admin/cuentas` (`src/routes/cuentas.js`): `insert` del perfil de la cuenta nueva.
- Bloquear, desbloquear y dar de baja (`src/routes/cuentas.js`, `actualizarEstudiante`): `update`.

Se comprobó el 2 dic 2026 en la URL pública: los logs de Supabase muestran `POST | 403 | …/rest/v1/perfiles?on_conflict=id`, y `information_schema.role_table_grants` da a `service_role` sobre `perfiles` solo `REFERENCES, SELECT, TRIGGER, TRUNCATE`. Las reservas no están afectadas: se escriben con `crear_reserva` y `cambiar_estado_reserva`, que ya tienen sus permisos (migración 005).

### Reglas

- **DEBE** crear `supabase/migrations/007_permisos_escritura_perfiles.sql`, que se pueda volver a ejecutar, con `grant insert, update on public.perfiles to service_role`.
- **NO DEBE** dar `DELETE` a `service_role`: la API no borra perfiles (el perfil se borra en cascada al borrar el usuario de `auth.users`).
- **NO DEBE** cambiar los permisos de `anon` ni de `authenticated`, ni las políticas de RLS de `perfiles`: el estudiante sigue sin poder escribir su perfil.
- **NO DEBE** cambiar código de `src/` ni de `client/`.

### Criterios de aceptación

- **CA-15.1 (escritura de la API):** DADO la migración 007 aplicada, CUANDO se consultan los permisos de `service_role` sobre `public.perfiles`, ENTONCES tiene `SELECT`, `INSERT` y `UPDATE`, y no tiene `DELETE`.
- **CA-15.2 (sin cambios para los usuarios):** DADO la migración 007 aplicada, CUANDO se consultan los permisos de `anon` y `authenticated` sobre `public.perfiles`, ENTONCES `anon` no tiene ninguno y `authenticated` solo tiene `SELECT`, igual que antes; y las políticas de `perfiles` son las mismas.
- **CA-15.3 (aviso de privacidad):** DADO un estudiante de prueba con `aviso_privacidad_visto_en` en `null`, CUANDO, dentro de una transacción con `set local role service_role`, se ejecuta el mismo `insert … on conflict (id) do nothing` y el `update` que hace `POST /api/sesion/aviso-privacidad`, ENTONCES los dos funcionan sin `permission denied`, y la transacción termina en `rollback`.
- **CA-15.4 (en la URL pública):** DADO la migración aplicada, CUANDO un estudiante que no ha visto el aviso toca «Continuar» en `https://prototipo-bodega-cocoa-1.onrender.com`, ENTONCES pasa a la pantalla de fechas y su perfil queda con `aviso_privacidad_visto_en`.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-15.1 y CA-15.2 | Consulta en `supabase/verificaciones/007_permisos_escritura_perfiles.sql` sobre `has_table_privilege` y `pg_policies`, con el resultado esperado en un comentario |
| CA-15.3 | Consulta en el mismo archivo, dentro de una transacción con `set local role service_role` que termina en `rollback` |
| CA-15.4 | Prueba manual en la URL pública con la cuenta de estudiante de prueba (con su `aviso_privacidad_visto_en` puesto otra vez en `null`) |

### Fuera de alcance

- Cambiar el mensaje del cliente cuando la API responde 500: hoy muestra «No pudimos conectar con el servidor», que confunde un error del servidor con uno de conexión.
- Revisar los permisos de otras tablas: hoy la API solo escribe directamente en `perfiles`.

### Archivos

`supabase/migrations/007_permisos_escritura_perfiles.sql` · `supabase/verificaciones/007_permisos_escritura_perfiles.sql`

**Resultados (2 dic 2026):**

- **Antes de la migración:** V1 dio `anon` sin ningún permiso, `authenticated` solo `select`, y `service_role` con `select`, `truncate`, `references` y `trigger`, pero sin `insert`, `update` ni `delete`. V2 dio `rls_activado = true` y una sola política: `"lectura propia o admin"`, `SELECT`, `{authenticated}`, `((id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin))`. El primer `insert … on conflict (id) do nothing` de V3 falló con `42501: permission denied for table perfiles`.
- **Migración:** `007_permisos_escritura_perfiles` aplicada en `rgpfrliyodnpnurmxztu` con `apply_migration` (`{"success": true}`). Es un solo `grant`, que se puede volver a ejecutar sin error.
- **V1, CA-15.1:** `service_role` tiene `select = t`, `insert = t`, `update = t` y `delete = f`. `truncate`, `references` y `trigger` siguen como estaban. Coincide con lo esperado.
- **V1, CA-15.2:** `anon` sigue sin ningún permiso y `authenticated` solo con `select`: las mismas filas que antes de la migración. Coincide con lo esperado.
- **V2, CA-15.2:** la misma fila que antes de la migración: RLS activado y solo la política de lectura. Coincide con lo esperado.
- **V3, CA-15.3:** como `service_role`, dentro de una transacción con `rollback`: `insert_sin_conflicto = 1`, `insert_con_conflicto = 0`, `update_aviso = 1` y `aviso_guardado = true`, sin `permission denied`. Coincide con lo esperado.
- **`get_advisors` (security):** no hay avisos nuevos. Siguen los que ya estaban: `security_definer_view` en `v_catalogo_estudiante` y `v_unidades_estudiante` (migración 001), `cuenta_activa()` ejecutable por `authenticated` (migración 004) y la protección contra claves filtradas desactivada en Auth.
- **`npm test`:** 488 tests y 0 fallos (la spec no cambia código).
- **CA-15.4:** se puso en `null` el `aviso_privacidad_visto_en` de la cuenta de estudiante de prueba. Al entrar en `https://prototipo-bodega-cocoa-1.onrender.com` y tocar «Continuar», el estudiante pasó a «Tus fechas», y su perfil quedó con `aviso_privacidad_visto_en = 2026-12-02 05:55:33` (hora de Ecuador). Coincide con lo esperado.

## Pendientes

- **Perfil de la cuenta de prueba sin correo:** el perfil del estudiante de prueba tiene `correo`, `nombre` y `semestre` en `null`, porque no se creó con `POST /api/admin/cuentas`. Por eso no aparece en Cuentas, que filtra por el correo. Conviene completar esos datos o volver a crear la cuenta desde Cuentas.
