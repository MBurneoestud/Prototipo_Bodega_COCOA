# Spec 03 · Iniciar sesión con el correo institucional

- **Historia:** HU-1.1 · Iniciar sesión con el correo institucional (backlog de E1, CA-1.1.1 a CA-1.1.9). **Reglas:** RN-01, RN-02, RN-04, RN-05, RN-06. **Supuestos:** S4, S16, S25, S28, S54. **Decisiones:** DD-05.
- **Objetivo:** que solo entren con su clave los estudiantes y admins dados de alta, cada uno a su pantalla, y que una cuenta bloqueada o de otro dominio no pueda usar la API. Es la vía de invitación y clave propia del 2 dic (S25), con Supabase Auth.
- **Pantallas:** wireframes aprobados en `docs/specs/03-iniciar-sesion/wireframes/` (su README tiene los estados, los textos y las decisiones). Son la referencia de estructura y textos.

### Reglas

**Dominio (`src/dominio/cuentas.js`, funciones puras)**

- **DEBE** exportar `normalizarCorreo(texto)`, que quita los espacios de los extremos y pasa a minúsculas (CA-1.1.7); `rolPorCorreo(correo)`, que devuelve `"estudiante"` para `@estud.usfq.edu.ec`, `"admin"` para `@usfq.edu.ec` (S54) y `null` para cualquier otro dominio; y `bloqueoVigente(bloqueadoHasta, ahora)`, que devuelve `true` si la fecha de hoy en `America/Guayaquil` es igual o anterior a `bloqueadoHasta` (`"AAAA-MM-DD"`, inclusive: desde el día siguiente vuelve a entrar, CA-1.4.1).
- **DEBE** exportar `mensajeBloqueo(bloqueadoHasta)`, que devuelve «Tu cuenta está bloqueada hasta el <fecha larga>. Si crees que es un error, habla con la bodega.» (p. ej., «hasta el viernes 18 de diciembre»). La fecha larga sale de `fechaLarga`, que `src/dominio/horario.js` pasa a exportar sin cambiar su comportamiento.
- **NO DEBE** usar los métodos locales de `Date` (`getHours`, `getDay`, `getDate`…) (S36).

**Base de datos (`supabase/migrations/002_perfiles.sql`)**

- **DEBE** crear `public.perfiles` con `id uuid primary key references auth.users(id) on delete cascade`, `bloqueado_hasta date` (nulo = sin bloqueo, S4), `aviso_privacidad_visto_en timestamptz` (nulo = no lo ha visto, S28) y `creado_en timestamptz not null default now()`. HU-1.2 y HU-1.4 le agregarán sus columnas (nombre, semestre, baja).
- **DEBE** activar RLS con una sola política de lectura: cada usuario lee su fila (`id = (select auth.uid())`) y el admin lee todas (`public.es_admin()`). Sin políticas de escritura: solo la API escribe, con la clave secreta.
- **DEBE** poder ejecutarse otra vez sin error y no tocar el catálogo.

**API**

- **DEBE** crear en `src/sesion.js` el middleware `requerirSesion`, que:
  - lee `Authorization: Bearer <token>`; si falta o Supabase no lo reconoce (`supabase.auth.getUser(token)`), responde 401 con «Tu sesión terminó. Vuelve a entrar.»;
  - calcula el rol con `rolPorCorreo(normalizarCorreo(user.email))`; si es `null`, responde 403 con «Usa tu correo que termina en @estud.usfq.edu.ec.» (RN-02);
  - lee la fila de `perfiles` del usuario (si no hay fila, no tiene bloqueo y no ha visto el aviso); si `bloqueoVigente`, responde 403 con `mensajeBloqueo` (RN-06), en cada petición y no solo al entrar;
  - deja en `req.usuario` `{ id, correo, rol, avisoPrivacidadVisto }`.
- **DEBE** crear en `src/sesion.js` el middleware `requerirAdmin`, que va después de `requerirSesion` y responde 403 con «No tienes acceso al panel de la bodega.» si el rol no es `admin` (CA-1.1.8). Toda ruta futura bajo `/api/admin` lo usa.
- **DEBE** exponer `GET /api/sesion` (con `requerirSesion`), que responde 200 con `{ correo, rol, avisoPrivacidadPendiente }`. `avisoPrivacidadPendiente` es `true` solo para un estudiante que no ha visto el aviso.
- **DEBE** exponer `POST /api/sesion/aviso-privacidad` (con `requerirSesion`), que guarda `aviso_privacidad_visto_en = now()` en la fila del usuario (la crea si no existe y no cambia la fecha si ya tenía una) y responde 204.
- **DEBE** recibir en `crearApp` un parámetro opcional `reloj` (por defecto `() => new Date()`), que `requerirSesion` usa para `bloqueoVigente`, para poder probar el bloqueo sin depender del día.

**Cliente**

- **DEBE** agregar `@supabase/supabase-js` a `client/` y crear `client/src/supabase.js` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. El cliente usa la clave publicable; nunca la secreta.
- **DEBE** crear `client/src/sesion/entrar.js` con `entrar({ correo, clave }, { auth, pedirSesion })`, una función sin React ni DOM que:
  1. normaliza el correo (CA-1.1.7); si está vacío devuelve el error de campo «Escribe tu correo institucional.»; si su dominio no es de la USFQ, «Usa tu correo que termina en @estud.usfq.edu.ec.» (CA-1.1.4); si la clave está vacía, «Escribe tu clave.». En estos casos no llama a `auth`;
  2. llama a `auth.signInWithPassword`. Ante cualquier error de credenciales devuelve el mismo mensaje general, «El correo o la clave no son correctos. Revísalos y vuelve a intentarlo.», y no dice si la cuenta existe (CA-1.1.5). Ante un error de red devuelve el mensaje `conexion.error` de la spec 01;
  3. pide `GET /api/sesion` con el token. Si responde 403, cierra la sesión de Supabase y devuelve el `error` de la API como mensaje general (CA-1.1.6). Si responde 200, devuelve el destino: `/admin` para el admin (CA-1.1.2), `/privacidad` para un estudiante con el aviso pendiente (CA-1.1.9) y `/fechas` para el resto (CA-1.1.1).
- **DEBE** dibujar las pantallas de los wireframes con un enrutador mínimo propio en `client/src/navegacion.js` (`history.pushState` y `popstate`, sin librerías):
  - `/entrar`: los estados Entrada, Entrando (DD-05: campos y botón deshabilitados, botón «Entrando…»), Dominio no permitido (error en el campo), Datos incorrectos y Cuenta bloqueada (mensaje de error arriba del formulario, se conserva el correo y se vacía la clave). El enlace «¿Olvidaste tu clave?» apunta a `/recuperar`, que llega con HU-1.3.
  - `/privacidad`: título «Cómo usamos tus datos», el texto de abajo y el botón primario «Entendido, continuar», que llama a `POST /api/sesion/aviso-privacidad` y lleva a `/fechas`. La barra no muestra «Mis reservas».
  - `/fechas` y `/admin`: provisionales, solo la barra superior y un título («Tus fechas» y «Panel de la bodega»). Las pantallas reales llegan con HU-3.1 y HU-4.1.
  - Un estudiante en cualquier ruta que empiece por `/admin` ve «No tienes acceso al panel de la bodega», «Esta sección es solo para los administradores.» y el botón secundario «Ir al catálogo», que lleva a `/fechas` (CA-1.1.8).
  - Sin sesión, cualquier ruta lleva a `/entrar`. Un estudiante con el aviso pendiente que abre `/fechas` va a `/privacidad`.
- **DEBE** poner todos los textos en `client/src/textos/es.js` y `en.js` (RN-42), con los textos exactos de los wireframes. Texto del aviso (provisional, lo valida el cliente, S28):
  - «Para gestionar tus reservas, la bodega del COCOA guarda tu nombre, tu correo institucional, tu semestre y el historial de tus reservas e incidencias.»
  - «Con ese historial se calcula un puntaje de uso que solo ven los administradores de la bodega y que les ayuda a revisar las solicitudes.»
  - «Seguridad recibe tus reservas aprobadas para entregar los equipos. Tus datos no se comparten fuera de la USFQ.»
  - «La bodega define cuánto tiempo se guardan. Puedes pedir en la bodega que los revisen o los corrijan.»
- **DEBE** usar solo variables de `tokens.css` y los componentes de DESIGN.md (campo, botón primario, botón secundario, enlace, mensaje de error, foco), con `<label>` en cada campo, `type="email"` y `autocomplete="username"` en el correo, `type="password"` y `autocomplete="current-password"` en la clave, y `role="alert"` en los mensajes de error.
- **NO DEBE** tener ningún botón, enlace ni llamada para crear una cuenta (`signUp`) (RN-01, CA-1.1.3).
- **NO DEBE** poner la clave secreta de Supabase en `client/` ni en variables `VITE_*`.
- **NO DEBE** incluir el login con Microsoft (S16, S25), el alta de cuentas (HU-1.2), la recuperación de clave (HU-1.3), el bloqueo desde el panel (HU-1.4), el botón para cerrar sesión ni las pantallas reales de fechas y del panel.

### Criterios de aceptación

- **CA-03.1 (CA-1.1.7):** DADO `"  Ana.Perez@ESTUD.usfq.edu.ec "`, CUANDO se normaliza, ENTONCES da `"ana.perez@estud.usfq.edu.ec"`; y `entrar` llama a `signInWithPassword` con ese correo.
- **CA-03.2 (S54):** DADO `ana.perez@estud.usfq.edu.ec`, `santiago@usfq.edu.ec`, `ana@gmail.com` y `ana@usfq.edu.ec.com`, CUANDO se calcula el rol, ENTONCES da `"estudiante"`, `"admin"`, `null` y `null`.
- **CA-03.3 (CA-1.1.1, CA-1.1.2):** DADO un token válido de `ana.perez@estud.usfq.edu.ec` que ya vio el aviso, CUANDO se pide `GET /api/sesion`, ENTONCES responde 200 con `rol: "estudiante"` y `avisoPrivacidadPendiente: false`, y `entrar` devuelve `/fechas`; con `santiago@usfq.edu.ec`, `rol: "admin"` y `entrar` devuelve `/admin`.
- **CA-03.4 (CA-1.1.4):** DADO `ana@gmail.com`, CUANDO se llama a `entrar`, ENTONCES devuelve el error de campo del dominio y no llama a `auth`; y DADO un token válido de una cuenta `@gmail.com`, `GET /api/sesion` responde 403 con el mismo mensaje.
- **CA-03.5 (CA-1.1.5):** DADO `signInWithPassword` que falla por clave incorrecta, y otro que falla porque el correo no existe, CUANDO se llama a `entrar`, ENTONCES los dos devuelven exactamente el mismo mensaje general.
- **CA-03.6 (CA-1.1.6, RN-06):** DADO un estudiante con `bloqueado_hasta = "2026-12-18"` y `reloj` el jueves 17 dic a las 23:30 en Ecuador, CUANDO pide `GET /api/sesion`, ENTONCES responde 403 con «Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.» y `entrar` cierra la sesión y devuelve ese mensaje; el viernes 18 a las 16:00, igual; y el sábado 19 a las 00:30 en Ecuador (05:30 UTC), responde 200.
- **CA-03.7 (CA-1.1.8):** DADO un estudiante con sesión, CUANDO llama a una ruta protegida con `requerirSesion` y `requerirAdmin`, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.» y la ruta no se ejecuta; con el admin, sí se ejecuta.
- **CA-03.8:** DADO una petición sin `Authorization`, o con un token que Supabase rechaza, CUANDO se pide `GET /api/sesion`, ENTONCES responde 401 con «Tu sesión terminó. Vuelve a entrar.»
- **CA-03.9 (CA-1.1.9):** DADO un estudiante sin fila en `perfiles`, CUANDO pide `GET /api/sesion`, ENTONCES `avisoPrivacidadPendiente` es `true` y `entrar` devuelve `/privacidad`; CUANDO hace `POST /api/sesion/aviso-privacidad`, ENTONCES responde 204 y se guarda la fecha; y un admin sin fila tiene `avisoPrivacidadPendiente: false`.
- **CA-03.10 (RLS):** DADO dos estudiantes con fila en `perfiles`, CUANDO uno consulta la tabla con su sesión, ENTONCES solo ve su fila y no puede cambiar su `bloqueado_hasta`; el admin ve las dos.
- **CA-03.11 (CA-1.1.3):** DADO `client/src`, CUANDO se busca `signUp`, «Crear cuenta» o «Regístrate», ENTONCES no hay resultados.
- **CA-03.12 (pantallas):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene la estructura y los textos de su wireframe, sin desplazamiento horizontal.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-03.1, CA-03.2, CA-03.6 (dominio) | Tests en `test/dominio/cuentas.test.js` |
| CA-03.3 a CA-03.9 (API) | Tests en `test/sesion.test.js`, con un doble de Supabase (`auth.getUser` y `from("perfiles")`) y `reloj` fijo |
| CA-03.1, CA-03.3 a CA-03.6, CA-03.9 (cliente) | Tests en `test/cliente/entrar.test.js`, que importan `client/src/sesion/entrar.js` con `import()` y le pasan dobles de `auth` y `pedirSesion` |
| CA-03.10 | `supabase/verificaciones/002_perfiles.sql`, con dos estudiantes y un admin simulados (`set local role authenticated` y `request.jwt.claims`) en una transacción que termina en `rollback`; y `get_advisors` de seguridad sin avisos nuevos |
| CA-03.11 | `grep -rniE "signUp\|crear cuenta\|regístrate" client/src` no devuelve nada |
| CA-03.12 | Capturas con `npm run captura` a 390 px de los 7 estados en `docs/specs/03-iniciar-sesion/capturas/`, interceptando con `page.route` las respuestas de Supabase Auth y de `/api/sesion`, sin cuentas reales |
| Clave secreta | `grep -rn "SECRET" client/` no devuelve nada |

#### Resultados (1 dic 2026)

- **Tests:** `npm test` → 91 tests, 91 pasan. `test/dominio/cuentas.test.js` (CA-03.1, CA-03.2, CA-03.6), `test/sesion.test.js` (CA-03.3 a CA-03.9), `test/cliente/entrar.test.js` (CA-03.1, CA-03.3 a CA-03.6, CA-03.9) y `test/cliente/navegacion.test.js` (reglas de redirección de `client/src/rutas.js`: sin sesión → `/entrar`, aviso pendiente → `/privacidad`, estudiante en `/admin*` → «sin acceso»).
- **Migración:** `001_extension_catalogo.sql` y `002_perfiles.sql` las aplicó el equipo en el SQL Editor (el `apply_migration` del MCP se rechazó en el aviso de permiso). Se comprobó que la tabla, sus columnas y su política coinciden con el archivo.
- **CA-03.10** (`supabase/verificaciones/002_perfiles.sql`):
  - V1: `rls = true`, `politicas = 1` (`SELECT`), `escritura_authenticated = false`, `escritura_anon = false`. ✔
  - V2: `ve_a1 = 1`, `ve_a2_desde_a1 = 0`, `update_propio = 0`, `bloqueo_intacto = true`, `ve_admin = 2`. ✔ Después del `rollback` no quedan usuarios ni perfiles de prueba (0 y 0).
  - V3 (`on delete cascade`): no se ejecutó; el borrado en `auth.users` se rechazó en el aviso de permiso, aunque iba dentro de un `rollback`.
- **`get_advisors` (seguridad):** sin avisos de `perfiles`. Quedan dos `security_definer_view` de `v_catalogo_estudiante` y `v_unidades_estudiante`, que vienen de la 001 y son a propósito (S51): ver «Pendientes».
- **CA-03.11:** `grep -rniE "signUp|crear cuenta|regístrate" client/src` → sin resultados. ✔
- **Clave secreta:** `grep -rn "SECRET" client/ --exclude-dir=node_modules` → sin resultados. ✔ (Sin excluir `node_modules`, aparecen textos de las dependencias, no del proyecto.)
- **CA-03.12:** 7 capturas a 390 px en `docs/specs/03-iniciar-sesion/capturas/` (`entrada`, `entrando`, `error-dominio`, `error-datos`, `bloqueada`, `aviso-privacidad`, `sin-acceso`). Las respuestas de Supabase Auth y de `/api/*` se simulan con `npm run captura -- --simular` y los archivos de `docs/specs/03-iniciar-sesion/simulaciones/`, sin cuentas reales. La estructura, el orden y los textos coinciden con los wireframes, sin desplazamiento horizontal. Diferencias que quedan: en «Aviso de privacidad», el texto real reemplaza a las barras grises del wireframe, y el logo es texto («COCOA · USFQ») hasta que llegue el archivo del logo.

### Archivos

`src/dominio/cuentas.js` · `src/dominio/horario.js` (exportar `fechaLarga`) · `src/sesion.js` · `src/routes/sesion.js` · `src/app.js` · `test/dominio/cuentas.test.js` · `test/sesion.test.js` · `test/cliente/entrar.test.js` · `supabase/migrations/002_perfiles.sql` · `supabase/verificaciones/002_perfiles.sql` · `client/package.json` · `client/src/supabase.js` · `client/src/sesion/entrar.js` · `client/src/navegacion.js` · `client/src/App.jsx` · `client/src/pantallas/` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

### Pendientes

- **Registro público en Supabase Auth (RN-01):** el cliente no llama a `signUp`, pero con la clave publicable cualquiera podría llamarlo directo. Hay que desactivar «Allow new users to sign up» en Authentication → Sign In / Providers. Lo hace el equipo en el panel.
- **«Mis reservas»** de la barra del estudiante lleva a `/mis-reservas`, que mientras no exista su spec redirige a `/fechas`.
- **Mensajes de la API en inglés (RN-42):** los 401 y 403 de `requerirSesion` (bloqueo, dominio, sesión) llegan solo en español y se muestran tal cual. Se resuelve con el selector de idioma (alcance 32).
- **`security_definer_view`** de `v_catalogo_estudiante` y `v_unidades_estudiante` (de la 001): es a propósito (S51), pero el linter de Supabase lo marca como error. Conviene registrarlo en el PRD o pasar las vistas a funciones `security definer`.
- **Verificación V3** (`on delete cascade`) sin ejecutar: se rechazó en el aviso de permiso.
- **Entorno local:** no hay `.env` ni `client/.env`. Para usar la app con Supabase real hay que crearlos desde los `.env.example`.
