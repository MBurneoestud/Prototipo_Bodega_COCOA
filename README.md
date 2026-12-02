# Plataforma de reservas de la bodega COCOA (USFQ)

**Integrantes:** Martín Burneo

Sistema web propio para que los estudiantes de la USFQ reserven equipos y espacios de la bodega del COCOA, y para que el administrador los apruebe y gestione, en reemplazo de EZRentOut.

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

Las variables `VITE_*` se usan al compilar el cliente: si cambia su valor, hay que volver a desplegar el Static Site.
