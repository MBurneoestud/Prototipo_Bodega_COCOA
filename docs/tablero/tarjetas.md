# Tarjetas del tablero «Bodega COCOA»

Archivo de carga para la skill `/tablero`. Cada tarjeta empieza con `## ` y una línea `Lista:`. En «Por hacer», el orden es la prioridad. Las specs se numeran en orden (Spec 01, 02…); la siguiente spec usa el número siguiente al mayor de este archivo.

Las historias del Backlog tienen sus criterios en `docs/backlog/`. Para pasar una historia a «Por hacer»: si tiene pantallas, `/wireframes HU-x.y`; después se escribe su spec aquí, con el formato de las specs de abajo, y se ejecuta `/tablero`.

## Spec 01 · Base del proyecto: API, cliente y tokens
Lista: Hecho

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
Lista: Hecho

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
Lista: Hecho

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
Lista: Hecho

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
Lista: Hecho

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
Lista: Hecho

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

## Spec 07 · Reservas en la base de datos: tabla, estados y choques
Lista: Hecho

- **Historia:** base de HU-3.2, HU-3.4, HU-4.3 y HU-4.4 (E3 y E4); cierra HU-2.5 (catálogo demo) y la parte de HU-2.6 que entra al 2 dic. **Reglas:** RN-12, RN-13, RN-16, RN-17, RN-18, RN-27. **Supuestos:** S1, S3, S27, S35, S36, S48, S49; recorte del 2 dic (PRD §7).
- **Objetivo:** que exista la reserva en la base de datos, con sus ítems, su historial de estados y la comprobación atómica de choques, para que las specs de pantalla solo tengan que llamarla.
- **Depende de:** la migración 001 (catálogo), la 002/003 (`perfiles`) y la Spec 02 (`validarRango`).
- **Pantallas:** ninguna.

### Reglas

**Base de datos (`supabase/migrations/005_reservas.sql`)**

- **DEBE** crear `public.configuracion_bodega` (una sola fila: `id smallint primary key check (id = 1)`, `fin_semestre date not null`) con `fin_semestre = '2026-12-18'` (provisional, recorte del 2 dic), y `public.feriados` (`fecha date primary key`, `nombre text not null`) con `2026-12-25` «Navidad» y `2027-01-01` «Año Nuevo». Las dos con RLS: lectura para `authenticated`, escritura solo con `public.es_admin()`.
- **DEBE** crear `public.reservas`: `id bigint generated by default as identity primary key`, `estudiante_id uuid not null references public.perfiles(id)`, `inicio timestamptz not null`, `fin timestamptz not null` con `check (fin > inicio)`, `estado text not null default 'pendiente'` con `check` de los siete estados exactos de RN-16 (`pendiente`, `aprobada`, `rechazada`, `retirada`, `devuelta`, `no retirada`, `cancelada`), `nota text` con `check (char_length(nota) <= 500)`, `clave_envio uuid` y `creada_en timestamptz not null default now()`. Índice único en `(estudiante_id, clave_envio)` (envío doble, DD-05) e índice en `(estado, inicio)`.
- **DEBE** crear `public.reserva_items`: `id`, `reserva_id` (`on delete cascade`), `tipo text` con `check (tipo in ('unidad', 'cantidad', 'kit', 'espacio'))`, `asset_id`, `product_id`, `kit_id`, `space_id` (`bigint`) y `cantidad integer not null default 1 check (cantidad > 0)`. Un `check` exige que cada tipo use solo su columna: `unidad` → `asset_id`, `cantidad` → `product_id`, `kit` → `kit_id`, `espacio` → `space_id`, las otras tres nulas, y `cantidad = 1` salvo en el tipo `cantidad`. Índices únicos parciales para que una reserva no repita la misma unidad, producto, kit o espacio (RN-13).
- **DEBE** agregar las llaves foráneas de `reserva_items` hacia `assets`, `products`, `kits` y `spaces` con `drop constraint if exists` seguido de `add constraint`, para que volver a correr la migración las recree después de restaurar el catálogo (S48).
- **DEBE** crear `public.reserva_eventos` (`id`, `reserva_id`, `estado_anterior text` (nulo al crear), `estado_nuevo text not null`, `hecho_por uuid`, `hecho_en timestamptz not null default now()`), para registrar quién y cuándo hizo cada cambio (S27).
- **DEBE** activar RLS en las tres tablas: el estudiante lee sus reservas (`estudiante_id = auth.uid()`) y sus ítems; el admin lee todo con `public.es_admin()`; `reserva_eventos` solo la lee el admin. **NO DEBE** haber políticas de escritura para `authenticated` ni permisos para `anon`: toda escritura pasa por la API (que ya revisa bloqueo y baja con `requerirSesion`) y por las funciones de abajo.
- **DEBE** crear `public.ocupacion(p_inicio timestamptz, p_fin timestamptz, p_excluir bigint default null)`, que devuelve los ítems de las reservas `aprobada` o `retirada` (salvo `p_excluir`) que chocan con el rango contando 30 min de separación (RN-18): una reserva `r` choca si `r.inicio < p_fin + 30 min` y `r_fin + 30 min > p_inicio`, donde `r_fin` es `r.fin`, o `greatest(r.fin, now())` si está `retirada` (sigue «en uso» hasta que se devuelve, RN-27). Columnas: `tipo`, `asset_id`, `product_id`, `kit_id`, `space_id`, `cantidad`, `reserva_id`, `reserva_inicio`, `reserva_fin`, `estudiante_nombre`. Una `pendiente` nunca ocupa (RN-17).
- **DEBE** crear `public.conflictos_reserva(p_reserva_id bigint)`, que devuelve por cada ítem de esa reserva que choca: `item_id`, `reserva_id` y `estudiante_nombre` de la reserva con la que choca. Choque por tipo (recorte del 2 dic): `unidad`, la misma `asset_id`; `kit`, el mismo `kit_id`; `espacio`, el mismo `space_id`; `cantidad`, si la suma ocupada del producto más la pedida supera la suma de `stock_items.quantity` de ese producto.
- **DEBE** crear `public.crear_reserva(p_estudiante uuid, p_inicio timestamptz, p_fin timestamptz, p_nota text, p_items jsonb, p_clave uuid)`, que en una sola transacción crea la reserva `pendiente`, sus ítems y el evento `null → pendiente` hecho por el estudiante, y devuelve el `id`. Si ya existe una reserva de ese estudiante con esa `p_clave`, devuelve su `id` sin crear nada (envío doble).
- **DEBE** crear `public.cambiar_estado_reserva(p_reserva_id bigint, p_nuevo text, p_por uuid)`, que devuelve `jsonb`:
  - bloquea la fila (`for update`); si no existe → `{ "ok": false, "motivo": "no_existe" }`;
  - si la transición no está en RN-16 (`pendiente` → `aprobada` | `rechazada` | `cancelada`; `aprobada` → `retirada` | `no retirada` | `cancelada`; `retirada` → `devuelta`) → `{ "ok": false, "motivo": "transicion", "estado": <actual> }`;
  - si `p_nuevo` es `aprobada`, toma antes `pg_advisory_xact_lock(hashtext('reservas_aprobar'))` y revisa `conflictos_reserva`; con choques → `{ "ok": false, "motivo": "conflicto", "conflictos": [...] }` sin cambiar nada. Así, si dos admins aprueban a la vez dos reservas que chocan, solo una queda `aprobada` (S35);
  - si todo está bien, cambia el estado, registra el evento con `p_por` y devuelve `{ "ok": true, "estado": <nuevo> }`.
- **DEBE** declarar las cuatro funciones `security definer`, `set search_path = ''`, y revocar `execute` a `public`, `anon` y `authenticated`: solo las llama la API con la clave secreta.
- **DEBE** poder ejecutarse otra vez sin error.

**Dominio (`src/dominio/reservas.js`)**

- **DEBE** exportar `ESTADOS` (los siete de RN-16), `transicionValida(de, a)` (la misma tabla de la función de la base de datos), `seChocan(a, b)` (dos rangos `{ inicio, fin }` como `Date` chocan con la regla de 30 min de arriba) y `etiquetaItem(item)`: `unidad` → «Oculus quest #2»; `cantidad` → «3 × Avenger Steel Baby Stand»; `kit` y `espacio` → su nombre (DESIGN.md, «Datos y textos»). Y `contarItems(items)`, que cuenta cada pieza (una línea de 3 por cantidad cuenta 3).
- **NO DEBE** usar los métodos locales de `Date` (S36).
- **NO DEBE** crear rutas, pantallas ni correos.

### Criterios de aceptación

- **CA-07.1 (RN-16):** DADO `transicionValida`, CUANDO se prueban las siete transiciones de RN-16, ENTONCES dan `true`; y `pendiente → retirada`, `aprobada → pendiente`, `devuelta → retirada` y `cancelada → aprobada` dan `false`.
- **CA-07.2 (RN-18, CA-3.2.2):** DADO una aprobada del `jue 3 dic · 10:00 – 13:00`, CUANDO `seChocan` la compara con un rango que empieza a las 13:00 o termina a las 10:00, ENTONCES da `true`; con inicio a las 13:30 o fin a las 09:30, da `false`.
- **CA-07.3:** DADO `etiquetaItem` y `contarItems`, CUANDO reciben una unidad #2 de «Oculus quest», 3 «Avenger Steel Baby Stand» y «Estudio Podcast», ENTONCES dan «Oculus quest #2», «3 × Avenger Steel Baby Stand», «Estudio Podcast» y 5 ítems.
- **CA-07.4 (BD, RN-17):** DADO una reserva `pendiente` de la unidad #2, CUANDO se llama a `ocupacion` en su rango, ENTONCES no la devuelve; al aprobarla, sí, con el nombre del estudiante.
- **CA-07.5 (BD, S35):** DADO dos pendientes de la misma unidad en rangos que chocan, CUANDO se aprueba la primera con `cambiar_estado_reserva`, ENTONCES da `ok: true`; y la segunda da `motivo: "conflicto"` con la reserva de la primera y sigue `pendiente`.
- **CA-07.6 (BD, RN-16, S27):** DADO una reserva `pendiente`, CUANDO se pide `retirada`, ENTONCES da `motivo: "transicion"`; y cada cambio que sí se hace deja una fila en `reserva_eventos` con `hecho_por` y `hecho_en`.
- **CA-07.7 (BD, envío doble):** DADO `crear_reserva` llamada dos veces con la misma `p_clave` y el mismo estudiante, CUANDO se cuentan sus reservas, ENTONCES hay una.
- **CA-07.8 (BD, RLS):** DADO dos estudiantes con reservas, CUANDO uno lee `reservas` con su sesión, ENTONCES solo ve las suyas; no puede insertar ni actualizar reservas; no puede ejecutar las cuatro funciones; y el admin lee todas.
- **CA-07.9 (BD, RN-27):** DADO una reserva `retirada` cuyo fin ya pasó, CUANDO se llama a `ocupacion` para un rango que empieza ahora, ENTONCES la devuelve (sigue «en uso»).
- **CA-07.10 (HU-2.5):** DADO el proyecto con `catalogo_demo.sql` y las migraciones 001 a 005, CUANDO se cuentan, ENTONCES hay 30 productos, 100 unidades, 10 ítems por cantidad, 5 kits, 5 espacios, 2 feriados y una fila de configuración.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-07.1 a CA-07.3 | Tests en `test/dominio/reservas.test.js` |
| CA-07.4 a CA-07.10 | `supabase/verificaciones/005_reservas.sql`, con usuarios simulados (`set local role authenticated` y `request.jwt.claims`) en una transacción que termina en `rollback`, y `get_advisors` de seguridad sin avisos nuevos |
| Reejecutable | Aplicar `005_reservas.sql` dos veces seguidas sin error |
| Alcance | Revisión del diff: sin rutas, pantallas ni correos |

### Archivos

`supabase/migrations/005_reservas.sql` · `supabase/verificaciones/005_reservas.sql` · `src/dominio/reservas.js` · `test/dominio/reservas.test.js`

## Spec 08 · Elegir las fechas y ver el catálogo disponible
Lista: Hecho

- **Historia:** HU-3.1 · Elegir las fechas primero (CA-3.1.1 a CA-3.1.8), HU-2.1 · Ver el catálogo por pestañas (CA-2.1.1 a CA-2.1.8) y HU-3.2 · Ver lo disponible en mis fechas (CA-3.2.1 a CA-3.2.4 y CA-3.2.7; sin CA-3.2.5 ni CA-3.2.6, recorte del 2 dic). **Reglas:** RN-08 a RN-10, RN-12, RN-14, RN-15, RN-17, RN-18, RN-28, RN-29, RN-34, RN-45. **Supuestos:** S3, S13, S17, S36, S37, S51, S53. **Decisiones:** DD-05, DD-07, DD-08, DD-09.
- **Objetivo:** que el estudiante elija el retiro y la devolución en franjas válidas y vea, por pestañas, qué unidades, ítems por cantidad, kits y espacios están libres en ese rango.
- **Depende de:** la Spec 02 (`validarRango`), la Spec 03 (`requerirSesion`, la ruta `/fechas` del cliente) y la Spec 07 (`ocupacion`, feriados y fin de semestre).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/08-catalogo-disponible/wireframes/`): «Tus fechas» y el catálogo con sus pestañas, la carga, la lista vacía y el error de fechas. Hasta que estén, la estructura es la de DESIGN.md, «Pantallas del producto · Estudiante».

### Reglas

**API**

- **DEBE** exponer `GET /api/horario` (con `requerirSesion`), que responde 200 con `{ horario, feriados, finSemestre }`: `horario` es `HORARIO_GENERAL`, y `feriados` y `finSemestre` salen de `feriados` y `configuracion_bodega`.
- **DEBE** exponer `GET /api/catalogo?inicio=…&fin=…` (con `requerirSesion`), que valida el rango con `validarRango` (con `ahora` de `reloj`, y los feriados y el fin de semestre de la base de datos). Con errores, responde 400 con «Revisa tus fechas.» y `detalles` por campo (`inicio`, `fin`, `rango`).
- **DEBE** leer el catálogo solo de `v_catalogo_estudiante`, `v_unidades_estudiante`, `v_kits` y `spaces` (S51), y la ocupación de `ocupacion(inicio, fin)`.
- **DEBE** responder 200 con `{ rango: { inicio, fin }, pestanas: { camaras, audio, luces, otros, kits, espacios } }`, cada pestaña ordenada por nombre:
  - producto de tipo `unidad`: `{ id, nombre, descripcion, fotos, tipo: "unidad", unidades: [{ id, etiqueta, estado }] }`, con las unidades por `unit_number` y `estado` `disponible`, `mantenimiento` o `en uso` (ocupada en el rango, S17);
  - producto de tipo `cantidad`: `{ id, nombre, descripcion, fotos, tipo: "cantidad", libres }`, con `libres` = total menos lo ocupado en el rango, nunca negativo (CA-3.2.4);
  - kit: `{ id, nombre, descripcion, foto, contenido: [{ producto, cantidad }], estado }`, con `estado` `en uso` si ese mismo kit está ocupado (recorte del 2 dic);
  - espacio: `{ id, nombre, descripcion, foto: null, estado }`, sin los marcados `solo_profesores_admin` ni los de `baja` (CA-2.1.7).
- `fotos` tiene como máximo dos URL y nunca `null` dentro (RN-34): `[]` si no hay foto.
- **NO DEBE** devolver costo, serie, AIN, notas internas ni unidades `dañado`, `extraviado` o `baja` (RN-28, S51).

**Cliente**

- **DEBE** reemplazar la pantalla provisional de `/fechas` por «Tus fechas»: dos campos, «Retiro» y «Devolución», cada uno con un selector de día (los próximos 14 días, con fines de semana y feriados como «cerrado» y sin poder elegirse) y una cuadrícula de franjas de 08:30 a 17:00 cada 30 min, en 24 h (DESIGN.md, «Selector de hora»). El botón primario «Ver equipos libres» queda deshabilitado hasta tener los dos. Los errores 400 de la API se muestran debajo de su campo.
- **DEBE** guardar el rango en `client/src/reserva/almacen.js` (`localStorage`, clave `cocoa.reserva`), que la Spec 09 amplía con el carrito.
- **DEBE** crear la pantalla `/catalogo`: arriba el bloque «Tus fechas» con el rango (`jue 3 dic · 09:00 – vie 4 dic · 17:00`, o `jue 3 dic · 10:00 – 13:00` si es el mismo día) y el enlace «Cambiar» (vuelve a `/fechas`); las pestañas Cámaras, Audio, Luces, Otros, Kits y Espacios, en ese orden, con la activa en negro (DD-08); y las tarjetas de DESIGN.md: foto o recuadro «Sin foto» (DD-07), nombre, descripción y selector de unidades como tallas, con las no elegibles visibles y con su motivo («en uso», «mant.»), o selector numérico de 1 a `libres` (DD-09). El kit muestra su contenido. Si se entra a `/catalogo` sin rango guardado, redirige a `/fechas`.
- **DEBE** mostrar «Buscando equipos libres en tus fechas…» mientras carga (DD-05), y en una pestaña vacía «No hay equipos libres de esta categoría en tus fechas.» con la acción secundaria «Cambiar fechas» (CA-3.2.7).
- **DEBE** poner los textos nuevos en `client/src/textos/es.js` y `en.js` (RN-42). El contenido del catálogo va en español (recorte del 2 dic).
- **NO DEBE** incluir el botón de agregar, la barra inferior ni el carrito (Spec 09).

### Criterios de aceptación

- **CA-08.1 (CA-3.1.2, CA-3.1.3, CA-3.1.8):** DADO `GET /api/catalogo` con un inicio a las 09:15, a las 08:00 o `"2026-12-03T13:00:00Z"`, CUANDO llega a la API, ENTONCES responde 400 con su `detalles.inicio`; y con `jue 3 dic · 09:00 – vie 4 dic · 17:00` responde 200.
- **CA-08.2 (CA-3.1.4, CA-3.1.7):** DADO el feriado `2026-12-25` y el fin de semestre `2026-12-18` en la base de datos, CUANDO se pide un fin el `vie 25 dic` o el `lun 21 dic`, ENTONCES responde 400 con el mensaje de feriado o «Puedes reservar hasta el viernes 18 de diciembre.»
- **CA-08.3 (CA-3.2.1, CA-3.2.3):** DADO «Oculus quest #2» en una reserva `aprobada` del `jue 3 dic · 10:00 – 13:00` y la #1 solo en una `pendiente`, CUANDO se pide `jue 3 dic · 11:00 – 12:00`, ENTONCES la #2 viene `en uso` y la #1 `disponible`.
- **CA-08.4 (CA-2.1.3, CA-2.1.4):** DADO una unidad en `mantenimiento` y otra `dañado` del mismo producto, CUANDO se pide el catálogo, ENTONCES la primera viene con `estado: "mantenimiento"` y la segunda no viene; y un producto sin unidades visibles no aparece.
- **CA-08.5 (CA-3.2.4):** DADO 18 «Avenger Steel Baby Stand» y 5 en una aprobada que choca con el rango, CUANDO se pide el catálogo, ENTONCES viene con `libres: 13`.
- **CA-08.6 (CA-2.1.7, CA-2.4.2):** DADO el «Estudio de TV» marcado `solo_profesores_admin`, CUANDO se pide el catálogo, ENTONCES no está en `espacios`; y un kit ocupado en el rango viene `en uso`.
- **CA-08.7 (CA-2.1.8, S51):** DADO la respuesta del catálogo, CUANDO se busca `cost_price`, `serial_number`, `ain` o `notes`, ENTONCES no aparece ninguno.
- **CA-08.8:** DADO una petición sin sesión, CUANDO llega a `/api/catalogo` o `/api/horario`, ENTONCES responde 401.
- **CA-08.9 (pantallas, CA-2.1.1, CA-2.1.2, CA-2.1.5, CA-2.1.6, CA-3.1.4):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal: el sábado y el feriado se ven «cerrado», las pestañas van en el orden de DD-08, la unidad en mantenimiento dice «mant.», el ítem por cantidad tiene selector numérico y el producto sin foto muestra «Sin foto».

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-08.1 a CA-08.8 | Tests en `test/catalogo.test.js`, con un doble de Supabase (vistas, `spaces`, `feriados`, `configuracion_bodega` y la RPC `ocupacion`) y `reloj` fijo |
| CA-08.9 | Capturas con `npm run captura` de cada estado en `docs/specs/08-catalogo-disponible/capturas/`, interceptando la API con `page.route` |
| Datos reales | Con la API y el cliente corriendo contra Supabase, el catálogo demo se ve en las seis pestañas |

### Archivos

`src/routes/catalogo.js` · `src/app.js` · `test/catalogo.test.js` · `client/src/pantallas/` (fechas, catálogo) · `client/src/reserva/almacen.js` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 09 · Armar el carrito y enviar la solicitud
Lista: Hecho

- **Historia:** HU-3.3 · Armar el carrito (CA-3.3.1 a CA-3.3.5 y CA-3.3.8; sin CA-3.3.6 ni CA-3.3.7, recorte del 2 dic) y HU-3.4 · Enviar la solicitud (CA-3.4.1 a CA-3.4.6). Cubre CA-2.4.3. **Reglas:** RN-12, RN-13, RN-16, RN-17, RN-25, RN-35. **Supuestos:** S3, S5. **Decisiones:** DD-05, DD-09.
- **Objetivo:** que el estudiante junte varias unidades, kits y espacios en una sola reserva que no se borra, y la envíe como solicitud `pendiente`, con la disponibilidad revisada otra vez en el servidor.
- **Depende de:** la Spec 07 (`crear_reserva`, `ocupacion`, `etiquetaItem`, `contarItems`) y la Spec 08 (catálogo, `almacen.js`).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/09-carrito-y-envio/wireframes/`): botón de la tarjeta, barra inferior, «Revisar y enviar», enviando, error de disponibilidad y solicitud enviada.

### Reglas

**API**

- **DEBE** exponer `POST /api/reservas` (con `requerirSesion`) con `{ inicio, fin, nota, clave, items: [{ tipo, id, cantidad }] }`. Un admin recibe 403 con «Solo los estudiantes envían solicitudes.» (HU-4.5 sale del 2 dic). Un estudiante bloqueado o dado de baja ya recibe el 403 de `requerirSesion` (CA-3.4.6).
- **DEBE** responder 400 con «Revisa tu reserva.» y `detalles` por campo si: el rango no pasa `validarRango` (`inicio`, `fin`, `rango`); `items` no es una lista de 1 a 50 ítems (`items`: «Agrega al menos un ítem a tu reserva.»); un ítem no tiene un `tipo` válido o un `id` entero, o repite una unidad, producto, kit o espacio (RN-13); `cantidad` no es un entero de 1 o más en el tipo `cantidad`; `nota` no es texto o pasa de 500 caracteres; `clave` no es un uuid.
- **DEBE** comprobar cada ítem con las mismas fuentes que la Spec 08: la unidad existe en `v_unidades_estudiante` y está `disponible`; el producto es de tipo `cantidad`; el kit existe; el espacio existe, no está de `baja` y no es `solo_profesores_admin` (si lo es: 400 con «Ese espacio no se puede reservar desde tu cuenta.», CA-2.4.3). Un ítem que no existe da 400.
- **DEBE** revisar la ocupación del rango con `ocupacion` (S5). Si un ítem está en mantenimiento, ocupado o pide más cantidad de la libre, responde 409 sin crear nada, con `error` para el primer ítem y `detalles` con una entrada `"<tipo>-<id>"` por cada ítem que falla. Mensaje (CA-3.4.3): «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.», con el rango de la reserva que la ocupa (si son días distintos: «del jue 3 dic · 10:00 al vie 4 dic · 13:00»); en mantenimiento: «La Oculus quest #2 está en mantenimiento. Elige otra unidad.»; por cantidad: «Solo quedan 13 Avenger Steel Baby Stand libres en tus fechas.»
- **DEBE** crear la reserva con `crear_reserva` y responder 201 con `{ reserva: { id, estado: "pendiente", inicio, fin, nota, items: [{ tipo, etiqueta, cantidad }] } }`. Con una `clave` ya usada por ese estudiante, responde 200 con la misma reserva y no crea otra (CA-3.4.4).

**Cliente**

- **DEBE** ampliar `almacen.js` con el carrito (`{ rango, items, actualizadoEn }` en `localStorage`), con funciones puras `agregarItem`, `quitarItem` y `resumenCarrito` en `client/src/reserva/carrito.js`, sin React ni DOM. El carrito sobrevive al cambio de pestaña y a la recarga (CA-3.3.5).
- **DEBE** agregar a cada tarjeta del catálogo el botón que nombra lo que agrega (CA-3.3.2): «Agregar #2 a la reserva», «Agregar 3 a la reserva» o, en kits y espacios, «Agregar a la reserva». Sin unidad elegida, o con el ítem no disponible, el botón se deshabilita. Una unidad que ya está en el carrito no se vuelve a agregar: su botón dice «Ya está en tu reserva» y está deshabilitado (RN-13).
- **DEBE** mostrar la barra inferior fija con «3 ítems · mismas fechas» (cuenta cada pieza, «1 ítem») y el botón primario «Revisar y enviar», solo cuando el carrito tiene ítems.
- **DEBE** crear la pantalla `/revisar`: «Tus fechas» con «Cambiar», una línea por ítem con su etiqueta y el enlace «Quitar» (CA-3.3.8), el campo «Nota para la bodega (opcional)» y el botón primario «Enviar solicitud», que mientras envía dice «Enviando solicitud…» y está deshabilitado (DD-05). La `clave` se genera con `crypto.randomUUID()` al abrir la pantalla y se reutiliza si se reintenta.
- **DEBE** mostrar el 409 en un mensaje de error arriba y marcar los ítems que fallan, sin borrarlos del carrito.
- **DEBE** mostrar, con 201 o 200, la pantalla de solicitud enviada: «Tu solicitud está siendo procesada. Espera el correo de aprobación.», la etiqueta «Pendiente de aprobación», el rango y los ítems, y la acción secundaria «Hacer otra reserva». El carrito se vacía. En ningún lugar dice «confirmada» (CA-3.4.5).
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** vaciar el carrito por tiempo ni avisar al cambiar las fechas (recorte del 2 dic), ni enlazar a las políticas si HU-3.7 no está hecha.

### Criterios de aceptación

- **CA-09.1 (CA-3.4.1, CA-3.4.2):** DADO un estudiante y tres ítems libres (una unidad, un kit y un espacio), CUANDO hace `POST /api/reservas` con la nota «Para el corto de Cine II», o sin nota, ENTONCES responde 201, se llama a `crear_reserva` con esos ítems y la reserva viene `pendiente`.
- **CA-09.2 (CA-3.4.3):** DADO «Oculus quest #2» ocupada por una aprobada del `jue 3 dic · 10:00 – 13:00`, CUANDO se envía en un rango que choca, ENTONCES responde 409 con «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.» y no se llama a `crear_reserva`.
- **CA-09.3 (CA-3.4.4):** DADO dos `POST` con la misma `clave`, CUANDO llegan, ENTONCES el primero responde 201 y el segundo 200 con el mismo `id`.
- **CA-09.4 (CA-3.4.6, RN-13):** DADO `items: []`, la misma unidad dos veces, `cantidad: 0` o una nota de 501 caracteres, CUANDO se envía, ENTONCES responde 400 con su campo en `detalles` y no se crea nada.
- **CA-09.5 (CA-2.4.3):** DADO un espacio `solo_profesores_admin`, CUANDO un estudiante lo envía, ENTONCES responde 400 con «Ese espacio no se puede reservar desde tu cuenta.»
- **CA-09.6:** DADO una unidad en `mantenimiento` o 14 «Avenger Steel Baby Stand» con 13 libres, CUANDO se envían, ENTONCES responde 409 con su mensaje.
- **CA-09.7:** DADO un admin, CUANDO hace `POST /api/reservas`, ENTONCES responde 403 con «Solo los estudiantes envían solicitudes.»
- **CA-09.8 (CA-3.3.1, CA-3.3.3, CA-3.3.4, CA-3.3.8):** DADO `carrito.js`, CUANDO se agregan «Oculus quest #1», «Oculus quest #2», 3 «Avenger Steel Baby Stand» y otra vez la #2, ENTONCES hay tres líneas, la #2 una sola vez y `resumenCarrito` dice 5 ítems; al quitar la #1, quedan 4.
- **CA-09.9 (pantallas, CA-3.3.2, CA-3.3.5):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, y el carrito sigue igual después de recargar.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-09.1 a CA-09.7 | Tests en `test/reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-09.8 | Tests en `test/cliente/carrito.test.js`, que importan `client/src/reserva/carrito.js` con `import()` |
| CA-09.9 | Capturas con `npm run captura` en `docs/specs/09-carrito-y-envio/capturas/` |
| Recorrido real | Con Supabase, una unidad, un kit y un espacio en una sola solicitud, que queda `pendiente` en `reservas` (criterio de éxito 3) |

### Archivos

`src/routes/reservas.js` · `src/app.js` · `test/reservas.test.js` · `test/cliente/carrito.test.js` · `client/src/reserva/carrito.js` · `client/src/reserva/almacen.js` · `client/src/pantallas/` (catálogo, revisar, enviada) · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 10 · Bandeja del admin: aprobar o rechazar
Lista: Hecho

- **Historia:** HU-4.1 · Ver las solicitudes pendientes (CA-4.1.1 solo con el contador Pendientes; CA-4.1.2 a CA-4.1.5) y HU-4.3 · Aprobar o rechazar una reserva (CA-4.3.1 a CA-4.3.6). **Reglas:** RN-16, RN-17, RN-18, RN-20, RN-21. **Supuestos:** S18, S27, S35. **Decisiones:** DD-05, DD-06, DD-10.
- **Objetivo:** que el admin vea desde el celular las solicitudes pendientes con sus choques marcados y apruebe o rechace la reserva completa, sin poder aprobar dos que chocan.
- **Depende de:** la Spec 04 (barra del panel, «Cuentas»), la Spec 07 (`conflictos_reserva`, `cambiar_estado_reserva`, `etiquetaItem`) y la Spec 09 (reservas creadas).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/10-bandeja-admin/wireframes/`): bandeja en celular y escritorio, con choque, vencida, vacía, aprobada y rechazada.

### Reglas

**API** (todas con `requerirSesion` y `requerirAdmin`)

- **DEBE** exponer `GET /api/admin/reservas?estado=pendiente`, que responde 200 con `{ contadores: { pendientes }, reservas: [...] }`, ordenadas por `inicio` (la que empieza antes primero). Cada reserva: `{ id, estado, inicio, fin, nota, vencida, estudiante: { nombre, correo, semestre }, items: [{ tipo, etiqueta, cantidad }], conflictos: [{ etiqueta, reservaId, estudiante }] }`. `vencida` es `true` si `inicio` ya pasó según `reloj` (S18). Un `estado` distinto de `pendiente` responde 400 (la Spec 13 agrega más).
- **DEBE** exponer `POST /api/admin/reservas/:id/aprobar` y `POST /api/admin/reservas/:id/rechazar`, que llaman a `cambiar_estado_reserva` con el id del admin (S27):
  - `ok` → 200 con la reserva;
  - `conflicto` → 409 con «No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.» y `detalles` por ítem;
  - `transicion` → 409 con «Esta solicitud ya no está pendiente.»;
  - `no_existe`, o un `:id` que no es entero → 404 con «No encontramos esa reserva.».
- **NO DEBE** pedir ni guardar un motivo de rechazo (RN-21), ni aprobar o rechazar ítems sueltos (RN-20).

**Cliente**

- **DEBE** crear la pantalla `/admin/solicitudes` y hacer que `/admin` redirija a ella. La barra del panel tiene los enlaces «Solicitudes» y «Cuentas», con el activo en negrita y subrayado (DD-10).
- **DEBE** mostrar la píldora «Pendientes · 3» y, en el celular, una tarjeta por solicitud: nombre y semestre, etiqueta «Pendiente», ítems, rango y nota. En escritorio, la tabla de DESIGN.md (Estudiante, Ítems, Fechas, Estado, Acciones).
- **DEBE** marcar cada choque con icono y texto («Oculus quest #2 choca con la reserva de Ana», S35). Una solicitud con choque no muestra «Aprobar», solo «Rechazar».
- **DEBE** resaltar una solicitud vencida con el texto «Ya pasó la hora de retiro» (S18).
- **DEBE** ofrecer el botón primario «Aprobar la de <nombre>» (primer nombre), que mientras envía dice «Aprobando…» (DD-05), y el enlace «Rechazar» («Rechazando…»). Con 200, la solicitud sale de la lista y se muestra «Aprobaste la reserva de Ana.» o «Rechazaste la solicitud de Ana.». Con 409, el mensaje de la API y se recarga la bandeja.
- **DEBE** mostrar «Buscando solicitudes…» mientras carga, y «No hay solicitudes pendientes.» si no hay ninguna.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** mostrar «Editar unidades» (HU-4.2 sale del 2 dic) ni los contadores Hoy, Retiradas y Atrasadas (Spec 13).

### Criterios de aceptación

- **CA-10.1 (CA-4.1.1):** DADO tres pendientes, CUANDO el admin pide la bandeja, ENTONCES responde 200 con `contadores.pendientes: 3` y las tres por `inicio`, con estudiante, semestre, ítems etiquetados y fechas.
- **CA-10.2 (CA-4.1.2):** DADO una pendiente con «Oculus quest #2» y una aprobada de Ana que la usa a menos de 30 min, CUANDO el admin pide la bandeja, ENTONCES esa pendiente trae el conflicto con la etiqueta y «Ana».
- **CA-10.3 (CA-4.1.4):** DADO una pendiente cuyo inicio ya pasó, CUANDO el admin pide la bandeja, ENTONCES viene con `vencida: true` y sigue `pendiente`.
- **CA-10.4 (CA-4.3.1, CA-4.3.2):** DADO una pendiente sin choques, CUANDO el admin la aprueba o la rechaza, ENTONCES responde 200 y se llamó a `cambiar_estado_reserva` con `aprobada` o `rechazada` y el id del admin.
- **CA-10.5 (CA-4.3.3, CA-4.3.4):** DADO que `cambiar_estado_reserva` devuelve `conflicto`, CUANDO el admin aprueba, ENTONCES responde 409 con el mensaje del choque.
- **CA-10.6 (CA-4.3.6):** DADO una reserva que ya no está pendiente, CUANDO se aprueba o se rechaza, ENTONCES responde 409 con «Esta solicitud ya no está pendiente.»; y con un id inexistente o `abc`, 404.
- **CA-10.7 (CA-4.1.5):** DADO un estudiante con sesión, CUANDO pide la bandeja, aprueba o rechaza, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.»
- **CA-10.8 (pantallas):** DADO el cliente a 390 px y a 1280 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, y la tarjeta con choque no tiene «Aprobar».

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-10.1 a CA-10.7 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-10.8 | Capturas con `npm run captura` en `docs/specs/10-bandeja-admin/capturas/` |
| Choque real (criterio de éxito 7) | Con Supabase: dos pendientes de la misma unidad, la primera se aprueba y la segunda responde 409 |

### Archivos

`src/routes/adminReservas.js` · `src/app.js` · `test/admin-reservas.test.js` · `client/src/pantallas/` (solicitudes) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 11 · Correos de la solicitud, la aprobación y el rechazo
Lista: Hecho

- **Historia:** HU-5.1 · Avisar al admin de una nueva solicitud (CA-5.1.1 y CA-5.1.2; sin CA-5.1.3, recorte del 2 dic), HU-5.2 · Avisar al estudiante de la aprobación o el rechazo (CA-5.2.1 a CA-5.2.4) y la parte de HU-5.3 que entra (correo de texto a seguridad). **Reglas:** RN-21, RN-35, RN-36. **Supuestos:** S12, S36, S47. **Decisiones:** DD-06.
- **Objetivo:** que el admin reciba un correo por cada solicitud nueva, y que el estudiante, el admin y seguridad reciban el de la aprobación (y el estudiante el del rechazo), sin que un fallo del correo frene la reserva.
- **Depende de:** la Spec 09 (`POST /api/reservas`) y la Spec 10 (aprobar y rechazar). **Requisito previo:** el SMTP de S12 configurado, con sus datos de acceso a mano.
- **Pantallas:** ninguna.

### Reglas

- **DEBE** crear `src/correo.js` con `crearCorreo({ transporte, remitente })`, que expone `enviar({ para, asunto, texto })`. `src/index.js` crea el transporte con `nodemailer` y las variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_CLAVE` y `CORREO_REMITENTE` (las mismas del SMTP de Supabase Auth, S12), con un tiempo de conexión máximo de 10 s. Lee además `CORREOS_ADMIN` (lista separada por comas) y `CORREO_SEGURIDAD`. Si falta alguna, la API arranca igual y escribe en la consola qué variable falta y que los correos están desactivados, sin mostrar valores.
- **DEBE** agregar las variables a `.env.example` sin valores, y pasar el correo a `crearApp({ correo })` para que los tests usen un doble.
- **DEBE** crear `src/correos/plantillas.js` con funciones puras que devuelven `{ asunto, texto }`, con fechas largas («el jueves 3 de diciembre»), horas en 24 h y en hora de Ecuador (CA-5.2.4):
  - **Nueva solicitud** (a `CORREOS_ADMIN`): asunto «Nueva solicitud de Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00»; texto con nombre, correo y semestre del estudiante, el rango, una línea por ítem con su etiqueta, la nota (o «Sin nota») y el enlace `<urlCliente>/admin/solicitudes` (CA-5.1.1).
  - **Aprobada, al estudiante:** asunto «Tu reserva está aprobada»; primera línea «Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.» (DD-06, sin artículo, recorte del 2 dic; con un solo ítem, sin «y … más»; «1 ítem más» en singular), después los ítems y «Devuélvela el viernes 4 de diciembre hasta las 17:00.».
  - **Aprobada, al admin y a seguridad** (RN-36): asunto «Reserva aprobada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00»; texto con el estudiante, el rango y los ítems. Sin PDF ni Excel (recorte del 2 dic).
  - **Rechazada, al estudiante:** asunto «Tu solicitud no fue aprobada»; texto «Tu solicitud de reserva del jueves 3 de diciembre desde las 09:00 no fue aprobada. Si tienes dudas, habla con la bodega.», sin motivo (RN-21).
- **DEBE** enviar el correo de nueva solicitud después de crear la reserva (no con una `clave` repetida), y los de aprobación y rechazo después de un `ok` de `cambiar_estado_reserva`. Si `enviar` falla, la ruta responde igual que sin correo y escribe el error en la consola, sin datos personales (CA-5.1.2).
- **NO DEBE** usar la palabra «confirmada» ni prometer nada que no esté aprobado (DESIGN.md, «Tono de voz»).
- **NO DEBE** incluir reintentos, el aviso de fallos en el panel, correos de cancelación ni recordatorios.

### Criterios de aceptación

- **CA-11.1 (CA-5.1.1):** DADO un doble de correo, CUANDO un estudiante envía una solicitud con la nota «Para el corto de Cine II», ENTONCES se envía un correo a `CORREOS_ADMIN` con el nombre del estudiante, el rango, las etiquetas de los ítems, la nota y el enlace al panel.
- **CA-11.2 (CA-5.1.2):** DADO un doble de correo que lanza un error, CUANDO el estudiante envía, ENTONCES `POST /api/reservas` responde 201 igual.
- **CA-11.3 (CA-5.2.1):** DADO una reserva de «Oculus quest #2», un kit y un espacio del `jue 3 dic · 09:00`, CUANDO el admin la aprueba, ENTONCES el estudiante recibe un correo que empieza con «Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.», y `CORREOS_ADMIN` y `CORREO_SEGURIDAD` reciben el de reserva aprobada.
- **CA-11.4 (CA-5.2.2):** DADO una reserva rechazada, CUANDO se rechaza, ENTONCES el estudiante recibe «Tu solicitud no fue aprobada», sin motivo; y con un 409 no se envía nada.
- **CA-11.5 (CA-5.2.4):** DADO las plantillas con un servidor en UTC, CUANDO se arma un correo de una reserva del `jue 3 dic · 17:00` en Ecuador, ENTONCES dice «jueves 3 de diciembre» y «17:00», nunca «PM» ni «22:00».
- **CA-11.6 (CA-5.2.3, criterio de éxito 8):** DADO el SMTP real y una cuenta `@estud.usfq.edu.ec` del equipo, CUANDO el admin aprueba una reserva suya, ENTONCES el correo llega a la bandeja de entrada, no a spam ni a cuarentena.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-11.1 a CA-11.4 | Tests en `test/correos.test.js` (rutas con un doble de correo) |
| CA-11.5 | Tests en `test/correos/plantillas.test.js` |
| CA-11.6 | Prueba manual con la cuenta real del equipo; captura de la bandeja de entrada en `docs/specs/11-correos/capturas/`, sin datos personales que no hagan falta |
| Sin valores | `grep -rn "SMTP_CLAVE" src/` no muestra el valor en ningún mensaje de la consola |

### Archivos

`src/correo.js` · `src/correos/plantillas.js` · `src/index.js` · `src/app.js` · `src/routes/reservas.js` · `src/routes/adminReservas.js` · `.env.example` · `package.json` (`nodemailer`) · `test/correos.test.js` · `test/correos/plantillas.test.js`

## Spec 12 · Mis reservas y cancelar
Lista: Hecho

- **Historia:** HU-3.5 · Ver mis reservas (CA-3.5.1 a CA-3.5.4) y HU-3.6 · Cancelar mi reserva (CA-3.6.1 a CA-3.6.5). **Reglas:** RN-16, RN-21, RN-22. **Supuestos:** S10, S29, S36. **Decisiones:** DD-05, DD-06.
- **Objetivo:** que el estudiante vea el estado de sus reservas aunque no le llegue el correo, y cancele una hasta 1 h antes del inicio.
- **Depende de:** la Spec 07 (`cambiar_estado_reserva`, `etiquetaItem`) y la Spec 09 (reservas creadas).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/12-mis-reservas/wireframes/`): lista, sin reservas, cancelable, ya no cancelable, confirmar la cancelación y cancelada.

### Reglas

**Dominio (`src/dominio/reservas.js`)**

- **DEBE** agregar `limiteCancelacion(inicio)` (`inicio` menos 1 h) y `puedeCancelar(reserva, ahora)`: `true` si el estado es `pendiente` o `aprobada` y `ahora` es igual o anterior al límite (CA-3.6.2).

**API** (con `requerirSesion`; un admin recibe 403 con «Solo los estudiantes tienen reservas.»)

- **DEBE** exponer `GET /api/reservas`, que responde 200 con `{ reservas: [...] }`, solo las del estudiante (CA-3.5.2): primero las que no han terminado (`fin` igual o posterior a `ahora`) por `inicio` ascendente, después las pasadas por `inicio` descendente. Cada una: `{ id, estado, inicio, fin, nota, items: [{ tipo, etiqueta, cantidad }], cancelable, cancelarHasta }`.
- **DEBE** exponer `POST /api/reservas/:id/cancelar`: si la reserva no existe, no es suya o `:id` no es entero → 404 con «No encontramos esa reserva.»; si su estado no se puede cancelar → 409 con «Esta reserva ya no se puede cancelar.» (CA-3.6.5); si ya pasó el límite → 409 con «Ya no puedes cancelar esta reserva desde el sistema. Habla con la bodega.» (S10); si no, llama a `cambiar_estado_reserva` con `cancelada` y el id del estudiante y responde 200 con la reserva.

**Cliente**

- **DEBE** crear la pantalla `/mis-reservas` y poner «Mis reservas» en la barra superior del estudiante (DESIGN.md). Cada reserva en una tarjeta: rango, ítems, nota y etiqueta de estado con los textos exactos de DESIGN.md («Pendiente de aprobación», «Aprobada», …). Sin cuenta regresiva y sin motivo de rechazo (CA-3.5.3).
- **DEBE** mostrar en una reserva cancelable «Puedes cancelar hasta las 08:00, una hora antes de que empiece tu reserva.» (si el límite cae otro día: «Puedes cancelar hasta el mié 2 dic a las 16:30, una hora antes de que empiece tu reserva.») y el botón secundario «Cancelar reserva». Al tocarlo, pide confirmar en la misma tarjeta con «¿Cancelar esta reserva?», el botón «Sí, cancelar» («Cancelando…» mientras envía) y el enlace «No». Con 200: «Cancelaste tu reserva del jueves 3 de diciembre.» y la etiqueta «Cancelada».
- **DEBE** mostrar en una `pendiente` o `aprobada` que ya pasó el límite el botón deshabilitado «Cancelar · ya no disponible» (CA-3.6.3).
- **DEBE** mostrar, sin reservas, «Todavía no tienes reservas.» y la acción «Hacer una reserva» (lleva a `/fechas`) (CA-3.5.4); y «Buscando tus reservas…» mientras carga.
- **DEBE** cambiar la acción «Hacer otra reserva» de la solicitud enviada (Spec 09) por el enlace «Ver mis reservas» más esa acción.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** enviar correo al cancelar (alcance 25 de cancelación: después).

### Criterios de aceptación

- **CA-12.1 (CA-3.6.1, CA-3.6.2):** DADO una reserva `aprobada` que empieza a las 09:00, CUANDO el estudiante la cancela con `reloj` a las 07:59 o a las 08:00, ENTONCES responde 200 y se llama a `cambiar_estado_reserva` con `cancelada`; a las 08:01, responde 409 con el mensaje de S10.
- **CA-12.2 (CA-3.6.5):** DADO una reserva `retirada`, `devuelta`, `rechazada`, `no retirada` o `cancelada`, CUANDO se intenta cancelar, ENTONCES responde 409 con «Esta reserva ya no se puede cancelar.»
- **CA-12.3 (CA-3.5.2):** DADO la reserva de otro estudiante, CUANDO se pide cancelarla, ENTONCES responde 404; y `GET /api/reservas` solo trae las propias.
- **CA-12.4 (CA-3.5.1):** DADO una pendiente futura y dos pasadas, CUANDO el estudiante pide sus reservas, ENTONCES vienen la futura primero y después las pasadas, de la más reciente a la más antigua, cada una con `cancelable` y `cancelarHasta`.
- **CA-12.5:** DADO `puedeCancelar` con un servidor en UTC, CUANDO la reserva empieza el `jue 3 dic · 09:00` en Ecuador y `ahora` es `"2026-12-03T13:00:00Z"` (08:00 en Ecuador), ENTONCES da `true`; con `"2026-12-03T13:01:00Z"`, `false`.
- **CA-12.6 (pantallas, CA-3.5.3, CA-3.5.4, CA-3.6.3, CA-3.6.4):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, ni cuenta regresiva ni motivo de rechazo.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-12.1 a CA-12.4 | Tests en `test/mis-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-12.5 | Tests en `test/dominio/reservas.test.js` |
| CA-12.6 | Capturas con `npm run captura` en `docs/specs/12-mis-reservas/capturas/` |

### Archivos

`src/dominio/reservas.js` · `src/routes/reservas.js` · `test/mis-reservas.test.js` · `test/dominio/reservas.test.js` · `client/src/pantallas/` (mis reservas, enviada) · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 13 · Marcar el retiro, la devolución y el no retiro
Lista: Hecho

- **Historia:** HU-4.4 · Marcar el retiro, la devolución y el no retiro (CA-4.4.1 a CA-4.4.5) y el resto de CA-4.1.1 (contadores Hoy, Retiradas y Atrasadas). **Reglas:** RN-16, RN-23, RN-27. **Supuestos:** S27, S36. **Decisiones:** DD-05.
- **Objetivo:** que el admin marque en la bandeja qué reservas aprobadas se retiraron o no se retiraron y cuáles se devolvieron, para saber qué está fuera de la bodega.
- **Depende de:** la Spec 07 (`cambiar_estado_reserva`, `ocupacion` con las retiradas) y la Spec 10 (bandeja).
- **Pantallas:** pasa por `/wireframes` junto con la Spec 10, o se agrega a sus wireframes: secciones «Por retirar» y «Retiradas», y la marca de atrasada.

### Reglas

**API** (con `requerirSesion` y `requerirAdmin`)

- **DEBE** aceptar en `GET /api/admin/reservas` `estado=aprobada` y `estado=retirada`, con el mismo formato de la Spec 10 (sin `conflictos`), y agregar `atrasada` (`retirada` y `fin` anterior a `ahora`).
- **DEBE** agregar a `contadores`: `hoy` (aprobadas cuyo `inicio` cae hoy en Ecuador, S36), `retiradas` y `atrasadas` (CA-4.4.5).
- **DEBE** exponer `POST /api/admin/reservas/:id/retirada`, `/devuelta` y `/no-retirada`, que llaman a `cambiar_estado_reserva` con `retirada`, `devuelta` o `no retirada` y el id del admin. `transicion` → 409 con «Esta reserva no se puede marcar como retirada.» (o «devuelta», «no retirada»); `no_existe` o un id que no es entero → 404 con «No encontramos esa reserva.».
- **NO DEBE** marcar ninguna reserva como `no retirada` por su cuenta (RN-23).

**Cliente**

- **DEBE** mostrar en `/admin/solicitudes` las cuatro píldoras (Pendientes, Hoy, Retiradas, Atrasadas) y, debajo de las pendientes, las secciones «Por retirar» (aprobadas, la que empieza antes primero) y «Retiradas».
- **DEBE** ofrecer en una aprobada el botón primario «Marcar retirada» («Marcando…» mientras envía) y el enlace «No retirada»; en una retirada, el botón primario «Marcar devuelta». Una atrasada lleva la etiqueta «Atrasada» con el par de error. Con 200, la reserva cambia de sección y se actualizan los contadores.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.

### Criterios de aceptación

- **CA-13.1 (CA-4.4.1, CA-4.4.2):** DADO una reserva `aprobada`, CUANDO el admin la marca retirada y después devuelta, ENTONCES las dos responden 200 y se llamó a `cambiar_estado_reserva` con `retirada` y `devuelta`.
- **CA-13.2 (CA-4.4.3):** DADO una reserva `aprobada`, CUANDO el admin la marca no retirada, ENTONCES responde 200 y queda `no retirada`.
- **CA-13.3 (CA-4.4.4):** DADO una reserva `pendiente`, `devuelta` o `cancelada`, CUANDO se intenta marcar retirada o devuelta, ENTONCES responde 409.
- **CA-13.4 (CA-4.4.5):** DADO una retirada cuyo fin pasó, una retirada a tiempo y una aprobada que empieza hoy, CUANDO el admin pide la bandeja, ENTONCES `contadores` da `retiradas: 2`, `atrasadas: 1` y `hoy: 1`, y la primera viene con `atrasada: true`.
- **CA-13.5 (RN-27, BD):** DADO una unidad en una reserva `retirada` cuyo fin ya pasó, CUANDO un estudiante pide el catálogo para un rango que empieza ahora, ENTONCES la unidad se ve «en uso»; y al marcarla devuelta, deja de estarlo.
- **CA-13.6 (pantallas):** DADO el cliente a 390 px, CUANDO se recorren los estados, ENTONCES las secciones y las acciones tienen sus textos, sin desplazamiento horizontal.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-13.1 a CA-13.4 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-13.5 | `supabase/verificaciones/005_reservas.sql` (CA-07.9) y prueba manual con la app |
| CA-13.6 | Capturas con `npm run captura` en `docs/specs/13-retiro-devolucion/capturas/` |

### Archivos

`src/routes/adminReservas.js` · `test/admin-reservas.test.js` · `client/src/pantallas/` (solicitudes) · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Spec 14 · Desplegar en Render: Web Service para la API y Static Site para el cliente
Lista: Hecho

- **Historia:** transversal (alcance 31; criterios de éxito 1 a 9 en una URL pública para la demo). **Reglas:** AGENTS.md (stack y reglas de la clave secreta); PRD §7, «Planes gratis»; hosting acordado con el cliente el 11 nov (Render y Supabase).
- **Objetivo:** publicar el prototipo en Render con los planes gratis, con dos servicios: un **Web Service** con la API Express y un **Static Site** con el cliente React + Vite, para que la demo se haga desde el celular con una URL pública.
- **Depende de:** las Specs 01 a 13 (`main` con `npm test` en verde).
- **Pantallas:** no tiene pantallas nuevas. Se comprueban las que ya existen en la URL pública.

### Reglas

**Blueprint (`render.yaml` en la raíz)**

- **DEBE** declarar dos servicios con el plan `free`:
  - **`bodega-cocoa-api`** (Web Service): `type: web`, `runtime: node`, `rootDir: .`, `buildCommand: npm ci --omit=dev`, `startCommand: node src/index.js` y `healthCheckPath: /api/salud`.
  - **`bodega-cocoa-web`** (Static Site): `type: web`, `runtime: static`, `rootDir: client`, `buildCommand: npm ci && npm run build` y `staticPublishPath: dist`.
- **DEBE** declarar en `bodega-cocoa-api` estas variables, todas con `sync: false` salvo `NODE_VERSION: 20`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `URL_CLIENTE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_CLAVE`, `CORREO_REMITENTE`, `CORREOS_ADMIN` y `CORREO_SEGURIDAD`. Los valores se cargan en el panel de Render, nunca en el repo. `PORT` lo pone Render y `src/index.js` ya lo lee.
- **DEBE** declarar en `bodega-cocoa-web` solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (con `sync: false`). Vite las usa al compilar, así que un cambio de valor pide un nuevo despliegue.
- **DEBE** declarar en `bodega-cocoa-web` estas `routes`, en este orden:
  1. `rewrite` de `/api/*` a `https://bodega-cocoa-api.onrender.com/api/*`. Así el cliente sigue llamando a `/api/...` con rutas relativas, igual que con el proxy de Vite, sin CORS. Si Render asigna otro subdominio a la API, se corrige esta línea.
  2. `rewrite` de `/*` a `/index.html`, para que las rutas del cliente (`/admin/solicitudes`, `/crear-clave`…) carguen al abrirlas directamente o al recargar.
- **NO DEBE** poner `SUPABASE_SECRET_KEY` ni ninguna variable de SMTP en `bodega-cocoa-web`, ni ninguna variable `VITE_*` con la clave secreta (AGENTS.md).

**Código**

- **NO DEBE** cambiar el cliente para apuntar a la URL de la API: sigue usando rutas relativas `/api/...`. El proxy de `vite.config.js` queda solo para desarrollo.
- **NO DEBE** agregar CORS a la API ni hacer que la API sirva el cliente: cada servicio despliega lo suyo.
- **DEBE** agregar a `README.md` una sección «Despliegue en Render» con los pasos manuales de abajo.

**Pasos manuales (van en el README; quien despliega los hace una vez)**

1. En Render, New → Blueprint con este repositorio, y cargar los valores de las variables `sync: false`. `URL_CLIENTE` es la URL del Static Site, sin barra final.
2. En Supabase, Authentication → URL Configuration: «Site URL» igual a la URL del Static Site y, en «Redirect URLs», `<URL del Static Site>/crear-clave` y `<URL del Static Site>/nueva-clave`, además de las de `localhost:5173` para desarrollo.
3. Si la API tiene otro subdominio, corregir la `route` de `/api/*` y volver a desplegar el Static Site.
4. El Web Service del plan gratis se duerme a los 15 min sin uso, y la primera petición tarda cerca de un minuto. Antes de una demo, se abre `<URL del Static Site>/api/salud` y se espera la respuesta.

### Criterios de aceptación

- **CA-14.1 (Blueprint):** DADO `render.yaml`, CUANDO se lee, ENTONCES tiene exactamente los dos servicios `bodega-cocoa-api` (`runtime: node`, `healthCheckPath: /api/salud`, `startCommand: node src/index.js`) y `bodega-cocoa-web` (`runtime: static`, `staticPublishPath: dist`, `rootDir: client`).
- **CA-14.2 (secretos):** DADO `render.yaml`, CUANDO se revisan las variables de cada servicio, ENTONCES `SUPABASE_SECRET_KEY` y las `SMTP_*` aparecen solo en `bodega-cocoa-api`; `bodega-cocoa-web` solo tiene `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`; y ninguna variable tiene un valor escrito, salvo `NODE_VERSION`.
- **CA-14.3 (rutas del Static Site):** DADO `render.yaml`, CUANDO se leen las `routes` de `bodega-cocoa-web`, ENTONCES la regla de `/api/*` va antes que la de `/*`, las dos son `rewrite`, y `/*` va a `/index.html`.
- **CA-14.4 (cliente sin host fijo):** DADO `client/src`, CUANDO se busca `localhost` o `onrender.com`, ENTONCES no aparece. Y DADO `npm run build` en `client/`, ENTONCES `client/dist` no contiene la clave secreta ni `localhost:3000`.
- **CA-14.5 (API publicada):** DADO el despliegue, CUANDO se pide `GET <URL del Static Site>/api/salud`, ENTONCES responde 200 con `{ "estado": "ok" }`; y `GET <URL del Static Site>/api/no-existe` responde 404 con `{ "error": "No encontramos esa ruta." }` en JSON, no con el `index.html`.
- **CA-14.6 (rutas del cliente):** DADO el despliegue, CUANDO se abre directamente `<URL del Static Site>/admin/solicitudes` o se recarga `/catalogo`, ENTONCES carga la app (200 con el `index.html`), no un 404 de Render.
- **CA-14.7 (recorrido con sesión):** DADO una cuenta de admin y una de estudiante creadas en Supabase, CUANDO se recorre en la URL pública el inicio de sesión, el envío de una solicitud y su aprobación, ENTONCES cada paso responde como en local: las peticiones `POST` con el encabezado `Authorization` pasan por el `rewrite` y llegan a la API.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-14.1 a CA-14.3 | Tests en `test/despliegue.test.js`, que leen `render.yaml` como texto (sin dependencias nuevas) y comprueban servicios, variables por servicio y orden de las `routes` |
| CA-14.4 | Test en `test/despliegue.test.js` que recorre `client/src` buscando `localhost` y `onrender.com`; y `grep -rnE "SECRET\|localhost:3000" client/dist` sin resultados después de `npm run build` |
| CA-14.5 y CA-14.6 | `curl -i` contra la URL pública, con la salida copiada en la spec |
| CA-14.7 | Prueba manual en la URL pública con las cuentas de prueba, y capturas a 390 px con `npm run captura -- --url <URL del Static Site>/…` en `docs/specs/14-desplegar-render/capturas/` |

### Fuera de alcance

- Configurar el proveedor de SMTP: es un paso manual en Supabase Auth y en las variables del Web Service. Sin SMTP, la API arranca sin correos (Spec 11).
- Dominio propio, plan pago y mantener despierto el Web Service con un ping programado.
- Crear las cuentas de prueba: se crean a mano en Supabase (Authentication → Add user, con clave y «Auto confirm»), y el perfil del estudiante con un `insert` en `perfiles`.

### Archivos

`render.yaml` · `test/despliegue.test.js` · `README.md`

## Spec 15 · Permitir que la API escriba en `perfiles`
Lista: Hecho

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

## Spec 16 · Adaptar las pantallas a la computadora
Lista: Hecho

- **Historia:** transversal (DESIGN.md, principio 5 «Primero el celular»; pantallas de HU-1.1, HU-1.2, HU-1.3, HU-1.4, HU-2.1, HU-3.1, HU-3.3, HU-3.4, HU-3.5, HU-4.1 y HU-4.3). **Reglas:** DD-11; DD-02 (solo variables de `tokens.css` para espacios); AGENTS.md («CSS plano, sin librerías»).
- **Objetivo:** que en una computadora ninguna pantalla, del estudiante ni del admin, quede pegada a la izquierda: los formularios se centran, el catálogo y las solicitudes usan grillas, y Cuentas pone el formulario al lado de la tabla.
- **Depende de:** las Specs 03, 04, 05, 06, 08, 09, 10, 12 y 13 (las pantallas que se adaptan).
- **Pantallas:** no tiene wireframes nuevos. La referencia en computadora es DD-11 (y DESIGN.md, «Estudiante (computadora, desde 768 px)» y «Admin (computadora, desde 768 px)»). En el celular, las pantallas siguen siendo las de los wireframes de sus specs.

### Contexto

Se vio en la URL pública el 2 dic 2026:

- Las pantallas del estudiante y de acceso usan `.contenido--angosto` (`max-width: 480px`, en `client/src/App.css`) y nada las centra. Desde unos 490 px de ancho, la columna deja de llenar la pantalla y queda pegada a la izquierda. El catálogo es una lista de tarjetas de una columna.
- En Cuentas, el formulario de alta (`.cuentas__alta`, 480 px) queda pegado a la izquierda, con la tabla debajo. Bloquear y Confirmar baja (`.pantalla-cuenta .formulario`, 480 px) también quedan a la izquierda.
- En Solicitudes, de 768 a 1023 px, las tarjetas de celular se estiran a todo el ancho, una debajo de otra. Desde 1024 px, la tabla no tiene ancho máximo.

### Reglas

**Estudiante y acceso**

- **DEBE** centrar `.contenido--angosto` (`margin-inline: auto`) a cualquier ancho, sin media query y sin cambiar su `max-width: 480px`: en cuanto la pantalla es más ancha que la columna (unos 512 px con el margen), la columna va centrada. Aplica a Entrar, Recuperar, Crear clave, Aviso de privacidad, Tus fechas, Revisar y enviar, Solicitud enviada y Mis reservas.
- **DEBE** mostrar el catálogo, desde 768 px, centrado en un ancho máximo de 1200 px: el bloque «Tus fechas», las pestañas y la lista de tarjetas comparten ese ancho y sus bordes.
- **DEBE** poner las tarjetas del catálogo, desde 768 px, en una grilla CSS (`grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))`) con separación `var(--espacio-4)`. Resultado: 2 columnas a 768 px y 4 a 1280 px. La lista vacía («No hay equipos libres…» y «Cambiar fechas») no entra en la grilla: ocupa todo el ancho.
- **DEBE** mantener la barra inferior del carrito a todo el ancho y alinear, desde 768 px, su resumen y su botón con los bordes del catálogo (mismo ancho máximo de 1200 px, centrado).

**Panel de la bodega**

- **DEBE** centrar Bloquear y Confirmar baja a cualquier ancho, igual que `.contenido--angosto`: su formulario mantiene los 480 px y va centrado.
- **DEBE** centrar Solicitudes desde 768 px en un ancho máximo de 1200 px (título, contadores, secciones y tabla o tarjetas comparten ese ancho).
- **DEBE** poner las tarjetas de solicitud, de 768 a 1023 px, en una grilla de 2 columnas con separación `var(--espacio-4)`. Desde 1024 px sigue la tabla de la Spec 10, dentro de los 1200 px.
- **DEBE** centrar Cuentas desde 768 px en un ancho máximo de 1200 px. Desde 1024 px, el formulario «Nueva cuenta de estudiante» va en una columna de 320 px a la izquierda y la tabla de estudiantes a su derecha, alineados arriba, con separación `var(--espacio-6)`. Esto reemplaza la regla de la Spec 06 «la tabla a todo el ancho, debajo del formulario de alta» (DD-11). Por debajo de 1024 px, el formulario sigue arriba y las tarjetas debajo.
- **DEBE** evitar el desplazamiento horizontal en Cuentas a 1024 px: la columna del correo puede partirse en varias líneas.

**Todas las pantallas**

- **DEBE** mantener sin cambios, por debajo de 768 px, todo lo que se ve hoy: las capturas a 390 px de las Specs 06, 08, 09, 10 y 12 tienen que seguir coincidiendo con sus wireframes.
- **NO DEBE** cambiar la estructura, el orden ni los textos de ninguna pantalla: solo el CSS de su disposición (y, si hace falta, una clase contenedora en el JSX).
- **NO DEBE** agregar librerías de CSS, colores ni espacios fuera de `tokens.css`. Los anchos (480, 1200, 320 y 260 px) van como valores en el CSS, igual que el 480 px que ya existe.

### Criterios de aceptación

- **CA-16.0 (login centrado):** DADO la pantalla Entrar sin sesión, CUANDO se abre a 600, 768, 1024 y 1280 px de ancho, ENTONCES el formulario (480 px) queda centrado en los cuatro: la distancia a los dos bordes de la ventana es la misma (con 1 px de tolerancia). A 390 px se ve igual que en las capturas de la Spec 03.
- **CA-16.1 (formularios centrados):** DADO una ventana de 1280 px, CUANDO se abren Entrar, Tus fechas, Revisar y enviar, Mis reservas, Bloquear y Confirmar baja, ENTONCES la columna de 480 px queda centrada: la distancia a los dos bordes de la ventana es la misma (con 1 px de tolerancia).
- **CA-16.2 (catálogo en grilla):** DADO el catálogo con al menos 4 equipos en la pestaña, CUANDO se abre a 1280 px, ENTONCES hay 4 tarjetas por fila y el bloque de tarjetas mide como máximo 1200 px y va centrado; y a 768 px hay 2 por fila.
- **CA-16.3 (barra del carrito):** DADO el catálogo con un ítem en el carrito a 1280 px, CUANDO se mira la barra inferior, ENTONCES ocupa todo el ancho y su resumen y su botón quedan alineados con los bordes izquierdo y derecho de la grilla.
- **CA-16.4 (Solicitudes):** DADO al menos 2 solicitudes, CUANDO se abre la bandeja a 900 px, ENTONCES las tarjetas van de a 2 por fila; y a 1920 px la tabla mide como máximo 1200 px y va centrada.
- **CA-16.5 (Cuentas):** DADO al menos una cuenta de estudiante, CUANDO se abre Cuentas a 1280 px, ENTONCES el formulario de alta (320 px) y la tabla están lado a lado, alineados arriba, dentro de 1200 px centrados; y a 1024 px no hay desplazamiento horizontal (`document.documentElement.scrollWidth` igual al ancho de la ventana).
- **CA-16.6 (celular sin cambios):** DADO una ventana de 390 px, CUANDO se capturan Tus fechas, el catálogo, Revisar y enviar, Mis reservas, Solicitudes y Cuentas, ENTONCES coinciden con las capturas de las Specs 06, 08, 09, 10 y 12 (misma estructura, orden y textos).

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-16.0 | Capturas de Entrar a 390, 600, 768, 1024 y 1280 px, y la medición con Playwright de la posición del formulario en cada ancho, con la salida copiada en la spec |
| CA-16.1 a CA-16.5 | Capturas a 1280 px (el catálogo también a 768 px, Solicitudes a 900 y 1920 px, Cuentas a 1024 px) con `npm run captura` en `docs/specs/16-pantallas-computadora/capturas/`, y una medición con Playwright de las posiciones (`getBoundingClientRect`) y de `scrollWidth`, con la salida copiada en la spec |
| CA-16.6 | Capturas a 390 px comparadas con las de `docs/specs/03-…`, `06-…`, `08-…`, `09-…`, `10-…` y `12-…/capturas/` |
| Todos | `npm test` en verde (la spec no cambia lógica) |

### Fuera de alcance

- Pantallas del estudiante con dos columnas (por ejemplo, el carrito al costado del catálogo).
- Cambiar qué columnas tiene la tabla de solicitudes o de cuentas.
- Cambiar el tamaño del título de página entre celular y escritorio (DESIGN.md, «Tipografía»).

### Archivos

`client/src/App.css` · y, solo si hace falta una clase contenedora para la grilla o el ancho de 1200 px: `client/src/pantallas/Catalogo.jsx`, `Solicitudes.jsx` y `Cuentas.jsx`

## Spec 17 · Fijar las fechas y las categorías arriba del catálogo
Lista: Hecho

- **Historia:** HU-2.8 · Fechas y categorías fijas al bajar por el catálogo (backlog de E2, CA-2.8.1 a CA-2.8.4). **Reglas:** DD-12; DD-11 (grilla y ancho del catálogo); DD-02 (solo variables de `tokens.css`); AGENTS.md («CSS plano, sin librerías»). **Fuente:** demo del 2 dic, pedido D5.
- **Objetivo:** que el estudiante pueda bajar por el catálogo y cambiar de categoría sin volver a subir: el bloque «Tus fechas» y la fila de pestañas se quedan pegados arriba de la pantalla, en el celular y en la computadora.
- **Depende de:** la Spec 08 (catálogo y pestañas), la Spec 09 (barra del carrito) y la Spec 16 (grilla y ancho de 1200 px).
- **Pantallas:** no tiene wireframes nuevos. La estructura, el orden y los textos del catálogo no cambian: siguen los wireframes de las Specs 08 y 09 y DD-11. Lo nuevo es solo el comportamiento al bajar (DD-12 y DESIGN.md, «Estudiante (celular)», «Fechas y categorías fijas»).

### Reglas

- **DEBE** envolver, en `client/src/pantallas/Catalogo.jsx`, el bloque «Tus fechas» (`.bloque-fechas`) y la fila de pestañas (`.pestanas`) en un solo contenedor, `.catalogo__cabecera`, sin cambiar su orden, sus textos ni sus roles de accesibilidad (`tablist`, `tab`, `aria-selected`, `aria-controls`).
- **DEBE** fijar `.catalogo__cabecera` con `position: sticky` y `top: 0`, con fondo `var(--color-fondo)` y por encima de las tarjetas (`z-index` propio), para que al bajar quede pegada al borde superior de la ventana y las tarjetas pasen por debajo sin verse a través.
- **DEBE** mantener sin cambios el espacio que hoy se ve arriba y abajo de la cabecera en la posición inicial, pero ese espacio va dentro del contenedor (relleno), no como margen de sus hijos: así, cuando está fija, no queda un hueco entre la cabecera y las tarjetas por el que se vean.
- **DEBE** funcionar igual en el celular y desde 768 px. En la computadora, la cabecera fija mide lo mismo que la grilla (ancho máximo de 1200 px, centrada, con los mismos bordes, DD-11).
- **NO DEBE** fijar la barra superior negra (logo y «Mis reservas»): se va con el scroll y vuelve al subir (DD-12).
- **DEBE**, al tocar otra pestaña con la página bajada (el comienzo de la lista ya pasó por debajo de la cabecera), llevar la vista al comienzo de la nueva lista, justo debajo de la cabecera. Si la lista todavía no pasó por debajo de la cabecera, la página no se mueve. El cálculo va en una función pura sin React ni DOM, `desplazamientoAlCambiarPestana({ scrollY, inicioLista, altoCabecera })`, en `client/src/catalogo/desplazamiento.js`, donde `inicioLista` es la posición del comienzo de la lista en la página (no en la ventana). Devuelve `inicioLista - altoCabecera` si `scrollY` es mayor que ese valor, y `null` si no (la lista todavía no pasó por debajo de la cabecera).
- **DEBE** evitar que un elemento que recibe el foco con el teclado (una unidad, un botón «Agregar…») quede tapado por la cabecera: el alto de la cabecera se guarda en la variable CSS `--alto-cabecera-catalogo` (medida con `ResizeObserver`), y las tarjetas usan `scroll-margin-top` con ese alto más `var(--espacio-2)`.
- **DEBE** seguir dejando ver completa la última tarjeta entre la cabecera fija y la barra del carrito (`.contenido--con-barra`, Spec 09).
- **NO DEBE** cambiar nada más: ni la grilla de la Spec 16, ni la barra del carrito, ni otras pantallas.
- **NO DEBE** agregar librerías, colores ni espacios fuera de `tokens.css`. El valor de `z-index` va en el CSS.

### Criterios de aceptación

- **CA-17.1 (CA-2.8.1, fija al bajar):** DADO el catálogo con 5 tarjetas en la pestaña Cámaras, a 390 px y a 1280 px, CUANDO el estudiante baja 1000 px, ENTONCES `.catalogo__cabecera` tiene `top` 0 (con 1 px de tolerancia), y en un punto dentro de la cabecera `document.elementFromPoint` devuelve un elemento de la cabecera, no una tarjeta.
- **CA-17.2 (CA-2.8.3, la barra superior se va):** DADO el mismo catálogo bajado 1000 px, CUANDO se mide la barra superior, ENTONCES su borde inferior está por encima del borde superior de la ventana; y al volver arriba, la página se ve igual que antes de bajar.
- **CA-17.3 (CA-2.8.2, cambiar de categoría desde abajo):** DADO `desplazamientoAlCambiarPestana`, CUANDO recibe `{ scrollY: 1200, inicioLista: 300, altoCabecera: 160 }`, ENTONCES devuelve `140` (inicio de la lista menos el alto de la cabecera); y con `{ scrollY: 0, inicioLista: 300, altoCabecera: 160 }`, devuelve `null`. En el navegador, con la página bajada, tocar «Audio» deja la primera tarjeta de Audio justo debajo de la cabecera.
- **CA-17.4 (CA-2.8.4, sin tapar nada):** DADO un ítem en el carrito a 390 px, CUANDO el estudiante baja hasta el final, ENTONCES la última tarjeta se ve entera entre la cabecera y la barra del carrito; y al recorrer las unidades con Tab desde arriba, cada elemento con foco queda visible debajo de la cabecera.
- **CA-17.5 (sin cambios arriba):** DADO el catálogo sin bajar, a 390, 768 y 1280 px, CUANDO se compara con las capturas de las Specs 08, 09 y 16, ENTONCES la estructura, el orden, los textos y los espacios son los mismos.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-17.3 (función) | `test/cliente/desplazamiento.test.js`: los dos casos del criterio, la lista justo en el borde (`scrollY` igual a `inicioLista - altoCabecera`: devuelve `null`) y un `scrollY` negativo (rebote en iOS: devuelve `null`) |
| CA-17.1 a CA-17.4 | Medición con Playwright (`getBoundingClientRect`, `elementFromPoint`, foco con Tab) a 390 y 1280 px, con el catálogo simulado de `docs/specs/16-pantallas-computadora/simulaciones/`, y la salida copiada en la spec |
| CA-17.1, CA-17.5 | Capturas con `npm run captura` en `docs/specs/17-cabecera-fija-catalogo/capturas/`: el catálogo arriba y bajado, a 390 y 1280 px, y con el carrito a 390 px |
| Todos | `npm test` en verde |

### Fuera de alcance

- Fijar la barra superior negra o la barra del panel del admin.
- Buscar en el catálogo (HU-3.8) y cualquier cambio de las tarjetas.
- Un comportamiento distinto en celulares en horizontal de poca altura: si la cabecera fija ocupa demasiado, se anota en «Pendientes» para decidirlo con el cliente.

### Archivos

`client/src/pantallas/Catalogo.jsx` · `client/src/App.css` · `client/src/catalogo/desplazamiento.js` · `test/cliente/desplazamiento.test.js`

## Spec 18 · Cerrar sesión
Lista: Hecho

- **Historia:** HU-1.5 · Cerrar sesión (backlog de E1, CA-1.5.1 a CA-1.5.4). **Reglas:** RN-01; S61 (decisión del equipo: enlace «Salir»); DD-15 (lugar y forma del enlace); DD-10 (barra del panel); RN-42 (español e inglés). **Origen:** al preparar la demo del 2 dic, una sesión iniciada no dejaba volver a «Entra a la bodega» sin borrar los datos del navegador.
- **Objetivo:** que el estudiante y el admin puedan cerrar su sesión desde la barra superior, y que al salir no quede en ese navegador nada de la sesión anterior (ni la sesión ni las fechas ni el carrito), para que otra persona pueda entrar con su cuenta.
- **Depende de:** la Spec 03 (sesión, enrutador y «Entra a la bodega»), las Specs 08 y 09 (`client/src/reserva/almacen.js`, clave `cocoa.reserva`) y la Spec 04 (barra del panel).
- **Pantallas:** wireframes aprobados en `docs/specs/18-cerrar-sesion/wireframes/` (su README tiene los estados y las decisiones). Son la referencia de estructura, orden y textos.

### Reglas

**Cliente: salir sin React ni DOM**

- **DEBE** crear `client/src/sesion/salir.js` con `salir({ auth, almacen })`, una función sin React ni DOM que: (1) borra todo lo guardado en `cocoa.reserva` (fechas y carrito); (2) cierra la sesión en ese navegador con `auth.signOut({ scope: "local" })`; (3) devuelve `{ destino: "/entrar" }`. Si `signOut` falla, igual borra lo guardado y devuelve el mismo destino: quien la llama da la sesión por cerrada.
- **DEBE** agregar a `client/src/reserva/almacen.js` la función `borrarReserva(almacen)`, que quita la clave `cocoa.reserva` completa. Sin `localStorage`, no hace nada y no falla, como las demás funciones del archivo.

**Cliente: las barras**

- **DEBE** mostrar «Salir» en `BarraSuperior` y en `BarraPanel` (`client/src/pantallas/Comunes.jsx`) como el último elemento de la barra (DD-15): después de «Mis reservas» en la barra del estudiante; en el panel, después de «Cuentas» en el celular y después de la fecha desde 1024 px, donde se ve la fecha (DD-10).
- **DEBE** ser un `<button type="button">` con el aspecto de los enlaces de la barra (texto subrayado, sin caja), porque es una acción y no lleva a otra página (DESIGN.md, «Accesibilidad»), con zona táctil de 44 px y el foco visible de `--foco`.
- **DEBE** aparecer en todas las pantallas con sesión iniciada: Tus fechas, catálogo, Revisar y enviar, Solicitud enviada y Mis reservas; el aviso de privacidad, donde va solo «Salir» (sin «Mis reservas»); y Solicitudes, Cuentas, Bloquear y Confirmar baja. **NO DEBE** aparecer en Entrar, Recuperar, Crear clave ni Crear una clave nueva. Para eso, `BarraSuperior` recibe la prop `salir` (como hoy recibe `misReservas`), y `BarraPanel` lo muestra siempre.
- **DEBE**, al tocar «Salir», llamar a `salir`, dejar la sesión de la app en `null` y llevar a `/entrar` reemplazando la entrada del historial, para que «atrás» no vuelva a una pantalla con sesión. La acción llega a las barras desde `App.jsx` (por ejemplo, con un contexto de React), sin que cada pantalla la pase a mano.
- **NO DEBE** pedir confirmación ni mostrar un mensaje de éxito: «Entra a la bodega», con los campos vacíos, muestra que salió (DD-15).
- **DEBE** poner el texto en `client/src/textos/es.js` («Salir») y `en.js` («Sign out»), con la clave `barra.salir`.
- **DEBE** caber en la barra sin desplazamiento horizontal desde 320 px de ancho, en la barra del estudiante y en la del panel. Si hace falta, el espacio entre los enlaces se achica con las variables de `tokens.css`; no se quita ningún enlace.

**Fuera del cliente**

- **NO DEBE** cambiar la API ni la base de datos: cerrar la sesión en el navegador no necesita al servidor.

### Criterios de aceptación

- **CA-18.1 (`salir`):** DADO un doble de `auth` y un almacén con `cocoa.reserva` (rango y 2 ítems), CUANDO se llama `salir`, ENTONCES `cocoa.reserva` ya no existe, `auth.signOut` recibió `{ scope: "local" }` y devuelve `{ destino: "/entrar" }`; y si `signOut` lanza un error, `cocoa.reserva` igual se borra y devuelve el mismo destino.
- **CA-18.2 (`borrarReserva`):** DADO un almacén con `cocoa.reserva` y otra clave, CUANDO se llama `borrarReserva`, ENTONCES solo desaparece `cocoa.reserva`; y sin almacén, no falla.
- **CA-18.3 (CA-1.5.1, salir como estudiante):** DADO el estudiante con sesión en el catálogo, CUANDO toca «Salir», ENTONCES ve «Entra a la bodega» en `/entrar`; y si después abre `/fechas` o vuelve atrás, sigue en `/entrar`.
- **CA-18.4 (CA-1.5.2, salir como admin):** DADO el admin con sesión en Solicitudes, a 390 px y a 1280 px, CUANDO toca «Salir», ENTONCES ve «Entra a la bodega» en `/entrar`.
- **CA-18.5 (CA-1.5.3, lo guardado):** DADO el estudiante con fechas elegidas y 2 ítems en el carrito, CUANDO sale y vuelve a entrar en ese navegador, ENTONCES ve «Tus fechas» con los campos vacíos y sin la barra del carrito.
- **CA-18.6 (CA-1.5.4, otra cuenta):** DADO que un estudiante salió, CUANDO el admin entra en el mismo navegador, ENTONCES ve Solicitudes, y en el navegador ya no queda `cocoa.reserva` ni la sesión del estudiante.
- **CA-18.7 (dónde aparece):** DADO cada pantalla de la regla, CUANDO se abre, ENTONCES «Salir» aparece (como último elemento de la barra) en las que tienen sesión, solo «Salir» en el aviso de privacidad, y no aparece en Entrar, Recuperar, Crear clave ni Crear una clave nueva.
- **CA-18.8 (accesibilidad y ancho):** DADO la barra del estudiante y la del panel a 320 px, CUANDO se miden, ENTONCES no hay desplazamiento horizontal (`scrollWidth` igual al ancho de la ventana), «Salir» es un botón de al menos 44 px de alto que se alcanza con Tab y muestra el foco, y en inglés dice «Sign out».
- **CA-18.9 (pantallas):** DADO los wireframes de `docs/specs/18-cerrar-sesion/wireframes/`, CUANDO se capturan sus estados a 390 px (y el panel también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-18.1, CA-18.2 | `test/cliente/salir.test.js`, que importa `client/src/sesion/salir.js` y `client/src/reserva/almacen.js` con `import()` y les pasa un doble de `auth` y un almacén en memoria |
| CA-18.3 a CA-18.6 | Recorrido con Playwright y las simulaciones de las Specs 09 y 10 (`--simular`), comprobando la URL, el texto de la pantalla y `localStorage` después de salir, con la salida copiada en la spec |
| CA-18.7, CA-18.8 | Medición con Playwright: presencia y posición de «Salir» en cada pantalla, `scrollWidth` a 320 px, alto del botón y foco con Tab |
| CA-18.9 | Capturas con `npm run captura` en `docs/specs/18-cerrar-sesion/capturas/`, una por wireframe |
| Todos | `npm test` en verde |

### Fuera de alcance

- Cerrar la sesión en todos los dispositivos (`scope: "global"`) o desde el servidor.
- Cerrar la sesión sola después de un tiempo sin uso.
- Cambiar otros enlaces o el diseño de las barras, más allá de hacer lugar a «Salir».

### Archivos

`client/src/sesion/salir.js` · `client/src/reserva/almacen.js` · `client/src/pantallas/Comunes.jsx` · las pantallas que usan `BarraSuperior` (prop `salir`) · `client/src/App.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `test/cliente/salir.test.js`

## Spec 19 · Ver en la bandeja las reservas aprobadas que el estudiante canceló
Lista: Hecho

- **Historia:** HU-4.9 · Ver las reservas aprobadas que el estudiante canceló (CA-4.9.1 a CA-4.9.4). **Reglas:** RN-16, RN-22, RN-48. **Supuestos:** S19 (solo el estudiante cancela), S27, S36, S58. **Decisiones:** DD-05, DD-11, DD-16. **Origen:** pedido del cliente en la demo del 2 dic (D1).
- **Objetivo:** que el admin no prepare equipo que ya no se va a retirar. Si el estudiante cancela una reserva que ya estaba aprobada, el admin la sigue viendo en Solicitudes, marcada «Cancelada» y sin acciones, hasta la hora de inicio que tenía.
- **Depende de:** la Spec 07 (`reserva_eventos`, `cambiar_estado_reserva`), la Spec 10 (bandeja), la Spec 12 (cancelar, que deja el evento `aprobada` → `cancelada` con `hecho_en`) y la Spec 13 (secciones y contadores).
- **Pantallas:** wireframes aprobados en `docs/specs/19-canceladas-admin/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Dominio (`src/dominio/bandeja.js`)**

- **DEBE** agregar `canceladasVisibles(filas, eventos, ahora)`, una función pura. Recibe filas de `reservas` en estado `cancelada` y los eventos de esas reservas. Devuelve solo las que cumplen dos condiciones: (1) su `inicio` es posterior a `ahora` (S58, CA-4.9.3); (2) su evento con `estado_nuevo = 'cancelada'` tiene `estado_anterior = 'aprobada'` (CA-4.9.4). Cada una sale con `canceladaEn` (el `hecho_en` de ese evento) y van ordenadas por `inicio`, la que empieza antes primero. Una cancelada sin ese evento no se devuelve.
- **NO DEBE** cambiar `contarBandeja`: los cuatro contadores siguen sin contar las canceladas (CA-4.9.2), y no se agrega un contador «Canceladas».

**API** (con `requerirSesion` y `requerirAdmin`)

- **DEBE** aceptar `estado=cancelada` en `GET /api/admin/reservas`:
  - lee las `cancelada` con `inicio` posterior a `ahora` y sus eventos de `reserva_eventos`, y las filtra con `canceladasVisibles`;
  - responde con el formato de la Spec 13 (sin `conflictos`), más `canceladaEn` en ISO, y con los mismos `contadores` que las demás listas.
- **DEBE** cambiar el 409 de `POST /api/admin/reservas/:id/retirada` y `/no-retirada` cuando `cambiar_estado_reserva` responde `transicion` con `estado: 'cancelada'`. En ese caso el mensaje es «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «… como no retirada.»), con el primer nombre del estudiante. Si no se puede leer la reserva, se usa el mensaje de la Spec 13. Los demás 409 no cambian.
- **NO DEBE** cambiar la cancelación del estudiante (Spec 12) ni dejar que el admin cancele (S19).

**Base de datos (`supabase/migrations/008_permiso_eventos_api.sql`)**

- **DEBE** agregar la migración 008, que solo da `select` sobre `public.reserva_eventos` a `service_role`, como las migraciones 006 y 007. La API entra a la base con la clave secreta como `service_role`, y la 006 no incluyó `reserva_eventos`: sin este permiso, `estado=cancelada` responde 500.
- **NO DEBE** cambiar el esquema, las políticas de RLS ni los permisos de `anon` y `authenticated`: la hora de la cancelación ya está en `reserva_eventos` (S27).

**Cliente** (`/admin/solicitudes`)

- **DEBE** pedir también `estado=cancelada` y mostrar la sección «Canceladas» entre «Por retirar» y «Retiradas» (DD-16):
  - debajo del título va la línea gris «Las canceló el estudiante: no prepares el equipo.»;
  - **solo se muestra si hay alguna** cancelada, a diferencia de «Por retirar» y «Retiradas», que siempre se ven.
- **DEBE** mostrar en el celular cada cancelada en una tarjeta con la estructura de una aprobada:
  - nombre y semestre, etiqueta «Cancelada» (par de `--estado-cerrada`), ítems, rango y nota;
  - debajo del rango, «Cancelada el mié 2 dic · 16:40» en texto secundario, en hora de Ecuador (S36);
  - **sin botones ni enlaces** (CA-4.9.2) y sin el fondo resaltado de vencida o atrasada.
- **DEBE** mostrar en escritorio (desde 1024 px, DD-11) una tabla con las columnas de la Spec 13. La última se llama «Cancelada» y muestra `mié 2 dic · 16:40` en lugar de acciones.
- **DEBE**, con el 409 de una cancelada, mostrar arriba el mensaje de la API y recargar la bandeja, como en la Spec 13: la reserva pasa a «Canceladas».
- **DEBE** poner los textos nuevos en `es.js` y `en.js`. En inglés: «Cancelled», «The student cancelled these: don't prepare the equipment.» y «Cancelled Wed 2 Dec · 16:40», con el formato de fecha que ya usa la bandeja en inglés.
- **DEBE** agregar a DESIGN.md («Pantallas del producto · Admin») la sección «Canceladas» y sus textos, citando DD-16.

### Criterios de aceptación

- **CA-19.1 (CA-4.9.1, CA-4.9.3, CA-4.9.4, dominio):** DADO estas cuatro reservas con `ahora` en el mié 2 dic a las 17:00 en Ecuador:
  - una `cancelada` del jue 3 dic · 10:00 con el evento `aprobada` → `cancelada` a las 16:40;
  - una `cancelada` del jue 3 dic · 08:30 con el mismo tipo de evento;
  - una `cancelada` del vie 4 dic con el evento `pendiente` → `cancelada`;
  - una `cancelada` del mar 1 dic con el evento `aprobada` → `cancelada`;

  CUANDO se llama a `canceladasVisibles`, ENTONCES devuelve las dos primeras (la de las 08:30 primero), cada una con `canceladaEn`. Con `ahora` en el jue 3 dic a las 10:00, no devuelve ninguna: la de las 10:00 deja de salir justo a su hora de inicio, porque su `inicio` ya no es posterior a `ahora`.
- **CA-19.2 (CA-4.9.1, API):** DADO una aprobada de Ana que Ana canceló a las 16:40, CUANDO el admin pide `GET /api/admin/reservas?estado=cancelada`, ENTONCES responde 200 con la reserva, su estudiante (nombre y semestre), sus ítems etiquetados, `inicio`, `fin`, `estado: "cancelada"` y `canceladaEn`.
- **CA-19.3 (CA-4.9.2, contadores):** DADO una aprobada del día que se cancela, CUANDO el admin pide la bandeja, ENTONCES `contadores` da `hoy` y `pendientes` sin contarla, igual en las cuatro listas.
- **CA-19.4 (CA-4.9.2, servidor):** DADO que `cambiar_estado_reserva` responde `transicion` con `estado: 'cancelada'` para la reserva de Ana, CUANDO el admin la marca retirada o no retirada, ENTONCES responde 409 con «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «… como no retirada.»). Con otro estado, el 409 de la Spec 13 sigue igual.
- **CA-19.5 (acceso):** DADO un estudiante con sesión, CUANDO pide `estado=cancelada`, ENTONCES responde 403, como el resto de la bandeja.
- **CA-19.6 (BD, CA-4.9.3 «queda en el historial»):** DADO una reserva aprobada en Supabase que el estudiante cancela con `cambiar_estado_reserva`, CUANDO se consulta, ENTONCES sigue en `reservas` como `cancelada`, y `reserva_eventos` tiene el evento `aprobada` → `cancelada` con `hecho_por` (el estudiante) y `hecho_en`. La consulta se hace dentro de una transacción que termina en `rollback`.
- **CA-19.7 (pantallas, CA-4.9.1 a CA-4.9.4):** DADO los wireframes de `docs/specs/19-canceladas-admin/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Aprobada cancelada» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: la tarjeta cancelada no tiene botones ni enlaces, «Canceladas» no aparece cuando no hay ninguna, no hay desplazamiento horizontal y, en inglés, ningún texto queda en español.
- **CA-19.8 (BD, permiso de la API):** DADO la migración 008 aplicada, CUANDO se consultan los permisos de `reserva_eventos`, ENTONCES `service_role` puede leerla, `anon` no, y `authenticated` conserva solo `select` (filtrado por RLS, como en la 005). `get_advisors` (`security`) no muestra avisos nuevos.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-19.1, CA-19.3 | Tests en `test/dominio/bandeja.test.js`, con `ahora` fijo y un servidor en UTC |
| CA-19.2 a CA-19.5 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-19.6 | `supabase/verificaciones/spec-19-canceladas.sql`, ejecutada con `execute_sql` dentro de una transacción con `rollback` |
| CA-19.7 | Capturas con `npm run captura` y `--simular`, en `docs/specs/19-canceladas-admin/capturas/`, una por wireframe |
| CA-19.8 | `supabase/verificaciones/008_permiso_eventos_api.sql`, ejecutada con `execute_sql`, y `get_advisors` (`security`) |
| Todos | `npm test` en verde |

### Fuera de alcance

- El correo de cancelación al admin (alcance 25, S58): va con los correos de cancelación.
- Una pantalla de historial para el admin. La reserva queda en la base de datos y se verá en el perfil del estudiante (HU-4.6). Se anota en «Pendientes» y en `docs/deuda-tecnica.md`.
- Que la bandeja se actualice sola cuando el estudiante cancela: se ve al cargar o recargar.
- Que el admin cancele una reserva aprobada (S19).

### Archivos

`src/dominio/bandeja.js` · `src/routes/adminReservas.js` · `test/dominio/bandeja.test.js` · `test/admin-reservas.test.js` · `supabase/verificaciones/spec-19-canceladas.sql` · `supabase/migrations/008_permiso_eventos_api.sql` · `supabase/verificaciones/008_permiso_eventos_api.sql` · `client/src/pantallas/Solicitudes.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 20 · Modificar los ítems de una reserva
Lista: Hecho

- **Historia:** HU-4.2 · Modificar una reserva (CA-4.2.1 a CA-4.2.6). **Reglas:** RN-13, RN-17, RN-18, RN-19, RN-20. **Supuestos:** S1 (solo lo que ya cubre la Spec 07), S27, S35, S36, S38. **Decisiones:** DD-05, DD-08, DD-11, DD-17.
- **Objetivo:** que el admin pueda resolver un choque sin rechazar la reserva: cambiar una unidad por otra libre, agregar o quitar ítems y cambiar cantidades, en una reserva pendiente o aprobada. Cada cambio queda registrado con quién lo hizo y cuándo.
- **Depende de:** la Spec 07 (`ocupacion`, `conflictos_reserva`, `reserva_eventos`, `etiquetaItem`), las Specs 08 y 09 (catálogo, `revisarItems`), la Spec 10 (bandeja y choques) y la Spec 13 (secciones). Si la Spec 19 ya está hecha, sus canceladas tampoco llevan «Editar unidades».
- **Pantallas:** wireframes aprobados en `docs/specs/20-modificar-reserva/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/008_modificar_reserva.sql`)**

- **DEBE** agregar a `reserva_eventos` la columna `cambios jsonb` (con `add column if not exists`), nula en los eventos de estado. Un evento de modificación guarda el mismo estado en `estado_anterior` y `estado_nuevo`, y en `cambios` lo que se quitó y lo que se agregó: `{ "quitados": [{ "tipo", "id", "cantidad" }], "agregados": [...] }`. Un cambio de cantidad cuenta como quitado más agregado del mismo producto.
- **DEBE** crear `modificar_reserva(p_reserva_id bigint, p_items jsonb, p_por uuid)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. Recibe `p_items` con el formato de `crear_reserva` (la lista completa de ítems después del cambio). En una sola transacción:
  1. bloquea la reserva (`for update`) y responde `{ ok: false, motivo: 'no_existe' }` si no existe;
  2. si su estado no es `pendiente` ni `aprobada`, responde `{ ok: false, motivo: 'estado', estado }` (S38, CA-4.2.4);
  3. si `p_items` está vacío, responde `{ ok: false, motivo: 'sin_items' }` (CA-4.2.3);
  4. si los ítems son los mismos que ya tiene, responde `{ ok: true, sin_cambios: true }` sin registrar nada;
  5. toma el candado común de las aprobaciones (`pg_advisory_xact_lock(hashtext('reservas_aprobar'))`), reemplaza los ítems y revisa `conflictos_reserva`. Si hay algún choque, deshace el reemplazo (dentro de un bloque con `exception`) y responde `{ ok: false, motivo: 'conflicto', conflictos }`, con el formato de `cambiar_estado_reserva` (CA-4.2.2). La revisión vale igual para pendientes y aprobadas: una unidad ocupada por otra aprobada nunca entra en la reserva;
  6. si no hay choque, inserta el evento con `cambios` y `hecho_por = p_por`, y responde `{ ok: true }`.
- **DEBE** quitar el permiso de ejecutar `modificar_reserva` a `public`, `anon` y `authenticated`, y dárselo solo a `service_role`, como las funciones de la Spec 07. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/008_modificar_reserva.sql` con los casos de CA-20.8, dentro de una transacción con `rollback`.

**Dominio**

- **DEBE** agregar a `src/dominio/bandeja.js` dos funciones puras:
  - `describirEvento(evento, etiquetas)` arma el texto de una línea de «Cambios»: «Envió la solicitud.», «La aprobó.», «La rechazó.», «La marcó como retirada.» (o «devuelta», «no retirada»), «La canceló.», y para una modificación, una frase por cambio: «Cambió Grabadora portátil Tascam DR-05 #1 por la #2.» (mismo producto, otra unidad), «Agregó Tascam DR-40 #4.», «Quitó KIT Sony PXW-Z90V #1.», «Cambió Avenger Steel Baby Stand de 3 a 2.».
  - `ultimaModificacion(eventos)` devuelve `{ por, en }` del último evento con `cambios`, o `null`.
- **DEBE** reutilizar `validarItems` y `revisarItems` de `src/dominio/solicitud.js` para validar la lista de ítems (forma, que existan en el catálogo del estudiante, sin repetidos, hasta 50). El admin edita una reserva de estudiante, así que se aplican las mismas reglas que al estudiante, incluidos los espacios solo para profesores.

**API** (todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403, CA-4.2.6)

- **DEBE** agregar a cada reserva de `GET /api/admin/reservas` (todas las listas) el campo `modificada: { por, en } | null`, con el nombre del perfil del admin y la hora en ISO (CA-4.2.5).
- **DEBE** exponer `GET /api/admin/reservas/:id`, que responde 200 con la reserva en el formato de la bandeja, más:
  - `editable` (`true` si está `pendiente` o `aprobada`);
  - `items` con su `tipo`, `id`, `cantidad` y `etiqueta`, y para unidades y kits, el producto o el nombre base para agruparlos en el selector;
  - `cambios`: los eventos del más nuevo al más viejo, cada uno `{ en, por, texto }`, con el texto de `describirEvento`.

  Con una reserva que no existe o un `:id` que no es entero, responde 404 «No encontramos esa reserva.».
- **DEBE** exponer `GET /api/admin/reservas/:id/catalogo`, que responde con el formato de `GET /api/catalogo` para el rango de esa reserva, calculado con `ocupacion(inicio, fin, :id)` para que la reserva no se choque consigo misma. Cada unidad, kit o espacio ocupado trae además `quien` (primer nombre del estudiante de la otra reserva) y el rango de esa reserva. No valida que el rango sea futuro: la reserva ya existe.
- **DEBE** exponer `PUT /api/admin/reservas/:id/items` con `{ items: [{ tipo, id, cantidad }] }`:
  - forma inválida o ítem que no está en el catálogo → 400 con el mensaje de `revisarItems`;
  - lista vacía o `sin_items` → 400 «La reserva necesita al menos un ítem.»;
  - `estado` → 409 «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».», con el texto exacto del estado (DESIGN.md);
  - `conflicto` → 409 «No se guardaron los cambios: la Grabadora portátil Tascam DR-05 #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.», con `detalles` por ítem y el rango de la otra reserva en hora de Ecuador (S36);
  - `no_existe` o un `:id` que no es entero → 404;
  - `ok` (con o sin cambios) → 200 con la reserva como la de `GET /api/admin/reservas/:id`.
- **NO DEBE** cambiar el estado, las fechas ni la nota de la reserva, ni enviar correos.

**Cliente**

- **DEBE** mostrar en Solicitudes el botón secundario «Editar unidades» en las pendientes (con o sin choque) y en las aprobadas, y no en las retiradas. En el celular, el primario va en su propia fila a todo el ancho. Debajo van «Editar unidades» y el enlace («Rechazar» o «No retirada»). Una pendiente con choque no tiene primario. En escritorio, la fila tiene primario, secundario y enlace, alineados a la derecha (DD-17).
- **DEBE** mostrar, si `modificada` no es nulo, la línea gris «Modificada por Santiago · mié 2 dic · 15:20» debajo del rango y de la nota.
- **DEBE** crear la pantalla `/admin/solicitudes/:id/editar` («Editar la reserva de Bruno») con la estructura de los wireframes:
  - «← Solicitudes», la etiqueta de estado, el rango y el estudiante con su semestre;
  - un recuadro por ítem con «Quitar». Las unidades y los kits tienen un selector como tallas: la elegida en negro, el `quien` debajo de cada ocupada, las ocupadas no elegidas deshabilitadas, y el recuadro del choque si la elegida choca. Los ítems por cantidad tienen «−», el número y «+», hasta lo que haya libre. Los espacios solo tienen el nombre;
  - «Agregar un ítem», «Guardar cambios» y «Cancelar»;
  - «Cambios», que va a la derecha en una columna de 400 px desde 1024 px.
- **DEBE** deshabilitar «Quitar» cuando queda un solo ítem, con «No puedes quitar el único ítem. Si la reserva ya no sirve, recházala.» (en una aprobada, solo la primera frase).
- **DEBE** crear la pantalla `/admin/solicitudes/:id/agregar` («Agregar un ítem», «Libre el jue 3 dic · 09:00 – 13:00»), con las pestañas del catálogo (DD-08), tarjetas sin foto con el selector y el botón «Agregar #4 a la reserva». Debajo de cada unidad ocupada va `quien`, y la que ya está en la reserva dice «esta». Al agregar, vuelve a Editar con el ítem marcado «Nuevo».
- **DEBE** guardar los cambios solo con «Guardar cambios», que envía la lista completa con `PUT`. Los cambios sin guardar se conservan en memoria al ir a «Agregar un ítem» y volver, sin `localStorage`, y «Cancelar» los descarta sin preguntar. Mientras guarda, el botón dice «Guardando…» y nada se puede tocar (DD-05).
  - Con 200, vuelve a Solicitudes con «Guardaste los cambios de la reserva de Bruno.».
  - Con 409 o 400, muestra el mensaje de la API arriba, conserva los cambios y recarga el catálogo de la reserva.
  - Sin conexión, muestra «No se pudieron guardar los cambios. Revisa tu conexión y vuelve a intentarlo.».
- **DEBE** mostrar una reserva no editable como «Reserva de Elena»: el aviso de estado, los ítems sin controles, «Volver a Solicitudes» y «Cambios».
- **DEBE** poner los textos nuevos en `es.js` y `en.js` y agregar a DESIGN.md («Pantallas del producto · Admin») las dos pantallas y sus textos, citando DD-17.

### Criterios de aceptación

- **CA-20.1 (CA-4.2.1):** DADO una pendiente con la unidad #1 que choca con una aprobada y la #2 libre, CUANDO el admin guarda los ítems con la #2, ENTONCES responde 200, se llamó a `modificar_reserva` con la lista nueva y el id del admin, y la bandeja ya no trae el conflicto.
- **CA-20.2 (CA-4.2.2):** DADO que `modificar_reserva` responde `conflicto` con la reserva de Diego, CUANDO el admin guarda, ENTONCES responde 409 con «No se guardaron los cambios: la … choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.», con la hora en Ecuador aunque el servidor esté en UTC.
- **CA-20.3 (CA-4.2.3):** DADO una reserva con 3 ítems, CUANDO el admin guarda una lista con uno quitado y otro libre agregado, ENTONCES responde 200. Con una lista vacía, responde 400 «La reserva necesita al menos un ítem.» sin llamar a `modificar_reserva`. Con un ítem que no está en el catálogo o repetido, responde 400.
- **CA-20.4 (CA-4.2.4):** DADO que `modificar_reserva` responde `estado` con `retirada`, CUANDO el admin guarda, ENTONCES responde 409 con «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».». `GET /api/admin/reservas/:id` de una `devuelta` trae `editable: false`.
- **CA-20.5 (CA-4.2.5):** DADO una reserva con un evento de creación, uno de aprobación y uno de modificación de Santiago, CUANDO cualquier admin pide la reserva o la bandeja, ENTONCES `cambios` trae las tres líneas, de la más nueva a la más vieja, con quién, cuándo y su texto, y la bandeja trae `modificada: { por: "Santiago", en }`.
- **CA-20.6 (CA-4.2.6):** DADO un estudiante con sesión, CUANDO pide `PUT /api/admin/reservas/:id/items`, `GET /api/admin/reservas/:id` o su catálogo, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.».
- **CA-20.7 (dominio):** DADO eventos de cada tipo, CUANDO se llama a `describirEvento`, ENTONCES da los textos de la regla, incluidos «Cambió … #1 por la #2.» y «Cambió Avenger Steel Baby Stand de 3 a 2.». `ultimaModificacion` devuelve la última modificación o `null`.
- **CA-20.8 (BD, verificación):** DADO, en Supabase y dentro de una transacción con `rollback`, una pendiente con la unidad A y una aprobada de otra persona con la unidad B a menos de 30 min:
  - cambiar A por una unidad libre deja los ítems nuevos y un evento con `cambios` y `hecho_por`;
  - poner B responde `conflicto` y los ítems siguen iguales, sin evento nuevo;
  - una lista vacía responde `sin_items`;
  - una reserva `retirada` responde `estado`;
  - la misma lista responde `sin_cambios`, sin evento;
  - `anon` y `authenticated` no pueden ejecutar la función.
- **CA-20.9 (pantallas):** DADO los wireframes de `docs/specs/20-modificar-reserva/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Bandeja» y «Editar la reserva» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden, sin desplazamiento horizontal desde 320 px, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-20.1 a CA-20.6 | Tests en `test/admin-reservas.test.js` (o `test/admin-modificar.test.js`), con un doble de Supabase y `reloj` fijo |
| CA-20.7 | Tests en `test/dominio/bandeja.test.js` |
| CA-20.8 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/008_modificar_reserva.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-20.9 | Capturas con `npm run captura` y `--simular`, en `docs/specs/20-modificar-reserva/capturas/`, una por wireframe |
| Todos | `npm test` en verde |

### Fuera de alcance

- Cambiar las fechas o la nota de la reserva.
- Los correos al estudiante y a seguridad cuando se modifica una aprobada (S39). Se anota en «Pendientes» y en `docs/deuda-tecnica.md`.
- El bloqueo cruzado entre kits y sus componentes, y entre espacios y estaciones (CA-3.2.5 y CA-3.2.6, S1 y S2): la revisión de choques es la de la Spec 07.
- Que el estudiante modifique su reserva (S38): solo cancela.

### Archivos

`supabase/migrations/008_modificar_reserva.sql` · `supabase/verificaciones/008_modificar_reserva.sql` · `src/dominio/bandeja.js` · `src/routes/adminReservas.js` · `test/admin-reservas.test.js` · `test/dominio/bandeja.test.js` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/EditarReserva.jsx` · `client/src/pantallas/AgregarItem.jsx` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 21 · Mantener productos y unidades desde el panel
Lista: Hecho

- **Historia:** HU-2.2 · Mantener productos y unidades (CA-2.2.1 a CA-2.2.9). **Reglas:** RN-27, RN-28, RN-29, RN-30, RN-34, RN-42. **Supuestos:** S3, S13, S46, S48, S49, S50, S53, S54, S55. **Decisiones:** DD-05, DD-07, DD-08, DD-09, DD-10, DD-11, DD-15, DD-18. **Origen:** en la demo del 2 dic, el cliente pidió un formulario como el de Cuentas y no un Excel externo (D3).
- **Objetivo:** que el admin mantenga el catálogo desde el panel, también desde el celular:
  - crear un producto con sus unidades;
  - editar sus datos (en español y en inglés), su categoría, su nivel y sus fotos;
  - agregar unidades, cambiarles la serie y el estado, y darlas de baja sin perder su historial.
- **Depende de:** la migración 001 (estados, `unit_number`, `es_admin`, `admin gestiona`, vistas del estudiante), la Spec 04 (barra del panel, formulario de Cuentas), la Spec 06 (patrón de «Confirmar baja»), la Spec 07 (reservas, para la baja y «En uso») y la Spec 18 (`BarraPanel` con «Salir»). **Requisito previo:** el bucket público `catalogo` en Supabase Storage, con las fotos del demo (`catalogo_demo_estudiantes/LEEME.md`).
- **Pantallas:** wireframes aprobados en `docs/specs/21-productos-unidades/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/009_catalogo_admin.sql`; si la Spec 20 todavía no tomó el 008, se usa el número siguiente al mayor de la carpeta)**

- **DEBE** agregar a `products` la columna `nivel smallint`, nula o de 1 a 3 (S55), con `add column if not exists` y su `check`. Como las demás columnas de la 001, se pierde si se restaura `catalogo_demo.sql`, así que la migración se vuelve a correr después (S48).
- **DEBE** agregar a `product_images` un trigger `before insert` que rechace la foto si el producto ya tiene dos (RN-34), con `errcode = '23514'` y el mensaje «máximo dos fotos». No toca las tres fotos que ya traen tres productos del demo (S13).
- **DEBE** crear `crear_producto(p_nombre, p_nombre_en, p_descripcion, p_descripcion_en, p_categoria bigint, p_nivel smallint, p_unidades integer)`, `security definer`, con `set search_path = ''`, que devuelve el id. En una sola transacción:
  - inserta el producto con un `slug` único, sacado del nombre (sin tildes, en minúsculas, con guiones y `-2`, `-3`… si ya existe);
  - inserta `p_unidades` unidades (1 a 50), con `name` = nombre del producto, `status = 'disponible'` y el número del trigger `asignar_numero_unidad` (#1 a #N, S53).
- **DEBE** crear `dar_de_baja_unidad(p_asset_id bigint)`, `security definer`, que devuelve `jsonb`:
  1. bloquea la unidad (`for update`) y toma el candado de las aprobaciones (`reservas_aprobar`), para que nadie la apruebe mientras se da de baja;
  2. sin unidad, responde `no_existe`; si ya está de baja, `ya_baja`;
  3. si está en una reserva `pendiente` o `aprobada` cuyo `fin` no pasó, o en una `retirada`, responde `{ ok: false, motivo: 'en_reserva', reserva_id, inicio, estudiante_nombre }` con la que empieza antes;
  4. si no, pone `status = 'baja'` y responde `{ ok: true }`.

  La fila y sus `reserva_items` no se borran (S49).
- **DEBE** dar permiso de ejecutar las dos funciones solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/009_catalogo_admin.sql` con los casos de CA-21.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/productos.js`, funciones puras)**

- **DEBE** crear `validarProducto(cuerpo, { crear })`, que devuelve `{ datos }` o `{ detalles }` por campo:
  - «Escribe el nombre del producto.» (de 1 a 120 caracteres; `nombreEn` es opcional, con el mismo largo);
  - «Escribe una descripción.» (hasta 2000; `descripcionEn` es opcional);
  - «Elige una categoría.»;
  - «Elige un nivel de 1 a 3 o «Sin nivel».» (`nivel` es `null` o un entero de 1 a 3);
  - solo con `crear`, «Indica entre 1 y 50 unidades.».

  Los textos se recortan, y un texto opcional vacío se guarda como `null` (S50).
- **DEBE** crear `validarUnidad(cuerpo)`:
  - `serie` es opcional, hasta 60 caracteres, y vacía se guarda como `null`;
  - `estado` es `disponible`, `mantenimiento`, `dañado` o `extraviado`. Cualquier otro, incluidos `en uso` y `baja`, da «Elige un estado: Disponible, Mantenimiento, Dañado o Extraviado.» (RN-27).
- **DEBE** crear `resumenUnidades(unidades)`, que da el texto de la lista: «3 unidades · 1 en mantenimiento», «9 unidades · 1 dañada», «1 unidad». Las bajas no cuentan, y los estados que tienen unidades van en orden: mantenimiento, dañada, extraviada.

**API** (rutas bajo `/api/admin`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403. Escriben con la clave secreta, como el resto de la API)

- **DEBE** exponer `GET /api/admin/categorias`: `{ categorias: [{ id, nombre, grupo }] }`, ordenadas por nombre.
- **DEBE** exponer `GET /api/admin/productos?grupo=camaras|audio|luces|otros`, con los productos de ese grupo en orden alfabético (`localeCompare` en español):
  - cada uno trae `{ id, nombre, categoria, grupo, nivel, foto, tipo, resumen }`;
  - `tipo` es `unidad` o `cantidad` (DD-09), y `resumen` sale de `resumenUnidades` o es «Por cantidad · 18»;
  - un grupo que no existe responde 400.
- **DEBE** exponer `GET /api/admin/productos/:id`, con el producto y además:
  - las dos primeras fotos `[{ id, url }]`;
  - `unidades` sin las de baja: `[{ id, numero, serie, estado, enUsoPor }]`. `estado` es el de la tabla y `enUsoPor` es el primer nombre del estudiante si la unidad está en una reserva `retirada` (RN-27);
  - `bajas` (los números dados de baja);
  - `siguienteNumero` (el mayor número más uno, contando las bajas).

  Con un producto que no existe o un id que no es entero, responde 404 «No encontramos ese producto.».
- **DEBE** exponer `POST /api/admin/productos` (`validarProducto` con `crear`, después `crear_producto`), que responde 201 con el producto. Y `PATCH /api/admin/productos/:id`, que cambia solo los datos del producto, nunca sus unidades (CA-2.2.7). Los dos responden 400 con `detalles` si un campo no es válido, o si la categoría no existe.
- **DEBE** exponer las rutas de las unidades:
  - `POST /api/admin/productos/:id/unidades` con `{ serie }` crea una unidad `disponible` con el número siguiente y responde 201 (CA-2.2.2). Si dos admins agregan a la vez y choca el índice único `(product_id, unit_number)`, se reintenta una vez;
  - `GET /api/admin/unidades/:id` da la unidad con su producto y cuántas reservas tiene por estado, para «En 4 reservas (1 aprobada, 3 pasadas)»;
  - `PATCH /api/admin/unidades/:id` cambia `{ serie, estado }` con `validarUnidad` (CA-2.2.3, CA-2.2.7). Una unidad de baja responde 409 «Esta unidad está dada de baja y ya no se modifica.».
- **DEBE** exponer `POST /api/admin/unidades/:id/baja`, que llama a `dar_de_baja_unidad`:
  - `ok` → 200;
  - `en_reserva` → 409 «La #3 está en la reserva de Ana del jue 3 dic. Cámbiala en esa reserva antes de darla de baja.» (fecha en Ecuador, S36);
  - `ya_baja` → 409;
  - `no_existe` → 404.
- **DEBE** subir las fotos con una URL firmada de Storage, para que el cuerpo de la petición no lleve la imagen:
  - `POST /api/admin/productos/:id/fotos/subida` con `{ tipo }` (`image/jpeg` o `image/png`; si no, 400) responde con `{ ruta, token }` de `createSignedUploadUrl` en el bucket `catalogo`, con la ruta `productos/<id>/<uuid>.<ext>`. Si el producto ya tiene dos fotos, responde 409 «Cada producto tiene como máximo dos fotos. Quita una para agregar otra.» (CA-2.2.5);
  - `POST /api/admin/productos/:id/fotos` con `{ ruta }` registra la foto en `product_images`, con su URL pública y el siguiente `sort_order`. La primera es `is_primary`. Si el trigger la rechaza, responde el mismo 409. Una ruta que no es de ese producto responde 400;
  - `DELETE /api/admin/productos/:id/fotos/:fotoId` borra la fila y el archivo. Si se borró la principal, la otra pasa a ser la principal.
- **NO DEBE** dar de baja productos enteros, crear productos por cantidad ni cambiar `stock_items`, ni leer o mostrar el costo, el AIN o las notas internas de las unidades.

**Cliente**

- **DEBE** cambiar `BarraPanel` (DD-18):
  - en el celular, dos filas: el logo reducido y «Salir» arriba, y «Solicitudes», «Catálogo» y «Cuentas» abajo;
  - en la computadora, «Catálogo» va entre «Solicitudes» y «Cuentas».

  El cambio vale en todas las pantallas del panel, sin desplazamiento horizontal desde 320 px.
- **DEBE** crear las pantallas de los wireframes:
  - `/admin/catalogo`: la lista con las pestañas Cámaras, Audio, Luces y Otros, y «Nuevo producto». Las tarjetas se tocan enteras; desde 1024 px, la tabla;
  - `/admin/catalogo/nuevo` y `/admin/catalogo/:id/editar`: el formulario de una columna, de hasta 480 px;
  - `/admin/catalogo/:id`: el producto, con sus unidades y «Agregar la unidad #N». Desde 1024 px, los datos a la izquierda (400 px) y la tabla a la derecha;
  - `/admin/unidades/:id`: «Editar unidad», con el estado en cuatro opciones y «Dar de baja la unidad» al final;
  - `/admin/unidades/:id/baja`: «Dar de baja la unidad #3».
- **DEBE** mostrar los campos, ayudas y errores por campo como en el formulario de Cuentas: etiqueta arriba, ayuda debajo, y con error, borde, icono y mensaje. Los textos son los del README de los wireframes.
- **DEBE**, al crear con fotos, crear primero el producto y después subir cada foto: pide la URL firmada, sube el archivo con `uploadToSignedUrl` del cliente de Supabase (con la clave publicable, nunca la secreta) y la registra. Si una foto falla, el producto queda creado, y la pantalla del producto muestra «El producto se creó, pero no se pudo subir una foto. Vuelve a intentarlo desde «Editar producto».».
- **DEBE** deshabilitar «Agregar otra foto» con dos fotos y mostrar el aviso de RN-34. Mientras envía, los botones dicen «Creando…», «Guardando…», «Agregando…» o «Dando de baja…» (DD-05). Y debe mostrar los mensajes de éxito del README de los wireframes.
- **DEBE** mostrar el nivel como etiqueta («Nivel 2» o «Sin nivel») solo en el panel. **NO DEBE** usarlo para impedir reservas ni mostrarlo al estudiante mientras S55 no se confirme (CA-2.2.9).
- **DEBE** poner los textos nuevos en `es.js` y `en.js`, y agregar a DESIGN.md la sección «Catálogo» del panel, la barra en dos filas y los textos, citando DD-18.

### Criterios de aceptación

- **CA-21.1 (CA-2.2.1, CA-2.2.8, CA-2.2.9):** DADO un cuerpo con nombre «Zoom H6», descripción, la categoría Grabadoras y Mezcladoras, `nivel: 2` y `unidades: 4`, CUANDO el admin lo envía, ENTONCES responde 201 y se llamó a `crear_producto` con esos datos. Después, `GET /api/admin/productos?grupo=audio` lo trae con `nivel: 2` y «4 unidades».
- **CA-21.2 (validación):** DADO un cuerpo sin nombre, con `nivel: 4` y `unidades: 0`, CUANDO el admin lo envía, ENTONCES responde 400 con los tres mensajes en `detalles` y no llama a `crear_producto`. Un `nombreEn` vacío se guarda como `null`.
- **CA-21.3 (CA-2.2.2):** DADO la Tascam DR-05 con #1 a #3, CUANDO el admin agrega una unidad con la serie «18A0021», ENTONCES responde 201 con `numero: 4` y `estado: "disponible"`. Y si la #3 está de baja, la nueva sigue siendo la #4.
- **CA-21.4 (CA-2.2.3):** DADO una unidad `disponible`, CUANDO el admin la cambia a `mantenimiento`, `dañado`, `extraviado` y de vuelta a `disponible`, ENTONCES cada cambio responde 200. Con `en uso` o `baja`, responde 400 con el mensaje de `validarUnidad`.
- **CA-21.5 (CA-2.2.4):** DADO que `dar_de_baja_unidad` responde `ok`, CUANDO el admin da de baja la #3, ENTONCES responde 200 y `GET /api/admin/productos/:id` ya no la trae en `unidades`, pero sí en `bajas`. Con `en_reserva`, responde 409 con el mensaje que nombra la reserva.
- **CA-21.6 (CA-2.2.5):** DADO un producto con dos fotos, CUANDO el admin pide subir una tercera, ENTONCES responde 409 «Cada producto tiene como máximo dos fotos. Quita una para agregar otra.» y no pide URL firmada.
- **CA-21.7 (CA-2.2.7):** DADO la Tascam DR-40, CUANDO el admin cambia su nombre, descripción, categoría o nivel, o la serie de su #2, ENTONCES responde 200, se actualizó solo esa fila, y no se tocaron `assets.id` ni `reserva_items`.
- **CA-21.8 (CA-2.2.6, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/productos`, `/api/admin/unidades` o `/api/admin/categorias`, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.».
- **CA-21.9 (BD, CA-2.2.4, CA-2.2.5, CA-2.2.6, CA-2.2.7, CA-2.2.8):** DADO Supabase, dentro de una transacción con `rollback`:
  - `crear_producto` con 4 unidades deja #1 a #4 `disponible`, con un `slug` único;
  - una tercera foto en `product_images` falla;
  - `dar_de_baja_unidad` de una unidad con una reserva aprobada futura responde `en_reserva`, y de una con solo reservas pasadas, `ok`. Esta última deja la fila con `status = 'baja'`, fuera de `v_unidades_estudiante` y con sus `reserva_items` intactos;
  - cambiar la serie no cambia el `asset_id` de sus reservas;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, insertar o actualizar en `products` o `assets` falla (S54), y no se pueden ejecutar las funciones.
- **CA-21.10 (dominio):** DADO `validarProducto`, `validarUnidad` y `resumenUnidades`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los mensajes y textos exactos.
- **CA-21.11 (pantallas):** DADO los wireframes de `docs/specs/21-productos-unidades/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Catálogo», «Nuevo producto» y «Producto» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: la barra del panel cabe en dos filas a 320 px en Solicitudes, Catálogo y Cuentas, no hay desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-21.12 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea «Zoom H6» con 4 unidades y una foto, ENTONCES el estudiante lo ve en la pestaña Audio de su catálogo con la foto y las unidades #1 a #4. Después del recorrido, el producto de prueba se borra.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-21.1 a CA-21.8 | Tests en `test/admin-catalogo.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`) |
| CA-21.10 | Tests en `test/dominio/productos.test.js` |
| CA-21.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/009_catalogo_admin.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-21.11 | Capturas con `npm run captura` y `--simular`, en `docs/specs/21-productos-unidades/capturas/`, una por wireframe, más la barra a 320 px |
| CA-21.12 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas, y borrado del producto de prueba al terminar |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Dar de baja un producto entero.
- Crear productos por cantidad y cambiar sus existencias (DD-09).
- Kits (HU-2.3), espacios (HU-2.4), importar el Excel (HU-2.7) y la búsqueda (HU-4.10).
- Avisar de las reservas aprobadas afectadas cuando una unidad pasa a `dañado` o `extraviado`.
- Usar el nivel para impedir reservas (S55).

### Archivos

`supabase/migrations/009_catalogo_admin.sql` · `supabase/verificaciones/009_catalogo_admin.sql` · `src/dominio/productos.js` · `src/routes/adminCatalogo.js` · `src/app.js` · `test/admin-catalogo.test.js` · `test/dominio/productos.test.js` · `client/src/pantallas/Comunes.jsx` (`BarraPanel`) · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioProducto.jsx`, `Producto.jsx`, `Unidad.jsx`, `BajaUnidad.jsx`) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 22 · Mantener kits desde el panel
Lista: Hecho

- **Historia:** HU-2.3 · Mantener kits (CA-2.3.1 a CA-2.3.3). **Reglas:** RN-31, RN-42. **Supuestos:** S1, S13, S48, S50, S54. **Decisiones:** DD-05, DD-07, DD-08, DD-09, DD-11, DD-18, DD-19.
- **Objetivo:** que el admin mantenga los kits desde el panel, también desde el celular:
  - crear un kit con su nombre propio y lo que trae;
  - editar su nombre, su descripción y su foto;
  - separarlo, es decir, quitarle un componente para que se reserve suelto.
- **Depende de:**
  - la Spec 21: la sección «Catálogo» del panel (DD-18), `src/routes/adminCatalogo.js`, la subida de fotos con URL firmada y el formulario de producto, que este reutiliza;
  - la migración 001: la política `admin gestiona` en `kits` y `kit_items`, y `es_admin`;
  - la Spec 08: `v_kits` y `contenidoDe` en el catálogo del estudiante.
- **Pantallas:** wireframes aprobados en `docs/specs/22-kits/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/010_kits.sql`; si 008 o 009 todavía no están tomados, se usa el número siguiente al mayor de la carpeta)**

`kits` y `kit_items` ya tienen RLS, con lectura para todos y escritura solo del admin (migración 001). Esta migración no crea tablas.

- **DEBE** crear `guardar_kit(p_kit_id bigint, p_nombre text, p_descripcion text, p_descripcion_en text, p_componentes jsonb)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. `p_componentes` es `[{ "producto_id": 24, "cantidad": 1 }, …]`. En una sola transacción:
  1. con `p_kit_id` nulo, crea el kit; si no, bloquea el kit (`for update`), y si no existe responde `{ ok: false, motivo: 'no_existe' }`;
  2. si el nombre recortado está vacío o pasa de 120 caracteres, o si `p_componentes` está vacío, responde `{ ok: false, motivo: 'incompleto' }`;
  3. si otro kit tiene el mismo nombre (`lower(trim(name))`), responde `nombre_repetido`. Si un producto no existe o una cantidad no está entre 1 y 50, responde `componente_invalido`;
  4. si el kit editado tiene alguna fila de `kit_items` con `asset_id`, responde `unidades_fijas` y no lo cambia. Ninguno del demo la tiene;
  5. al crear, inserta en `kits` con un `slug` único sacado del nombre, como en `crear_producto` (`kit-sony-pxw-z90v-3`), `total_count = 1`, `available_count = 1` y `name_en` nulo (S50). Al editar, cambia el nombre (y su `slug`) y las descripciones;
  6. reescribe `kit_items`: borra las filas del kit e inserta una por producto, sumando las cantidades de un mismo producto repetido, con `source = 'panel'`;
  7. responde `{ ok: true, id, quitados: [<nombres de los productos que ya no están>] }`.
- **DEBE** crear `cambiar_foto_kit(p_kit_id bigint, p_ruta text, p_url text)`, `security definer`. Guarda `image_path` e `image_url` (o los pone en nulo, si `p_ruta` es nula) y devuelve la ruta anterior.
- **DEBE** dar permiso de ejecutar las dos funciones solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/010_kits.sql` con los casos de CA-22.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/kits.js`, funciones puras)**

- **DEBE** crear `validarKit(cuerpo)`, que devuelve `{ datos }` o `{ error, detalles }`:
  - `nombre`: «Escribe el nombre del kit.» (de 1 a 120 caracteres, recortado);
  - `descripcion` y `descripcionEn`: opcionales, hasta 2000 caracteres. Vacías se guardan como `null`;
  - `componentes`: «Agrega al menos un componente.» si viene vacío o no es una lista. Cada uno es `{ productoId, cantidad }`, con `productoId` entero y `cantidad` entera de 1 a 50; si no, «Cada componente lleva entre 1 y 50 piezas.». Un producto repetido se suma en una sola línea;
  - `error`, el resumen de arriba: «Falta el nombre y al menos un componente. El kit no se creó.», «Falta el nombre.» o «Falta al menos un componente.». Si el problema es otro: «Revisa los campos marcados.».
- **DEBE** crear `resumenKit(contenido)`, que da «2 productos · 2 piezas», «1 producto · 1 pieza» o «3 productos · 12 piezas». Las líneas del mismo producto se suman con `contenidoDe`, que se exporta de `src/dominio/catalogo.js` sin cambiarlo.

**API** (rutas bajo `/api/admin`, en `src/routes/adminCatalogo.js`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403)

- **DEBE** exponer `GET /api/admin/kits`, con los kits en orden alfabético (`localeCompare` en español): `[{ id, nombre, foto, contenido: [{ productoId, producto, cantidad }], resumen }]`.
- **DEBE** exponer `GET /api/admin/kits/:id`, con `{ id, nombre, descripcion, descripcionEn, foto, contenido: [{ productoId, producto, categoria, cantidad }] }`. Con un kit que no existe o un id que no es entero, responde 404 «No encontramos ese kit.».
- **DEBE** exponer `GET /api/admin/kits/productos`, para la lista «Agregar un producto»: `{ productos: [{ id, nombre, categoria }] }`, todos los productos en orden alfabético. Va antes de `/kits/:id`.
- **DEBE** exponer `POST /api/admin/kits` (201) y `PATCH /api/admin/kits/:id` (200), que validan con `validarKit` y llaman a `guardar_kit`. Responden el kit y `quitados`. Los motivos de la función se responden así:
  - `incompleto` → 400, como `validarKit`;
  - `nombre_repetido` → 400 con `detalles.nombre` «Ya hay un kit con ese nombre. Cambia el número o el modelo.»;
  - `componente_invalido` → 400 con `detalles.componentes` «Elige productos del catálogo, con entre 1 y 50 piezas cada uno.»;
  - `unidades_fijas` → 409 «Este kit tiene unidades asignadas y todavía no se edita desde el panel.»;
  - `no_existe` → 404.
- **DEBE** subir la foto del kit como las de producto (Spec 21):
  - `POST /api/admin/kits/:id/foto/subida` con `{ tipo }` (`image/jpeg` o `image/png`; si no, 400) responde `{ ruta, token }` en el bucket `catalogo`, con la ruta `kits/<id>/<uuid>.<ext>`;
  - `POST /api/admin/kits/:id/foto` con `{ ruta }` la registra con `cambiar_foto_kit`. Una ruta que no es de ese kit responde 400;
  - `DELETE /api/admin/kits/:id/foto` la quita.

  Al cambiar o quitar la foto, se borra el archivo anterior **solo si** su ruta empieza por `kits/<id>/`. Los kits del demo comparten fotos (#1 y #2 usan `478365.jpg`), y esas no se borran.
- **NO DEBE** borrar kits, asignar unidades fijas (`asset_id`) ni cambiar `reserva_items`. Tampoco el cálculo de disponibilidad del catálogo del estudiante, que sigue como hasta ahora: el bloqueo cruzado es de HU-3.2.

**Cliente**

- **DEBE** agregar la pestaña Kits al catálogo del panel, después de Otros. Con Kits activa, el botón primario dice «Nuevo kit» en lugar de «Nuevo producto» (DD-19). La pestaña activa va en la URL (`/admin/catalogo?pestana=kits`), para volver a ella después de crear o al tocar «← Catálogo».
- **DEBE** crear las pantallas de los wireframes:
  - la lista de kits: en el celular, tarjetas que se tocan enteras, con foto o «Sin foto» (DD-07), nombre y resumen; desde 1024 px, la tabla con Foto, Kit, Contenido (cortado con «…»), Piezas y «Ver kit»;
  - `/admin/kits/nuevo` y `/admin/kits/:id/editar`: el formulario de una columna, de hasta 480 px;
  - `/admin/kits/:id`: el kit con «Editar kit» y «Contenido (N)».
- **DEBE** armar los componentes en el formulario, sin llamar a la API hasta guardar:
  - «Agregar componente» agrega el producto elegido con cantidad 1, o le sube la cantidad si ya está;
  - «−» y «+» cambian la cantidad de 1 a 50, y en 1 «−» se ve deshabilitado;
  - «Quitar» lo saca y deja la línea gris «Quitaste <producto>. Se quita del kit al guardar.» con «Deshacer». En un kit nuevo, la línea no aparece.
- **DEBE** mostrar los errores como en el formulario de producto: arriba el resumen de `error`, y en cada campo su mensaje de `detalles`, con borde, icono y texto (CA-2.3.3). Mientras envía, los botones dicen «Creando kit…» o «Guardando…» (DD-05).
- **DEBE**, al crear con foto, crear primero el kit y después subir la foto, como en la Spec 21. Si la foto falla, el kit queda creado y su pantalla muestra «El kit se creó, pero no se pudo subir la foto. Vuelve a intentarlo desde «Editar kit».».
- **DEBE** mostrar los mensajes de éxito del README de los wireframes:
  - al crear, vuelve a la pestaña Kits con «Creaste KIT Sony PXW-Z90V #3 con 2 productos. Ya se ve en la pestaña Kits.», y el kit resaltado con borde de 2 px;
  - al guardar, vuelve al kit con «Guardaste los cambios de <kit>.» y, por cada producto de `quitados`, «<producto> ya se puede reservar suelto.». Debajo del contenido va «Ya no está en el kit: <productos>.».
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, el nombre del kit y de los productos no se traduce, S50) y agregar a DESIGN.md los kits del panel y sus textos, citando DD-19.

### Criterios de aceptación

- **CA-22.1 (CA-2.3.1):** DADO el cuerpo `{ nombre: "KIT Sony PXW-Z90V #3", componentes: [{ productoId: 24, cantidad: 1 }, { productoId: 28, cantidad: 1 }] }`, CUANDO el admin lo envía, ENTONCES responde 201 y se llamó a `guardar_kit` con esos datos. Después, `GET /api/admin/kits` lo trae con ese nombre, su contenido y «2 productos · 2 piezas».
- **CA-22.2 (CA-2.3.3):** DADO un cuerpo sin nombre y con `componentes: []`, CUANDO el admin lo envía, ENTONCES responde 400 con `error` «Falta el nombre y al menos un componente. El kit no se creó.» y los dos mensajes en `detalles`, y no llama a `guardar_kit`. Con solo el nombre vacío, `error` es «Falta el nombre.». Al editar (`PATCH`) vale lo mismo.
- **CA-22.3 (CA-2.3.2):** DADO un kit con Sony PXW-Z90V, Trípode Manfrotto MVH500A y Sony VPLL - Converter, CUANDO el admin lo guarda sin el lente, ENTONCES responde 200 con `quitados: ["Sony VPLL - Converter"]`, y `GET /api/admin/kits/:id` trae solo la cámara y el trípode.
- **CA-22.4 (validación):** DADO un nombre que ya usa otro kit, un producto que no existe o una cantidad de 0, CUANDO el admin envía el kit, ENTONCES responde 400 con el mensaje de cada caso en `detalles`. Un producto repetido en el cuerpo se envía sumado a `guardar_kit`.
- **CA-22.5 (unidades fijas):** DADO que `guardar_kit` responde `unidades_fijas`, CUANDO el admin edita ese kit, ENTONCES responde 409 con su mensaje.
- **CA-22.6 (foto):** DADO el KIT Sony PXW-Z90V #1 con la foto del demo `478365.jpg`, CUANDO el admin sube una foto nueva, ENTONCES `image_path` pasa a `kits/1/<uuid>.jpg` y no se borra `478365.jpg`. Con `tipo: "image/gif"`, responde 400.
- **CA-22.7 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/kits`, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-22.8 (dominio):** DADO `validarKit` y `resumenKit`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los mensajes y textos exactos.
- **CA-22.9 (BD, CA-2.3.1, CA-2.3.2, CA-2.3.3, S54):** DADO Supabase, dentro de una transacción con `rollback`:
  - `guardar_kit` crea «KIT Sony PXW-Z90V #3» con `slug` `kit-sony-pxw-z90v-3`, y `v_kits` lo trae con sus dos componentes;
  - volver a guardarlo sin el trípode deja en `v_kits` solo la cámara, y `quitados` nombra el trípode;
  - sin nombre o sin componentes responde `incompleto` y no crea nada; con un nombre repetido responde `nombre_repetido`;
  - un kit con una fila con `asset_id` responde `unidades_fijas` y queda igual;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, insertar en `kits` o `kit_items` falla, y no se pueden ejecutar las funciones.
- **CA-22.10 (pantallas):** DADO los wireframes de `docs/specs/22-kits/wireframes/`, CUANDO se capturan sus estados a 390 px (y la pestaña Kits y «Nuevo kit» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: las cinco pestañas caben a 320 px sin desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-22.11 (de punta a punta, CA-2.3.1 y CA-2.3.2):** DADO la app con Supabase, CUANDO el admin crea «KIT Prueba Z90V» con cámara, trípode y el Sony VPLL - Converter, y después le quita el lente, ENTONCES el estudiante ve el kit en su pestaña Kits solo con cámara y trípode, y puede agregar al carrito una unidad del Sony VPLL - Converter suelta. Después del recorrido, el kit de prueba se borra.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-22.1 a CA-22.7 | Tests en `test/admin-kits.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`) |
| CA-22.8 | Tests en `test/dominio/kits.test.js` |
| CA-22.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/010_kits.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-22.10 | Capturas con `npm run captura` y `--simular`, en `docs/specs/22-kits/capturas/`, una por wireframe, más las pestañas a 320 px |
| CA-22.11 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas, y borrado del kit de prueba al terminar |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Borrar un kit entero.
- Asignar unidades fijas a un kit (`kit_items.asset_id`, S1) y editar los kits que ya tengan alguna.
- El nombre en inglés del kit (`kits.name_en` queda nulo, S50).
- Avisar al admin de las reservas que tienen un kit cuyo contenido cambió.
- El bloqueo cruzado entre kits y sus componentes (HU-3.2, CA-3.2.5) y la disponibilidad del kit en el panel.

### Archivos

`supabase/migrations/010_kits.sql` · `supabase/verificaciones/010_kits.sql` · `src/dominio/kits.js` · `src/dominio/catalogo.js` (exportar `contenidoDe`) · `src/routes/adminCatalogo.js` · `test/admin-kits.test.js` · `test/dominio/kits.test.js` · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioKit.jsx`, `Kit.jsx`) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 23 · Mantener espacios y estaciones desde el panel
Lista: Hecho

- **Historia:** HU-2.4 · Mantener espacios (CA-2.4.1, CA-2.4.2 y CA-2.4.4; CA-2.4.3 ya lo cubre la Spec 09). **Reglas:** RN-13, RN-27, RN-32, RN-33, RN-42. **Supuestos:** S2, S48, S50, S51, S52, S53, S54. **Decisiones:** DD-05, DD-07, DD-08, DD-11, DD-18, DD-20.
- **Objetivo:** que el admin mantenga los espacios desde el panel, también desde el celular:
  - crear y editar un espacio con su nombre, su descripción (en español y en inglés) y su foto;
  - marcarlo como solo para profesores y admin, para que el estudiante no lo vea ni lo reserve;
  - agregarle estaciones (estación 1, 2…), que el estudiante reserva como unidades, aparte del espacio completo.
- **Depende de:**
  - la Spec 21: la sección «Catálogo» del panel (DD-18), `src/routes/adminCatalogo.js`, la subida de fotos con URL firmada y la pantalla de unidad;
  - la Spec 22: la pestaña Kits. Si todavía no está, Espacios va después de Otros;
  - la migración 001: `spaces` con RLS, `assets.space_id`, `asignar_numero_unidad` y `v_unidades_estudiante` con `space_id`;
  - las Specs 08, 09 y 12: el catálogo, la solicitud, Mis reservas y las etiquetas de los ítems.
- **Pantallas:** wireframes aprobados en `docs/specs/23-espacios/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/011_espacios.sql`; si los números anteriores todavía no están tomados, se usa el siguiente al mayor de la carpeta)**

`spaces` ya tiene RLS, con lectura para los usuarios con sesión y escritura solo del admin (migración 001). Esta migración no crea tablas.

- **DEBE** agregar a `products` la columna `space_id bigint references public.spaces(id)`, con un índice único donde no es nula: es el producto de las estaciones de un espacio. Se usa `add column if not exists`. Como `nivel` (Spec 21), se pierde si se restaura `catalogo_demo.sql`, y la migración se vuelve a correr después (S48).
- **DEBE** crear `agregar_estacion(p_space_id bigint, p_serie text)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. En una sola transacción:
  1. bloquea el espacio (`for update`). Si no existe o está de `baja`, responde `{ ok: false, motivo: 'no_existe' }`;
  2. busca el producto del espacio (`products.space_id`). Si no hay, lo crea con el nombre «Estación · <espacio>», un `slug` único y `category_id` nulo;
  3. inserta la unidad con `name = 'Estación'`, la serie (nula si viene vacía), `status = 'disponible'` y `space_id`. El trigger `asignar_numero_unidad` le da el número siguiente, contando las de baja (S53);
  4. responde `{ ok: true, id, numero }`.
- **DEBE** dar permiso de ejecutar la función solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/011_espacios.sql` con los casos de CA-23.9, dentro de una transacción con `rollback`.

**Dominio (funciones puras)**

- **DEBE** crear `validarEspacio(cuerpo)` en `src/dominio/espacios.js`, que devuelve `{ datos }` o `{ detalles }` por campo:
  - `nombre`: «Escribe el nombre del espacio.» (de 1 a 120 caracteres, recortado). `nombreEn` es opcional, con el mismo largo;
  - `descripcion` y `descripcionEn`: opcionales, hasta 2000 caracteres. Un texto opcional vacío se guarda como `null` (S50);
  - `soloProfesoresAdmin`: booleano, falso si no viene. Otro valor da «Indica si el espacio es solo para profesores y admin.».
- **DEBE** crear `resumenEstaciones(n)`: «Sin estaciones», «1 estación», «3 estaciones».
- **DEBE** cambiar `armarCatalogo` (`src/dominio/catalogo.js`):
  - una unidad con `space_id` es una estación: no entra en la pestaña de su producto, sino en `estaciones` del espacio, como `[{ id, numero, etiqueta: "Est. 2", estado }]`, ordenadas por número y con el mismo cálculo de estado que las unidades (RN-28, RN-29). Así, un producto de estaciones queda sin unidades y no aparece (CA-2.1.4);
  - cada espacio trae `estaciones` (vacío si no tiene) y `foto` (`image_url`, o `null`). Los espacios `solo_profesores_admin` y los de `baja` siguen sin aparecer, con sus estaciones (CA-2.4.2).
- **DEBE** cambiar `etiquetaItem` (`src/dominio/reservas.js`): una unidad con `espacio` da «Laboratorio MS-204 · estación 2». En `etiquetasDeItems` (bandeja) y en la solicitud (`src/dominio/solicitud.js`), una unidad con `space_id` usa el nombre de su espacio. Los mensajes de choque de una estación no llevan «La» delante: «Laboratorio MS-204 · estación 2 ya no está libre…» y «Laboratorio MS-204 · estación 2 está en mantenimiento…».

**API** (rutas de admin bajo `/api/admin`, en `src/routes/adminCatalogo.js`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403)

- **DEBE** exponer `GET /api/admin/espacios`, con los espacios que no están de `baja`, en orden alfabético: `[{ id, nombre, foto, soloProfesoresAdmin, estaciones, resumen }]`. `estaciones` cuenta las que no están de baja.
- **DEBE** exponer `GET /api/admin/espacios/:id`, con `{ id, nombre, nombreEn, descripcion, descripcionEn, foto, soloProfesoresAdmin }` y además:
  - `estaciones` sin las de baja: `[{ id, numero, serie, estado }]`;
  - `bajas` (los números dados de baja);
  - `siguienteNumero` (el mayor número más uno, contando las bajas, o 1).

  Con un espacio que no existe, de `baja` o con un id que no es entero, responde 404 «No encontramos ese espacio.».
- **DEBE** exponer `POST /api/admin/espacios` (201) y `PATCH /api/admin/espacios/:id` (200), que validan con `validarEspacio` y escriben en `spaces`:
  - un nombre repetido (`23505` en `spaces_name_key`) responde 400 con `detalles.nombre` «Ya hay un espacio con ese nombre.»;
  - al cambiar el nombre, se cambia también el del producto de sus estaciones («Estación · <nombre>»);
  - `PATCH` no toca `status` ni las reservas que ya tienen el espacio.
- **DEBE** exponer `POST /api/admin/espacios/:id/estaciones` con `{ serie }` (opcional, hasta 60 caracteres). Llama a `agregar_estacion` y responde 201 con `{ id, numero, estado: "disponible" }`, o 404 con `no_existe`. Si dos admins agregan a la vez y choca el índice único `(product_id, unit_number)`, se reintenta una vez.
- **DEBE** subir la foto del espacio como la del kit (Spec 22): `POST /api/admin/espacios/:id/foto/subida`, `POST /api/admin/espacios/:id/foto` y `DELETE /api/admin/espacios/:id/foto`, con rutas `espacios/<id>/<uuid>.<ext>` en el bucket `catalogo`. Guardan `image_path`, y al cambiar o quitar la foto se borra el archivo anterior solo si su ruta empieza por `espacios/<id>/`.
- **DEBE** cambiar las rutas de la Spec 21:
  - `GET /api/admin/productos` no trae los productos con `space_id`;
  - `GET /api/admin/unidades/:id` trae `espacio: { id, nombre }` si la unidad es una estación, para que su pantalla vuelva al espacio.
- **DEBE** cambiar el catálogo del estudiante y las etiquetas:
  - en `GET /api/catalogo` y en `POST /api/reservas`, `COLUMNAS.unidades` pide también `space_id` y `COLUMNAS.espacios` pide `image_path`. La foto se convierte en URL pública con `storage.from('catalogo').getPublicUrl`;
  - `leerNombres` (`src/routes/adminReservas.js`) pide `space_id` de las unidades. Así, la bandeja, Mis reservas y los correos dicen «Laboratorio MS-204 · estación 2».
- **NO DEBE** cambiar el estado de un espacio ni borrarlo, bloquear las estaciones cuando se reserva el espacio completo, ni al revés (S2, HU-3.2), ni leer `assets` para el estudiante (S51).

**Cliente**

- **DEBE** agregar la pestaña Espacios al catálogo del panel, después de Kits, con el botón primario «Nuevo espacio» (DD-20) y la pestaña en la URL (`?pestana=espacios`). Las seis pestañas se ven como en el catálogo del estudiante, sin desplazamiento horizontal de la página desde 320 px.
- **DEBE** crear las pantallas de los wireframes:
  - la lista: en el celular, tarjetas que se tocan enteras, con foto o «Sin foto» (DD-07), nombre, resumen de estaciones y la etiqueta «Solo profesores y admin»; desde 1024 px, la tabla con Foto, Espacio, Estaciones, «Quién lo reserva» y «Ver espacio»;
  - `/admin/espacios/nuevo` y `/admin/espacios/:id/editar`: el formulario de una columna, de hasta 480 px, con la casilla «Solo para profesores y admin» y su ayuda;
  - `/admin/espacios/:id`: el espacio, con quién lo reserva, «Editar espacio», «Estaciones (N)» y «Agregar la estación N». Desde 1024 px, los datos a la izquierda (400 px) y la tabla a la derecha.
- **DEBE** adaptar la pantalla de unidad (Spec 21) a una estación: vuelve con «← Laboratorio MS-204», su título es «Laboratorio MS-204 · estación 2», y después de guardar o dar de baja vuelve al espacio.
- **DEBE** mostrar los mensajes de éxito del README de los wireframes:
  - «Creaste <espacio>. Ya se ve en la pestaña Espacios.»;
  - «Guardaste los cambios de <espacio>.», más «Ya no aparece en el catálogo del estudiante.» o «Ya aparece en el catálogo del estudiante.» si cambió la casilla;
  - «Agregaste la estación 4 del Laboratorio MS-204.», con la estación resaltada con borde de 2 px.

  Mientras envía, los botones dicen «Creando…», «Guardando…» o «Agregando…» (DD-05).
- **DEBE** cambiar la tarjeta de espacio del catálogo del estudiante (CA-2.4.4):
  - si tiene estaciones, el selector como tallas «Qué reservas», con «Completo» y «Est. 1», «Est. 2»…; una estación en mantenimiento o en uso se ve pero no se elige, y dice por qué («mant.», «en uso»);
  - el botón dice «Agregar el espacio completo a la reserva» o «Agregar estación 2 a la reserva»;
  - una estación va al carrito como `{ tipo: "unidad", id }`, con la etiqueta «Laboratorio MS-204 · estación 2» en el carrito y en «Revisar y enviar»;
  - un espacio sin estaciones sigue como en la Spec 08, y si tiene foto, la muestra.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, el selector dice «Whole space» y «St. 2», y la etiqueta «<espacio> · station 2» usa el nombre en inglés del espacio si lo tiene, S50) y agregar a DESIGN.md los espacios del panel, las estaciones y el selector «Qué reservas», citando DD-20.

### Criterios de aceptación

- **CA-23.1 (CA-2.4.1):** DADO el cuerpo `{ nombre: "Sala de edición", descripcion: "…", soloProfesoresAdmin: false }`, CUANDO el admin lo envía, ENTONCES responde 201 y `GET /api/admin/espacios` lo trae con «Sin estaciones». Con `PATCH` a «Estudio de TV» con `nombreEn: "TV Studio"` y otra descripción, responde 200 y `GET /api/admin/espacios/:id` trae los datos nuevos.
- **CA-23.2 (validación):** DADO un cuerpo sin nombre, o con el nombre «H104», que ya existe, CUANDO el admin lo envía, ENTONCES responde 400 con «Escribe el nombre del espacio.» o «Ya hay un espacio con ese nombre.» en `detalles.nombre`. Un `nombreEn` vacío se guarda como `null`.
- **CA-23.3 (CA-2.4.2):** DADO el «Estudio de TV», CUANDO el admin lo marca con `soloProfesoresAdmin: true`, ENTONCES responde 200, `GET /api/catalogo` ya no lo trae en `espacios`, y `GET /api/admin/espacios` sí, con `soloProfesoresAdmin: true`.
- **CA-23.4 (CA-2.4.4, panel):** DADO el «Laboratorio MS-204» sin estaciones, CUANDO el admin agrega tres, ENTONCES cada una responde 201 con `numero` 1, 2 y 3, y `GET /api/admin/espacios/:id` las trae con `siguienteNumero: 4`. `GET /api/admin/productos` no trae el producto «Estación · Laboratorio MS-204».
- **CA-23.5 (CA-2.4.4, estudiante):** DADO el laboratorio con tres estaciones, CUANDO el estudiante pide `GET /api/catalogo`, ENTONCES el espacio trae `estaciones` con «Est. 1» a «Est. 3» y su estado, y ninguna pestaña de equipos trae el producto de las estaciones. Con `POST /api/reservas` con `{ tipo: "unidad", id: <estación 2> }` y el espacio completo en otra solicitud, las dos responden 201.
- **CA-23.6 (etiquetas):** DADO una reserva con la estación 2, CUANDO se arman las etiquetas en la bandeja, en Mis reservas o en un correo, ENTONCES dicen «Laboratorio MS-204 · estación 2».
- **CA-23.7 (foto):** DADO un espacio sin foto, CUANDO el admin sube una, ENTONCES `image_path` queda en `espacios/<id>/<uuid>.<ext>` y `GET /api/catalogo` trae su URL pública en `foto`. Con `tipo: "image/gif"`, responde 400.
- **CA-23.8 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/espacios`, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-23.9 (BD, CA-2.4.2, CA-2.4.4, S54):** DADO Supabase, dentro de una transacción con `rollback`:
  - `agregar_estacion` dos veces en el Laboratorio MS-204 crea un solo producto «Estación · Laboratorio MS-204» y las unidades #1 y #2 `disponible`, con `space_id`, que se ven en `v_unidades_estudiante`;
  - con la #2 de baja, la siguiente es la #3;
  - con un espacio de `baja`, responde `no_existe`;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, actualizar `spaces` falla y no se puede ejecutar la función.
- **CA-23.10 (dominio):** DADO `validarEspacio`, `resumenEstaciones`, `armarCatalogo` y `etiquetaItem`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y textos exactos. Los tests del catálogo de la Spec 08 siguen pasando.
- **CA-23.11 (pantallas):** DADO los wireframes de `docs/specs/23-espacios/wireframes/`, CUANDO se capturan sus estados a 390 px (y la pestaña Espacios, «Editar espacio» y el laboratorio también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además, a 320 px no hay desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-23.12 (de punta a punta):** DADO la app con Supabase, CUANDO el admin agrega dos estaciones al «Laboratorio MS-204» y marca el «Estudio de TV» como solo para profesores y admin, ENTONCES el estudiante ya no ve el Estudio de TV y envía una solicitud con la estación 2, que la bandeja muestra como «Laboratorio MS-204 · estación 2». Después del recorrido, se desmarca el Estudio de TV y se dan de baja las estaciones de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-23.1 a CA-23.8 | Tests en `test/admin-espacios.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`), y en `test/catalogo.test.js` y `test/reservas.test.js` para el estudiante |
| CA-23.10 | Tests en `test/dominio/espacios.test.js` y en los del catálogo y las reservas |
| CA-23.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/011_espacios.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-23.11 | Capturas con `npm run captura` y `--simular`, en `docs/specs/23-espacios/capturas/`, una por wireframe, más la pestaña a 320 px |
| CA-23.12 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas. Al terminar, se deja el catálogo como estaba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El bloqueo cruzado entre el espacio completo y sus estaciones (S2, HU-3.2, CA-3.2.6).
- Cambiar el estado de un espacio (mantenimiento o baja) y borrarlo.
- La reserva del admin con espacios solo para profesores (HU-4.5).
- Avisar al admin de las solicitudes de estudiantes que ya tenían un espacio cuando se marcó como solo para profesores y admin.
- La lista de espacios y estaciones del cliente (revisión de catálogos, preguntas 9 a 11): los cinco del Excel siguen como en S52.

### Archivos

`supabase/migrations/011_espacios.sql` · `supabase/verificaciones/011_espacios.sql` · `src/dominio/espacios.js` · `src/dominio/catalogo.js` · `src/dominio/reservas.js` · `src/dominio/bandeja.js` · `src/dominio/solicitud.js` · `src/routes/adminCatalogo.js` · `src/routes/catalogo.js` · `src/routes/adminReservas.js` · `test/admin-espacios.test.js` · `test/dominio/espacios.test.js` · `test/catalogo.test.js` · `test/reservas.test.js` · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioEspacio.jsx`, `Espacio.jsx`, `Unidad.jsx`) · la tarjeta de espacio y el carrito del catálogo del estudiante · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 24 · Configurar el horario, los feriados y los horarios especiales
Lista: Por hacer

- **Historia:** HU-2.6 · Configurar horarios y feriados (CA-2.6.1 a CA-2.6.6). **Reglas:** RN-08, RN-09, RN-10, RN-11, RN-14, RN-42. **Supuestos:** S8, S21, S36, S37, S51, S54, S57. **Decisiones:** DD-05, DD-10, DD-11, DD-18, DD-20, DD-21. Paga DT-03 y DT-04.
- **Objetivo:** que el admin configure desde el panel, también desde el celular:
  - el horario general de la bodega;
  - el fin del semestre en curso;
  - los feriados;
  - un horario especial por producto o por espacio (por ejemplo, un espacio que abre los sábados).

  El servidor valida cada reserva con el horario que le toca a cada ítem. El estudiante ve al elegir las fechas qué días solo abren espacios.
- **Depende de:**
  - la migración 005: `configuracion_bodega` y `feriados`, con RLS;
  - la Spec 02: `validarRango`;
  - las Specs 08 y 09: `GET /api/horario`, `GET /api/catalogo`, `POST /api/reservas`, «Tus fechas» y la tarjeta del catálogo;
  - las Specs 21 y 23: las pantallas de producto y de espacio, y `src/routes/adminCatalogo.js`.
- **Pantallas:** wireframes aprobados en `docs/specs/24-horarios/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/013_horarios.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** agregar el horario general a `configuracion_bodega`, con `add column if not exists` y valores por defecto iguales a los de hoy (CA-2.6.1):
  - `dias smallint[] not null default '{1,2,3,4,5}'`;
  - `desde text not null default '08:30'`;
  - `hasta text not null default '17:00'`.

  Lleva restricciones `check`, que se quitan y se vuelven a crear por nombre:
  - las horas cumplen `^([01][0-9]|2[0-3]):(00|30)$`;
  - `hasta > desde`;
  - `dias` no está vacío y solo tiene valores de 1 (lunes) a 7 (domingo).
- **DEBE** crear `horarios_especiales` con:
  - `id bigint generated by default as identity primary key`;
  - `product_id bigint` y `space_id bigint`, con exactamente uno de los dos lleno (`check (num_nonnulls(product_id, space_id) = 1)`);
  - `dias smallint[]`, `desde text` y `hasta text`, con las mismas restricciones que el horario general.

  Cada fila es un tramo. Además:
  - las claves foráneas a `products` y a `spaces` llevan `on delete cascade`;
  - la de `products` se quita y se vuelve a crear: `catalogo_demo.sql` borra `products` en cascada (S48). Antes de crearla, se borran los tramos cuyo producto ya no existe;
  - lleva índices por `product_id` y por `space_id`;
  - tiene RLS, con lectura para `authenticated` y escritura solo del admin (`public.es_admin()`, S54), con una política por acción, como en la migración 005.
- **DEBE** crear `guardar_horario_especial(p_product_id bigint, p_space_id bigint, p_tramos jsonb)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. En una sola transacción:
  1. bloquea el producto o el espacio (`for update`). Si no existe, está de `baja` o es un producto de estaciones (`products.space_id` no nulo), responde `{ ok: false, motivo: 'no_existe' }`;
  2. borra sus tramos;
  3. inserta los de `p_tramos` (`[{ dias, desde, hasta }]`). Con `[]`, el ítem vuelve al horario general.

  Responde `{ ok: true }`. Las restricciones `check` son la última barrera, pero la API valida antes.
- **DEBE** dar permiso de ejecutar la función solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/013_horarios.sql` con los casos de CA-24.10, dentro de una transacción con `rollback`.

**Dominio (funciones puras, en `src/dominio/horario.js`)**

- **DEBE** crear `validarTramo({ dias, desde, hasta })`, que devuelve `{ datos }` o `{ detalles }` por campo:
  - `dias`: un arreglo sin repetidos de enteros de 1 a 7, ordenado al devolverlo. Si está vacío: «Marca al menos un día.»;
  - `desde` y `hasta`: `HH:MM` de 00:00 a 23:30, en punto o y media. Si no: «Usa una hora en punto o y media: 08:30.»;
  - con las dos horas válidas y `hasta <= desde`, `hasta` dice «Pon un fin después del inicio.» (CA-2.6.5).
- **DEBE** crear `validarHorarioEspecial(tramos)`: de 1 a 7 tramos, cada uno con `validarTramo`. Los detalles van con la clave `tramo<N>.<campo>` (`tramo2.hasta`), con N desde 1. Un día que está en dos tramos da, en el segundo, `dias`: «El sáb ya está en el tramo 1.».
- **DEBE** crear `abreEn(tramos, instante, feriados)`: verdadero si, en hora de Ecuador (S36), la fecha no es feriado y algún tramo tiene ese día de la semana y una hora entre `desde` y `hasta`, los dos incluidos. **Un feriado cierra también los horarios especiales** (DD-21).
- **DEBE** crear `textoHorario(tramos)`, por ejemplo «lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00»:
  - tres o más días seguidos van como «lun a vie»;
  - los sueltos van con comas y «y» («lun, mié y vie»);
  - en inglés, «Mon–Fri · 08:30 – 17:00 and Sat · 09:00 – 13:00».

  La función recibe el idioma, o vive en el cliente: la versión en inglés no se arma en el servidor.
- **DEBE** cambiar `validarRango` (Spec 02):
  - `contexto.horario` sigue siendo el horario general, que ahora llega de la base de datos;
  - el nuevo `contexto.especiales`, una lista de tramos, abre los días y horas que el general cierra. Una hora vale si la abre el general o algún tramo especial;
  - si no la abre ninguno, los mensajes son los de hoy («La bodega no atiende los fines de semana.», «La bodega atiende de 08:30 a 17:00.»…), calculados con el general;
  - sin `especiales`, se comporta como hoy, y los tests de la Spec 02 siguen pasando.
- **DEBE** cambiar `armarCatalogo` para recibir `{ horario, especiales, feriados, rango }`. Cada ítem tiene su horario: el de su producto, el de su espacio (las estaciones usan el de su espacio) o el general. Los kits usan el general. Con eso:
  - un ítem con el horario general que no abre en el retiro o en la devolución **no aparece**;
  - un ítem con horario especial lleva `horario` (sus tramos). Si no abre en el retiro o en la devolución, lleva además `fueraDeHorario: true` y no se puede agregar;
  - la respuesta lleva `soloEspacios: true` cuando el horario general no abre en el retiro o en la devolución y todo lo que aparece son espacios. Las pestañas que quedan vacías no se mandan.
- **DEBE** cambiar `revisarItems` (`src/dominio/solicitud.js`): un ítem que no abre en el retiro o en la devolución se rechaza con un 400 que lo nombra: «Sala de sonido se retira y devuelve lun a vie · 14:00 – 17:00. Cambia las fechas o quítala de la reserva.». Con el horario general: «Tascam DR-40 #2 no se retira ni se devuelve en esas fechas.» (CA-2.6.4).

**API**

- **DEBE** cambiar `leerCalendario` (`src/routes/catalogo.js`) para leer también `dias`, `desde` y `hasta` de `configuracion_bodega`, y los tramos de `horarios_especiales` de los ítems que ve el estudiante: productos de `v_catalogo_estudiante` y espacios que no son `solo_profesores_admin` ni están de `baja`.
- **DEBE** cambiar `GET /api/horario`: responde `{ horario, feriados, finSemestre, especiales }`, donde `especiales` es `[{ tipo: "producto" | "espacio", dias, desde, hasta }]`, sin ids ni nombres. El horario general sale de la base de datos, no de la constante.
- **DEBE** usar en `GET /api/catalogo` y en `POST /api/reservas` el horario general de la base de datos y los especiales, con `validarRango`, `armarCatalogo` y `revisarItems`.
- **DEBE** exponer las rutas de admin bajo `/api/admin`, todas con `requerirSesion` y `requerirAdmin` (un estudiante recibe 403), en un router nuevo, `src/routes/adminHorario.js`:
  - `GET /api/admin/horario` responde `{ horario: { dias, desde, hasta }, finSemestre, feriados: [{ fecha, nombre }] }`. Los feriados son los de hoy en adelante, en hora de Ecuador y ordenados por fecha;
  - `PUT /api/admin/horario/general` recibe `{ dias, desde, hasta }` y valida con `validarTramo`. Responde 200 o 400 con «El horario general no se guardó.» y `detalles`;
  - `PUT /api/admin/horario/semestre` recibe `{ finSemestre: "AAAA-MM-DD" }`. Una fecha que no existe da `detalles.finSemestre` «Elige una fecha válida.», y una fecha pasada, «Elige una fecha que todavía no haya pasado.». Cambiarla no toca las reservas que ya existen;
  - `POST /api/admin/feriados` recibe `{ fecha, nombre }` y responde 201. El nombre es obligatorio («Escribe el nombre del feriado.», hasta 80 caracteres). Una fecha que ya es feriado (`23505`) da `detalles.fecha` «Ese día ya es feriado.»;
  - `DELETE /api/admin/feriados/:fecha` responde 204, o 404 «No encontramos ese feriado.».
- **DEBE** exponer el horario especial en `src/routes/adminCatalogo.js`:
  - `GET /api/admin/productos/:id/horario` y `GET /api/admin/espacios/:id/horario` responden `{ tramos }`: `[]` si el ítem usa el general;
  - `PUT` en las mismas rutas recibe `{ tramos }`, valida con `validarHorarioEspecial` y llama a `guardar_horario_especial`. Un error de validación responde 400 con «El horario no se guardó. Revisa el tramo 2.», nombrando el primer tramo con error;
  - `DELETE` en las mismas rutas vuelve al general (llama a la función con `[]`) y responde 204;
  - si la función responde `no_existe`, se responde 404 «No encontramos ese producto.» o «No encontramos ese espacio.»;
  - `GET /api/admin/productos/:id` y `GET /api/admin/espacios/:id` traen también `tramos`.
- **NO DEBE**:
  - validar el horario en las reservas que hace o edita el admin (Spec 20, HU-4.5): el admin puede salirse del horario;
  - cambiar las reservas que ya existen al guardar un horario, un feriado o el fin de semestre;
  - leer `assets` para el estudiante (S51).

**Cliente**

- **DEBE** agregar el enlace «Horario» a la barra del panel, después de «Cuentas», con la ruta `/admin/horario`. En el celular va en la segunda fila y cabe desde 320 px sin desplazamiento horizontal (DD-10, DD-18, DD-21).
- **DEBE** crear las pantallas de los wireframes:
  - `/admin/horario`: «Horario general», «Fin de semestre» y «Feriados (N)», cada bloque con su botón secundario. Desde 1024 px, dos columnas (480 px a la izquierda y la tabla de feriados a la derecha), centradas en un máximo de 1200 px;
  - la sección «Horario especial» en las pantallas de producto y de espacio, debajo de «Editar …»;
  - `/admin/catalogo/:id/horario` y `/admin/espacios/:id/horario`: el formulario por tramos, de hasta 480 px. Al crear el primer horario especial, el tramo 1 empieza igual al general. Los días que ya están en otro tramo se ven deshabilitados.
- **DEBE** mostrar los mensajes del README de los wireframes:
  - éxito: «Agregaste el feriado del viernes 25 de diciembre. Ese día no se puede elegir para retirar ni para devolver.», con el feriado nuevo resaltado con borde de 2 px; «Guardaste el fin de semestre: viernes 8 de enero. Ninguna reserva puede terminar después.»; y «Guardaste el horario general.» y «Guardaste el horario especial de Estudio Podcast.»;
  - errores: arriba del bloque o del formulario, con el error de cada campo debajo de él (DESIGN.md, «Campo»).

  Mientras envía, los botones dicen «Guardando…» o «Agregando…» (DD-05).
- **DEBE** cambiar «Tus fechas» (`proximosDias` y `franjas` de `client/src/reserva/fechas.js`):
  - un feriado sigue «cerrado»;
  - un día que el general abre muestra las franjas del general más las de los tramos especiales de ese día;
  - un día que el general cierra y que solo abren tramos de espacios se puede elegir, dice «solo esp.» y muestra solo esas franjas, con el aviso gris «El sáb 5 dic solo hay espacios disponibles, de 09:00 a 13:00.»;
  - un día que el general cierra y que abre algún tramo de un producto se puede elegir, sin etiqueta;
  - si no lo abre ninguno, sigue «cerrado» (CA-2.6.6).

  Debajo de la cuadrícula, si algún día dice «solo esp.», va la ayuda «"solo esp.": ese día solo abre algún espacio, no se retiran equipos.».
- **DEBE** cambiar el catálogo del estudiante:
  - con `soloEspacios`, muestra solo las pestañas que llegan, con el aviso «El sáb 5 dic solo hay espacios disponibles. Para llevar equipos, elige un día de lunes a viernes.»;
  - la tarjeta de un ítem con `horario` dice «Horario: <textoHorario>»;
  - con `fueraDeHorario`, la tarjeta lleva la píldora «fuera de horario», la línea «Tus fechas no caen en ese horario.» y el botón deshabilitado «Fuera de su horario».
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés: «Schedule», «Holidays», «End of semester», «Special schedule», «spaces only», «outside hours»…) y agregar a DESIGN.md la sección «Horario» del panel, el horario especial, «solo esp.» en el selector de hora y la píldora «fuera de horario», citando DD-21.
- **DEBE** pasar DT-03 y DT-04 a «Pagada» en `docs/deuda-tecnica.md`, con esta spec.

### Criterios de aceptación

- **CA-24.1 (CA-2.6.1):** DADO la base de datos recién migrada, CUANDO se pide `GET /api/horario` o `GET /api/admin/horario`, ENTONCES el horario es `{ dias: [1,2,3,4,5], desde: "08:30", hasta: "17:00" }`, y un retiro el `jue 3 dic · 08:30` sigue siendo válido.
- **CA-24.2 (CA-2.6.5, general):** DADO el admin, CUANDO envía `{ dias: [1,2,3,4,5], desde: "08:45", hasta: "08:00" }` o `dias: []`, ENTONCES responde 400 con «Usa una hora en punto o y media: 08:30.» en `detalles.desde`, «Marca al menos un día.» en `detalles.dias` o, con `desde: "09:00", hasta: "08:00"`, «Pon un fin después del inicio.» en `detalles.hasta`. Nada se guarda. Con `hasta: "16:00"`, responde 200 y un retiro a las 16:30 da «La bodega atiende de 08:30 a 16:00.».
- **CA-24.3 (CA-2.6.2):** DADO el admin, CUANDO agrega `{ fecha: "2026-12-25", nombre: "Navidad" }`, ENTONCES responde 201, y `GET /api/catalogo` y `POST /api/reservas` con un retiro o una devolución el 25 dic responden 400 con «La bodega no atiende ese día porque es feriado.». Agregarlo otra vez da «Ese día ya es feriado.». Después de `DELETE`, el día vuelve a abrir.
- **CA-24.4 (CA-2.6.3):** DADO el admin, CUANDO guarda `finSemestre: "2027-01-08"`, ENTONCES responde 200, una devolución el `vie 8 ene` vale y una el `lun 11 ene` da «Puedes reservar hasta el viernes 8 de enero.». Con una fecha pasada, responde 400.
- **CA-24.5 (CA-2.6.5, especial):** DADO el admin, CUANDO guarda para el Estudio Podcast los tramos `[{ dias: [1,2,3,4,5], desde: "08:30", hasta: "17:00" }, { dias: [6, 5], desde: "09:15", hasta: "09:00" }]`, ENTONCES responde 400 con «El horario no se guardó. Revisa el tramo 2.» y, en `detalles`, `tramo2.dias` («El vie ya está en el tramo 1.»), `tramo2.desde` y `tramo2.hasta`. Nada se guarda.
- **CA-24.6 (CA-2.6.4):** DADO la Sala de sonido con el tramo `lun a vie · 14:00 – 17:00`, CUANDO el estudiante pide el catálogo del `jue 3 dic · 09:00 – 13:00`, ENTONCES la sala aparece con `horario` y `fueraDeHorario: true`, y `POST /api/reservas` con ella responde 400 con «Sala de sonido se retira y devuelve lun a vie · 14:00 – 17:00. Cambia las fechas o quítala de la reserva.». Con `14:00 – 17:00`, se puede reservar. Un ítem sin horario especial usa el general.
- **CA-24.7 (CA-2.6.6):** DADO el Estudio Podcast con los tramos `lun a vie · 08:30 – 17:00` y `sáb · 09:00 – 13:00`, CUANDO el estudiante pide el catálogo del `sáb 5 dic · 09:00 – 13:00`, ENTONCES `validarRango` lo acepta, la respuesta trae `soloEspacios: true` y solo la pestaña Espacios, con el Podcast, y ningún equipo ni kit. `GET /api/horario` trae el tramo con `tipo: "espacio"`. Sin ningún tramo el sábado, el mismo rango da «La bodega no atiende los fines de semana.».
- **CA-24.8 (feriado sobre especial):** DADO el Estudio Podcast abierto los sábados y el `sáb 26 dic` como feriado, CUANDO el estudiante pide ese día, ENTONCES responde 400 con el mensaje de feriado (DD-21).
- **CA-24.9 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/horario`, `/api/admin/feriados` o de horario especial, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-24.10 (BD):** DADO Supabase, dentro de una transacción con `rollback`:
  - `configuracion_bodega` tiene `{1,2,3,4,5}`, `08:30` y `17:00`, y actualizarla con `desde = '08:45'` o `hasta = '08:00'` falla por la restricción;
  - `guardar_horario_especial` con dos tramos en el Estudio Podcast deja dos filas, y con `[]`, ninguna;
  - con un espacio de `baja` o un producto de estaciones, responde `no_existe`;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, insertar en `horarios_especiales` o en `feriados` falla y no se puede ejecutar la función.
- **CA-24.11 (dominio):** DADO `validarTramo`, `validarHorarioEspecial`, `abreEn`, `textoHorario`, `validarRango` con `especiales`, `armarCatalogo` y `revisarItems`, CUANDO se prueban con los casos de las reglas (incluidos un tramo de madrugada `00:00 – 06:00`, S21, y la hora en otra zona, S36), ENTONCES dan los datos y textos exactos. Los tests de las Specs 02, 08 y 09 siguen pasando.
- **CA-24.12 (pantallas):** DADO los wireframes de `docs/specs/24-horarios/wireframes/`, CUANDO se capturan sus estados a 390 px (y Horario y el Estudio Podcast también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además, a 320 px la barra del panel con cuatro enlaces no tiene desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-24.13 (de punta a punta):** DADO la app con Supabase, CUANDO el admin:
  - le da al Estudio Podcast un tramo los sábados de 09:00 a 13:00;
  - agrega un feriado de prueba un martes;
  - confirma el fin de semestre,

  ENTONCES el estudiante ve el sábado con «solo esp.», elige 09:00 – 13:00, solo ve el Podcast, envía la solicitud, y ve el martes «cerrado». Después del recorrido, se quitan el tramo, el feriado y la solicitud de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-24.1 a CA-24.9 | Tests en `test/admin-horario.test.js`, con un doble de Supabase (tablas y `rpc`), y en `test/catalogo.test.js` y `test/reservas.test.js` para el estudiante |
| CA-24.11 | Tests en `test/dominio/horario.test.js` y en los del catálogo y la solicitud |
| CA-24.10 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/013_horarios.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-24.12 | Capturas con `npm run captura` y `--simular`, en `docs/specs/24-horarios/capturas/`, una por wireframe, más la barra del panel a 320 px |
| CA-24.13 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas. Al terminar, se deja todo como estaba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El horario real de los espacios que abren los sábados y quién entrega ese día (S57), y el de las computadoras de la sala de edición (S21): los carga el admin cuando el cliente los dé.
- El horario propio de un kit o de una unidad. Los kits usan el general, aunque traigan un producto con horario especial.
- Avisar al estudiante o al admin de las reservas que ya existen y que quedan fuera de un horario, de un feriado o del fin de semestre nuevos.
- Validar el horario en las reservas que hace o edita el admin (HU-4.5, Spec 20).
- Feriados que se repiten cada año: se cargan uno por uno.

### Archivos

`supabase/migrations/013_horarios.sql` · `supabase/verificaciones/013_horarios.sql` · `src/dominio/horario.js` · `src/dominio/catalogo.js` · `src/dominio/solicitud.js` · `src/routes/catalogo.js` · `src/routes/reservas.js` · `src/routes/adminHorario.js` · `src/routes/adminCatalogo.js` · `src/app.js` · `test/admin-horario.test.js` · `test/dominio/horario.test.js` · `test/catalogo.test.js` · `test/reservas.test.js` · `client/src/pantallas/admin/` (`Horario.jsx`, `HorarioEspecial.jsx`, `Producto.jsx`, `Espacio.jsx`) · `client/src/pantallas/Comunes.jsx` (barra del panel) · `client/src/pantallas/Fechas.jsx` · `client/src/pantallas/Catalogo.jsx` · `client/src/reserva/fechas.js` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 25 · Bloqueo cruzado entre kits, unidades, espacios y estaciones
Lista: Por hacer

- **Historia:** HU-3.2 · Ver lo disponible en mis fechas (CA-3.2.5 y CA-3.2.6; el resto lo cubre la Spec 08). **Reglas:** RN-13, RN-17, RN-18, RN-27, RN-28, RN-31, RN-33. **Supuestos:** S1, S2, S17, S35, S51. **Decisiones:** DD-09, DD-16, DD-17, DD-20, DD-22. Paga DT-05, DT-53 y la parte de DT-52 sobre el bloqueo cruzado.
- **Objetivo:** que nada se preste dos veces aunque se pida de dos formas:
  - un kit ocupa unidades concretas de sus componentes, y una unidad ocupada deja sin poder agregar a los kits que la necesitan (S1);
  - el espacio completo ocupa sus estaciones, y una estación ocupada deja sin poder agregar el espacio completo (S2).

  Al aprobar un kit, el servidor le asigna las unidades. El estudiante ve lo que queda libre y el admin no puede aprobar dos reservas que se pisan.
- **Depende de:**
  - la Spec 07: `ocupacion`, `conflictos_reserva` y `cambiar_estado_reserva`;
  - la Spec 20: `modificar_reserva` y «Editar la reserva»;
  - las Specs 22 y 23: kits, estaciones y la tarjeta de espacio con «Qué reservas»;
  - la Spec 24, solo por el número de la migración y la barra del panel con «Horario». Si todavía no está, esta spec usa el número siguiente al mayor de la carpeta.
- **Pantallas:** wireframes aprobados en `docs/specs/25-bloqueo-cruzado/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/014_bloqueo_cruzado.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** crear `reserva_kit_piezas`, con:
  - `id bigint generated by default as identity primary key`;
  - `reserva_item_id bigint not null references public.reserva_items(id) on delete cascade`;
  - `asset_id bigint` o `product_id bigint` con `cantidad integer not null default 1 check (cantidad > 0)`, con exactamente uno de los dos lleno.

  Cada fila es una pieza asignada a un ítem `kit` de una reserva aprobada:
  - las claves foráneas a `assets` y a `products` se quitan y se vuelven a crear después de borrar las filas huérfanas, porque `catalogo_demo.sql` borra esas tablas en cascada (S48);
  - un índice único `(reserva_item_id, asset_id)` donde `asset_id` no es nulo;
  - RLS activo, con lectura solo del admin (`public.es_admin()`, S54) y sin escritura para `authenticated`. Solo escriben las funciones.
- **DEBE** cambiar `ocupacion` (`create or replace`, misma firma y mismas columnas) para que, además de lo de hoy, devuelva por cada pieza de un kit de una reserva aprobada o retirada una fila `tipo = 'unidad'` (con `asset_id`) o `tipo = 'cantidad'` (con `product_id` y `cantidad`), con el `kit_id` de su kit. Así, el catálogo y `revisarItems` ven «en uso» una unidad dentro de un kit sin cambios en su lectura (CA-3.2.5).
- **DEBE** reemplazar `conflictos_reserva` (`drop function if exists` y `create`) para que devuelva además `kit_id`, `space_id` y `falta_product_id` (los tres pueden ser nulos), y sume estos choques a los de hoy:
  - una unidad pedida que está como pieza de un kit ocupado (fila con `kit_id`): el choque trae ese `kit_id`;
  - una estación pedida (`assets.space_id`) cuyo espacio está ocupado completo, y un espacio pedido con alguna de sus estaciones ocupada: el choque trae el `space_id`;
  - un kit pedido al que, para algún componente, no le alcanzan las unidades `disponible` no ocupadas, o la cantidad libre. Si el componente tiene unidad fija (`kit_items.asset_id`), esa tiene que estar libre. El choque viene con `reserva_id` nulo y `falta_product_id`, el primer componente que falta.

  Los llamadores que ya existen (`cambiar_estado_reserva`, `modificar_reserva`) siguen funcionando con las columnas nuevas.
- **DEBE** crear `asignar_piezas_kit(p_reserva_id bigint)` (sin `security definer` propio, la llaman las otras funciones), que borra y vuelve a crear las piezas de cada ítem `kit` de la reserva:
  1. la unidad fija del componente, si tiene;
  2. si no, las unidades `disponible` del producto no ocupadas en el rango (`ocupacion` sin esta reserva), por `unit_number`, empezando por las que no están en otra solicitud pendiente que choca con el rango. Al reasignar, se prefieren las que la reserva ya tenía;
  3. por cantidad, una fila con `product_id` y la cantidad.

  Dos kits de la misma reserva no reciben la misma unidad, ni una unidad que la reserva ya pide suelta.
- **DEBE** cambiar `cambiar_estado_reserva`: al aprobar, después de revisar los choques y dentro del mismo candado, llama a `asignar_piezas_kit`. **DEBE** cambiar `modificar_reserva`: si la reserva está aprobada, llama a `asignar_piezas_kit` después del reemplazo y antes de revisar los choques.
- **DEBE** mantener los permisos de hoy: las funciones solo las ejecuta `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/014_bloqueo_cruzado.sql` con los casos de CA-25.9, dentro de una transacción con `rollback`.

**Dominio (funciones puras)**

- **DEBE** cambiar `armarCatalogo` (`src/dominio/catalogo.js`):
  - cada kit calcula, por componente, `libres`: las unidades visibles `disponible` y no ocupadas del producto, o la cantidad libre si es por cantidad; si tiene unidad fija, 1 o 0 según esa unidad;
  - `contenido` pasa a ser `[{ producto, cantidad, libres }]`;
  - si algún componente tiene `libres < cantidad` y el kit no está ocupado como kit, el estado es `"faltan piezas"`. El estado «en uso» de hoy (el mismo kit en otra reserva) tiene prioridad;
  - las estaciones de un espacio ocupado completo salen `"en uso"`, salvo las que están en mantenimiento;
  - el espacio sale `"en uso"` si alguna de sus estaciones está ocupada. Una estación en mantenimiento no lo bloquea.
- **DEBE** cambiar `revisarItems` (`src/dominio/solicitud.js`), con mensajes 409:
  - una estación cuyo espacio está ocupado: «Laboratorio MS-204 · estación 2 ya no está libre de 09:00 a 13:00: el laboratorio está reservado completo. Elige otra estación o cambia las fechas.»;
  - un espacio con una estación ocupada: «Laboratorio MS-204 completo ya no está libre de 09:00 a 13:00: una de sus estaciones está reservada. Elige una estación libre o cambia las fechas.»;
  - un kit sin piezas: «Al KIT Sony PXW-Z90V #1 le falta un Trípode Manfrotto MVH500A libre en tus fechas. Elige otro kit o cambia las fechas.».

  Una unidad dentro de un kit ocupado ya da el 409 de hoy («La Sony PXW-Z90V #3 ya no está libre…»).
- **DEBE** cambiar `unirConflictos` y los textos de choque de la bandeja (`src/dominio/bandeja.js`) para los choques nuevos:
  - «Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana»;
  - «Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla»;
  - «Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego»;
  - «Al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas».

  Con un choque de estos, la solicitud no ofrece «Aprobar» (S35).
- **DEBE** cambiar `etiquetaItem` (`src/dominio/reservas.js`): un espacio que tiene estaciones (alguna unidad suya que no está de baja) se nombra «Laboratorio MS-204 (completo)» en la bandeja, en Mis reservas y en los correos. Sin estaciones, sigue con su nombre.

**API**

- **DEBE** leer `space_id` en `ocupacion` cruzándolo con `v_unidades_estudiante` en el catálogo, y con `assets` en las rutas de admin. El catálogo del estudiante no lee `assets` (S51).
- **DEBE** responder en `GET /api/catalogo` el `contenido` con `libres` y los estados nuevos, y en `POST /api/reservas` los 409 nuevos.
- **DEBE** traer en la bandeja (`GET /api/admin/reservas`) y en `GET /api/admin/reservas/:id` (Editar la reserva), por cada ítem `kit` de una reserva aprobada, retirada o cancelada (DD-16), `piezas`: las etiquetas de sus unidades asignadas («Sony PXW-Z90V #3»), por nombre y número, y «3 × Avenger Steel Baby Stand» para las de cantidad.
- **DEBE** responder 409 al aprobar (`POST /api/admin/reservas/:id/aprobar`) y al guardar en «Editar la reserva» (`PUT /api/admin/reservas/:id/items`) con los choques nuevos, en el formato de hoy, con los textos de arriba.
- **NO DEBE**:
  - dejar que el admin elija o cambie a mano las unidades de un kit: «Editar unidades» no las toca;
  - mostrar al estudiante qué unidades lleva su kit;
  - leer `assets` para el estudiante (S51).

**Cliente**

- **DEBE** cambiar la tarjeta de kit del catálogo del estudiante (CA-3.2.5):
  - con `"faltan piezas"`, la píldora gris «faltan piezas» al lado del nombre;
  - debajo de cada línea de «Incluye» con `libres < cantidad`, «! ninguno libre en tus fechas» o «! solo 1 libre en tus fechas»;
  - el botón deshabilitado «Falta una pieza en tus fechas».
- **DEBE** cambiar la tarjeta de espacio (CA-3.2.6): «Completo» y las estaciones toman el estado que llega, y con todo ocupado la tarjeta lleva la píldora «en uso» y el botón deshabilitado «En uso en tus fechas».
- **DEBE** mostrar en la bandeja (tarjetas y tabla) y en «Editar la reserva» las `piezas` de cada kit debajo de su nombre, una por línea, con sangría y en gris, y los choques nuevos con el icono de siempre.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés: «missing pieces», «none free on your dates», «only 1 free on your dates», «A piece is missing on your dates», «(whole space)»…) y agregar a DESIGN.md la tarjeta de kit con piezas faltantes, las piezas en la bandeja y «(completo)», citando DD-22.
- **DEBE** pasar DT-05 y DT-53 a «Pagada» en `docs/deuda-tecnica.md`, y dejar en DT-52 solo el aviso de las reservas afectadas y la disponibilidad del kit en el panel.

### Criterios de aceptación

- **CA-25.1 (CA-3.2.5, kit sin piezas):** DADO los seis Trípode Manfrotto MVH500A en reservas aprobadas el `jue 3 dic · 09:00 – 13:00`, CUANDO el estudiante pide el catálogo de ese rango, ENTONCES el KIT Sony PXW-Z90V #1 sale con `"faltan piezas"` y el trípode con `libres: 0`. `POST /api/reservas` con el kit responde 409 con «Al KIT Sony PXW-Z90V #1 le falta un Trípode Manfrotto MVH500A libre en tus fechas. Elige otro kit o cambia las fechas.». Con un trípode libre, el kit sale `"disponible"`.
- **CA-25.2 (CA-3.2.5, asignación):** DADO la solicitud pendiente de Ana con el KIT Sony PXW-Z90V #1 y la Sony PXW-Z90V #1 y #2 en otras reservas aprobadas, CUANDO el admin la aprueba, ENTONCES el kit recibe la Sony PXW-Z90V #3 y el Trípode Manfrotto MVH500A #1, y la bandeja los trae en `piezas`. Una unidad en una solicitud pendiente se deja para el final: si la #3 está en la pendiente de Bruno, el kit recibe la #4.
- **CA-25.3 (CA-3.2.5, unidad en un kit):** DADO el kit de Ana aprobado con la Sony PXW-Z90V #3, CUANDO otro estudiante pide el catálogo de un rango que se cruza, ENTONCES la #3 sale `"en uso"`, y `POST /api/reservas` con ella responde 409 con «La Sony PXW-Z90V #3 ya no está libre…». La pendiente de Bruno con la #3 tiene el choque «Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana» y aprobarla responde 409.
- **CA-25.4 (pendiente no bloquea, RN-17):** DADO el kit de Ana todavía pendiente, CUANDO se pide el catálogo, ENTONCES la #3 sigue libre y el kit no tiene piezas asignadas.
- **CA-25.5 (CA-3.2.6, de estación a espacio):** DADO la estación 2 del Laboratorio MS-204 aprobada el `jue 3 dic · 09:00 – 11:00`, CUANDO el estudiante pide el catálogo de `09:00 – 13:00`, ENTONCES el espacio sale `"en uso"`, la estación 2 `"en uso"` y las estaciones 1 y 3 `"disponible"`. Pedir el espacio completo responde 409, y en la bandeja una pendiente con él muestra «Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego».
- **CA-25.6 (CA-3.2.6, de espacio a estaciones):** DADO el Laboratorio MS-204 completo aprobado para Carla, CUANDO se pide el catálogo de un rango que se cruza, ENTONCES todas sus estaciones salen `"en uso"`. Pedir la estación 2 responde 409, y en la bandeja una pendiente con ella muestra «Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla».
- **CA-25.7 (editar):** DADO la reserva aprobada de Ana, CUANDO el admin le agrega el KIT GODOX foto estudio #1 en «Editar la reserva», ENTONCES se guarda con sus piezas asignadas, y el KIT Sony PXW-Z90V #1 conserva la Sony PXW-Z90V #3. Si el kit nuevo no tiene piezas, responde 409 y no se guarda nada.
- **CA-25.8 (etiquetas):** DADO una reserva con el Laboratorio MS-204 completo, CUANDO se arman las etiquetas de la bandeja, de Mis reservas o de un correo, ENTONCES dicen «Laboratorio MS-204 (completo)». El Estudio Podcast, sin estaciones, sigue como «Estudio Podcast».
- **CA-25.9 (BD):** DADO Supabase, dentro de una transacción con `rollback`:
  - al aprobar una reserva con el KIT Sony PXW-Z90V #1, `reserva_kit_piezas` tiene dos filas y `ocupacion` devuelve las dos unidades con su `kit_id`;
  - `conflictos_reserva` de una pendiente con una de esas unidades trae el `kit_id`;
  - con el espacio completo aprobado, `conflictos_reserva` de una pendiente con una estación trae el `space_id`, y al revés;
  - con todos los trípodes ocupados, `conflictos_reserva` del kit trae `falta_product_id` = 28;
  - al cancelar la reserva del kit, sus unidades dejan de salir en `ocupacion`;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, leer `reserva_kit_piezas` no devuelve filas.
- **CA-25.10 (dominio):** DADO `armarCatalogo`, `revisarItems`, `unirConflictos` y `etiquetaItem`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los estados y textos exactos. Los tests de las Specs 08, 09, 10, 20 y 23 siguen pasando.
- **CA-25.11 (pantallas):** DADO los wireframes de `docs/specs/25-bloqueo-cruzado/wireframes/`, CUANDO se capturan sus estados a 390 px (y la bandeja también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. En inglés, ningún texto queda en español.
- **CA-25.12 (de punta a punta):** DADO la app con Supabase, CUANDO un estudiante pide el KIT Sony PXW-Z90V #1 y el admin lo aprueba, ENTONCES la bandeja muestra sus piezas, otro estudiante ve «en uso» la Sony PXW-Z90V asignada, y una solicitud con ella sale con el choque y sin «Aprobar». Lo mismo con el Laboratorio MS-204 completo y una estación. Después del recorrido, se cancelan o rechazan las reservas de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-25.1 a CA-25.8 | Tests en `test/catalogo.test.js`, `test/reservas.test.js` y `test/admin-reservas.test.js`, con un doble de Supabase cuyas `ocupacion` y `conflictos_reserva` devuelven las filas nuevas |
| CA-25.10 | Tests en `test/dominio/catalogo.test.js`, `solicitud.test.js`, `bandeja.test.js`, `reservas.test.js` y `estaciones.test.js` |
| CA-25.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/014_bloqueo_cruzado.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-25.11 | Capturas con `npm run captura` y `--simular`, en `docs/specs/25-bloqueo-cruzado/capturas/`, una por wireframe |
| CA-25.12 | Recorrido manual con la cuenta de admin y dos de estudiante del equipo, con capturas. Al terminar, se deja todo como estaba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Elegir o cambiar a mano las unidades asignadas a un kit. Hoy, para cambiarlas, el admin quita el kit y lo vuelve a agregar.
- Las unidades fijas de un kit (`kit_items.asset_id`) desde el panel (DT-50).
- Avisar de las reservas aprobadas que quedan con un choque cuando una unidad pasa a mantenimiento o se da de baja.
- Mostrar en el panel la disponibilidad de un kit (DT-52).

### Archivos

`supabase/migrations/014_bloqueo_cruzado.sql` · `supabase/verificaciones/014_bloqueo_cruzado.sql` · `src/dominio/catalogo.js` · `src/dominio/solicitud.js` · `src/dominio/bandeja.js` · `src/dominio/reservas.js` · `src/routes/catalogo.js` · `src/routes/reservas.js` · `src/routes/adminReservas.js` · `test/catalogo.test.js` · `test/reservas.test.js` · `test/admin-reservas.test.js` · `test/dominio/` (`catalogo`, `solicitud`, `bandeja`, `reservas`, `estaciones`) · `client/src/pantallas/Catalogo.jsx` (tarjetas de kit y de espacio) · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/EditarReserva.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 26 · Vencer el carrito a la hora y avisar al cambiar las fechas
Lista: Por hacer

- **Historia:** HU-3.3 · Armar el carrito (CA-3.3.6 y CA-3.3.7; el resto lo cubre la Spec 09). **Reglas:** RN-12, RN-13, RN-42. **Supuestos:** S1, S5, S17. **Decisiones:** DD-05, DD-09, DD-23. Paga DT-06.
- **Objetivo:**
  - que el carrito se vacíe tras 1 h sin actividad y el estudiante sepa por qué (S5);
  - que, al cambiar las fechas, el estudiante vea qué ítems de su reserva ya no están libres antes de enviar, sin que nada se borre solo.
- **Depende de:**
  - las Specs 08 y 09: `client/src/reserva/almacen.js` (`cocoa.reserva`, con `actualizadoEn`), «Tus fechas», el catálogo, la barra inferior y «Revisar y enviar»;
  - la Spec 25, solo para el motivo «Falta una pieza en tus fechas». Si todavía no está, un kit solo puede salir «en uso».
- **Pantallas:** wireframes aprobados en `docs/specs/26-carrito-vence/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

No hay migración ni cambios en la API: todo pasa en el cliente. La API ya revalida al enviar (CA-3.4.3).

**Cliente, lógica (funciones puras con `ahora` y `almacen` inyectables, en `client/src/reserva/`)**

- **DEBE** usar `actualizadoEn` de `cocoa.reserva` como la hora de la última actividad, y agregar a `almacen.js`:
  - `tocarReserva(almacen)`, que solo actualiza `actualizadoEn`;
  - `vencerSiHaceFalta(ahora, almacen)`, que, si hay ítems y pasó **más de 1 h** (`ahora - actualizadoEn > 3 600 000 ms`), vacía el carrito, deja las fechas y devuelve `true`. Sin ítems, sin `actualizadoEn` o con una fecha que no se puede leer, devuelve `false` y no toca nada. A la hora exacta, todavía no vence.
- **DEBE** llamar a `tocarReserva` al agregar, quitar o cambiar un ítem, al guardar las fechas y al abrir «Tus fechas», el catálogo o «Revisar y enviar». Ver una tarjeta sin tocarla no cuenta.
- **DEBE** llamar a `vencerSiHaceFalta` al abrir la app, al volver a ella (`visibilitychange` a visible) y al abrir esas tres pantallas, **antes** de `tocarReserva`.
- **DEBE** crear `itemsNoLibres(items, pestanas)` en `client/src/reserva/carrito.js`, que compara cada ítem del carrito con el catálogo del rango y devuelve `[{ clave, motivo }]`, donde `motivo` es:
  - `"enUso"`: una unidad, un kit o un espacio «en uso», o una estación ocupada (Spec 25);
  - `"mant"`: en mantenimiento;
  - `"faltanPiezas"`: un kit con «faltan piezas» (Spec 25);
  - `"noEsta"`: el ítem ya no aparece en el catálogo de ese rango (por ejemplo, por horario, Spec 24);
  - `{ "soloQuedan": n }`: un ítem por cantidad que pide más de lo libre (`n` puede ser 0).

  Un ítem libre no aparece en la lista.

**Cliente, pantallas**

- **DEBE** mostrar en el catálogo, si `vencerSiHaceFalta` vació el carrito, el aviso gris «Tu reserva se vació porque pasó 1 h sin actividad. Vuelve a agregar lo que necesitas.» arriba de las pestañas, hasta la siguiente acción (agregar un ítem, cambiar de pestaña o de fechas). Si vence en «Revisar y enviar» o en «Tus fechas», se va al catálogo con el mismo aviso (CA-3.3.6).
- **DEBE** mostrar en «Tus fechas», si el carrito tiene ítems, la línea gris «Tienes 3 ítems en tu reserva. Si cambias las fechas, te diremos cuáles ya no están libres.» («1 ítem» en singular) debajo del subtítulo.
- **DEBE** calcular `itemsNoLibres` con cada catálogo que llega al catálogo y a «Revisar y enviar» (este último lo pide con el rango guardado, o lo toma de la memoria de la Spec 09 si es del mismo rango), y con eso:
  - en el catálogo, si hay alguno, arriba de las pestañas el mensaje de error «2 ítems de tu reserva ya no están libres en las nuevas fechas. Revísalos antes de enviar.» («1 ítem de tu reserva ya no está libre…»), con el enlace «Revisar mi reserva» a `/revisar`;
  - en la barra inferior, «3 ítems · 2 no libres»;
  - en «Revisar y enviar», arriba, «2 ítems ya no están libres en tus fechas. Quítalos o cambia las fechas.». Cada ítem que falla lleva el icono, el nombre en negrita y su motivo: «Ya no está libre en tus fechas», «Está en mantenimiento», «Falta una pieza en tus fechas», «Ya no se puede reservar en tus fechas» (`noEsta`) o «Solo quedan 2 libres en tus fechas» («Ya no quedan libres en tus fechas» con 0);
  - «Enviar solicitud» queda deshabilitado, con «Quita los 2 ítems que no están libres o cambia las fechas.» debajo, hasta que no quede ninguno.
- **DEBE** quitar las marcas y los mensajes en cuanto el catálogo del rango ya no marca ningún ítem (por ejemplo, al volver a las fechas de antes o al quitar los ítems).
- **NO DEBE** quitar ningún ítem del carrito por su cuenta al cambiar las fechas (CA-3.3.7).
- **NO DEBE** cambiar lo que ya hace la Spec 09 con un 409 al enviar: si algo deja de estar libre entre el catálogo y el envío, la API lo nombra igual.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, por ejemplo: «Your reservation was emptied because there was no activity for 1 hour. Add what you need again.», «2 items in your reservation are no longer free on the new dates. Check them before sending.», «3 items · 2 not free», «No longer free on your dates», «Only 2 left on your dates») y agregar a DESIGN.md el vencimiento, los avisos y los motivos, citando DD-23.
- **DEBE** pasar DT-06 a «Pagada» en `docs/deuda-tecnica.md`.

### Criterios de aceptación

- **CA-26.1 (CA-3.3.6, lógica):** DADO un carrito con 3 ítems y `actualizadoEn` hace 61 min, CUANDO se llama a `vencerSiHaceFalta`, ENTONCES devuelve `true`, el carrito queda vacío y el rango sigue guardado. Hace exactamente 60 min, devuelve `false` y no toca nada. Sin ítems, o con `actualizadoEn` ausente o ilegible, devuelve `false`.
- **CA-26.2 (CA-3.3.6, pantalla):** DADO un carrito vencido, CUANDO el estudiante vuelve a la app o abre el catálogo, «Tus fechas» o «Revisar y enviar», ENTONCES está en el catálogo de sus fechas con el aviso de vencimiento y sin barra inferior. Al agregar un ítem, el aviso desaparece.
- **CA-26.3 (actividad):** DADO un carrito con ítems, CUANDO el estudiante agrega o quita un ítem, cambia las fechas o abre una de las tres pantallas, ENTONCES `actualizadoEn` pasa a ser ahora y el plazo de 1 h vuelve a empezar (CA-3.3.5 sigue cumpliéndose).
- **CA-26.4 (CA-3.3.7, lógica):** DADO el carrito con la Sony PXW-Z90V #2, el KIT GODOX foto estudio #1, el Estudio Podcast y 3 × Avenger Steel Baby Stand, y un catálogo donde la #2 está «en uso», el kit tiene «faltan piezas», el Podcast está libre y quedan 2 Avenger, CUANDO se llama a `itemsNoLibres`, ENTONCES devuelve la #2 con `"enUso"`, el kit con `"faltanPiezas"` y el Avenger con `{ soloQuedan: 2 }`, y no devuelve el Podcast. Un ítem que ya no está en el catálogo da `"noEsta"`.
- **CA-26.5 (CA-3.3.7, pantallas):** DADO ese carrito, CUANDO el estudiante cambia las fechas de `jue 3 dic · 09:00 – 13:00` a `vie 4 dic · 09:00 – 13:00`, ENTONCES:
  - «Tus fechas» mostraba el aviso de los ítems;
  - el catálogo muestra el mensaje con «Revisar mi reserva» y la barra «6 ítems · 3 no libres»: el total cuenta piezas (DD-09) y «no libres» cuenta líneas, así que las 3 Avenger son una sola línea marcada;
  - en «Revisar y enviar», cada ítem marcado lleva su motivo y «Enviar solicitud» está deshabilitado;
  - ningún ítem se quitó.

  Al quitar los marcados, el botón se habilita.
- **CA-26.6 (volver atrás):** DADO los ítems marcados, CUANDO el estudiante vuelve a `jue 3 dic · 09:00 – 13:00`, donde todo está libre, ENTONCES las marcas, los mensajes y el «· N no libres» desaparecen y puede enviar.
- **CA-26.7 (textos):** DADO la app en inglés, CUANDO se ven los estados de los wireframes, ENTONCES ningún texto queda en español, y el singular y el plural se usan bien en los dos idiomas.
- **CA-26.8 (pantallas):** DADO los wireframes de `docs/specs/26-carrito-vence/wireframes/`, CUANDO se capturan sus estados a 390 px, ENTONCES la estructura, el orden y los textos coinciden.
- **CA-26.9 (de punta a punta):** DADO la app con Supabase y un estudiante del equipo con un carrito, CUANDO se cambia `actualizadoEn` en `localStorage` a hace 2 h y se recarga, ENTONCES sale el aviso de vencimiento. Con un ítem ocupado en otras fechas (una reserva aprobada de prueba), cambiar a esas fechas lo marca. Después del recorrido, se rechaza o cancela la reserva de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-26.1, CA-26.3, CA-26.4 | Tests en `test/cliente/carrito.test.js` y en uno nuevo, `test/cliente/vencimiento.test.js`, con `ahora` y un `almacen` de prueba |
| CA-26.2, CA-26.5, CA-26.6, CA-26.7 | Tests de las funciones que arman los textos y estados de cada pantalla, si existen, y capturas |
| CA-26.8 | Capturas con `npm run captura` y `--simular`, en `docs/specs/26-carrito-vence/capturas/`, una por wireframe, en español y en inglés |
| CA-26.9 | Recorrido manual con una cuenta de estudiante del equipo, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Vencer el carrito en el servidor o reservar los ítems mientras están en el carrito: el carrito sigue en el teléfono, y no aparta nada (RN-17).
- Ajustar la cantidad desde «Revisar y enviar»: un ítem por cantidad que pide de más se quita y se vuelve a agregar.
- Avisar del vencimiento antes de que ocurra.

### Archivos

`client/src/reserva/almacen.js` · `client/src/reserva/carrito.js` · `client/src/pantallas/Fechas.jsx` · `client/src/pantallas/Catalogo.jsx` · `client/src/pantallas/BarraCarrito.jsx` · `client/src/pantallas/Revisar.jsx` · `client/src/App.jsx` (volver a la app) · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `test/cliente/carrito.test.js` · `test/cliente/vencimiento.test.js` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 27 · Reintentar los correos que fallan y mostrarlos en el panel
Lista: Por hacer

- **Historia:** HU-5.1 · Avisar al admin de una nueva solicitud (CA-5.1.3; CA-5.1.1 y CA-5.1.2 los cubre la Spec 11). **Reglas:** RN-21, RN-35, RN-36, RN-42. **Supuestos:** S12, S30, S47, S54. **Decisiones:** DD-05, DD-10, DD-11, DD-24. Paga DT-08.
- **Objetivo:** que ningún correo de la API se pierda en silencio:
  - el que falla se guarda y se reintenta solo;
  - si sigue fallando, el admin lo ve en el panel y lo puede reintentar o descartar.
- **Depende de:**
  - la Spec 11: `src/correo.js`, `src/correos/avisar.js` y `src/correos/plantillas.js`;
  - las Specs 10, 19 y 20: la bandeja (`/api/admin/reservas` y Solicitudes);
  - la Spec 14: la API en el plan gratis de Render, que se duerme sin tráfico. Por eso la cola va en la base de datos y no en memoria.
- **Pantallas:** wireframes aprobados en `docs/specs/27-correos-fallidos/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/015_correos_pendientes.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** crear `correos_pendientes`, con una fila por mensaje que falló:
  - `id bigint generated by default as identity primary key`;
  - `tipo text not null check (tipo in ('nueva solicitud', 'aprobación', 'rechazo'))`;
  - `destino text not null check (destino in ('admins', 'estudiante', 'seguridad'))`;
  - `reserva_id bigint references public.reservas(id) on delete set null`;
  - `estudiante_nombre text`, solo para nombrar el correo en el panel;
  - `para text[] not null`, `asunto text not null` y `texto text not null`, el mensaje tal como se envía;
  - `intentos integer not null default 1 check (intentos >= 1)`;
  - `ultimo_intento timestamptz not null default now()`;
  - `siguiente_intento timestamptz`, nulo cuando se acabaron los reintentos automáticos (el correo se ve en el panel);
  - `ultimo_error text`, solo el código del error (por ejemplo `ECONNREFUSED`), nunca el mensaje completo;
  - `creado_en timestamptz not null default now()`;
  - un índice por `siguiente_intento`.
- **DEBE** activar RLS en la misma migración, con lectura solo del admin (`public.es_admin()`, S54) y sin insertar, cambiar ni borrar para `authenticated`. La API escribe con la clave secreta.
- **DEBE** crear `tomar_correos_para_reintentar(p_ahora timestamptz, p_limite integer)`, `security definer`, con `set search_path = ''`, que devuelve las filas con `siguiente_intento <= p_ahora`, por `siguiente_intento`, hasta `p_limite`. En la misma sentencia (`for update skip locked`) les corre `siguiente_intento` 10 min hacia adelante, para que dos procesos no reenvíen el mismo correo. Solo la ejecuta `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/015_correos_pendientes.sql` con los casos de CA-27.9, dentro de una transacción con `rollback`.

**Dominio (funciones puras, en `src/correos/`)**

- **DEBE** crear `siguienteIntento(intentos, ahora)`: después del intento 1, `ahora + 1 min`; del 2, `+ 5 min`; del 3, `+ 30 min`; del 4 en adelante, `null`. Son 3 reintentos automáticos, 4 intentos en total.
- **DEBE** crear `nombrarCorreo({ tipo, destino, estudianteNombre })`, que devuelve `{ que, para }` para el panel:
  - nueva solicitud a los admins: «Nueva solicitud de Bruno Andrade» · «los admins»;
  - aprobación al estudiante: «Aprobación para Carla Mena» · «Carla Mena (estudiante)»;
  - aprobación a los admins: «Reserva aprobada de Carla Mena» · «los admins»;
  - aprobación a seguridad: «Reserva aprobada de Carla Mena» · «seguridad»;
  - rechazo al estudiante: «Rechazo para Carla Mena» · «Carla Mena (estudiante)».

  Sin nombre, usa «un estudiante».

**API**

- **DEBE** cambiar `avisar` (`src/correos/avisar.js`): cada mensaje que arma la ruta trae además `destino`, `reservaId` y `estudianteNombre`, y la llamada trae su `tipo`. Si un mensaje falla, se inserta en `correos_pendientes` con `intentos: 1` y `siguiente_intento = siguienteIntento(1, ahora)`. El estudiante sigue sin esperar el correo (CA-5.1.2), y la consola escribe lo de hoy, sin datos personales. Si guardar en la cola también falla, se escribe en la consola «No se pudo guardar el correo de <tipo> para reintentarlo (<código>).» y no se lanza nada.
- **DEBE** cambiar las rutas que llaman a `avisar` (`src/routes/reservas.js` y `src/routes/adminReservas.js`) para que pasen `destino`, `reservaId` y el nombre del estudiante en cada mensaje.
- **DEBE** crear `reintentarPendientes(locals)` en `src/correos/reintentar.js`:
  1. toma hasta 10 correos con `tomar_correos_para_reintentar`;
  2. envía cada uno con `correo.enviar`;
  3. si sale, borra la fila;
  4. si falla, suma un intento, guarda `ultimo_intento`, `ultimo_error` y `siguiente_intento = siguienteIntento(intentos, ahora)`.

  No corre dos veces a la vez en el mismo proceso. Sin `correo` configurado, no hace nada.
- **DEBE** llamar a `reintentarPendientes` al arrancar (`src/index.js`) y, después de responder (`res.on("finish")`), en cualquier petición a `/api`, como mucho una vez por minuto, sin frenar ninguna respuesta. Las tareas quedan en `locals.correosEnCurso`, para que los tests las esperen.
- **DEBE** exponer, con `requerirSesion` y `requerirAdmin` (un estudiante recibe 403), en `src/routes/adminCorreos.js`:
  - `GET /api/admin/correos`: los correos con `siguiente_intento` nulo, del más antiguo al más nuevo, como `[{ id, tipo, destino, estudianteNombre, que, para, reserva: { id, inicio, fin } | null, intentos, ultimoIntento }]`. **Nunca** devuelve `para` real (las direcciones), `asunto`, `texto` ni `ultimo_error`;
  - `POST /api/admin/correos/:id/reintentar`: lo envía en el momento. Si sale, borra la fila y responde 200 `{ enviado: true, que }`. Si falla, suma un intento y responde 503 «El correo sigue sin salir. Vuelve a intentarlo más tarde o revisa la configuración del correo.», con `intentos`. Sin `correo` configurado, la misma respuesta 503 sin tocar la fila. Uno que no existe da 404 «No encontramos ese correo.»;
  - `DELETE /api/admin/correos/:id`: lo borra sin enviarlo y responde 204, o 404.
- **DEBE** agregar `correosSinEnviar` (el número con `siguiente_intento` nulo) a la respuesta de `GET /api/admin/reservas`, junto a los `contadores`.
- **NO DEBE** reintentar los correos de Supabase Auth (invitación y recuperación de clave), ni guardar en la cola un correo que salió.

**Cliente**

- **DEBE** mostrar en Solicitudes, si `correosSinEnviar > 0`, arriba de los contadores, el mensaje de error «2 correos no salieron después de 4 intentos.» («1 correo no salió…») con el enlace «Ver correos sin enviar» a `/admin/correos`.
- **DEBE** crear `/admin/correos` (`client/src/pantallas/admin/Correos.jsx`) como en los wireframes:
  - en el celular, tarjetas; desde 1024 px, la tabla, centrada en 1200 px;
  - «Reintentar» (mientras envía: «Reintentando…», con la fila deshabilitada, DD-05) y «Descartar», sin confirmación;
  - si sale, «Se envió el correo de nueva solicitud de Bruno Andrade.» arriba y la fila desaparece. Si falla, el mensaje de la API dentro de la fila y el contador actualizado;
  - sin correos, «Todos los correos salieron.» y «← Solicitudes».

  En la barra del panel, la sección activa es Solicitudes.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés: «2 emails were not sent after 4 attempts.», «See unsent emails», «Unsent emails», «Retry», «Retrying…», «Discard», «All emails were sent.»…). Los nombres de los correos (`que` y `para`) llegan de la API en español: en inglés se arman en el cliente con `tipo`, `destino` y el nombre, que la API también devuelve. Agregar a DESIGN.md el aviso y la pantalla, citando DD-24.
- **DEBE** pasar DT-08 a «Pagada» en `docs/deuda-tecnica.md`.

### Criterios de aceptación

- **CA-27.1 (fallo guardado):** DADO el correo caído (un doble que rechaza), CUANDO un estudiante envía una solicitud, ENTONCES responde 201 igual (CA-5.1.2) y `correos_pendientes` tiene una fila `nueva solicitud`, `admins`, con `intentos: 1` y `siguiente_intento` 1 min después. Al aprobar con el correo caído, se guardan tres filas: estudiante, admins y seguridad.
- **CA-27.2 (reintento automático):** DADO esa fila, CUANDO pasa 1 min y la API atiende una petición, ENTONCES se reintenta. Si sale, la fila se borra. Si falla, `intentos: 2` y el siguiente a los 5 min. Con el cuarto intento fallido, `siguiente_intento` queda nulo y no se reintenta más solo (CA-5.1.3).
- **CA-27.3 (sin frenar):** DADO correos pendientes, CUANDO se pide cualquier ruta, ENTONCES la respuesta no espera a los reintentos, y dos peticiones seguidas en el mismo minuto lanzan un solo reintento.
- **CA-27.4 (panel):** DADO dos correos con `siguiente_intento` nulo, CUANDO el admin pide `GET /api/admin/reservas`, ENTONCES trae `correosSinEnviar: 2`, y `GET /api/admin/correos` los trae con `que`, `para`, la reserva e `intentos: 4`, sin direcciones, asunto ni texto.
- **CA-27.5 (reintentar a mano):** DADO un correo en el panel, CUANDO el admin lo reintenta con el correo funcionando, ENTONCES responde 200, se envía con el mismo asunto y texto, y la fila se borra. Con el correo caído, responde 503 con el mensaje de las reglas e `intentos: 5`.
- **CA-27.6 (descartar):** DADO un correo en el panel, CUANDO el admin lo descarta, ENTONCES responde 204, la fila se borra y no se envía nada. Uno que no existe da 404.
- **CA-27.7 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/correos`, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-27.8 (dominio):** DADO `siguienteIntento` y `nombrarCorreo`, CUANDO se prueban con los casos de las reglas, ENTONCES dan las horas y textos exactos. Los tests de la Spec 11 siguen pasando.
- **CA-27.9 (BD):** DADO Supabase, dentro de una transacción con `rollback`:
  - `tomar_correos_para_reintentar` devuelve las filas vencidas y les corre `siguiente_intento` 10 min, así que una segunda llamada no las devuelve;
  - una fila con `siguiente_intento` nulo nunca sale;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, leer `correos_pendientes` no devuelve filas e insertar falla, y con el de un admin sí la lee.
- **CA-27.10 (pantallas):** DADO los wireframes de `docs/specs/27-correos-fallidos/wireframes/`, CUANDO se capturan sus estados a 390 px (y el aviso y la lista también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. En inglés, ningún texto queda en español.
- **CA-27.11 (de punta a punta):** DADO la API desplegada con `SMTP_CLAVE` cambiada a una incorrecta, CUANDO un estudiante del equipo envía una solicitud, ENTONCES la fila aparece en la cola. Tras forzar `siguiente_intento` a nulo, el aviso sale en Solicitudes. Con la clave correcta de vuelta, «Reintentar» lo envía. Al terminar, se rechaza la solicitud de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-27.1 a CA-27.7 | Tests en `test/correos.test.js` y en uno nuevo, `test/admin-correos.test.js`, con un doble de correo que falla a pedido, un doble de Supabase y `reloj` inyectado |
| CA-27.8 | Tests en `test/correos/` |
| CA-27.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/015_correos_pendientes.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-27.10 | Capturas con `npm run captura` y `--simular`, en `docs/specs/27-correos-fallidos/capturas/`, una por wireframe |
| CA-27.11 | Recorrido manual en Render con una cuenta de estudiante y la de admin del equipo, con capturas. Al terminar, se deja la configuración como estaba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Reintentar los correos de Supabase Auth (invitación y recuperación de clave).
- Avisar por otro medio que el correo no funciona: si se cae, el aviso solo está en el panel.
- Un reintento con la API dormida: se espera a que alguien la despierte (S12, plan gratis de Render).
- Los correos en inglés (DT-12).

### Archivos

`supabase/migrations/015_correos_pendientes.sql` · `supabase/verificaciones/015_correos_pendientes.sql` · `src/correos/avisar.js` · `src/correos/reintentar.js` · `src/correos/pendientes.js` (`siguienteIntento`, `nombrarCorreo`) · `src/routes/reservas.js` · `src/routes/adminReservas.js` · `src/routes/adminCorreos.js` · `src/app.js` · `src/index.js` · `test/correos.test.js` · `test/admin-correos.test.js` · `test/correos/` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/admin/Correos.jsx` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 28 · Registrar la carrera y el nivel del estudiante
Lista: Por hacer

- **Historia:** HU-1.6 · Registrar la carrera y el nivel del estudiante (CA-1.6.1 a CA-1.6.5). **Reglas:** RN-02, RN-42, RN-47. **Supuestos:** S54, S56. **Decisiones:** DD-05, DD-11, DD-13, DD-25. Pedido del cliente en la demo del 2 dic (D2).
- **Objetivo:** que el admin registre, al crear la cuenta de un estudiante, su carrera y, solo si es de Cine, su nivel de conocimiento (1 a 3), y que los vea en Cuentas. El estudiante nunca los ve.
- **Depende de:**
  - la Spec 04: `POST /api/cuentas`, `validarAlta` y el formulario «Nueva cuenta de estudiante»;
  - la Spec 06: la lista de Cuentas y sus acciones;
  - la Spec 15: los permisos de la API sobre `perfiles`.
- **Pantallas:** wireframes aprobados en `docs/specs/28-carrera-nivel/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/016_carrera_nivel.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** crear `perfiles_academicos`, aparte de `perfiles`, porque la política «lectura propia o admin» de `perfiles` deja que cada estudiante lea su propia fila desde la base, y la carrera no se le muestra (CA-1.6.4). Tiene:
  - `perfil_id uuid primary key references public.perfiles(id) on delete cascade`;
  - `carrera text not null check (carrera in ('cine', 'periodismo', 'comunicacion', 'otra'))`: códigos, no nombres, para mostrarlos en español y en inglés;
  - `nivel smallint check (nivel between 1 and 3)`;
  - `check ((carrera = 'cine') = (nivel is not null))`: Cine exige un nivel y las demás carreras no lo aceptan (CA-1.6.3);
  - `actualizado_en timestamptz not null default now()`.
- **DEBE** activar RLS en la misma migración, con lectura solo del admin (`public.es_admin()`, S54), sin escritura para `authenticated` y nada para `anon`. Además, `grant select, insert, update, delete` a `service_role`, como la migración 007 hizo con `perfiles`.
- **DEBE** dejar las cuentas que ya existen sin fila: son las «Sin carrera» (CA-1.6.5). La migración no inventa carreras.
- **DEBE** agregar `supabase/verificaciones/016_carrera_nivel.sql` con los casos de CA-28.7, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/cuentas.js`)**

- **DEBE** agregar `CARRERAS = ["cine", "periodismo", "comunicacion", "otra"]` y ampliar `validarAlta` con `carrera` y `nivel`, sumando sus mensajes a los de hoy, todos a la vez:
  - `carrera` ausente o vacía: «Elige la carrera.»; un valor que no está en `CARRERAS`: «Elige una carrera de la lista.»;
  - con `cine`, un `nivel` ausente: «Elige el nivel: 1, 2 o 3.»; un nivel que no es el entero 1, 2 o 3 (también `"2"`, `2.5` o `0`): el mismo mensaje;
  - con otra carrera, un `nivel` presente y no nulo: «Solo Cine tiene nivel.».

  `datos` trae `carrera` y `nivel` (nulo si no es Cine).
- **DEBE** crear `textoCarrera({ carrera, nivel })` para la lista: «Cine · nivel 2», «Periodismo», «Comunicación», «Otra» o, sin carrera, `null`. Los nombres en inglés los arma el cliente.

**API (`src/routes/cuentas.js`)**

- **DEBE** cambiar `POST /api/cuentas`:
  - valida con `validarAlta` antes de invitar a nadie;
  - después de guardar el perfil, inserta la fila de `perfiles_academicos`;
  - si esa inserción falla, borra el perfil y el usuario invitado, como hoy cuando falla el perfil, para no dejar una cuenta a medias, y responde 500;
  - responde 201 con `carrera` y `nivel`.
- **DEBE** cambiar `GET /api/cuentas` para traer `carrera` y `nivel` de cada cuenta (`null` si no tiene), con un segundo `select` a `perfiles_academicos` por los ids, o un `select` con relación. La respuesta de hoy no cambia en nada más.
- **NO DEBE** devolver la carrera ni el nivel en ninguna ruta que use un estudiante (`/api/sesion`, `/api/reservas`, `/api/mis-reservas`…), ni en los correos (CA-1.6.4).
- **NO DEBE** permitir cambiar la carrera de una cuenta existente: queda fuera de alcance.

**Cliente**

- **DEBE** agregar al formulario «Nueva cuenta de estudiante» (`client/src/pantallas/Cuentas.jsx`), después de «Semestre»:
  - «Carrera», un `<select>` con la opción inicial «Elige la carrera» y Cine, Periodismo, Comunicación y Otra;
  - solo con Cine, «Nivel de conocimiento», un grupo de tres opciones (`role="radiogroup"`, cada una de 44 px o más) como tallas, sin ninguna elegida, con la ayuda «En Cine se empieza en el nivel 1 y se termina en el 3.». Al cambiar a otra carrera, el grupo desaparece y el nivel se descarta.
- **DEBE** mostrar los errores como hoy, en cada campo (DESIGN.md, «Campo»). Con el nivel faltante, también arriba: «Falta el nivel de conocimiento. La cuenta no se creó.».
- **DEBE** mostrar el éxito de la Spec 04 con la carrera entre paréntesis: «Creamos la cuenta de Ana Torres (Cine · nivel 2). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.». La cuenta nueva va arriba, con borde de 2 px hasta la siguiente acción.
- **DEBE** mostrar la carrera en la lista: en el celular, en una línea propia debajo del correo («Sin carrera» en gris de texto secundario); desde 1024 px, la columna «Carrera» después de «Sem.».
- **DEBE** poner los textos en `es.js` y `en.js` (en inglés: «Major», «Choose the major», «Film», «Journalism», «Communication», «Other», «Knowledge level», «Film · level 2», «No major», y los errores) y actualizar en DESIGN.md «Nueva cuenta de estudiante» y «Cuentas», citando DD-25.

### Criterios de aceptación

- **CA-28.1 (CA-1.6.1):** DADO el admin, CUANDO envía `{ correo: "ana.torres@estud.usfq.edu.ec", nombre: "Ana Torres", semestre: 3, carrera: "periodismo" }`, ENTONCES responde 201 con `carrera: "periodismo", nivel: null`, `perfiles_academicos` tiene la fila, y `GET /api/cuentas` la trae con su carrera.
- **CA-28.2 (CA-1.6.2):** DADO el admin, CUANDO envía `carrera: "cine"` con `nivel: 2`, ENTONCES responde 201 con el nivel. Sin `nivel`, responde 400 con «Elige el nivel: 1, 2 o 3.» en `detalles.nivel`, y no se invita a nadie ni se crea nada.
- **CA-28.3 (CA-1.6.3, API):** DADO el admin, CUANDO envía `carrera: "arquitectura"`, `carrera: "cine"` con `nivel: 4` o `"2"`, o `carrera: "periodismo"` con `nivel: 1`, ENTONCES responde 400 con «Elige una carrera de la lista.», «Elige el nivel: 1, 2 o 3.» o «Solo Cine tiene nivel.» en su campo. Sin carrera: «Elige la carrera.».
- **CA-28.4 (cuenta a medias):** DADO un doble de Supabase cuya inserción en `perfiles_academicos` falla, CUANDO el admin crea una cuenta válida, ENTONCES responde 500, y se borran el perfil y el usuario invitado.
- **CA-28.5 (CA-1.6.4):** DADO un estudiante con sesión, CUANDO pide `/api/sesion`, sus reservas o cualquier otra ruta suya, ENTONCES ninguna respuesta trae `carrera` ni `nivel`, y `/api/cuentas` sigue respondiéndole 403.
- **CA-28.6 (CA-1.6.5):** DADO una cuenta sin fila en `perfiles_academicos`, CUANDO el admin pide `GET /api/cuentas`, ENTONCES la trae con `carrera: null, nivel: null`, y bloquearla o darla de baja funciona igual.
- **CA-28.7 (BD, CA-1.6.3 y CA-1.6.4):** DADO Supabase, dentro de una transacción con `rollback`:
  - insertar `('cine', null)`, `('periodismo', 2)`, `('cine', 4)` o `('arquitectura', null)` falla por las restricciones;
  - `('cine', 2)` y `('otra', null)` se insertan;
  - con el rol `authenticated` y el `sub` y el correo de ese estudiante en `request.jwt.claims`, leer `perfiles_academicos` no devuelve filas (ni la suya) e insertar falla, y con el correo de un admin sí la lee.
- **CA-28.8 (dominio):** DADO `validarAlta` y `textoCarrera`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y mensajes exactos. Los tests de la Spec 04 siguen pasando.
- **CA-28.9 (pantallas):** DADO los wireframes de `docs/specs/28-carrera-nivel/wireframes/`, CUANDO se capturan sus estados a 390 px (y la carrera sin nivel y Cine también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además, el grupo de nivel se maneja con teclado, y en inglés ningún texto queda en español.
- **CA-28.10 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea una cuenta de prueba de Cine con nivel 2, ENTONCES Cuentas la muestra con «Cine · nivel 2», y al entrar con esa cuenta no aparece la carrera en ninguna pantalla. Después del recorrido, se da de baja la cuenta de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-28.1 a CA-28.6 | Tests en `test/cuentas.test.js`, con un doble de Supabase (`perfiles`, `perfiles_academicos` y `auth.admin`) |
| CA-28.8 | Tests en `test/dominio/cuentas.test.js` |
| CA-28.7 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/016_carrera_nivel.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-28.9 | Capturas con `npm run captura` y `--simular`, en `docs/specs/28-carrera-nivel/capturas/`, una por wireframe |
| CA-28.10 | Recorrido manual con la cuenta de admin del equipo y una cuenta de prueba, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Registrar o cambiar la carrera de una cuenta que ya existe (S56). Hoy queda «Sin carrera».
- La lista definitiva de carreras del COCOA (S56): se cambia en el `check` y en `CARRERAS` con una migración.
- Mostrar la carrera y el nivel en el perfil del estudiante que ve el admin (alcance 19, HU-4.6) y usar el nivel para algo (S55).

### Archivos

`supabase/migrations/016_carrera_nivel.sql` · `supabase/verificaciones/016_carrera_nivel.sql` · `src/dominio/cuentas.js` · `src/routes/cuentas.js` · `test/cuentas.test.js` · `test/dominio/cuentas.test.js` · `client/src/pantallas/Cuentas.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Spec 29 · Reservar para un profesor o un estudiante desde el panel
Lista: Por hacer

- **Historia:** HU-4.5 · Reservar para un profesor o un estudiante (CA-4.5.1 a CA-4.5.7). **Reglas:** RN-08 a RN-10, RN-16, RN-18, RN-22, RN-32, RN-49. **Supuestos:** S20, S35, S54. **Decisiones:** DD-05, DD-13, DD-14, DD-17, DD-26. Pedido del cliente en la demo del 2 dic (D7). Paga la parte de DT-55 sobre la reserva del admin.
- **Objetivo:** que el admin cree desde el panel una reserva ya `aprobada`, a nombre de un profesor (sin cuenta, con una nota que dice el profesor y la clase) o de un estudiante con cuenta activa. Rigen las mismas reglas de horario y choques que en la de un estudiante, pero el admin puede incluir los espacios «Solo profesores y admin». La del estudiante la ve él en «Mis reservas», como cualquier otra.
- **Depende de:**
  - las Specs 07 y 09: `crear_reserva`, `ocupacion`, `conflictos_reserva`, `validarSolicitud`, `revisarItems` y el flujo Fechas → Catálogo → Revisar y enviar;
  - las Specs 10, 13 y 20: la bandeja `GET /api/admin/reservas`, sus acciones y «Editar la reserva»;
  - la Spec 11: el correo «Tu reserva está aprobada» y `avisar`;
  - la Spec 06: Cuentas y sus acciones;
  - la Spec 23: `spaces.solo_profesores_admin`;
  - la Spec 24: el horario con los horarios especiales en `validarSolicitud`;
  - la Spec 25: `ocupacion` y `conflictos_reserva` con kits, espacios y estaciones, y `asignar_piezas_kit`. Esta spec se implementa después de la 25.
- **Pantallas:** wireframes aprobados en `docs/specs/29-reserva-admin/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/017_reserva_admin.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** permitir reservas sin estudiante y guardar quién creó la reserva desde el panel:
  - `alter column estudiante_id drop not null`;
  - `creada_por uuid references auth.users(id)`, nulo en las que envía un estudiante;
  - `check (estudiante_id is not null or (creada_por is not null and char_length(btrim(coalesce(nota, ''))) > 0))`: una reserva sin estudiante es de un profesor, la crea un admin y lleva nota (CA-4.5.4);
  - un índice único `(creada_por, clave_envio) where creada_por is not null`, para el envío doble del admin (DD-05).
- **DEBE** crear `public.crear_reserva_admin(p_admin uuid, p_estudiante uuid, p_inicio timestamptz, p_fin timestamptz, p_nota text, p_items jsonb, p_clave uuid) returns jsonb`, `security definer` con `search_path = ''`. En una sola transacción:
  1. Con una `p_clave` que `p_admin` ya usó, devuelve `{ ok: true, id, repetida: true }` sin crear nada.
  2. Revisa el destinatario:
     - con `p_estudiante`, toma su perfil `for update`; si no existe, `{ ok: false, motivo: "cuenta" }`; si está dado de baja o bloqueado hoy (hora de Ecuador, S36), `{ ok: false, motivo: "cuenta", estado: "baja" | "bloqueada" }` (S20);
     - sin `p_estudiante`, con la nota vacía o solo espacios, `{ ok: false, motivo: "nota" }`.
  3. Toma `pg_advisory_xact_lock(hashtext('reservas_aprobar'))`, el mismo candado de `cambiar_estado_reserva` (S35).
  4. Inserta la reserva en `aprobada` con `creada_por = p_admin`, sus ítems y el evento `null → aprobada` hecho por `p_admin` (S27).
  5. Asigna las piezas de los kits como `cambiar_estado_reserva` al aprobar (Spec 25).
  6. Revisa `conflictos_reserva` de la reserva nueva. Si hay choques o faltan piezas, deshace todo lo insertado (un bloque `begin … exception` que lanza y atrapa su propio error) y devuelve `{ ok: false, motivo: "conflicto", conflictos }` con la forma de `cambiar_estado_reserva`.
  7. Devuelve `{ ok: true, id }`.
- **DEBE** cambiar `ocupacion` y `conflictos_reserva` (las versiones de la Spec 25, con `create or replace` o `drop … if exists` si cambia la firma) solo en el nombre: `coalesce(p.nombre, r.nota)`. Así un choque con la reserva de un profesor dice «choca con la reserva de Prof. López · Cine II».
- **DEBE** quitar `execute` de `crear_reserva_admin` a `public`, `anon` y `authenticated`, y darlo solo a `service_role`. Las políticas de lectura de `reservas` no cambian: una reserva sin estudiante solo la lee el admin.
- **DEBE** agregar `supabase/verificaciones/017_reserva_admin.sql` con los casos de CA-29.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/solicitud.js` y `src/dominio/catalogo.js`)**

- **DEBE** crear `validarReservaAdmin(body, contexto)`:
  - valida fechas, ítems, nota y clave con `validarSolicitud` (mismo horario, feriados, horarios especiales y fin de semestre, CA-4.5.2);
  - agrega `para` (`"estudiante"` o `"profesor"`): ausente o con otro valor, «Elige para quién es la reserva.»;
  - con `"estudiante"`, exige `estudianteId` (uuid); si falta, el mismo mensaje;
  - con `"profesor"`, exige la nota sin espacios a los lados: vacía, «Escribe el profesor y la clase.» en `detalles.nota` (CA-4.5.4); el largo máximo es el de hoy (500).
- **DEBE** agregar a `revisarItems` la opción `permitirSoloProfesores` (falsa por defecto). Con ella, un espacio o una estación «Solo profesores y admin» se revisa como cualquier otro en lugar de dar «Ese espacio no se puede reservar desde tu cuenta.» (CA-4.5.3). La revisión del estudiante no cambia.
- **DEBE** agregar a `armarCatalogo` la misma opción: con ella, los espacios «Solo profesores y admin» aparecen en la pestaña Espacios con `soloProfesores: true`.
- **DEBE** crear `revisarDestinatario(perfil, correo, hoy)`, que devuelve `{ ok: true }` o `{ ok: false, motivo, mensaje }`:
  - correo que no es de estudiante (`rolPorCorreo`): «Ese correo no es de un estudiante. Usa uno que termina en @estud.usfq.edu.ec.»;
  - sin perfil: «No hay ninguna cuenta con ese correo.»;
  - dado de baja: «La cuenta de Bruno Andrade está dada de baja. No se le puede hacer una reserva.»;
  - bloqueado hasta una fecha que no pasó: «La cuenta de Bruno Andrade está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.».

**API (`src/routes/adminReservas.js`, bajo `/api/admin/reservas`, solo admin)**

Las rutas fijas van antes de `/:id`.

- **DEBE** exponer `GET /nueva/destinatario?correo=…`:
  - normaliza el correo (minúsculas, sin espacios) y busca el perfil;
  - responde 200 con `{ id, nombre, correo, semestre }`, o 422 con el mensaje de `revisarDestinatario` y su `motivo`.
  - Así se cumple CA-4.5.6 antes de las fechas.
- **DEBE** exponer `GET /nueva/catalogo?inicio=…&fin=…`:
  - valida el rango con las reglas de `validarSolicitud`;
  - responde como `GET /api/catalogo`, pero con `armarCatalogo` y `permitirSoloProfesores`, y con la ocupación anotada como en `GET /:id/catalogo`.
- **DEBE** exponer `POST /` con `{ para, estudianteId, inicio, fin, nota, clave, items }`:
  - valida con `validarReservaAdmin` (400 con `detalles`);
  - con `para: "estudiante"`, lee el perfil y lo revisa con `revisarDestinatario` (422);
  - revisa los ítems con `revisarItems` y `permitirSoloProfesores`: los inválidos dan 400 y los choques 409, con el mensaje del primero, como `POST /api/reservas`;
  - llama a `crear_reserva_admin`:
    - `motivo: "conflicto"`: 409 con «{etiqueta} ya no está libre {cuando}. Elige otra unidad o cambia las fechas.» por el primer choque, y `detalles` por ítem;
    - `motivo: "cuenta"` o `"nota"`: 422 y 400, con los mensajes de arriba;
  - responde 201 con la reserva (`estado: "aprobada"`), o 200 si la clave se repitió.
- **DEBE** enviar, solo en la reserva de un estudiante y en segundo plano con `avisar`, el correo «Tu reserva está aprobada» a ese estudiante, igual que al aprobar (Spec 11). Si el correo falla, la reserva queda creada. La de un profesor no envía correo a nadie: no tiene cuenta.
- **DEBE** cambiar `GET /api/admin/reservas` y `GET /:id`:
  - una reserva sin estudiante trae `profesor: true`, `estudiante: null` y `nombre` = la nota;
  - las demás traen `profesor: false`.
  - En «Cambios», el evento `null → aprobada` dice «Creó la reserva ya aprobada.».
- **NO DEBE** cambiar `POST /api/reservas`: un admin sigue recibiendo 403 ahí, y un estudiante sigue sin poder incluir espacios «Solo profesores y admin» (CA-2.4.3).

**Cliente**

- **DEBE** crear el flujo del admin en `/admin/reservas/nueva` (¿Para quién es?), `/admin/reservas/nueva/fechas`, `/admin/reservas/nueva/catalogo` y `/admin/reservas/nueva/revisar`. La barra del panel lleva «Solicitudes» activo, o «Cuentas» si se empezó en Cuentas.
  - Reusa `Fechas.jsx`, `Catalogo.jsx`, `BarraCarrito.jsx` y `Revisar.jsx` con un modo admin, sin copiarlos.
  - Guarda su reserva en `sessionStorage` con una clave propia (`cocoa.reservaAdmin`): destinatario, fechas, ítems, nota y clave. No se mezcla con el carrito del estudiante.
- **DEBE** poner «Nueva reserva», botón secundario, a la derecha del título «Solicitudes», en el celular y en la computadora. Resuelve el pendiente de DESIGN.md.
- **DEBE** poner en «¿Para quién es?»:
  - dos opciones de radio de 72 px de alto, «Un estudiante» y «Un profesor»;
  - debajo, el campo de la opción elegida: «Correo institucional del estudiante» o «Profesor y clase»;
  - el primario «Elegir las fechas», deshabilitado hasta elegir y con la ayuda «Elige para quién es la reserva.».
  - Con un estudiante, al tocar el primario se llama a `/nueva/destinatario`; el error va debajo del campo y no se pasa a las fechas.
  - Con un profesor y la nota vacía: «Escribe el profesor y la clase.» debajo del campo.
- **DEBE** mostrar arriba de las fechas, del catálogo y de «Revisar y crear» el recuadro «Reserva para»:
  - con un estudiante, su nombre, y debajo su correo y su semestre;
  - con un profesor, la nota, y debajo «Reserva de profesor»;
  - «Cambiar» vuelve a «¿Para quién es?» sin perder las fechas ni los ítems.
- **DEBE** adaptar los textos del modo admin: «Fechas», «Ver lo libre en estas fechas», «Libre en estas fechas», «Revisar y crear», «Crear reserva aprobada» («Creando reserva…», DD-05) y la ayuda «Se crea ya aprobada: no pasa por Pendientes.».
  - En la reserva de un profesor, la nota se llama «Nota», con la ayuda «El profesor y la clase. No puede quedar vacía.».
  - En la de un estudiante, «Nota para la bodega (opcional)».
- **DEBE** mostrar en la tarjeta de un espacio «Solo profesores y admin» la etiqueta y «No aparece en el catálogo del estudiante. Tú sí lo puedes incluir.».
- **DEBE** mostrar el choque como en el wireframe:
  - arriba, el mensaje de la API seguido de «La reserva no se creó.»;
  - en el ítem que choca, un borde de 3 px y debajo «Ya no está libre de 10:00 a 13:00.»;
  - los demás ítems siguen en pantalla.
  - Sin conexión: «No se pudo crear la reserva. Revisa tu conexión y vuelve a intentarlo.».
- **DEBE** volver a Solicitudes al crear, con «Creaste la reserva de Prof. López · Cine II. Ya está aprobada: retira el viernes 4 de diciembre desde las 09:00.» (con un estudiante, su nombre).
  - La reserva nueva va en «Por retirar» con un borde de 2 px hasta la siguiente acción.
  - Al crear o al tocar «Cancelar» se borra `cocoa.reservaAdmin`. «Cancelar» vuelve a Solicitudes, o a Cuentas si se empezó ahí.
- **DEBE** mostrar la reserva de un profesor en la bandeja con la nota como título y «Reserva de profesor» donde va el semestre, y llamar «Para» a la primera columna de la tabla. En «Editar la reserva», el título es «Editar la reserva de Prof. López · Cine II».
- **DEBE** agregar «Generar reserva» (secundario) a la tarjeta y a la fila de cada cuenta **activa** en Cuentas, entre «Bloquear» y «Dar de baja» (DD-13). Abre `/admin/reservas/nueva/fechas` con ese estudiante elegido, con los datos que ya trae `GET /api/cuentas`. Las cuentas bloqueadas o dadas de baja no lo tienen.
- **DEBE** poner los textos en `es.js` y `en.js`. En inglés: «New booking», «Who is it for?», «A student», «A professor», «Student's institutional email», «Professor and class», «Choose the dates», «Booking for», «Professor booking», «Change», «Available on these dates», «Review and create», «Create approved booking», «Creating booking…», «Generate booking», «For», y los mensajes.
- **DEBE** actualizar en DESIGN.md «Reserva hecha por el admin», «Cuentas, en el celular» y «Tabla de solicitudes», citando DD-26, y quitar de «Pendientes» la línea de «Nueva reserva».

### Criterios de aceptación

- **CA-29.1 (CA-4.5.1):** DADO el admin, CUANDO envía `POST /api/admin/reservas` con `para: "profesor"`, la nota «Prof. López · Cine II», fechas válidas e ítems libres, ENTONCES:
  - responde 201 con `estado: "aprobada"`;
  - la reserva queda con `estudiante_id` nulo y `creada_por` del admin, y con el evento `null → aprobada`;
  - `GET /api/admin/reservas` la trae en las aprobadas con `profesor: true` y `nombre: "Prof. López · Cine II"`;
  - no se envía ningún correo.
- **CA-29.2 (CA-4.5.2):** DADO el admin, CUANDO crea una reserva en un domingo, en un feriado, fuera del horario o en el pasado, ENTONCES responde 400 con los mensajes de `validarSolicitud`. Con la Sony PXW-Z90V #2 ocupada en esas horas por una reserva aprobada, responde 409 con «La Sony PXW-Z90V #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.». En ningún caso se crea nada.
- **CA-29.3 (choque al mismo tiempo, S35):** DADO un doble de Supabase cuya `crear_reserva_admin` responde `motivo: "conflicto"` aunque `revisarItems` no vio choques, CUANDO el admin crea la reserva, ENTONCES responde 409 con el mensaje del primer choque.
- **CA-29.4 (CA-4.5.3):** DADO el Estudio de TV marcado «Solo profesores y admin», CUANDO el admin lo incluye en una reserva para un profesor o para un estudiante, ENTONCES se crea. `GET /api/admin/reservas/nueva/catalogo` lo trae con `soloProfesores: true`. `POST /api/reservas` de un estudiante con ese espacio sigue respondiendo 400 con «Ese espacio no se puede reservar desde tu cuenta.».
- **CA-29.5 (CA-4.5.4):** DADO el admin, CUANDO envía `para: "profesor"` con la nota vacía o solo con espacios, ENTONCES responde 400 con «Escribe el profesor y la clase.» en `detalles.nota` y no crea nada. Sin `para`, responde «Elige para quién es la reserva.».
- **CA-29.6 (CA-4.5.6):** DADO el admin, CUANDO pide `/nueva/destinatario`, ENTONCES responde 422 con el mensaje exacto en cada caso:
  - un correo `@usfq.edu.ec`;
  - un correo sin cuenta;
  - la cuenta de Bruno bloqueada hasta el lun 14 dic;
  - una cuenta dada de baja.

  Con `ana.torres@estud.usfq.edu.ec` (activa, en mayúsculas o con espacios), responde 200 con su id, nombre, correo y semestre. `POST /` con el id de una cuenta bloqueada o dada de baja responde 422 con el mismo mensaje.
- **CA-29.7 (CA-4.5.5 y CA-4.5.7):** DADO el admin, CUANDO crea una reserva para Ana, ENTONCES:
  - queda `aprobada` con `estudiante_id` de Ana;
  - Ana la ve en `GET /api/reservas` como cualquier otra y la puede cancelar hasta 1 h antes (RN-22);
  - le llega «Tu reserva está aprobada»;
  - con el mismo `clave` dos veces, la segunda responde 200 con la misma reserva y no se envía otro correo (DD-05).
- **CA-29.8 (dominio):** DADO `validarReservaAdmin`, `revisarDestinatario`, `revisarItems` y `armarCatalogo` con `permitirSoloProfesores`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y mensajes exactos. Los tests de las Specs 07, 09, 23 y 25 siguen pasando.
- **CA-29.9 (BD):** DADO Supabase, dentro de una transacción con `rollback`:
  - `crear_reserva_admin` sin estudiante y con nota crea una `aprobada` con su evento;
  - sin estudiante y sin nota devuelve `motivo: "nota"`;
  - con un estudiante bloqueado devuelve `motivo: "cuenta"`;
  - con una unidad que ya tiene una reserva aprobada en esas horas devuelve `motivo: "conflicto"` y no deja ninguna fila nueva en `reservas`, `reserva_items` ni `reserva_eventos`;
  - la misma clave dos veces deja una sola reserva;
  - insertar a mano una reserva sin estudiante ni nota falla por el `check`;
  - `ocupacion` nombra la reserva del profesor con su nota;
  - con el rol `authenticated` y el `sub` de un estudiante en `request.jwt.claims`, no se lee la reserva del profesor ni se puede ejecutar `crear_reserva_admin`.
- **CA-29.10 (pantallas):** DADO los wireframes de `docs/specs/29-reserva-admin/wireframes/`, CUANDO se capturan sus estados a 390 px (y Solicitudes, Cuentas y la reserva creada también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Las opciones de «¿Para quién es?» se manejan con teclado, y en inglés ningún texto queda en español.
- **CA-29.11 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea desde «Nueva reserva» una reserva de profesor con el Estudio de TV, y desde «Generar reserva» una para una cuenta de prueba, ENTONCES:
  - las dos aparecen en «Por retirar»;
  - la cuenta de prueba ve la suya en «Mis reservas» y recibe el correo.

  Después del recorrido, las dos se cancelan y se da de baja la cuenta de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-29.1 a CA-29.7 | Tests en `test/admin-reservas.test.js` y `test/mis-reservas.test.js`, con un doble de Supabase (`perfiles`, `reservas`, `ocupacion`, `crear_reserva_admin`) y el doble de correo |
| CA-29.8 | Tests en `test/dominio/` (solicitud y catálogo) |
| CA-29.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/017_reserva_admin.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-29.10 | Capturas con `npm run captura` y `--simular`, en `docs/specs/29-reserva-admin/capturas/`, una por wireframe |
| CA-29.11 | Recorrido manual con la cuenta de admin del equipo y una cuenta de prueba, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Que el admin se salga del horario de la bodega en sus reservas: rigen las mismas reglas (CA-4.5.2, S20).
- Contar la reserva de un profesor en el reporte semestral y dejarla fuera del score (S20): el reporte y el score todavía no existen.
- Avisar de las solicitudes de estudiantes que ya tenían un espacio que pasa a «Solo profesores y admin» (resto de DT-55).
- Buscar al estudiante por nombre en «¿Para quién es?»: se escribe su correo (DD-14).
- Guardar a los profesores como contactos: cada reserva lleva su nota.

### Archivos

`supabase/migrations/017_reserva_admin.sql` · `supabase/verificaciones/017_reserva_admin.sql` · `src/dominio/solicitud.js` · `src/dominio/catalogo.js` · `src/routes/adminReservas.js` · `test/admin-reservas.test.js` · `test/mis-reservas.test.js` · `test/dominio/solicitud.test.js` · `test/dominio/catalogo.test.js` · `client/src/App.jsx` · `client/src/rutas.js` · `client/src/pantallas/Fechas.jsx` · `client/src/pantallas/Catalogo.jsx` · `client/src/pantallas/BarraCarrito.jsx` · `client/src/pantallas/Revisar.jsx` · `client/src/pantallas/ParaQuien.jsx` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/EditarReserva.jsx` · `client/src/pantallas/Cuentas.jsx` · `client/src/reserva/` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## HU-4.6 · Ver el perfil del estudiante
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.6.1 a CA-4.6.3 en `docs/backlog/E4-gestion-de-reservas.md`. Avance 3: Should (vuelve del recorte del 2 dic). Tiene pantallas: pasa por `/wireframes`.

## HU-3.8 · Buscar en el catálogo
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.8.1 a CA-3.8.4 en `docs/backlog/E3-reserva-del-estudiante.md`. Idea del equipo, no del cliente (S59, D9): la recomendaron en la demo de otro equipo. El cliente la valida. Tiene pantallas: pasa por `/wireframes`.

## HU-4.10 · Buscar en el panel
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.10.1 a CA-4.10.4 en `docs/backlog/E4-gestion-de-reservas.md`. Idea del equipo, no del cliente (S60, D10): buscar en Solicitudes, en el catálogo del admin y en Cuentas. El cliente la valida. La búsqueda en el catálogo depende de HU-2.2. Tiene pantallas: pasa por `/wireframes`.

## HU-3.7 · Leer las políticas de la bodega
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.7.1 y CA-3.7.2 en `docs/backlog/E3-reserva-del-estudiante.md`. Avance 3: Should (vuelve del recorte del 2 dic). Falta el texto de las políticas del cliente.

## HU-2.7 · Importar el catálogo desde el Excel
Lista: Backlog

E2 · Catálogo e inventario. Criterios parciales CA-2.7.1 a CA-2.7.6 en `docs/backlog/E2-catalogo-e-inventario.md`. Avance 3: Should (S31, S46). Falta el formato del Excel y las respuestas del cliente a la revisión de catálogos. Tiene pantallas: pasa por `/wireframes`.

## HU-4.7 · Registrar incidencias
Lista: Backlog

E4 · Gestión de reservas. Por refinar: faltan criterios. Avance 3: Should (vuelve del recorte del 2 dic).

## HU-4.8 · Ver el score del estudiante
Lista: Backlog

E4 · Gestión de reservas. Por refinar; el cliente valida la fórmula (S4, S22). Avance 3: Should (S31).

## HU-5.3 · Enviar la reserva aprobada a seguridad
Lista: Backlog

E5 · Notificaciones. Por refinar: faltan criterios. La Spec 11 envía a seguridad un correo de texto al aprobar; quedan el PDF y el Excel (RN-36, S39). Avance 3: Should (vuelve del recorte del 2 dic).

## HU-5.4 · Recordatorio y aviso de retraso
Lista: Backlog

E5 · Notificaciones. Por refinar. Avance 3: Should (S31).

## HU-5.5 · Resumen diario al admin
Lista: Backlog

E5 · Notificaciones. Por refinar. Avance 3: Should (S31).

## HU-5.6 · Reporte semestral
Lista: Backlog

E5 · Notificaciones. Por refinar. Avance 3: Should (S31).

## HU-1.7 · Acciones de Cuentas en celulares angostos
Lista: Backlog

E1 · Cuentas y acceso. Criterios CA-1.7.1 y CA-1.7.2 en `docs/backlog/E1-cuentas-y-acceso.md`. Pedido del cliente en la demo del 2 dic (D6, DD-13): «Dar de baja» debajo de «Bloquear» cuando no caben en una línea. Prioridad baja: solo pasa por debajo de unos 325 px.
