# Tarjetas del tablero «Bodega COCOA»

Archivo de carga para la skill `/tablero`. Cada tarjeta empieza con `## ` y una línea `Lista:`. En «Por hacer», el orden es la prioridad. Las specs se numeran en orden (Spec 01, 02…); la siguiente spec usa el número siguiente al mayor de este archivo.

Las historias del Backlog tienen sus criterios en `docs/backlog/`. Para pasar una historia a «Por hacer»: si tiene pantallas, `/wireframes HU-x.y`; después se escribe su spec aquí, con el formato de las specs de abajo, y se ejecuta `/tablero`.

## Spec 01 · Base del proyecto: API, cliente y tokens
Lista: Por hacer

- **Historia:** transversal (alcance 31; base de todas las historias). **Reglas:** AGENTS.md; DD-02.
- **Objetivo:** dejar listo el esqueleto que usan todas las specs: la API Express con su formato de errores, el cliente React + Vite con los tokens de DESIGN.md, y la conexión a Supabase inyectable para probar sin red.

### Reglas

- **DEBE** crear `src/app.js` con `crearApp({ supabase })`, que devuelve la app Express 5 sin llamar a `listen`, con `express.json()` y todas las rutas bajo `/api`.
- **DEBE** exponer `GET /api/salud`, que responde 200 con `{ "estado": "ok" }` sin tocar Supabase.
- **DEBE** crear `src/errores.js` con la clase `ErrorApi(status, mensaje, detalles)` y el middleware `manejarErrores`. Formato de toda respuesta de error: `{ "error": "<mensaje para la persona>", "detalles": { "<campo>": "<mensaje>" } }`, con `detalles` solo cuando hay errores por campo.
- **DEBE** responder 404 con `{ "error": "No encontramos esa ruta." }` a cualquier ruta desconocida bajo `/api`.
- **DEBE** responder 500 con `{ "error": "Algo salió mal. Vuelve a intentarlo en unos minutos." }` ante un error inesperado, sin pila, sin mensajes internos ni datos de Supabase. El error completo se escribe en la consola del servidor.
- **DEBE** responder 400 con `{ "error": "El cuerpo de la petición no es un JSON válido." }` si el JSON del cuerpo está mal formado.
- **DEBE** crear `src/index.js`, que lee `SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `PORT` (por defecto 3000) del entorno con `dotenv`, crea el cliente con `@supabase/supabase-js`, se lo pasa a `crearApp` y arranca el servidor. Si falta `SUPABASE_URL` o `SUPABASE_SECRET_KEY`, termina con código 1 y un mensaje que nombra la variable que falta, sin mostrar valores.
- **DEBE** crear `.env.example` con `SUPABASE_URL=`, `SUPABASE_SECRET_KEY=` y `PORT=3000`, sin valores reales, y `client/.env.example` con `VITE_SUPABASE_URL=` y `VITE_SUPABASE_PUBLISHABLE_KEY=`.
- **DEBE** crear `client/` con React + Vite: un proxy de `/api` a `http://localhost:3000` en `vite.config.js`; `client/src/styles/tokens.css` con el bloque de «Tokens en CSS» de DESIGN.md copiado sin cambios; e importarlo una sola vez, en `client/src/main.jsx` (DD-02).
- **DEBE** crear `client/src/textos/es.js` con los textos de la interfaz y una función `texto(clave)` en `client/src/textos/index.js`; ningún componente escribe textos de interfaz directamente (DESIGN.md, «Datos y textos»).
- **DEBE** mostrar en `client/src/App.jsx` una página mínima con la barra superior negra y el texto «Bodega COCOA», usando solo variables de `tokens.css`, y que llame a `/api/salud`: si responde, no muestra nada más; si falla, muestra «No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.»
- **DEBE** agregar `express`, `@supabase/supabase-js` y `dotenv` como dependencias de la API.
- **NO DEBE** poner la clave secreta de Supabase en `client/` ni en variables `VITE_*`.
- **NO DEBE** agregar librerías de UI ni de CSS, ni el archivo de la fuente NEXA (pendiente en DESIGN.md).
- **NO DEBE** crear tablas, migraciones ni pantallas de login o catálogo.
- **NO DEBE** conectarse a Supabase en los tests.

### Criterios de aceptación

- **CA-01.1:** DADO la app creada con un `supabase` falso, CUANDO se pide `GET /api/salud`, ENTONCES responde 200 con `{ "estado": "ok" }` y el doble de Supabase no recibe ninguna llamada.
- **CA-01.2:** DADO la app, CUANDO se pide `GET /api/no-existe`, ENTONCES responde 404 con `{ "error": "No encontramos esa ruta." }`.
- **CA-01.3:** DADO una ruta que lanza `new ErrorApi(400, "Revisa los datos.", { correo: "Falta el correo." })`, CUANDO se pide, ENTONCES responde 400 con `{ "error": "Revisa los datos.", "detalles": { "correo": "Falta el correo." } }`.
- **CA-01.4:** DADO una ruta que lanza `new Error("relation \"reservas\" does not exist")`, CUANDO se pide, ENTONCES responde 500 con el mensaje genérico y el cuerpo no contiene «relation», «reservas» ni «stack».
- **CA-01.5:** DADO un `POST` con el cuerpo `{"a":` y `Content-Type: application/json`, CUANDO llega a la API, ENTONCES responde 400 con el mensaje del JSON no válido.
- **CA-01.6:** DADO el entorno sin `SUPABASE_SECRET_KEY`, CUANDO se ejecuta `node src/index.js`, ENTONCES termina con código 1 y un mensaje que nombra `SUPABASE_SECRET_KEY`.
- **CA-01.7:** DADO `client/`, CUANDO se buscan colores (`#`, `rgb(`) en los `.css` y `.jsx` fuera de `tokens.css`, ENTONCES no hay ninguno, y `tokens.css` se importa una sola vez.
- **CA-01.8:** DADO la API y el cliente corriendo, CUANDO se abre http://localhost:5173 a 390 px, ENTONCES se ve la barra negra con «Bodega COCOA», sin desplazamiento horizontal; y con la API apagada, se ve el mensaje de conexión.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-01.1 a CA-01.5 | Tests en `test/app.test.js` (la app escucha en un puerto libre y se le hacen peticiones con `fetch`) |
| CA-01.6 | Test en `test/index.test.js` que ejecuta `src/index.js` en un proceso hijo con un entorno sin la variable |
| CA-01.7 | `grep -rnE "#[0-9a-fA-F]{3,8}\b\|rgb\(" client/src --include=*.css --include=*.jsx` solo encuentra `tokens.css`; `grep -rn "tokens.css" client/src` da una línea |
| CA-01.8 | Capturas con `npm run captura` a 390 px, con la API encendida y apagada, en `docs/specs/01-base-del-proyecto/capturas/` |
| Alcance | Revisión del diff: sin migraciones ni pantallas de login o catálogo |

### Archivos

`src/app.js` · `src/errores.js` · `src/index.js` · `test/app.test.js` · `test/index.test.js` · `.env.example` · `package.json` · `client/` (Vite, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/styles/tokens.css`, `src/textos/`, `.env.example`)

## Spec 02 · Validar el horario de una reserva en el dominio
Lista: Por hacer

- **Historia:** HU-3.1 · Elegir las fechas primero (backlog de E3, CA-3.1.2 a CA-3.1.8). **Reglas:** RN-08, RN-09, RN-10, RN-11, RN-14, RN-15. **Supuestos:** S36, S37.
- **Objetivo:** las reglas de horario de una reserva se comprueban en una función pura de `src/dominio/`, que usarán la API y la base de datos antes de guardar cualquier reserva.

### Reglas

- **DEBE** crear `src/dominio/horario.js` con `HORARIO_GENERAL` (`{ dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00", franjaMin: 30 }`, lunes = 1) y `validarRango(rango, contexto)`.
- **DEBE** recibir en `rango` `{ inicio, fin }` como texto ISO 8601 con zona (por ejemplo `"2026-12-03T09:00:00-05:00"` o `"2026-12-03T14:00:00Z"`), y en `contexto` `{ ahora, horario, feriados, finSemestre }`: `ahora` es un `Date`; `horario` es opcional (por defecto `HORARIO_GENERAL`, RN-11); `feriados` es una lista de fechas `"AAAA-MM-DD"`; `finSemestre` es una fecha `"AAAA-MM-DD"` opcional.
- **DEBE** devolver una lista de errores `{ campo: "inicio" | "fin" | "rango", mensaje }`, vacía si el rango es válido.
- **DEBE** calcular día, fecha y hora de `inicio` y `fin` en `America/Guayaquil` con `Intl.DateTimeFormat`, sin usar los métodos locales de `Date` (`getHours`, `getDay`, `getDate`…), para que el resultado no dependa de la zona del servidor (S36).
- **DEBE** aplicar estas reglas a `inicio` y a `fin` por separado, cada una con su mensaje exacto:
  - Fecha no válida o sin zona → «Elige una fecha y hora válidas.»
  - Minutos que no son 00 ni 30, o segundos distintos de 0 (RN-09) → «Elige una hora en punto o y media.»
  - Antes de `desde` o después de `hasta` (RN-08) → «La bodega atiende de 08:30 a 17:00.» (con las horas del `horario` recibido).
  - Día fuera de `dias` (RN-10) → «La bodega no atiende los fines de semana.»
  - Feriado (RN-10) → «La bodega no atiende ese día porque es feriado.»
- **DEBE** aplicar estas reglas al rango, con `campo: "rango"`:
  - `fin` igual o anterior a `inicio` → «La devolución tiene que ser después del retiro.»
  - `inicio` anterior a `ahora` (RN-15 no pide anticipación, pero no se reserva en el pasado) → «Elige un retiro que todavía no haya pasado.»
  - Fecha de `fin` en Ecuador posterior a `finSemestre` (RN-14, S37) → «Puedes reservar hasta el <día> <d> de <mes>.», con la fecha larga de DESIGN.md (p. ej., «hasta el viernes 18 de diciembre»).
- **NO DEBE** leer la base de datos, el reloj del sistema ni variables de entorno: todo llega por parámetros.
- **NO DEBE** tocar `src/routes/`, `client/` ni `supabase/`.

### Criterios de aceptación

- **CA-02.1 (CA-3.1.1):** DADO `jue 3 dic 2026 · 09:00 – vie 4 dic · 17:00` en Ecuador y `ahora` el 30 nov, CUANDO se valida, ENTONCES no hay errores.
- **CA-02.2 (CA-3.1.2):** DADO un inicio a las 09:15 o a las 09:00:30, CUANDO se valida, ENTONCES hay un error en `inicio` con «Elige una hora en punto o y media.»
- **CA-02.3 (CA-3.1.3):** DADO un inicio a las 08:00 o un fin a las 17:30, CUANDO se valida, ENTONCES hay un error en ese campo con «La bodega atiende de 08:30 a 17:00.»; y 08:30 y 17:00 son válidas.
- **CA-02.4 (CA-3.1.4):** DADO un inicio el `sáb 5 dic` o un fin el `dom 6 dic`, CUANDO se valida, ENTONCES hay un error de fin de semana en ese campo; y DADO `feriados: ["2026-12-25"]` y un fin el `vie 25 dic`, ENTONCES hay un error de feriado en `fin`.
- **CA-02.5 (CA-3.1.5):** DADO un fin igual al inicio o anterior a él, CUANDO se valida, ENTONCES hay un error en `rango`.
- **CA-02.6 (CA-3.1.6):** DADO `ahora` el miércoles 2 dic a las 22:00 en Ecuador, CUANDO se valida `jue 3 dic · 08:30 – 10:00`, ENTONCES no hay errores; y un inicio el miércoles 2 dic a las 16:00 da el error de retiro pasado.
- **CA-02.7 (CA-3.1.7):** DADO `finSemestre: "2026-12-18"`, CUANDO el fin es el `lun 21 dic`, ENTONCES hay un error en `rango` con «Puedes reservar hasta el viernes 18 de diciembre.»; y un fin el `vie 18 dic · 17:00` es válido.
- **CA-02.8 (CA-3.1.8):** DADO `"2026-12-03T22:00:00Z"` (17:00 en Ecuador) como fin, CUANDO se valida, ENTONCES es válido; y `"2026-12-03T13:00:00Z"` (08:00 en Ecuador) como inicio da el error de horario.
- **CA-02.9 (RN-11):** DADO `horario: { dias: [1,2,3,4,5,6], desde: "07:00", hasta: "22:00", franjaMin: 30 }`, CUANDO se valida un inicio el `sáb 5 dic · 07:00`, ENTONCES es válido.
- **CA-02.10:** DADO `inicio: "mañana"`, o `"2026-12-03T09:00:00"` sin zona, CUANDO se valida, ENTONCES hay un error en `inicio` con «Elige una fecha y hora válidas.», sin lanzar excepciones.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-02.1 a CA-02.10 | Tests en `test/dominio/horario.test.js` |
| Independencia de la zona (S36) | `grep -nE "get(Hours\|Minutes\|Day\|Date\|Month\|FullYear)\(" src/dominio/horario.js` no devuelve nada |
| Alcance | Revisión del diff: solo `src/dominio/horario.js` y su test |

### Archivos

`src/dominio/horario.js` · `test/dominio/horario.test.js`

## Spec 03 · Iniciar sesión con el correo institucional
Lista: Por hacer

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

### Archivos

`src/dominio/cuentas.js` · `src/dominio/horario.js` (exportar `fechaLarga`) · `src/sesion.js` · `src/routes/sesion.js` · `src/app.js` · `test/dominio/cuentas.test.js` · `test/sesion.test.js` · `test/cliente/entrar.test.js` · `supabase/migrations/002_perfiles.sql` · `supabase/verificaciones/002_perfiles.sql` · `client/package.json` · `client/src/supabase.js` · `client/src/sesion/entrar.js` · `client/src/navegacion.js` · `client/src/App.jsx` · `client/src/pantallas/` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 04 · Crear una cuenta de estudiante
Lista: Por hacer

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
- El vencimiento del enlace de invitación (S42) es el que tiene configurado Supabase; se anota su valor en la spec.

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

### Archivos

`src/dominio/cuentas.js` · `src/routes/cuentas.js` · `src/app.js` · `src/index.js` · `.env.example` · `test/dominio/cuentas.test.js` · `test/cuentas.test.js` · `test/cliente/crearClave.test.js` · `supabase/migrations/003_cuentas.sql` · `supabase/verificaciones/003_cuentas.sql` · `client/src/sesion/crearClave.js` · `client/src/pantallas/` (barra del panel, cuentas, crear clave) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 05 · Restablecer la clave
Lista: Por hacer

- **Historia:** HU-1.3 · Restablecer la clave (backlog de E1, CA-1.3.1 a CA-1.3.3). **Reglas:** RN-02, RN-04. **Supuestos:** S12, S42. **Decisiones:** DD-05, DD-06.
- **Objetivo:** que un estudiante que olvidó su clave pida un enlace a su correo, cree una clave nueva y vuelva a entrar, sin que la pantalla revele si una cuenta existe.
- **Depende de:** la Spec 03 (`/entrar`, `normalizarCorreo`, `rolPorCorreo`, el enrutador y el flujo de `entrar`) y la Spec 04 (`estadoEnlace` y `guardarClave` de `client/src/sesion/crearClave.js`, y `URL_CLIENTE`).
- **Pantallas:** wireframes aprobados en `docs/specs/05-recuperar-clave/wireframes/` (su README tiene los estados, los textos y las decisiones). Son la referencia de estructura y textos.

### Reglas

**API**

- **DEBE** exponer `POST /api/sesion/recuperar` con `{ correo }`, **sin** `requerirSesion` (quien la usa no puede entrar), que:
  1. normaliza el correo (`normalizarCorreo`); si está vacío, responde 400 con `detalles.correo` = «Escribe tu correo institucional.»; si `rolPorCorreo` da `null`, responde 400 con `detalles.correo` = «Usa tu correo que termina en @estud.usfq.edu.ec.» (RN-02). En los dos casos no llama a Supabase Auth;
  2. llama a `supabase.auth.resetPasswordForEmail(correo, { redirectTo: <URL_CLIENTE>/nueva-clave })`;
  3. responde 202 con `{}` si Supabase lo acepta, si el correo no tiene cuenta y si Supabase responde por límite de envíos (429). Así la respuesta no revela si la cuenta existe (CA-1.3.2);
  4. ante cualquier otro error de Supabase, responde 500 con el mensaje genérico de la Spec 01 y escribe el error en la consola del servidor.
- **NO DEBE** consultar `perfiles` ni decir en la respuesta, los tiempos o los registros si el correo tiene cuenta.

**Cliente**

- **DEBE** crear `client/src/sesion/recuperar.js` con `pedirEnlace({ correo }, { pedir })`, una función sin React ni DOM que valida el correo con la misma función que `entrar` (Spec 03; si está dentro de `entrar.js`, se extrae a `client/src/sesion/correo.js` y las dos la usan), llama a `POST /api/sesion/recuperar` y devuelve:
  - con un error de validación: el error de campo, sin llamar a `pedir`;
  - con 202: `{ enviado: true, correo }`, con el correo normalizado;
  - con 400: el `detalles.correo` de la API como error de campo;
  - con 500 o sin conexión: el mensaje general `conexion.error` de la Spec 01.
- **DEBE** crear la pantalla `/recuperar` con los estados «Pedir el enlace», «Enviando» (campo y botón deshabilitados, «Enviando enlace…», DD-05), «Correo no válido» y «Revisa tu correo», con los textos exactos de los wireframes. «Revisa tu correo» muestra «Si hay una cuenta con <correo>, te enviamos un enlace para crear una clave nueva. Revisa tu bandeja de entrada y la carpeta de correo no deseado.» y el botón secundario «Volver a entrar» (`/entrar`). El enlace «Volver a entrar» del formulario también lleva a `/entrar`.
- **DEBE** conectar el enlace «¿Olvidaste tu clave?» de `/entrar` (Spec 03) con `/recuperar`.
- **DEBE** crear la pantalla `/nueva-clave`, a la que lleva el enlace del correo, con `estadoEnlace` y `guardarClave` de la Spec 04:
  - enlace válido: título «Crea una clave nueva», texto «Con ella vas a entrar a la bodega desde ahora.», el correo de la cuenta en un campo de solo lectura, «Clave nueva» (ayuda «Al menos 8 caracteres.», `autocomplete="new-password"`), «Repite la clave» y el botón «Guardar clave». Con errores, los de la Spec 04 en su campo y las dos claves vacías. Al guardar, va al destino que devuelve `guardarClave` (aviso de privacidad o fechas, según la Spec 03);
  - enlace vencido o ya usado: título «Este enlace ya no sirve», texto «Puede que ya lo hayas usado o que haya vencido.» y el botón secundario «Pedir otro enlace» (`/recuperar`). No muestra el correo.
- **DEBE** poner todos los textos nuevos en `client/src/textos/es.js` y `en.js` (RN-42).
- **NO DEBE** llamar a `resetPasswordForEmail` desde el cliente: la petición pasa por la API, que valida el dominio en el servidor.
- **NO DEBE** cambiar la clave de nadie sin el enlace del correo, ni permitir que el admin cambie la clave de un estudiante.

**Configuración de Supabase (la hace el equipo en el panel, no es código; se anota en la sección «Verificación» de la spec)**

- SMTP propio activo (S12).
- `<URL_CLIENTE>/nueva-clave` en la lista de URLs de redirección permitidas, para local y para Render.
- Plantilla «Reset password» en español: asunto «Crea una clave nueva para la bodega COCOA», con el texto «Pediste crear una clave nueva para la bodega del COCOA. Entra a este enlace para hacerlo. El enlace sirve una sola vez. Si no lo pediste, ignora este correo.» y el botón «Crear una clave nueva». La versión en inglés llega con el alcance 32.
- El vencimiento del enlace (S42) es el que tiene configurado Supabase («Email OTP Expiration»); se anota su valor en la spec.

### Criterios de aceptación

- **CA-05.1 (CA-1.3.1):** DADO `" Ana.Perez@estud.usfq.edu.ec"`, CUANDO se pide `POST /api/sesion/recuperar` sin sesión, ENTONCES `resetPasswordForEmail` recibe `ana.perez@estud.usfq.edu.ec` con `redirectTo` igual a `<URL_CLIENTE>/nueva-clave` y responde 202.
- **CA-05.2 (CA-1.3.2):** DADO un correo `@estud.usfq.edu.ec` sin cuenta, y otro caso en el que Supabase responde 429 por límite de envíos, CUANDO se pide el enlace, ENTONCES los dos responden 202 con el mismo cuerpo que CA-05.1; y la ruta no consulta `perfiles`.
- **CA-05.3 (RN-02):** DADO `ana@gmail.com` o un correo vacío, CUANDO se pide el enlace, ENTONCES responde 400 con su `detalles.correo` y no se llama a `resetPasswordForEmail`.
- **CA-05.4:** DADO que Supabase responde con un error distinto de 429, CUANDO se pide el enlace, ENTONCES responde 500 con el mensaje genérico, sin datos internos.
- **CA-05.5 (CA-1.3.1, CA-1.3.2):** DADO `pedirEnlace` con `ana@gmail.com`, CUANDO se llama, ENTONCES devuelve el error de campo y no llama a `pedir`; con un 202, devuelve `{ enviado: true, correo: "ana.perez@estud.usfq.edu.ec" }`; y sin conexión, el mensaje `conexion.error`.
- **CA-05.6 (CA-1.3.3):** DADO el hash de un enlace de recuperación vencido (`#error=access_denied&error_code=otp_expired&...`), CUANDO se abre `/nueva-clave`, ENTONCES `estadoEnlace` da `"vencido"` y se ve «Este enlace ya no sirve» con «Pedir otro enlace»; con una sesión de recuperación válida, da `"valido"`.
- **CA-05.7 (CA-1.3.1, CA-1.3.2, CA-1.3.3, prueba real):** DADO el SMTP configurado y la cuenta `@estud.usfq.edu.ec` de un miembro del equipo, CUANDO pide el enlace desde `/recuperar`, ENTONCES llega el correo en español; el enlace abre «Crea una clave nueva»; con la clave nueva se entra y con la anterior no; y el mismo enlace abierto otra vez muestra «Este enlace ya no sirve». Además, con un correo `@estud.usfq.edu.ec` que no tiene cuenta, la pantalla muestra el mismo «Revisa tu correo» y no llega nada.
- **CA-05.8 (pantallas):** DADO el cliente a 390 px, CUANDO se recorren los 7 estados de los wireframes, ENTONCES cada pantalla tiene la estructura y los textos de su wireframe, sin desplazamiento horizontal.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-05.1 a CA-05.4 | Tests en `test/recuperar.test.js`, con un doble de Supabase (`auth.resetPasswordForEmail` y un `from` que falla si se llama) |
| CA-05.5, CA-05.6 | Tests en `test/cliente/recuperar.test.js`, que importan `client/src/sesion/recuperar.js` y `crearClave.js` con `import()` y les pasan dobles |
| CA-05.7 | Prueba manual con una cuenta del equipo, anotada en la spec con fecha y resultado de cada paso. También se anota la configuración de Supabase que se aplicó |
| CA-05.8 | Capturas con `npm run captura` de los 7 estados en `docs/specs/05-recuperar-clave/capturas/`, interceptando con `page.route` las respuestas de `/api/sesion/recuperar`, de Supabase Auth y de `/api/sesion` |
| Dominio en el servidor | `grep -rn "resetPasswordForEmail" client/` no devuelve nada |

### Archivos

`src/routes/sesion.js` · `test/recuperar.test.js` · `test/cliente/recuperar.test.js` · `client/src/sesion/recuperar.js` · `client/src/sesion/correo.js` (si se extrae) · `client/src/sesion/entrar.js` · `client/src/pantallas/` (recuperar, nueva clave) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 06 · Bloquear o dar de baja una cuenta
Lista: Por hacer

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

### Archivos

`src/dominio/cuentas.js` · `src/sesion.js` · `src/errores.js` (campo `codigo`) · `src/routes/cuentas.js` · `test/dominio/cuentas.test.js` · `test/bloqueo.test.js` · `test/cliente/respuestaApi.test.js` · `supabase/migrations/004_bloqueo_baja.sql` · `supabase/verificaciones/004_bloqueo_baja.sql` · `client/src/sesion/respuestaApi.js` · `client/src/pantallas/` (cuentas, bloquear, confirmar baja) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## HU-2.1 · Ver el catálogo por pestañas
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.1.1 a CA-2.1.8 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.2 · Mantener productos y unidades
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.2.1 a CA-2.2.6 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.3 · Mantener kits
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.3.1 a CA-2.3.3 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.4 · Mantener espacios
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.4.1 a CA-2.4.4 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.5 · Cargar el catálogo demo
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.5.1 y CA-2.5.2 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. El catálogo completo se carga con la importación desde el Excel (HU-2.7, S46).

## HU-2.6 · Configurar horarios y feriados
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.6.1 a CA-2.6.5 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Usa el dominio de la Spec 02. Tiene pantallas: pasa por `/wireframes`.

## HU-2.7 · Importar el catálogo desde el Excel
Lista: Backlog

E2 · Catálogo e inventario. Criterios parciales CA-2.7.1 a CA-2.7.6 en `docs/backlog/E2-catalogo-e-inventario.md`. Después del 2 dic (S31, S46). Falta el formato del Excel y las respuestas del cliente a la revisión de catálogos. Tiene pantallas: pasa por `/wireframes`.

## HU-3.1 · Elegir las fechas primero
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.1.1 a CA-3.1.8 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. La validación del dominio es la Spec 02; falta la pantalla «Tus fechas»: pasa por `/wireframes`.

## HU-3.2 · Ver lo disponible en mis fechas
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.2.1 a CA-3.2.7 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Necesita antes la migración de reservas. Tiene pantallas: pasa por `/wireframes`.

## HU-3.3 · Armar el carrito
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.3.1 a CA-3.3.8 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-3.4 · Enviar la solicitud
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.4.1 a CA-3.4.6 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-3.5 · Ver mis reservas
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.5.1 a CA-3.5.4 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must (S29). Tiene pantallas: pasa por `/wireframes`.

## HU-3.6 · Cancelar mi reserva
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.6.1 a CA-3.6.5 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Should, entra. Tiene pantallas: pasa por `/wireframes`.

## HU-3.7 · Leer las políticas de la bodega
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.7.1 y CA-3.7.2 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Should, entra. Falta el texto de las políticas del cliente.

## HU-4.1 · Ver las solicitudes pendientes
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.1.1 a CA-4.1.5 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.2 · Modificar una reserva
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.2.1 a CA-4.2.6 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.3 · Aprobar o rechazar una reserva
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.3.1 a CA-4.3.6 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. El choque se valida de forma atómica en la base de datos (S35). Tiene pantallas: pasa por `/wireframes`.

## HU-4.4 · Marcar el retiro, la devolución y el no retiro
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.4.1 a CA-4.4.5 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.5 · Reservar para un profesor
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.5.1 a CA-4.5.4 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Should, entra. Tiene pantallas: pasa por `/wireframes`.

## HU-4.6 · Ver el perfil del estudiante
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.6.1 a CA-4.6.3 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Should, parcial. Tiene pantallas: pasa por `/wireframes`.

## HU-4.7 · Registrar incidencias
Lista: Backlog

E4 · Gestión de reservas. Por refinar: faltan criterios. 2 dic: Should, parcial.

## HU-4.8 · Ver el score del estudiante
Lista: Backlog

E4 · Gestión de reservas. Por refinar; el cliente valida la fórmula (S4, S22). Después del 2 dic.

## HU-5.1 · Avisar al admin de una nueva solicitud
Lista: Backlog

E5 · Notificaciones. Criterios CA-5.1.1 a CA-5.1.3 en `docs/backlog/E5-notificaciones-y-documentos.md`. 2 dic: Must.

## HU-5.2 · Avisar al estudiante de la aprobación o el rechazo
Lista: Backlog

E5 · Notificaciones. Criterios CA-5.2.1 a CA-5.2.4 en `docs/backlog/E5-notificaciones-y-documentos.md`. 2 dic: Must.

## HU-5.3 · Enviar la reserva aprobada a seguridad
Lista: Backlog

E5 · Notificaciones. Por refinar: faltan criterios. 2 dic: Should, parcial.

## HU-5.4 · Recordatorio y aviso de retraso
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.

## HU-5.5 · Resumen diario al admin
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.

## HU-5.6 · Reporte semestral
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.
