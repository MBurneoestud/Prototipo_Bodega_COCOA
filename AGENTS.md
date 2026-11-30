# Plataforma de reservas de la bodega COCOA (USFQ)

## Proyecto
Sistema web para que los estudiantes de la USFQ reserven equipos, kits y espacios de la bodega del COCOA, y para que el administrador apruebe y gestione las reservas. Reemplaza a EZRentOut. Requisitos completos en [docs/prd/PRD.md](docs/prd/PRD.md).

## Stack
- **Base de datos y autenticación:** Supabase (Postgres, Auth y Storage), plan gratis.
- **API:** Node.js 20+, Express 5, `@supabase/supabase-js`, CommonJS (`require` / `module.exports`). Se despliega en Render.
- **Frontend:** React + Vite en `client/`. Se despliega en Render.
- Tests con `node --test`. Formato con Prettier.

## Estructura
- `src/app.js`: configuración de la app Express (sin `listen`).
- `src/index.js`: punto de entrada (arranca el servidor).
- `src/routes/`: routers de Express.
- `src/dominio/`: funciones puras de lógica de negocio (horarios, franjas, transiciones de estado…).
- `test/`: tests.
- `client/`: frontend React + Vite.
- `supabase/migrations/`: migraciones SQL propias, numeradas (`001_…`, `002_…`).
- `catalogo_demo_estudiantes/`: catálogo demo del profesor (SQL, CSV y fotos). **Solo lectura.**
- `docs/prd/`: PRD. `docs/fuentes/`: fuentes del cliente. `docs/diseno/`: brand board.
- `docs/specs/`: especificaciones de cada funcionalidad.
- `DESIGN.md`: sistema de diseño.

Lo que todavía no existe (`src/`, `client/`, `test/`, `docs/specs/`) se crea con la primera spec que lo necesite.

## Comandos
- `npm test`: ejecuta la batería de tests.
- `npm run dev`: arranca la API en modo desarrollo (cuando exista `src/index.js`).
- `cd client && npm run dev`: arranca el frontend en http://localhost:5173, con la API corriendo en otra terminal.

## Jerarquía de documentos
1. Lo que dijo el cliente (`docs/fuentes/`, con la reunión del 11 nov 2026 por encima del resto).
2. El PRD.
3. DESIGN.md y el brand board.

Si un documento de rango menor contradice a uno de rango mayor, se corrige el de rango menor. DESIGN.md no puede tener decisiones que no estén en el brand board o en el PRD (PRD §10): una decisión nueva se registra en el PRD en el mismo commit. Las reglas se citan por su id (RN-xx, S-xx, DD-xx).

## Convenciones
- Nombres del dominio en español (`reserva`, `unidad`, `kit`, `espacio`, `franja`). Las tablas del catálogo del profesor conservan sus nombres en inglés (`products`, `assets`, `stock_items`…).
- camelCase para variables y funciones de JavaScript; snake_case para tablas y columnas SQL.
- Rutas REST bajo `/api` (p. ej. `/api/reservas`, `/api/reservas/:id`).
- Horas en formato de 24 h y en hora de Ecuador (`America/Guayaquil`). Nunca AM/PM.
- Estados de la reserva y de la unidad con los nombres exactos de RN-16 y RN-27.

## Reglas
- Nunca leer ni modificar `.env`, `supabase_Cred.txt` ni `Link Repo.txt`.
- Nunca escribir credenciales en el código; usar variables de entorno.
- La clave `service_role` / secreta de Supabase solo vive en el entorno de la API. Nunca en `client/` ni en variables `VITE_*`.
- Nunca modificar `catalogo_demo_estudiantes/` (PRD, S48). Todo cambio de esquema va en una migración nueva en `supabase/migrations/`.
- Las migraciones se pueden volver a ejecutar sin error (`if not exists`, `create or replace`, `drop … if exists`) y se corren en orden después de `catalogo_demo.sql`.
- Toda tabla nueva tiene RLS activado y sus políticas en la misma migración. El admin se reconoce con `public.es_admin()` (S54).
- El estudiante solo lee el catálogo por `v_catalogo_estudiante`, `v_unidades_estudiante` y `v_kits`. Nunca `assets` ni `v_catalogo` (S51).
- Las reglas de negocio (horario, franjas de 30 min, separación entre reservas, cancelación hasta 1 h antes, transiciones de estado) se validan en el servidor o en la base de datos, no solo en el frontend.
- Ninguna funcionalidad se implementa sin una spec en `docs/specs/`.
- Ejecutar `npm test` antes de dar una tarea por terminada.
- Cuando Claude haga un trabajo importante del proyecto, se agrega una línea en PRD §11 (Uso de IA), en el avance que corresponda.

## Frontend
- El frontend vive en `client/` (React + Vite) y llama a la API con rutas relativas `/api/...` a través del proxy de Vite.
- Antes de crear o modificar cualquier archivo de `client/`, lee `DESIGN.md` (sistema de diseño) y la spec correspondiente.
- CSS plano, sin librerías de UI ni de CSS. Respeta la sección «No hacemos» de DESIGN.md.
- Colores, espacios, radios y fuentes solo desde las variables de `client/src/styles/tokens.css`, que se importa una sola vez en la entrada de la app (DD-02).
- Todo texto existe en español y en inglés (RN-42), y una pantalla nunca mezcla los dos idiomas. Tono y textos exactos, de DESIGN.md.
- Primero el celular: el estudiante usa la app desde el teléfono y el admin también aprueba desde ahí.
- Si la spec tiene wireframes (sección «Pantallas»), son la referencia de estructura: qué hay en cada pantalla, en qué orden y con qué textos. Colores, tipografía y componentes salen de DESIGN.md; el comportamiento, de los criterios de la spec.

## Flujo de trabajo
- Los commits se hacen con la skill `/commit` (Conventional Commits, en español). No hagas `git push` salvo que el usuario lo pida.
- **En preparación (fase 2 del harness):** tablero de Trello, specs desde `/siguiente-spec`, una rama por spec y PR automático después de la revisión adversarial. Hasta que esté listo, no uses `/tablero`, `/siguiente-spec` ni `/wireframes`.
