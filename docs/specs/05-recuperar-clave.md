# Spec 05 · Restablecer la clave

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

#### Resultados (1 dic 2026)

- **Tests:** `npm test` → 157 tests, 157 pasan.
  - `test/recuperar.test.js` (CA-05.1 a CA-05.4): correo normalizado y `redirectTo` a `/nueva-clave`; 202 con `{}` para un correo sin cuenta y para el límite de envíos (por `status: 429` o por `code: "over_email_send_rate_limit"`); 400 con `detalles.correo` para Gmail, vacío, solo espacios, ausente, no texto y dominios parecidos, sin llamar a Auth; 500 genérico con otro error de Supabase o sin red, con el error en la consola. El doble falla si la ruta llama a `from` o a `getUser`.
  - `test/cliente/recuperar.test.js` (CA-05.5, CA-05.6): `pedirEnlace` con error de campo sin llamar a `pedir`, 202 con el correo normalizado, 400 con `detalles.correo`, y `conexion.error` sin conexión o con 5xx; `estadoEnlace` da `"vencido"` con el hash `otp_expired` (con o sin sesión) y `"valido"` con una sesión de recuperación; `entrar.js` usa las funciones de `correo.js`.
  - `test/cliente/navegacion.test.js`: `/recuperar` sin sesión; con sesión lleva al destino del rol; `/nueva-clave` con o sin sesión.
- **Dominio en el servidor:** `grep -rn "resetPasswordForEmail" client/ --exclude-dir=node_modules --exclude-dir=dist` → sin resultados. ✔
- **CA-05.8:** 7 capturas a 390 px en `docs/specs/05-recuperar-clave/capturas/`: `pedir-enlace`, `enviando`, `error-correo`, `revisa-correo`, `nueva-clave`, `error-clave` y `enlace-vencido`.
  - Las respuestas de `/api/salud`, `/api/sesion/recuperar`, Supabase Auth y `/api/sesion` se simulan con `npm run captura -- --simular` y los archivos de `docs/specs/05-recuperar-clave/simulaciones/`.
  - La sesión del enlace se simula con el hash `#access_token=…&type=recovery`, y el enlace vencido con `#error=access_denied&error_code=otp_expired`.
  - La estructura, el orden y los textos coinciden con los wireframes, sin desplazamiento horizontal. «Revisa tu correo» usa el mensaje de éxito de DESIGN.md (fondo y borde de «aprobada»), donde el wireframe dibuja un recuadro gris.
  - No hizo falta cambiar `scripts/captura.js` ni `App.css`.
- **CA-05.7 (prueba real): pendiente.** La hace el equipo con una cuenta propia, después de configurar Supabase (ver «Pendientes»). Hay que anotar aquí la fecha y el resultado de cada paso:
  1. Desde `/recuperar`, llega el correo en español.
  2. El enlace abre «Crea una clave nueva».
  3. Con la clave nueva se entra y con la anterior no.
  4. El mismo enlace, abierto otra vez, muestra «Este enlace ya no sirve».
  5. Con un correo `@estud.usfq.edu.ec` sin cuenta, se ve el mismo «Revisa tu correo» y no llega nada.
- **Configuración de Supabase aplicada:** pendiente (ver «Pendientes»). Anotar aquí el valor de «Email OTP Expiration».

### Archivos agregados durante la implementación

- `client/src/sesion/api.js`: `pedirRecuperacion(correo)`, sin token.
- `client/src/rutas.js` y `client/src/App.jsx`, para las rutas `/recuperar` y `/nueva-clave` (el enrutador está en `rutas.js`, no en `navegacion.js`).
- `client/src/pantallas/CrearClave.jsx`: recibe las claves de texto como parámetro (por defecto, las de la invitación), y `NuevaClave.jsx` la reutiliza con las suyas. La pantalla de la Spec 04 no cambia.
- `test/cliente/navegacion.test.js`.
- `docs/specs/05-recuperar-clave/simulaciones/`.

### Pendientes

- **Configuración de Supabase (la hace el equipo en el panel):**
  - SMTP propio activo (S12).
  - `<URL_CLIENTE>/nueva-clave` en las URLs de redirección, para local y para Render.
  - Plantilla «Reset password» en español, con el asunto, el texto y el botón de la sección «Reglas».
  - Anotar el vencimiento del enlace («Email OTP Expiration», S42).

  Sin esto no se puede hacer CA-05.7.
- **Flujo del enlace:** la API crea el cliente de Supabase con el flujo por defecto (implícito), así que el enlace vuelve con la sesión en el hash y el navegador la lee sola. Si algún día se cambia a PKCE (`flowType: "pkce"`), el enlace pedido desde el servidor dejaría de funcionar en el navegador.
- **`/nueva-clave` con una sesión normal:** `estadoEnlace` (Spec 04) da `"valido"` con cualquier sesión. Un estudiante que ya entró puede abrir `/nueva-clave` a mano y cambiar su propia clave sin el correo. No permite cambiar la clave de otra persona. Pasa lo mismo con `/crear-clave`. Si se quiere exigir el enlace, se puede revisar `type=recovery` en el hash inicial o el evento `PASSWORD_RECOVERY` de Supabase, en una spec aparte.
- **Admin:** la API acepta también correos `@usfq.edu.ec` (la spec solo rechaza cuando `rolPorCorreo` da `null`), así que un admin puede recuperar su clave por el mismo camino. Después de guardar, `guardarClave` lo lleva al panel.
- **Textos en inglés:** se tradujeron los de las dos pantallas nuevas; el equipo puede revisarlos cuando llegue el selector de idioma.

### Archivos

`src/routes/sesion.js` · `test/recuperar.test.js` · `test/cliente/recuperar.test.js` · `client/src/sesion/recuperar.js` · `client/src/sesion/correo.js` (si se extrae) · `client/src/sesion/entrar.js` · `client/src/pantallas/` (recuperar, nueva clave) · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`
