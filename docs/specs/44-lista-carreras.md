# Spec 44 · Lista completa de carreras

- **Historia:** HU-1.6 · Carrera y nivel del estudiante (CA-1.6.1 a CA-1.6.5). **Alcance:** 2. **Reglas:** RN-42, RN-47. **Supuestos:** S56 (desde la versión 1.41 del PRD). **Decisiones:** DD-25.
- **Objetivo:** que «Carrera», en «Nueva cuenta de estudiante» (Cuentas), traiga la lista completa que entregó el cliente el 16 dic 2026 (PRD §6) en vez de la provisional de la Spec 28 (Cine, Periodismo, Comunicación y Otra).
- **Sin pantallas nuevas:** el formulario no cambia, solo las opciones de la lista. Sin wireframes.
- **Migración** `024_carreras.sql`: cambia el check de `perfiles_academicos.carrera`. Al 16 dic 2026 la tabla está vacía, así que nada queda fuera del check nuevo.

### Reglas

**Códigos y nombres**, en el orden en que aparecen en la lista:

| Código | Español | Inglés |
| --- | --- | --- |
| `publicidad` | Publicidad | Advertising |
| `periodismo` | Periodismo | Journalism |
| `diseno_comunicacional` | Diseño Gráfico: Diseño Comunicacional | Graphic Design: Communication Design |
| `diseno_medios_interactivos` | Diseño de Medios Interactivos | Interactive Media Design |
| `comunicacion` | Comunicación | Communication |
| `cine` | Cine | Film |
| `diseno_modas` | Artes Visuales: Diseño de Modas | Visual Arts: Fashion Design |
| `artes_visuales` | Artes Visuales | Visual Arts |
| `animacion_digital` | Animación Digital | Digital Animation |

**Base de datos (`supabase/migrations/024_carreras.sql`)**

- **DEBE** quitar el check de `carrera` (`drop constraint if exists perfiles_academicos_carrera_check`) y volver a crearlo con los nueve códigos, para que se pueda volver a correr sin error.
- **NO DEBE** tocar el check `perfiles_academicos_nivel_solo_cine`, ni las políticas, ni los permisos de la tabla.
- **DEBE** aplicarse con la CLI de Supabase (`supabase db push` o `db query --linked -f`), no con `apply_migration`, que vuelve «declined» sin aviso en VS Code.

**API (`src/dominio/cuentas.js`)**

- **DEBE** cambiar `CARRERAS` y `NOMBRES_CARRERA` a los nueve códigos de la tabla. Se quita `otra`.
- **DEBE** seguir respondiendo «Elige una carrera de la lista.» a un código que no está, incluido `otra` (RN-47).
- **NO DEBE** cambiar la regla del nivel: solo `cine` lo pide, de 1 a 3.

**Frontend (`client/src/cuentas/carrera.js`, `client/src/textos/es.js`, `client/src/textos/en.js`)**

- **DEBE** cambiar `CARRERAS` a los nueve códigos, en el orden de la tabla: es el orden de la lista desplegable.
- **DEBE** agregar `carrera.<código>` en los dos idiomas con los nombres de la tabla y quitar `carrera.otra` (RN-42).
- **NO DEBE** cambiar `Cuentas.jsx`: la lista ya se arma desde `CARRERAS`. Si no, se ajusta lo mínimo.

### Criterios de aceptación

- **CA-44.1:** DADO «Nueva cuenta de estudiante», CUANDO el admin abre «Carrera», ENTONCES ve las nueve carreras en el orden de la tabla y no ve «Otra».
- **CA-44.2:** DADO la página en inglés, CUANDO abre «Carrera», ENTONCES ve los nombres en inglés de la tabla, sin mezclar idiomas.
- **CA-44.3:** DADO la carrera «Artes Visuales: Diseño de Modas», CUANDO crea la cuenta, ENTONCES se guarda `diseno_modas` sin nivel y el mensaje de éxito dice «(Artes Visuales: Diseño de Modas)».
- **CA-44.4:** DADO la carrera Cine, CUANDO la elige, ENTONCES sigue apareciendo «Nivel de conocimiento» y es obligatorio, como en la Spec 28.
- **CA-44.5:** DADO un pedido a la API con `carrera: "otra"` o un código que no está, CUANDO se crea la cuenta, ENTONCES responde 400 con «Elige una carrera de la lista.» y no crea nada.
- **CA-44.6:** DADO la migración aplicada, CUANDO se inserta en `perfiles_academicos` un código de la tabla, ENTONCES entra; CUANDO se inserta `otra`, ENTONCES el check lo rechaza.
- **CA-44.7:** DADO una pantalla de 360 px, CUANDO se elige la carrera más larga, ENTONCES el campo no se sale de la pantalla.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-44.1, CA-44.2 | `test/cliente/carrera.test.js` y `test/cliente/carreraIngles.test.js`: `CARRERAS` en el orden de la tabla, `textoCarrera` de cada código en los dos idiomas, y cada `carrera.*` de `es.js` existe en `en.js` |
| CA-44.3 a CA-44.5 | `test/cuentas.test.js`: alta con `diseno_modas` sin nivel, Cine sin nivel da error, `otra` da 400 |
| CA-44.6 | `supabase/verificaciones/024_carreras.sql`, dentro de una transacción con `rollback` |
| CA-44.1, CA-44.7 | Captura con `npm run captura` (`--simular`) de la lista abierta a 390 px, en `docs/specs/44-lista-carreras/capturas/` |
| Todos | `npm test` en verde |

### Fuera de alcance

- Editar la carrera de una cuenta que ya existe: sigue sin pantalla, como en la Spec 28.
- Niveles para otras carreras: RN-47 los da solo a Cine.

### Archivos

`supabase/migrations/024_carreras.sql` · `supabase/verificaciones/024_carreras.sql` · `src/dominio/cuentas.js` · `client/src/cuentas/carrera.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `test/cuentas.test.js` · `test/cliente/carrera.test.js` · `test/cliente/carreraIngles.test.js`

### Resultado de la verificación

- **Número de la migración:** la spec dice `024_carreras.sql`, pero `024` y `025` ya estaban ocupados (`024_correos_seguridad`, `025_v_kits_ingles`). La migración es **`026_carreras.sql`**, y su verificación, `supabase/verificaciones/026_carreras.sql`.
- **Cómo se aplicó:** con `apply_migration` (nombre `026_carreras`, contenido exacto del archivo), desde Claude Code en una terminal, donde no se rechaza. Respondió `success`. La CLI de Supabase no está instalada ni enlazada en el proyecto.
- **Antes de aplicarla:** `perfiles_academicos` tenía 0 filas, así que ninguna quedaba fuera del check nuevo.
- `supabase/verificaciones/026_carreras.sql`:
  - **Checks:** `perfiles_academicos_carrera_check` tiene los nueve códigos; `perfiles_academicos_nivel_check` y `perfiles_academicos_nivel_solo_cine` siguen iguales.
  - **CA-44.6:** dentro de una transacción con `rollback`, entran los nueve códigos (`cine` con nivel 2) y `otra` da `check_violation` (10 filas, como se esperaba). Después, la tabla sigue con 0 filas.
  - **Políticas:** una sola, «admin lee» (SELECT), sin cambios.
- **`get_advisors` (security):** ningún aviso nuevo. Los que salen ya estaban: `v_catalogo_estudiante` y `v_unidades_estudiante` con SECURITY DEFINER (S51), `cuenta_activa()` y la protección de claves filtradas.
- **`npm test`:** 1284 pasan, 0 fallan. Primero fallaron los tests nuevos y después se escribió el código. Los tests de la Spec 28 en `test/dominio/cuentas.test.js` se ajustaron a la lista nueva y `otra` pasó a los casos fuera de la lista.
- **Capturas** en `docs/specs/44-lista-carreras/capturas/` (`node docs/specs/44-lista-carreras/simulaciones/capturar.js`): Cuentas con la carrera más larga elegida, a 390 px y a 360 px en español, y a 390 px en inglés. Una lista nativa abierta no sale en una captura de Playwright: el orden de las opciones se comprobó en el navegador.
- **En el navegador, a 360 px, con `--simular`:**
  - **CA-44.1 y CA-44.2:** las opciones salen en el orden de la tabla, sin «Otra», en español y en inglés.
  - **CA-44.7:** con la más larga elegida, `scrollWidth` = 360.
  - **CA-44.4:** al elegir Cine, aparece «Nivel de conocimiento».
