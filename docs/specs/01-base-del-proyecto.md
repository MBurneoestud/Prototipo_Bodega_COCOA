# Spec 01 · Base del proyecto: API, cliente y tokens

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

#### Resultados (1 dic 2026)

| Criterio | Resultado |
| --- | --- |
| CA-01.1 a CA-01.5 | `npm test`: pasan los 7 tests de `test/app.test.js` (incluye un `ErrorApi` sin `detalles`, que no devuelve la clave, y un JSON válido que sí llega a la ruta). El doble de Supabase registra 0 accesos. |
| CA-01.6 | `npm test`: pasan los 2 tests de `test/index.test.js` (falta `SUPABASE_SECRET_KEY` o `SUPABASE_URL` → código 1, el mensaje nombra la variable y no muestra el valor de la otra). |
| CA-01.7 | El `grep` de colores solo encuentra `client/src/styles/tokens.css` (17 líneas). `grep -rn "tokens.css" client/src` da una línea: `client/src/main.jsx:3`. `tokens.css` es idéntico al bloque de DESIGN.md (`diff` sin diferencias) y está en `.prettierignore` para que el formateo no lo cambie. |
| CA-01.8 | [`capturas/salud-ok-390.png`](01-base-del-proyecto/capturas/salud-ok-390.png): barra negra con «BODEGA COCOA» y nada más. [`capturas/sin-conexion-390.png`](01-base-del-proyecto/capturas/sin-conexion-390.png): con la API apagada, el mensaje de error con el texto exacto. En los dos casos `scrollWidth` = 390 (sin desplazamiento horizontal). La API se arrancó con valores de relleno en las variables de Supabase, porque `/api/salud` no las usa. |
| Alcance | Sin migraciones, tablas ni pantallas de login o catálogo. `vite build` compila; avisa que `../fonts/Nexa-Bold.woff2` no existe, como se espera (NEXA pendiente, DD-04). |

### Archivos

`src/app.js` · `src/errores.js` · `src/index.js` · `test/app.test.js` · `test/index.test.js` · `.env.example` · `package.json` · `client/` (Vite, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/styles/tokens.css`, `src/textos/`, `.env.example`)

### Pendientes

- **Textos en inglés (RN-42):** con el visto bueno del equipo, se agregó `client/src/textos/en.js` con las mismas claves que `es.js`. `texto()` usa el español por defecto y, si falta una clave en el idioma activo, el español. El selector de idioma queda para su propia spec.
- **Logo:** la barra muestra «Bodega COCOA» en texto. El logo reducido en negativo se agrega cuando el cliente entregue el archivo (DESIGN.md, «Pendientes»).
- **`.prettierignore`:** se agregó `client/src/styles/tokens.css`, para que el formateo automático no se aparte del bloque de DESIGN.md.
- **Script `test`:** pasa a `node --test "test/**/*.test.js"`, para que solo ejecute los tests de `test/` y no los de `node_modules` ni los de `client/`.
- **esbuild:** `npm install` en `client/` avisa que el `postinstall` de esbuild quedó sin aprobar (`npm approve-scripts`). Vite compila igual con el binario de la plataforma, pero conviene revisarlo al configurar el despliegue en Render.
