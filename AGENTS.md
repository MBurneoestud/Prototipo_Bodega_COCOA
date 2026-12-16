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
- `catalogo_completo_estudiantes/`: catálogo completo del profesor, el que está cargado en Supabase desde el 16 dic 2026. **Solo lectura.**
- `docs/prd/`: PRD. `docs/fuentes/`: fuentes del cliente. `docs/visitas/`: una copia por visita al cliente (`AAAA-MM-DD.md`), con sus comentarios y la transcripción. `docs/diseno/`: brand board.
- `supabase/verificaciones/`: consultas que comprueban los criterios de cada migración (se ejecutan con el MCP de Supabase).
- `docs/backlog/`: épicas e historias de usuario con sus criterios.
- `docs/tablero/tarjetas.md`: tarjetas que `/tablero` carga en Trello (las specs, antes de implementarse).
- `docs/specs/`: especificaciones de cada funcionalidad, con sus wireframes y capturas.
- `docs/deuda-tecnica.md`: atajos tomados y lo que quedó pendiente (DT-xx).
- `scripts/captura.js`: capturas de pantalla con Playwright (`npm run captura`).
- `DESIGN.md`: sistema de diseño.

Lo que todavía no existe (`src/`, `client/`, `test/`, `docs/specs/`, `supabase/verificaciones/`) se crea con la primera spec que lo necesite.

## Comandos
- `npm test`: ejecuta la batería de tests.
- `npm run dev`: arranca la API en modo desarrollo (cuando exista `src/index.js`).
- `cd client && npm run dev`: arranca el frontend en http://localhost:5173, con la API corriendo en otra terminal.

## Jerarquía de documentos
1. Lo que dijo el cliente (`docs/fuentes/`). Si dos fuentes se contradicen, manda la más reciente: la demo del 2 dic 2026 en lo que trata y la reunión del 11 nov 2026 sobre lo demás.
2. El PRD.
3. DESIGN.md y el brand board.

Si un documento de rango menor contradice a uno de rango mayor, se corrige el de rango menor. DESIGN.md no puede tener decisiones que no estén en el brand board o en el PRD (PRD §10): una decisión nueva se registra en el PRD en el mismo commit. Las reglas se citan por su id (RN-xx, S-xx, DD-xx).

## Convenciones
- Nombres del dominio en español (`reserva`, `unidad`, `kit`, `espacio`, `franja`). Las tablas del catálogo del profesor conservan sus nombres en inglés (`products`, `assets`, `stock_items`…).
- camelCase para variables y funciones de JavaScript; snake_case para tablas y columnas SQL.
- Rutas REST bajo `/api` (p. ej. `/api/reservas`, `/api/reservas/:id`).
- Horas en formato de 24 h y en hora de Ecuador (`America/Guayaquil`, S36). Nunca AM/PM.
- Estados de la reserva y de la unidad con los nombres exactos de RN-16 y RN-27.

## Reglas
- Nunca leer ni modificar `.env`, `supabase_Cred.txt` ni `Link Repo.txt`.
- Nunca escribir credenciales en el código; usar variables de entorno.
- La clave `service_role` / secreta de Supabase solo vive en el entorno de la API. Nunca en `client/` ni en variables `VITE_*`.
- Nunca modificar `catalogo_demo_estudiantes/` ni `catalogo_completo_estudiantes/` (PRD, S48).
- Si se vuelve a correr `catalogo_completo_estudiantes/catalogo.sql`, borra en cascada todo lo nuestro sobre el catálogo: después se aplican la `001`, la `021` y la `025` (que vuelve a agregar a `v_kits` sus textos en inglés). La `005` a la `014` ya no se pueden volver a correr tal cual. Todo cambio de esquema va en una migración nueva en `supabase/migrations/`.
- Las migraciones se pueden volver a ejecutar sin error (`if not exists`, `create or replace`, `drop … if exists`) y se corren en orden después de `catalogo_demo.sql`.
- Toda tabla nueva tiene RLS activado y sus políticas en la misma migración. El admin se reconoce con `public.es_admin()` (S54).
- El estudiante solo lee el catálogo por `v_catalogo_estudiante`, `v_unidades_estudiante` y `v_kits`. Nunca `assets` ni `v_catalogo` (S51).
- Las reglas de negocio (horario, franjas de 30 min, separación entre reservas, cancelación hasta 1 h antes, transiciones de estado) se validan en el servidor o en la base de datos, no solo en el frontend.
- **MCP de Supabase** (proyecto `rgpfrliyodnpnurmxztu`, el del avance con el catálogo demo):
  - El esquema solo cambia con `apply_migration`, usando el contenido exacto de un archivo de `supabase/migrations/`. Nunca con `execute_sql`.
  - `execute_sql` solo para consultas de lectura y para las verificaciones. Las que escriben datos de prueba van dentro de una transacción que termina en `rollback`.
  - Nunca borrar ni modificar datos del catálogo o de usuarios reales fuera de una spec que lo pida.
  - Si una consulta devuelve claves, tokens o datos personales que no hacen falta, no los repitas en la respuesta.
  - Los tests de `npm test` no se conectan a Supabase.
- Ninguna funcionalidad se implementa sin una spec en `docs/specs/`.
- Ejecutar `npm test` antes de dar una tarea por terminada.
- El uso de IA se registra en PRD §11 al cerrar cada avance, no dentro de una spec.

## Frontend
- El frontend vive en `client/` (React + Vite) y llama a la API con rutas relativas `/api/...` a través del proxy de Vite.
- Antes de crear o modificar cualquier archivo de `client/`, lee `DESIGN.md` (sistema de diseño) y la spec correspondiente.
- CSS plano, sin librerías de UI ni de CSS. Respeta la sección «No hacemos» de DESIGN.md.
- Colores, espacios, radios y fuentes solo desde las variables de `client/src/styles/tokens.css`, que se importa una sola vez en la entrada de la app (DD-02).
- Todo texto existe en español y en inglés (RN-42), y una pantalla nunca mezcla los dos idiomas. Tono y textos exactos, de DESIGN.md.
- Primero el celular: el estudiante usa la app desde el teléfono y el admin también aprueba desde ahí.
- Si la spec tiene wireframes (sección «Pantallas»), son la referencia de estructura: qué hay en cada pantalla, en qué orden y con qué textos. Colores, tipografía y componentes salen de DESIGN.md; el comportamiento, de los criterios de la spec.

## Flujo de trabajo
- **Backlog:** las épicas están en `docs/backlog/epicas.md` y las historias de cada épica, con sus criterios DADO / CUANDO / ENTONCES, en `docs/backlog/E<n>-<slug>.md`.
- **De historia a spec:** historia con criterios → `/wireframes HU-x.y` si tiene pantallas → spec en `docs/tablero/tarjetas.md` (lista «Por hacer») → `/tablero` la sube a Trello → `/siguiente-spec` la implementa.
- Las tareas viven en el tablero de Trello **Bodega COCOA**: Backlog → Por hacer → En curso → En revisión → Hecho.
- Cada spec se implementa en su propia rama `spec/<número>-<slug>`, creada desde `main`. Nunca se hace commit directo en `main` de código de la app; los cambios de documentos y del harness sí pueden ir directo a `main`.
- Una tarjeta del Backlog sin spec no se implementa.
- Si una spec toma un atajo o deja algo pendiente, lo anota en su sección «Pendientes» y en `docs/deuda-tecnica.md`; si paga una deuda, la pasa a «Pagada».
- No hagas push ni abras PR a mano: al terminar una spec, el hook de revisión adversarial la revisa y, si aprueba, abre el PR.
- Solo una persona mueve una tarjeta a «Hecho», después de revisar el PR.
- Los commits fuera de una spec se hacen con la skill `/commit` (Conventional Commits, en español). No hagas `git push` salvo que el usuario lo pida.
