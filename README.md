# Plataforma de reservas de la bodega COCOA (USFQ)

**Nombre:** Bodega COCOA, plataforma de reservas de la bodega de equipos del COCOA (USFQ).

**Integrantes:** Martín Burneo

**URL pública:** https://prototipo-bodega-cocoa-1.onrender.com (Render, plan gratis: la primera visita después de un rato sin uso tarda cerca de un minuto). La API está en https://prototipo-bodega-cocoa.onrender.com, y el sitio le reenvía `/api/*`.

Sistema web propio para que los estudiantes de la USFQ reserven equipos y espacios de la bodega del COCOA, y para que el administrador los apruebe y gestione, en reemplazo de EZRentOut.

## Cómo ejecutar el proyecto

**Requisitos:** Node.js 20 o más y un proyecto de Supabase con el catálogo demo y las migraciones (ver «Base de datos (Supabase)», más abajo).

1. Instala las dependencias de la API y del cliente:
   ```bash
   npm install
   cd client && npm install && cd ..
   ```
2. Crea los archivos de entorno a partir de los ejemplos y completa sus valores:
   - `.env`, desde [.env.example](.env.example): `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (la clave secreta, que solo usa la API). Las variables `SMTP_*`, `CORREO_*` y `CORREOS_ADMIN` son opcionales: sin ellas, la API arranca sin enviar correos.
   - `client/.env`, desde [client/.env.example](client/.env.example): `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (la clave publicable). Nunca pongas aquí la clave secreta.
3. Arranca la API (http://localhost:3000):
   ```bash
   npm run dev
   ```
4. En otra terminal, arranca el cliente y abre http://localhost:5173. Vite reenvía `/api/...` a la API.
   ```bash
   cd client && npm run dev
   ```
5. Ejecuta los tests (no se conectan a Supabase):
   ```bash
   npm test
   ```

**Cuentas:** no hay registro público. Las cuentas de estudiante (`@estud.usfq.edu.ec`) las crea el admin desde «Cuentas». La primera cuenta admin (`@usfq.edu.ec`) se crea a mano en Supabase: Authentication → Add user, con clave y «Auto confirm».

## Presupuesto para producción

Costo anual mínimo estimado si el sistema pasa a producción. Supone que el mantenimiento lo asume un desarrollador que la USFQ ya tiene contratado y que la USFQ da un subdominio de `usfq.edu.ec`. Los supuestos y el detalle están en el [PRD, sección 9](docs/prd/PRD.md#presupuesto-para-producción).

| Escenario | USD/año | Con Resend Pro (+240) | Cambios en el código |
|---|---|---|---|
| A. Render pagado (Supabase Pro y Render Starter) | ≈ 384 | ≈ 624 | Ninguno |
| B. Servidores de la USFQ (Supabase Pro) | ≈ 300 | ≈ 540 | Ninguno |
| C. API en Supabase Edge Functions (Supabase Pro y hosting estático gratis) | ≈ 300 | ≈ 540 | Reescribir la API |

## Documentos

- [PRD](docs/prd/PRD.md), [DESIGN.md](DESIGN.md) y [brand board](docs/diseno/brand-board-cocoa.pdf).
- [Revisión de los catálogos](docs/revision-catalogos.md) del cliente y del catálogo demo.

## Base de datos (Supabase)

El catálogo es el [catálogo demo](catalogo_demo_estudiantes/LEEME.md) que entregó el profesor (30 productos). Lo propio del proyecto va en [supabase/migrations/](supabase/migrations/), sin modificar el SQL del catálogo (PRD, S48).

**Instalar:**

1. Sigue el [LEEME del catálogo](catalogo_demo_estudiantes/LEEME.md): bucket público `catalogo` con las fotos y `catalogo_demo.sql` en el SQL Editor.
2. Ejecuta las migraciones en orden en el SQL Editor, empezando por [001_extension_catalogo.sql](supabase/migrations/001_extension_catalogo.sql).

**Restaurar el catálogo:** vuelve a ejecutar `catalogo_demo.sql` y después **todas** las migraciones en orden. La restauración borra las tablas del catálogo con `cascade`, así que se pierden las columnas, políticas, vistas y llaves foráneas que agregan las migraciones.

**Qué usa la app:**

- Estudiante: `v_catalogo_estudiante` (productos con su pestaña, tipo `unidad` o `cantidad` y hasta dos fotos), `v_unidades_estudiante` (unidades #1, #2… sin costo ni serie) y `v_kits`. No usa `v_catalogo` ni lee `assets` directamente (PRD, S51).
- Admin (correo `@usfq.edu.ec`, PRD S54): lee y edita todas las tablas del catálogo y `spaces`.
- Si `image_url` es `null`, la tarjeta muestra «Sin foto» (DD-07).

## Despliegue en Render

[render.yaml](render.yaml) declara dos servicios del plan gratis: `bodega-cocoa-api` (Web Service con la API) y `bodega-cocoa-web` (Static Site con el cliente). El Static Site reenvía `/api/*` a la API, así que el cliente sigue usando rutas relativas, sin CORS. Quien despliega hace estos pasos una vez:

1. En Render, New → Blueprint con este repositorio, y cargar los valores de las variables `sync: false`. `URL_CLIENTE` es la URL del Static Site, sin barra final.
2. En Supabase, Authentication → URL Configuration: «Site URL» igual a la URL del Static Site y, en «Redirect URLs», `<URL del Static Site>/crear-clave` y `<URL del Static Site>/nueva-clave`, además de las de `localhost:5173` para desarrollo.
3. Si la API tiene otro subdominio, corregir la `route` de `/api/*` en `render.yaml` y volver a desplegar el Static Site.
4. El Web Service del plan gratis se duerme a los 15 min sin uso, y la primera petición tarda cerca de un minuto. Antes de una demo, se abre `<URL del Static Site>/api/salud` y se espera la respuesta.
5. Recordatorios y avisos de retraso (Spec 38). La migración `020_avisos_programados.sql` programa en `pg_cron` una llamada cada 5 min a la API. Para que funcione:
   1. Crear una clave larga y aleatoria, por ejemplo con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   2. En Render, en el Web Service, agregar la variable `CLAVE_TAREAS` con esa clave.
   3. En Supabase, Project Settings → Vault, crear dos secretos: `url_tareas`, con `https://<URL de la API>/api/tareas/avisos`, y `clave_tareas`, con la misma clave.
   4. A los 5 min, comprobar en Supabase que `select status, return_message from cron.job_run_details order by start_time desc limit 5;` dice `succeeded`, y en los registros de Render que llega `POST /api/tareas/avisos` con 200. Mientras falten los secretos, la tarea falla sin hacer nada.

Las variables `VITE_*` se usan al compilar el cliente: si cambia su valor, hay que volver a desplegar el Static Site.
