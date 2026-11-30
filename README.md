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
