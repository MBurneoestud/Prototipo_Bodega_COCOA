---
name: siguiente-spec
description: Toma de Trello (vía MCP) la siguiente spec de la lista "Por hacer" del tablero Bodega COCOA, la mueve a "En curso" y la implementa con tests en una rama propia. Úsala para empezar la siguiente tarea.
disable-model-invocation: true
---

# Siguiente spec

## Antes de empezar

1. Ejecuta `git status`. Si hay cambios sin commit, detente y avisa al usuario.
2. Cámbiate a `main` y actualízala con `git pull`.

## Elegir la spec

3. En el tablero **Bodega COCOA**, toma la **primera tarjeta de la lista «Por hacer»**. No consideres tarjetas de otras listas: las de «En curso» o «En revisión» ya están en marcha. Si «Por hacer» está vacía, avisa y detente.
4. La descripción de la tarjeta es la spec. Resume en pocas líneas su objetivo, su historia (HU-x.y) y sus criterios de aceptación.
5. Lee lo que la spec cita: la historia en `docs/backlog/`, las reglas del PRD (RN, S, DD) y, si toca `client/`, `DESIGN.md`. Si la spec contradice al PRD o a lo que dijo el cliente, detente y avisa: no se implementa una spec que contradice una fuente de rango mayor.
6. Propón un plan: qué archivos vas a crear o cambiar, qué test o qué consulta de verificación comprueba cada criterio y qué queda fuera. **Espera a que el usuario apruebe el plan** antes de seguir.

## Cuando el usuario apruebe el plan

7. Guarda la descripción de la tarjeta, sin cambios, en `docs/specs/<número>-<slug>.md` (por ejemplo, «Spec 03 · Validar el horario de una reserva» → `docs/specs/03-validar-horario-reserva.md`).
8. Crea la rama `spec/<número>-<slug>` desde `main`.
9. Crea `.claude/estado/spec-en-curso.json` con este contenido:
   ```json
   { "titulo": "<título de la tarjeta>", "tarjeta": "<enlace a la tarjeta>", "spec": "docs/specs/<archivo>.md", "base": "main", "intentos": 0 }
   ```
10. En Trello, mueve la tarjeta a **«En curso»** y agrega un comentario: «En curso en la rama `spec/<número>-<slug>`».

## Implementar

11. **Código JavaScript (`src/`, `client/`):** para cada criterio, escribe primero el test, comprueba que falla, escribe el código y comprueba que pasa. Los tests no se conectan a Supabase: la lógica va en funciones puras de `src/dominio/` y las rutas reciben el cliente de Supabase inyectado, para probarlas con un doble. Al final, `npm test` debe pasar completo.
12. **Base de datos (`supabase/migrations/`):** se trabaja con el MCP de Supabase. Para cada criterio de la base de datos:
    - Escribe la migración nueva (`supabase/migrations/<NNN>_<slug>.sql`), que se pueda volver a ejecutar, con RLS y políticas para toda tabla nueva. Nunca toques `catalogo_demo_estudiantes/`.
    - Escribe en `supabase/verificaciones/<NNN>_<slug>.sql` una consulta por criterio, con un comentario que diga qué resultado se espera (por ejemplo, `-- CA-02.3: debe devolver 0 filas`). Las verificaciones que prueban permisos simulan al usuario dentro de una transacción que termina en `rollback` (`set local role authenticated` y `set local request.jwt.claims`), para no dejar datos de prueba.
    - Aplica la migración con `apply_migration`, con el nombre del archivo sin `.sql` (`<NNN>_<slug>`) y el contenido exacto del archivo. Nunca cambies el esquema con `execute_sql`: si la migración falla, corrige el archivo y vuelve a aplicarlo.
    - Ejecuta cada verificación con `execute_sql` y compara el resultado con lo esperado. Si algo no coincide, corrige la migración y repite este paso.
    - Ejecuta `get_advisors` (tipo `security`) y corrige cualquier aviso que cause la migración, como una tabla sin RLS o una vista que salta las políticas.
    - Copia en la sección «Verificación» de la spec los resultados que obtuviste.
13. **Si la spec tiene una sección «Pantallas» con wireframes:** con la API y el cliente corriendo, saca una captura de cada estado con `npm run captura` (a 390 px y, si hay wireframe de escritorio, a 1280 px) en `docs/specs/<número>-<slug>/capturas/`. Para pantallas que piden login, usa `--rol estudiante` o `--rol admin`: el script entra con las cuentas de prueba del `.env` en cada corrida. Si responde que faltan las variables `CAPTURA_*`, pide al usuario que las agregue (están en `.env.example`). Compara cada captura con su wireframe: la estructura, el orden y los textos deben coincidir; los colores y las fuentes salen de DESIGN.md. Corrige las diferencias de estructura y lista las que queden.
14. No cambies nada que la spec no pida. Si encuentras algo fuera de alcance, anótalo en una sección «Pendientes» al final de la spec.
15. Haz el commit tú mismo siguiendo las reglas de `.claude/skills/commit/SKILL.md`: agrega solo los archivos de la spec y `docs/specs/` (incluidas las capturas), y usa el número de spec en el mensaje (por ejemplo, `feat(spec-03): validar el horario de una reserva`).
16. Termina con un resumen de dos líneas. **No hagas push ni abras el PR:** al terminar, el hook de revisión adversarial revisa el cambio y, si lo aprueba, abre el PR.

## Cuando el hook responda

- **Si rechaza:** corrige solo los hallazgos de severidad alta, vuelve a ejecutar `npm test` (y, si cambiaste SQL, vuelve a aplicar la migración y a ejecutar las verificaciones, como en el paso 12), haz commit y termina otra vez.
- **Si aprueba:** mueve la tarjeta a **«En revisión»**, comenta en ella el enlace del PR, borra la carpeta `.claude/estado` y responde solo con la URL del PR. Justo después de la URL, revisa la primera tarjeta de «Por hacer» en Trello. Si su descripción pide una migración (cita `supabase/migrations/` o una función, tabla o política nueva), agrega una línea: «La siguiente spec (<título>) necesita una migración: corre `/siguiente-spec` desde `claude` en una terminal, porque en VS Code `apply_migration` se rechaza solo.» Si no la pide o «Por hacer» está vacía, no agregues nada.

**Nunca muevas una tarjeta a «Hecho».** Eso lo decide una persona después de revisar el PR.
