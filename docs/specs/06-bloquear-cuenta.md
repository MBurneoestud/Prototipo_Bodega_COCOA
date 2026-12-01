# Spec 06 · Bloquear o dar de baja una cuenta

- **Historia:** HU-1.4 · Bloquear o dar de baja una cuenta (backlog de E1, CA-1.4.1 a CA-1.4.5). **Reglas:** RN-06, RN-07. **Supuestos:** S4, S36. **Decisiones:** DD-05, DD-06, DD-10.
- **Objetivo:** que el admin bloquee a un estudiante hasta una fecha, le quite el bloqueo o dé de baja su cuenta desde «Cuentas», y que eso corte el acceso del estudiante en su siguiente acción, aunque tenga la sesión abierta.
- **Depende de:** la Spec 03 (`perfiles.bloqueado_hasta`, `requerirSesion`, `bloqueoVigente`, `mensajeBloqueo`, `reloj`, el flujo de `entrar`) y la Spec 04 (pantalla «Cuentas», `GET /api/admin/cuentas`, barra del panel).
- **Pantallas:** wireframes aprobados en `docs/specs/06-bloquear-cuenta/wireframes/` (su README tiene los estados, los textos y las decisiones). Son la referencia de estructura y textos.

### Reglas

**Dominio (`src/dominio/cuentas.js`)**

- **DEBE** exportar `validarBloqueo(hasta, ahora)`: sin fecha, o un texto que no es una fecha real `AAAA-MM-DD` → «Elige hasta qué fecha queda bloqueada.»; una fecha anterior a hoy en Ecuador → «Elige una fecha que todavía no haya pasado.». Hoy es válido (CA-1.4.2).
- **DEBE** exportar `estadoCuenta(perfil, ahora)`, que devuelve `"baja"` si `dado_de_baja_en` no es nulo, `"bloqueada"` si `bloqueoVigente`, y `"activa"` en otro caso. Un bloqueo con fecha pasada da `"activa"` (CA-1.4.1).
- **NO DEBE** usar los métodos locales de `Date` (S36).

**Base de datos (`supabase/migrations/004_bloqueo_baja.sql`)**

- **DEBE** agregar a `public.perfiles` la columna `dado_de_baja_en timestamptz` (nulo = cuenta activa).
- **DEBE** crear `public.cuenta_activa()` (`stable`, `security definer`, `set search_path = ''`), que devuelve `false` si el usuario de `auth.uid()` tiene `dado_de_baja_en` o un `bloqueado_hasta` igual o posterior a la fecha de hoy en `America/Guayaquil`, y `true` en otro caso (también si no tiene fila). Las políticas de escritura de las reservas (HU-3.4) la usan para que un estudiante bloqueado o dado de baja no pueda enviar solicitudes, tampoco llamando a Supabase directo (CA-1.4.1).
- **NO DEBE** borrar filas de `perfiles` ni usuarios de `auth.users` al dar de baja: la baja solo marca la fecha, para conservar sus reservas (CA-1.4.4).
- **DEBE** poder ejecutarse otra vez sin error y no cambiar las políticas de `perfiles`.

**API**

- **DEBE** agregar a `requerirSesion` (Spec 03), antes de revisar el bloqueo: si `dado_de_baja_en` no es nulo, responder 403 con «Tu cuenta ya no está activa. Si crees que es un error, habla con la bodega.» Se revisa en cada petición, así que una sesión abierta queda cortada en la siguiente (CA-1.4.5).
- **DEBE** agregar al formato de error de la Spec 01 un campo opcional `codigo`, y usarlo en los 403 de `requerirSesion`: `"cuenta_de_baja"`, `"cuenta_bloqueada"` y `"dominio_no_permitido"`. El 403 de `requerirAdmin` no lleva `codigo`.
- **DEBE** exponer, todas con `requerirSesion` y `requerirAdmin`:
  - `POST /api/admin/cuentas/:id/bloqueo` con `{ hasta }`: valida con `validarBloqueo` (400 con `detalles.hasta`), guarda `bloqueado_hasta` y responde 200 con la cuenta;
  - `DELETE /api/admin/cuentas/:id/bloqueo`: pone `bloqueado_hasta` en nulo y responde 200 con la cuenta (CA-1.4.3);
  - `POST /api/admin/cuentas/:id/baja`: guarda `dado_de_baja_en = now()` y responde 200 con la cuenta (CA-1.4.4).
- En las tres: si `:id` no es un uuid, o no hay perfil con correo `@estud.usfq.edu.ec` con ese id, responden 404 con «No encontramos esa cuenta.». Si la cuenta ya está dada de baja, responden 409 con «Esta cuenta está dada de baja.» y no cambian nada.
- **DEBE** agregar a cada cuenta de `GET /api/admin/cuentas` (Spec 04) `estado` (`estadoCuenta`) y `bloqueadoHasta` (solo si `estado` es `"bloqueada"`). Las cuentas dadas de baja siguen en la lista.
- **NO DEBE** bloquear ni dar de baja cuentas de admin.

**Cliente**

- **DEBE** mostrar en cada cuenta de la lista su etiqueta de estado («Activa», «Bloqueada hasta el vie 18 dic», «Dada de baja») y sus acciones: activa → botón secundario «Bloquear» y enlace «Dar de baja»; bloqueada → «Quitar bloqueo» y «Dar de baja»; dada de baja → ninguna, con el texto en gris.
- **DEBE** poner en escritorio la tabla a todo el ancho, debajo del formulario de alta, con las columnas Nombre, Correo, Sem., Estado y Acciones. Esto reemplaza la disposición de dos columnas de la Spec 04.
- **DEBE** crear la pantalla `/admin/cuentas/:id/bloquear`: título «Bloquear la cuenta de <nombre>», correo y semestre, campo `type="date"` «Bloqueada hasta» con `min` igual a hoy en Ecuador, la ayuda de los wireframes (RN-07), botón primario «Bloquear» («Bloqueando…» mientras envía, DD-05) y secundario «Cancelar» (vuelve a «Cuentas»). En escritorio, la miga «Cuentas › Bloquear». Con 400, el error debajo del campo. Con 200, vuelve a «Cuentas» con «Bloqueamos la cuenta de <nombre> hasta el <fecha larga>. Desde el <día de la semana y número del día siguiente> puede volver a entrar.» (DD-06; p. ej., «…hasta el viernes 18 de diciembre. Desde el sábado 19 puede volver a entrar.»).
- **DEBE** quitar el bloqueo al tocar «Quitar bloqueo», sin confirmación: el botón se deshabilita y dice «Quitando bloqueo…»; con 200, el mensaje «Quitamos el bloqueo de <nombre>. Ya puede entrar.» y la fila en «Activa».
- **DEBE** crear la pantalla `/admin/cuentas/:id/baja`, que confirma la baja: título «¿Dar de baja esta cuenta?», el recuadro resaltado con «Correo de la cuenta», el correo en 20 px y negrita, y el nombre y el semestre debajo; el texto «Ya no va a poder entrar. Sus reservas pasadas se conservan para la bodega.» y, en negrita, «La baja no se puede deshacer.»; botón primario «Dar de baja esta cuenta» («Dando de baja…» mientras envía) y secundario «Cancelar». Con 200, vuelve a «Cuentas» con «Dimos de baja la cuenta de <correo>. Sus reservas pasadas se conservan.».
- **DEBE** crear `client/src/sesion/respuestaApi.js` con `debeCerrarSesion(status, cuerpo)`, sin React ni DOM, que da `true` con 401 o con un 403 que trae `codigo` (`cuenta_de_baja`, `cuenta_bloqueada`, `dominio_no_permitido`), y `false` con el 403 de `requerirAdmin`. Toda llamada a la API con sesión la usa: si da `true`, cierra la sesión de Supabase y lleva a `/entrar` con el `error` de la API como mensaje general (CA-1.4.5).
- **DEBE** poner todos los textos nuevos en `client/src/textos/es.js` y `en.js` (RN-42), con los textos exactos de los wireframes.
- **NO DEBE** ofrecer «Reactivar» ni ninguna forma de deshacer la baja (decisión del equipo para el MVP).
- **NO DEBE** incluir el historial de incidencias ni el score (HU-4.7, HU-4.8), el bloqueo automático por atraso (S4, S43) ni qué pasa con las reservas futuras de una cuenta bloqueada o dada de baja (lo decide la spec de reservas).

### Criterios de aceptación

- **CA-06.1 (CA-1.4.1):** DADO un estudiante activo, CUANDO el admin hace `POST /api/admin/cuentas/:id/bloqueo` con `{ hasta: "2026-12-18" }` y `reloj` el 1 dic, ENTONCES responde 200 y se guarda `bloqueado_hasta`; con `reloj` el vie 18 dic a las 16:00, `GET /api/sesion` del estudiante responde 403 con `codigo: "cuenta_bloqueada"`; y el sáb 19 a las 00:30 en Ecuador responde 200 y `GET /api/admin/cuentas` lo muestra `activa`.
- **CA-06.2 (CA-1.4.2):** DADO `reloj` el 1 dic, CUANDO el admin bloquea sin `hasta`, con `"2026-11-30"` o con `"2026-02-30"`, ENTONCES responde 400 con su `detalles.hasta` y no cambia nada; con `"2026-12-01"`, responde 200.
- **CA-06.3 (CA-1.4.3):** DADO un estudiante bloqueado hasta el 18 dic, CUANDO el admin hace `DELETE /api/admin/cuentas/:id/bloqueo` el 2 dic, ENTONCES responde 200, `bloqueado_hasta` queda nulo y el siguiente `GET /api/sesion` del estudiante responde 200.
- **CA-06.4 (CA-1.4.4):** DADO un estudiante activo, CUANDO el admin hace `POST /api/admin/cuentas/:id/baja`, ENTONCES responde 200, se guarda `dado_de_baja_en`, no se llama a `auth.admin.deleteUser` ni se borra su perfil, `GET /api/admin/cuentas` lo muestra con `estado: "baja"`, y su `GET /api/sesion` responde 403 con «Tu cuenta ya no está activa. Si crees que es un error, habla con la bodega.» y `codigo: "cuenta_de_baja"`.
- **CA-06.5 (CA-1.4.5):** DADO un estudiante cuyo token ya pasó por `GET /api/sesion` con 200, CUANDO el admin lo bloquea (o lo da de baja) y el estudiante hace otra petición con el mismo token, ENTONCES esa petición responde 403 con su `codigo`.
- **CA-06.6:** DADO una cuenta dada de baja, CUANDO el admin intenta bloquearla, quitarle el bloqueo o volver a darla de baja, ENTONCES responde 409 y no cambia nada; y con un id inexistente, uno que no es uuid o el de un admin, responde 404.
- **CA-06.7:** DADO un estudiante con sesión, CUANDO llama a cualquiera de las tres rutas, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.», sin `codigo`, y no cambia nada.
- **CA-06.8 (CA-1.4.5, cliente):** DADO `debeCerrarSesion`, CUANDO recibe 401, o 403 con `codigo` `cuenta_bloqueada`, `cuenta_de_baja` o `dominio_no_permitido`, ENTONCES da `true`; con el 403 de `requerirAdmin` o con un 400, da `false`.
- **CA-06.9 (BD):** DADO la migración aplicada, CUANDO se llama a `cuenta_activa()` como un estudiante sin bloqueo, bloqueado hasta hoy, bloqueado hasta ayer y dado de baja, ENTONCES da `true`, `false`, `true` y `false`; y la función no deja ver datos de otros perfiles.
- **CA-06.10 (pantallas):** DADO el cliente a 390 px y a 1280 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene la estructura y los textos de su wireframe, sin desplazamiento horizontal, y en «Confirmar la baja» el correo es el elemento más visible después del título.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-06.1 a CA-06.7 | Tests en `test/dominio/cuentas.test.js` (`validarBloqueo`, `estadoCuenta`) y `test/bloqueo.test.js` (rutas y `requerirSesion`), con un doble de Supabase y `reloj` fijo |
| CA-06.8 | Tests en `test/cliente/respuestaApi.test.js`, que importan `client/src/sesion/respuestaApi.js` con `import()` |
| CA-06.9 | `supabase/verificaciones/004_bloqueo_baja.sql`, con usuarios simulados (`set local role authenticated` y `request.jwt.claims`) en una transacción que termina en `rollback`, y `get_advisors` de seguridad sin avisos nuevos |
| CA-06.10 | Capturas con `npm run captura` de los 11 wireframes (8 estados) en `docs/specs/06-bloquear-cuenta/capturas/`, interceptando con `page.route` las respuestas de la API y de Supabase Auth |
| Baja sin borrar | `grep -rn "deleteUser" src/routes/` solo aparece en el alta de la Spec 04 |

**Resultados (1 dic 2026):**

- **CA-06.1 a CA-06.7:** `npm test` da 209 tests y 0 fallos.
  - `test/bloqueo.test.js` tiene 32 tests de las rutas y de `requerirSesion`, con un doble de Supabase y `reloj` fijo: el 1 dic, el 2 dic, el vie 18 dic a las 16:00 y el sáb 19 dic a las 00:30 en Ecuador.
  - `test/dominio/cuentas.test.js` tiene 9 tests de `validarBloqueo` y `estadoCuenta`, también con los cambios de día en Ecuador frente a UTC.
- **CA-06.8:** `test/cliente/respuestaApi.test.js` tiene 4 tests y pasan todos.
- **CA-06.9:** `004_bloqueo_baja` aplicada con `apply_migration` en `rgpfrliyodnpnurmxztu`. Resultados de `supabase/verificaciones/004_bloqueo_baja.sql`:
  - V1, estructura:
    - columna `dado_de_baja_en:timestamp with time zone:YES`;
    - función `stable|definer|search_path=""|boolean|0 args`;
    - `anon_ejecuta = false` y `authenticated_ejecuta = true`;
    - `rls = true` y políticas = `SELECT` (sin cambios);
    - `escritura_authenticated = false`.

    Coincide con lo esperado.
  - V2, `cuenta_activa()`, dentro de una transacción con `rollback`:
    - `b1_sin_bloqueo = true`;
    - `b2_hasta_hoy = false`;
    - `b3_hasta_ayer = true`;
    - `b4_de_baja = false`;
    - `b5_sin_fila = true`;
    - `b1_no_ve_otros = true`;
    - `anonimo = insufficient_privilege`.

    Coincide con lo esperado.
  - `get_advisors` (security):
    - Hay un aviso nuevo, WARN `authenticated_security_definer_function_executable` en `public.cuenta_activa()`. Lo causa lo que la spec pide (`security definer` y que `authenticated` pueda ejecutarla). Ver «Pendientes».
    - Los dos ERROR `security_definer_view` de `v_catalogo_estudiante` y `v_unidades_estudiante` ya estaban antes (S51).
- **CA-06.10:** 11 capturas en `docs/specs/06-bloquear-cuenta/capturas/`:
  - a 390 y 1280 px: `lista`, `bloquear` y `bloqueada`;
  - a 390 px: `error-fecha`, `desbloqueada`, `confirmar-baja`, `dada-de-baja` y `sesion-cerrada`.

  Las respuestas de Supabase Auth y de la API se simulan con `--simular` y los archivos de `docs/specs/06-bloquear-cuenta/simulaciones/`.
  - La estructura, el orden y los textos coinciden con los wireframes.
  - No hay desplazamiento horizontal a 390 px.
  - En «Confirmar la baja», el correo (19 px, negrita, en un recuadro de borde de 3 px) es lo más visible después del título.
  - `sesion-cerrada` recorre el caso real: el estudiante entra, toca «Entendido, continuar», la API responde 403 `cuenta_bloqueada` y el cliente cierra la sesión y lo lleva a `/entrar` con el mensaje.
- **Baja sin borrar:** `grep -rn "deleteUser" src/routes/` solo devuelve `src/routes/cuentas.js:134`, que es el alta de la Spec 04.

Diferencias con los wireframes que quedan:

- En `sesion-cerrada`, el campo de correo aparece vacío (en el wireframe aparece lleno) y abajo está «¿Olvidaste tu clave?», que agregó la Spec 05 después de los wireframes.
- El formulario de alta aparece completo. En los wireframes aparece plegado, solo como referencia (README de los wireframes: «sin cambios»).

### Archivos

`src/dominio/cuentas.js` · `src/sesion.js` · `src/errores.js` (campo `codigo`) · `src/routes/cuentas.js` · `test/dominio/cuentas.test.js` · `test/bloqueo.test.js` · `test/cliente/respuestaApi.test.js` · `supabase/migrations/004_bloqueo_baja.sql` · `supabase/verificaciones/004_bloqueo_baja.sql` · `client/src/sesion/respuestaApi.js` · `client/src/pantallas/` (cuentas, bloquear, confirmar baja) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

Archivos agregados durante la implementación:

- `client/src/pantallas/Bloquear.jsx` y `client/src/pantallas/ConfirmarBaja.jsx` son las dos pantallas nuevas. `useCuenta.js` busca la cuenta en `GET /api/admin/cuentas`, porque la API no tiene un `GET` de una sola cuenta.
- `client/src/sesion/token.js`: `tokenActual()`, que antes estaba solo en `Cuentas.jsx`, ahora se comparte entre las tres pantallas.
- `client/src/sesion/api.js`:
  - `alPerderSesion` registra qué hacer cuando `debeCerrarSesion` da `true`. `App.jsx` cierra la sesión de Supabase y lleva a `/entrar`.
  - Agrega `bloquearCuenta`, `quitarBloqueo` y `darDeBajaCuenta`.
- `client/src/formato.js`: `hoyEnEcuador`, `fechaCortaDia`, `fechaLargaDia` y `diaSiguiente`, con sus tests en `test/cliente/formato.test.js`.
- `client/src/rutas.js`: `/admin/cuentas/:id/bloquear` y `/admin/cuentas/:id/baja`, con sus tests en `test/cliente/navegacion.test.js`. El archivo de la tabla dice `navegacion.js`, pero las rutas viven en `rutas.js`.
- `scripts/captura.js`: opción `--idioma`, por defecto `es-EC`. Cambia el idioma del navegador para que el campo de fecha se vea como `dd/mm/aaaa`, igual que en los wireframes.
- `test/sesion.test.js` y `test/cuentas.test.js`: sus expectativas se actualizan con el campo `codigo` en los 403 y `estado` en la lista.

### Pendientes

- **Aviso de seguridad de `cuenta_activa()`.** `get_advisors` avisa (WARN 0029) que `authenticated` puede llamar a `public.cuenta_activa()` por `/rest/v1/rpc/cuenta_activa`.
  - La spec pide `security definer` y las políticas de las reservas necesitan que `authenticated` la ejecute.
  - La función solo devuelve un booleano sobre la fila de quien llama, así que no expone datos de otros.
  - Si el equipo quiere que el aviso desaparezca, puede cambiarla a `security invoker`. Funcionaría igual, porque la política de `perfiles` deja leer la fila propia. Ese cambio lo debe decidir la spec de reservas (HU-3.4).
- **Correo de 20 px en «Confirmar la baja».** La spec pide 20 px, pero en `tokens.css` no hay un tamaño de 20 px (DD-02). Se usa `--texto-boton` (19 px), el más cercano por debajo del título (22 px). Si se quiere 20 px exactos, hay que agregar el token en DESIGN.md y en el PRD (§10).
- **Colores de las etiquetas de estado de una cuenta.** DESIGN.md no define un par de color para «Activa», «Bloqueada» y «Dada de baja». Se usan colores neutros, como en los wireframes:
  - «Activa»: fondo blanco;
  - «Bloqueada»: `--color-superficie`;
  - «Dada de baja»: texto gris.

  Si el equipo quiere otros, hay que registrarlo en el PRD (§10).
- **Pantallas de bloqueo y baja con una cuenta ya dada de baja.** Si el admin abre a mano `/admin/cuentas/<id>/bloquear` de una cuenta dada de baja, la pantalla se muestra y, al enviar, la API responde 409 «Esta cuenta está dada de baja.», que aparece arriba. No hay un aviso previo.
