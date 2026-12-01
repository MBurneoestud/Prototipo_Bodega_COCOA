# Spec 04 · Crear una cuenta de estudiante

- **Historia:** HU-1.2 · Crear una cuenta de estudiante (backlog de E1, CA-1.2.1 a CA-1.2.6). **Reglas:** RN-01, RN-02, RN-03, RN-04. **Supuestos:** S6, S12, S23, S42, S43, S54. **Decisiones:** DD-05, DD-06, DD-10.
- **Objetivo:** que el admin dé de alta a un estudiante con su correo, nombre y semestre desde «Cuentas», que al estudiante le llegue una invitación de un solo uso y que con ella cree su clave y entre. Ninguna otra persona puede crear cuentas.
- **Depende de:** la Spec 03 (`perfiles`, `requerirSesion`, `requerirAdmin`, `normalizarCorreo`, `rolPorCorreo`, el enrutador y el flujo de `entrar`).
- **Pantallas:** wireframes aprobados en `docs/specs/04-crear-cuenta/wireframes/` (su README tiene los estados, los textos y las decisiones). Son la referencia de estructura y textos.

### Reglas

**Dominio (`src/dominio/cuentas.js`)**

- **DEBE** exportar `validarAlta({ correo, nombre, semestre })`, una función pura que devuelve `{ datos, detalles }`. `datos` lleva el correo normalizado (`normalizarCorreo`), el nombre sin espacios en los extremos y el semestre como entero. `detalles` lleva un mensaje por cada campo con problema, todos a la vez:
  - correo vacío → «Escribe el correo institucional.»; dominio distinto de `@estud.usfq.edu.ec`, incluido `@usfq.edu.ec` → «El estudiante necesita un correo que termine en @estud.usfq.edu.ec.» (RN-02, RN-03);
  - nombre vacío o solo espacios → «Escribe el nombre.»;
  - semestre vacío o ausente → «Escribe el semestre.»; un valor que no sea un entero de 1 en adelante (`0`, `-1`, `5.5`, `"quinto"`, `"5a"`) → «Escribe el semestre como un número entero, por ejemplo 5.». Se acepta `5` y `"5"`. No hay máximo.

**Base de datos (`supabase/migrations/003_cuentas.sql`)**

- **DEBE** agregar a `public.perfiles` las columnas `correo text`, `nombre text`, `semestre integer` y `semestre_actualizado_en timestamptz` (S23), con `check (semestre >= 1)`, `check (correo = lower(btrim(correo)))` y un índice único sobre `correo`. Las columnas admiten nulo, porque las filas que crea la Spec 03 al aceptar el aviso no las tienen.
- **NO DEBE** cambiar las políticas de la Spec 03: cada usuario lee su fila, el admin lee todas y solo la API escribe.
- **DEBE** poder ejecutarse otra vez sin error.

**API (todas con `requerirSesion` y `requerirAdmin`)**

- **DEBE** exponer `POST /api/admin/cuentas` con `{ correo, nombre, semestre }`, que:
  1. valida con `validarAlta`; si hay `detalles`, responde 400 con `{ error: "Revisa los datos marcados.", detalles }` sin llamar a Supabase Auth;
  2. si ya hay una fila de `perfiles` con ese correo, responde 409 con `detalles.correo` = «Ya existe una cuenta con <correo normalizado>.» y no envía nada (CA-1.2.3);
  3. invita con `supabase.auth.admin.inviteUserByEmail(correo, { redirectTo: <URL_CLIENTE>/crear-clave })`; si Supabase dice que el correo ya está registrado, responde el mismo 409;
  4. guarda en `perfiles` `{ id, correo, nombre, semestre, semestre_actualizado_en: now() }`. Si eso falla, borra el usuario recién invitado (`auth.admin.deleteUser`), para que no quede una cuenta a medias, y responde 500 con el mensaje genérico de la Spec 01;
  5. responde 201 con `{ id, correo, nombre, semestre }`.
- **DEBE** exponer `GET /api/admin/cuentas`, que responde 200 con la lista de cuentas de estudiante (`correo` termina en `@estud.usfq.edu.ec`), la más reciente primero: `[{ id, correo, nombre, semestre, creadoEn }]`.
- **DEBE** leer `URL_CLIENTE` del entorno en `src/index.js` (por defecto `http://localhost:5173`), pasarla a `crearApp` y agregarla a `.env.example`.
- **NO DEBE** crear cuentas de admin ni permitir el alta a un estudiante (RN-01, CA-1.2.6): sin rol `admin`, las dos rutas responden 403 por `requerirAdmin`, sin llamar a Supabase Auth ni escribir nada.

**Cliente**

- **DEBE** poner en la barra del panel los enlaces «Solicitudes» (`/admin`) y «Cuentas» (`/admin/cuentas`), con el activo en negrita y subrayado. En escritorio, además, «Panel de la bodega» y la fecha de hoy en Ecuador en forma corta (`mar 1 dic`) (DD-10). Va en todas las pantallas del panel, incluida la provisional `/admin` de la Spec 03.
- **DEBE** crear la pantalla `/admin/cuentas` con el formulario «Nueva cuenta de estudiante» y la lista «Estudiantes (n)», como en los wireframes. En escritorio (desde 1024 px) el formulario va a la izquierda y la tabla a la derecha. En el celular, el formulario arriba y las tarjetas debajo. El semestre se muestra como «5.º semestre».
  - El correo es `type="email"`; el semestre, `type="text"` con `inputmode="numeric"`, para que el servidor dé el mensaje de CA-1.2.4 en lugar del navegador.
  - Al enviar: campos y botón deshabilitados y «Creando cuenta…» (DD-05). Con 400 o 409, cada mensaje de `detalles` va debajo de su campo y se conservan los datos. Con 201, el mensaje de éxito «Creamos la cuenta de <nombre>. Le enviamos una invitación a <correo> para que cree su clave.» (DD-06), el formulario vacío y la cuenta primera en la lista. Sin conexión, el mensaje `conexion.error` de la Spec 01.
  - La lista se pide con `GET /api/admin/cuentas`. Mientras carga, «Cargando las cuentas…» (DD-05). Si no hay cuentas, «Todavía no hay cuentas de estudiante.». No tiene acciones (HU-1.4).
- **DEBE** crear la pantalla `/crear-clave`, a la que lleva el enlace de la invitación:
  - Si Supabase dejó una sesión válida al abrir el enlace (`detectSessionInUrl`), muestra «Crea tu clave», el correo de la cuenta en un campo de solo lectura, «Clave» (ayuda «Al menos 8 caracteres.», `autocomplete="new-password"`), «Repite la clave» y el botón «Guardar clave».
  - Si no hay sesión, o la URL trae un error de Supabase (`error_code`, por ejemplo `otp_expired`), muestra «Este enlace ya no sirve» con su texto y el botón secundario «Ir a entrar» (`/entrar`). No muestra el correo.
- **DEBE** crear `client/src/sesion/crearClave.js` con dos funciones sin React ni DOM:
  - `estadoEnlace(hash, sesion)`, que devuelve `"vencido"` si el `hash` de la URL trae `error_code` o no hay sesión, y `"valido"` si hay sesión;
  - `guardarClave({ clave, repetida }, { auth, pedirSesion })`, que valida: menos de 8 caracteres → error en `clave`, «Usa al menos 8 caracteres.»; distinta de `repetida` → error en `repetida`, «Las claves no coinciden.». Con errores, no llama a `auth`. Si son válidas, llama a `auth.updateUser({ password: clave })` y después sigue igual que `entrar` de la Spec 03 desde el paso 3 (pide `GET /api/sesion` y devuelve el destino, normalmente `/privacidad`). Si `updateUser` falla, devuelve el mensaje general «No pudimos guardar tu clave. Vuelve a intentarlo.».
- **DEBE** poner todos los textos nuevos en `client/src/textos/es.js` y `en.js` (RN-42), con los textos exactos de los wireframes.
- **NO DEBE** llamar a Supabase Auth con la clave secreta desde el cliente: invitar y borrar usuarios solo lo hace la API.
- **NO DEBE** incluir carga masiva de cuentas (S43), editar el semestre (HU-4.6), bloquear o dar de baja (HU-1.4) ni reenviar invitaciones.

**Configuración de Supabase (la hace el equipo en el panel, no es código; se anota en la sección «Verificación» de la spec)**

- SMTP propio activo (S12). Sin él, la invitación solo llega a los miembros del equipo.
- En «URL Configuration», `<URL_CLIENTE>/crear-clave` en la lista de URLs de redirección permitidas, para local y para Render.
- Largo mínimo de la clave: 8 caracteres, para que la regla también la aplique el servidor de Auth.
- Plantilla «Invite user» en español: asunto «Tu cuenta de la bodega COCOA», con el texto «La bodega del COCOA creó tu cuenta. Entra a este enlace para crear tu clave. El enlace sirve una sola vez.» y el botón «Crear mi clave». La versión en inglés llega con el alcance 32.
- Vencimiento del enlace de invitación (S42): se deja el de Supabase (24 h) y se anota en la spec.

### Criterios de aceptación

- **CA-04.1 (CA-1.2.1):** DADO el admin con sesión, CUANDO hace `POST /api/admin/cuentas` con `{ correo: " Ana.Perez@estud.usfq.edu.ec", nombre: " Ana Pérez ", semestre: "5" }`, ENTONCES `inviteUserByEmail` recibe `ana.perez@estud.usfq.edu.ec` con `redirectTo` igual a `<URL_CLIENTE>/crear-clave`, se guarda el perfil con `nombre: "Ana Pérez"` y `semestre: 5`, y responde 201.
- **CA-04.2 (CA-1.2.2):** DADO `ana@gmail.com` o `ana@usfq.edu.ec`, CUANDO el admin crea la cuenta, ENTONCES responde 400 con `detalles.correo` = «El estudiante necesita un correo que termine en @estud.usfq.edu.ec.» y no se llama a `inviteUserByEmail`.
- **CA-04.3 (CA-1.2.3):** DADO un perfil con `ana.perez@estud.usfq.edu.ec`, CUANDO el admin crea `ANA.PEREZ@estud.usfq.edu.ec`, ENTONCES responde 409 con `detalles.correo` = «Ya existe una cuenta con ana.perez@estud.usfq.edu.ec.» y no se llama a `inviteUserByEmail`; y si no hay perfil pero `inviteUserByEmail` responde que el correo ya está registrado, responde el mismo 409 y no se guarda ningún perfil.
- **CA-04.4 (CA-1.2.4):** DADO un cuerpo `{}`, CUANDO el admin crea la cuenta, ENTONCES responde 400 con los tres `detalles` (correo, nombre y semestre) a la vez; y con `semestre` igual a `0`, `-1`, `5.5`, `"quinto"` o `"5a"`, `detalles.semestre` es «Escribe el semestre como un número entero, por ejemplo 5.», mientras que `5` y `"5"` son válidos.
- **CA-04.5 (CA-1.2.6):** DADO un estudiante con sesión, CUANDO hace `POST` o `GET /api/admin/cuentas`, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.», no se llama a `inviteUserByEmail` y no se escribe nada.
- **CA-04.6:** DADO que la invitación se envió pero falla el guardado del perfil, CUANDO el admin crea la cuenta, ENTONCES se llama a `auth.admin.deleteUser` con el id invitado y responde 500 con el mensaje genérico, sin datos internos.
- **CA-04.7:** DADO tres perfiles de estudiante y uno de admin, CUANDO el admin pide `GET /api/admin/cuentas`, ENTONCES recibe solo los tres estudiantes, el más reciente primero, con `id`, `correo`, `nombre`, `semestre` y `creadoEn`.
- **CA-04.8 (CA-1.2.5):** DADO `guardarClave` con `"1234567"`, o con dos claves distintas, CUANDO se llama, ENTONCES devuelve el error de su campo y no llama a `auth`; y con `"clave-segura"` dos veces, llama a `auth.updateUser({ password: "clave-segura" })` y devuelve el destino de `GET /api/sesion` (`/privacidad` para un estudiante nuevo).
- **CA-04.9 (CA-1.2.5):** DADO el hash `#error=access_denied&error_code=otp_expired&...`, o ninguna sesión, CUANDO se calcula `estadoEnlace`, ENTONCES da `"vencido"`; con una sesión y sin error, da `"valido"`.
- **CA-04.10 (CA-1.2.1, CA-1.2.5, prueba real):** DADO el SMTP configurado y el correo `@estud.usfq.edu.ec` de un miembro del equipo, CUANDO el admin lo da de alta desde `/admin/cuentas`, ENTONCES llega la invitación en español; el enlace abre «Crea tu clave», la clave guardada sirve para entrar, y el mismo enlace abierto otra vez muestra «Este enlace ya no sirve». Después, la cuenta de prueba se borra desde el panel de Supabase.
- **CA-04.11 (BD):** DADO la migración aplicada, CUANDO se insertan dos perfiles con `ana.perez@estud.usfq.edu.ec`, o uno con `Ana.Perez@...`, o con `semestre = 0`, ENTONCES la base de datos lo rechaza; y un estudiante con sesión sigue leyendo solo su fila y no puede insertar perfiles.
- **CA-04.12 (pantallas):** DADO el cliente a 390 px y a 1280 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene la estructura y los textos de su wireframe, sin desplazamiento horizontal.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-04.1 a CA-04.7 | Tests en `test/dominio/cuentas.test.js` (`validarAlta`) y `test/cuentas.test.js` (rutas), con un doble de Supabase (`auth.getUser`, `auth.admin.inviteUserByEmail`, `auth.admin.deleteUser` y `from("perfiles")`) |
| CA-04.8, CA-04.9 | Tests en `test/cliente/crearClave.test.js`, que importan `client/src/sesion/crearClave.js` con `import()` y le pasan dobles de `auth` y `pedirSesion` |
| CA-04.10 | Prueba manual con una cuenta del equipo, anotada en la spec con fecha y resultado de cada paso. También se anota la configuración de Supabase que se aplicó |
| CA-04.11 | `supabase/verificaciones/003_cuentas.sql`, con inserciones dentro de una transacción que termina en `rollback`, y `get_advisors` de seguridad sin avisos nuevos |
| CA-04.12 | Capturas con `npm run captura` de los 12 wireframes (10 estados) en `docs/specs/04-crear-cuenta/capturas/`, interceptando con `page.route` las respuestas de Supabase Auth, `/api/sesion` y `/api/admin/cuentas` |
| Clave secreta | `grep -rnE "SECRET\|inviteUserByEmail\|deleteUser" client/` no devuelve nada |

#### Resultados (1 dic 2026)

- **Tests:** `npm test` → 135 tests, 135 pasan.
  - `test/dominio/cuentas.test.js`: `validarAlta` (CA-04.1, CA-04.2, CA-04.4).
  - `test/cuentas.test.js`: rutas con un doble de Supabase (CA-04.1 a CA-04.7), incluido el 409 cuando Supabase responde `email_exists` y el 500 genérico si la invitación o la lectura fallan.
  - `test/cliente/crearClave.test.js`: CA-04.8 y CA-04.9.
  - `test/cliente/formato.test.js`: la fecha corta de la barra (`mar 1 dic`, en hora de Ecuador) y los textos con valores.
  - `test/cliente/navegacion.test.js`: `/admin/cuentas` para el admin, «sin acceso» para el estudiante y `/crear-clave` con o sin sesión.
- **Migración:** `003_cuentas` aplicada con `apply_migration` del MCP, con el contenido exacto del archivo.
- **CA-04.11** (`supabase/verificaciones/003_cuentas.sql`):
  - V1: las 4 columnas son nullable (`correo`, `nombre`, `semestre`, `semestre_actualizado_en`); existen los checks `perfiles_correo_normalizado` y `perfiles_semestre_valido` y el índice único `perfiles_correo_unico`; `rls = true`, la única política sigue siendo `SELECT` y `escritura_authenticated = false`. ✔
  - V2: `repetido = unique_violation`, `mayusculas = check_violation`, `espacios = check_violation`, `semestre_cero = check_violation`, `semestre_neg = check_violation`, `fila_sin_datos = ok`, `ve_a1 = 1`, `insert_a1 = insufficient_privilege`. ✔ Después del `rollback` no quedan usuarios ni perfiles de prueba (0 y 0).
- **`get_advisors` (seguridad):** sin avisos nuevos. Siguen los dos `security_definer_view` de la 001 (`v_catalogo_estudiante`, `v_unidades_estudiante`), que son a propósito (S51).
- **Clave secreta:** `grep -rnE "SECRET|inviteUserByEmail|deleteUser|service_role" client/ --exclude-dir=node_modules` → sin resultados. ✔
- **CA-04.12:** 12 capturas en `docs/specs/04-crear-cuenta/capturas/`: `alta`, `creada` (390 y 1280 px), `creando`, `error-dominio`, `error-repetida`, `error-faltan-datos`, `error-semestre`, `crear-clave`, `error-clave` y `enlace-vencido` (390 px).
  - Las respuestas de Supabase Auth, `/api/sesion` y `/api/admin/cuentas` se simulan con `npm run captura -- --simular` y los archivos de `docs/specs/04-crear-cuenta/simulaciones/`.
  - La sesión del enlace de invitación se simula con el hash `#access_token=…&type=invite`, y el enlace vencido con `#error=access_denied&error_code=otp_expired`.
  - La estructura, el orden y los textos coinciden con los wireframes, sin desplazamiento horizontal.
  - `--rellenar` de `scripts/captura.js` ahora busca la etiqueta exacta, para que «Clave» no coincida con «Repite la clave». Las capturas de la Spec 03 siguen funcionando.
  - Diferencias que quedan: el logo es texto («COCOA · USFQ») hasta que llegue el archivo. En el celular la lista usa tarjetas con borde, en lugar de las tarjetas con línea del wireframe.
- **CA-04.10 (prueba real): pendiente.** La hace el equipo con una cuenta propia, después de configurar Supabase (ver «Pendientes»). Hay que anotar aquí la fecha y el resultado de cada paso:
  1. Llega la invitación en español.
  2. El enlace abre «Crea tu clave».
  3. Con la clave guardada se puede entrar.
  4. El mismo enlace, abierto otra vez, muestra «Este enlace ya no sirve».
  5. Se borra la cuenta de prueba desde el panel de Supabase.

### Archivos

`src/dominio/cuentas.js` · `src/routes/cuentas.js` · `src/app.js` · `src/index.js` · `.env.example` · `test/dominio/cuentas.test.js` · `test/cuentas.test.js` · `test/cliente/crearClave.test.js` · `supabase/migrations/003_cuentas.sql` · `supabase/verificaciones/003_cuentas.sql` · `client/src/sesion/crearClave.js` · `client/src/pantallas/` (barra del panel, cuentas, crear clave) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

Archivos agregados durante la implementación:

- `client/src/formato.js`, con la fecha corta de la barra del panel.
- `client/src/sesion/api.js`, con las llamadas a `/api/admin/cuentas`.
- `client/src/supabase.js`, que guarda el hash inicial antes de que Supabase lo borre.
- `client/src/rutas.js` y `client/src/App.jsx`, para las rutas nuevas.
- `client/src/textos/index.js`, con `textoCon`.
- `client/src/sesion/entrar.js`: el paso 3 de `entrar` se extrae a `continuarConSesion` para reutilizarlo en `guardarClave`.
- `test/cliente/formato.test.js` y `test/cliente/navegacion.test.js`.
- `docs/specs/04-crear-cuenta/simulaciones/`.

### Pendientes

- **Configuración de Supabase (la hace el equipo en el panel):**
  - SMTP propio (S12).
  - `<URL_CLIENTE>/crear-clave` en las URLs de redirección, para local y para Render.
  - Largo mínimo de la clave: 8.
  - Plantilla «Invite user» en español.
  - Anotar el vencimiento del enlace (24 h por defecto, S42).

  Sin esto no se puede hacer CA-04.10. En Render también hay que definir `URL_CLIENTE` en el entorno de la API.
- **Invitación vencida sin salida.** «Este enlace ya no sirve» dice «Pide a la bodega que te envíe otra invitación», pero la bodega no puede reenviarla: la spec excluye reenviar, y volver a crear la cuenta da 409 porque el usuario ya existe en Supabase Auth. Mientras tanto, el estudiante puede usar «¿Olvidaste tu clave?» cuando llegue la Spec 05, o el equipo puede borrar el usuario en el panel de Supabase y volver a crearlo. Hay que decidir si se agrega «Reenviar invitación» en una spec nueva.
- **Textos que no están en los wireframes:** «Revisando el enlace…» (mientras Supabase lee la sesión del enlace) y «Guardando clave…» (botón mientras se guarda, DD-05). Si el equipo los cambia, hay que actualizarlos en `client/src/textos/`.
- **Un 401 en «Cuentas»** (por ejemplo, la sesión venció) muestra el mensaje de la API arriba del formulario, pero no lleva a `/entrar`. `debeCerrarSesion` de la Spec 06 lo resuelve para todas las pantallas.
- **Formato del código:** `prettier --check` marca 18 archivos que ya existían, por los finales de línea CRLF de Windows. No se cambiaron porque están fuera de esta spec. Conviene agregar `.gitattributes` o `endOfLine` en la configuración de Prettier.
