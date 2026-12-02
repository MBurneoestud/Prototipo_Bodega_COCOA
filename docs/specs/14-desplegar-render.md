# Spec 14 · Desplegar en Render: Web Service para la API y Static Site para el cliente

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

#### Resultados (2 dic 2026)

| Criterio | Resultado |
| --- | --- |
| CA-14.1 | `test/despliegue.test.js` pasa: solo están `bodega-cocoa-api` y `bodega-cocoa-web`, con el plan `free` y los campos de la spec. |
| CA-14.2 | Pasa: la API tiene las 11 variables (con `NODE_VERSION: "20"`) y el Static Site solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Todas las demás llevan solo `sync: false`, y `SUPABASE_SECRET_KEY` aparece una sola vez en el archivo. |
| CA-14.3 | Pasa: `routes` = `rewrite` de `/api/*` a la API y después `rewrite` de `/*` a `/index.html`. Render asignó a la API `prototipo-bodega-cocoa.onrender.com` y no `bodega-cocoa-api.onrender.com`, así que el destino de `/api/*` se corrigió a `https://prototipo-bodega-cocoa.onrender.com/api/*`, como prevé la spec. |
| CA-14.4 | Pasa el test sobre `client/src`. Después de `npm run build` en `client/`, `grep -rnE "SECRET\|localhost:3000" client/dist` no devuelve nada (código de salida 1). La única coincidencia de `sb_secret_` en el bundle es la función de supabase-js que reconoce el prefijo de una clave (`r.startsWith("sb_secret_")`), no una clave. |
| CA-14.5 | Pasa (ver la salida de `curl` abajo): `/api/salud` responde 200 con `{"estado":"ok"}` y `/api/no-existe` responde 404 con el JSON de la API, ambos a través del Static Site. |
| CA-14.6 | Pasa: `/admin/solicitudes` y `/catalogo` responden 200 con el `index.html` (`text/html`). |
| CA-14.7 | Pasa. Con las cuentas de prueba (sesiones en `.auth/estudiante.json` y `.auth/admin.json`, guardadas en la URL pública): el estudiante entra, ve el catálogo del jueves 3 dic 10:00–12:00 y envía una solicitud con 1 batería IKAN NP-F750. En la base queda la reserva 19 en `pendiente`. El admin la ve en la bandeja y la aprueba, y la reserva 19 pasa a `aprobada`. El estudiante la ve como «Aprobada» en «Mis reservas». Los `POST` con `Authorization` (`/api/reservas` y la aprobación) pasan por el `rewrite` y llegan a la API. Capturas a 390 px en [14-desplegar-render/capturas/](14-desplegar-render/capturas/): `01-estudiante-entrada`, `02-estudiante-catalogo`, `03-estudiante-pendiente`, `04-admin-solicitudes`, `05-admin-aprobada` y `06-estudiante-aprobada`. |

`npm test`: 488 tests, 488 pasan.

#### Salida de `curl -i` contra la URL pública (2 dic 2026)

Static Site: `https://prototipo-bodega-cocoa-1.onrender.com` · Web Service: `https://prototipo-bodega-cocoa.onrender.com`. Se muestran la línea de estado, `Content-Type` y el comienzo del cuerpo.

```
=== GET https://prototipo-bodega-cocoa-1.onrender.com/api/salud
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
{"estado":"ok"}

=== GET https://prototipo-bodega-cocoa-1.onrender.com/api/no-existe
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
{"error":"No encontramos esa ruta."}

=== GET https://prototipo-bodega-cocoa-1.onrender.com/admin/solicitudes
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
<!doctype html>

=== GET https://prototipo-bodega-cocoa-1.onrender.com/catalogo
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
<!doctype html>

=== POST https://prototipo-bodega-cocoa-1.onrender.com/api/reservas (Authorization: Bearer token-invalido)
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
{"error":"Tu sesión terminó. Vuelve a entrar."}
```

Antes de corregir la regla, `/api/*` a través del Static Site devolvía 404 `text/plain` «Not Found» porque apuntaba a `bodega-cocoa-api.onrender.com`, que no existe (`x-render-routing: no-server`).

### Pendientes

- Al probar el CA-14.7, el estudiante se quedaba trabado en el aviso de privacidad: `service_role` no tiene `INSERT` ni `UPDATE` sobre `perfiles` (migración 006), así que la API recibe 403 al guardar el aviso, crear una cuenta o bloquear y dar de baja. No viene del despliegue: pasa igual en local. Para la prueba, el aviso de la cuenta de prueba se marcó a mano en el SQL Editor. El arreglo es la Spec 15 (`docs/tablero/tarjetas.md`).
- La reserva 19 de la cuenta de prueba quedó `aprobada` en la base, como dato de prueba.
- La documentación de Blueprints de Render dice que `plan` no aplica a los Static Sites. Se dejó `plan: free` en `bodega-cocoa-web` porque la spec lo pide. Si Render rechaza el Blueprint por ese campo, hay que quitarlo de ese servicio y ajustar el CA-14.1.

### Fuera de alcance

- Configurar el proveedor de SMTP: es un paso manual en Supabase Auth y en las variables del Web Service. Sin SMTP, la API arranca sin correos (Spec 11).
- Dominio propio, plan pago y mantener despierto el Web Service con un ping programado.
- Crear las cuentas de prueba: se crean a mano en Supabase (Authentication → Add user, con clave y «Auto confirm»), y el perfil del estudiante con un `insert` en `perfiles`.

### Archivos

`render.yaml` · `test/despliegue.test.js` · `README.md`
