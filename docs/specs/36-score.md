- **Historia:** HU-4.8 · Ver el score del estudiante (CA-4.8.1 a CA-4.8.7). **Reglas:** RN-40, RN-42. **Supuestos:** S4, S22, S62, S63 (el cliente valida la fórmula). **Decisiones:** DD-11, DD-26, DD-27, DD-32, DD-33.
- **Objetivo:** que el admin vea de un vistazo un score de 0 a 100 de cada estudiante, con de dónde sale, en su perfil y junto a cada solicitud, sin revisar todo su historial.
- **Depende de:**
  - la Spec 35: la tabla `incidencias`, con sus tipos y su anulación. Si todavía no está en `main`, esta spec espera;
  - la Spec 30: el perfil;
  - las Specs 10, 13, 19 y 29: la bandeja y las reservas de profesor.
- **Pantallas:** wireframes aprobados en `docs/specs/36-score/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración:** el score se calcula en el servidor a partir de las incidencias, cada vez que se pide. No se guarda.

### Reglas

**Dominio (`src/dominio/score.js`, funciones puras)**

- **DEBE** exportar `RESTA = { entrega_tardia: 10, no_retiro: 10, dano: 25, extravio: 25, multa: 25, bloqueo: 25 }` y `calcularScore(incidencias)`, que recibe `[{ id, tipo, fecha, anulaId, anuladaPor }]` y devuelve `{ score, restan, noRestan }`:
  - parte de 100 y resta `RESTA[tipo]` por cada incidencia que cuenta. Una entrega tardía resta 10 aunque sean varios días (S63);
  - no cuentan las anuladas (`anuladaPor` no nulo), las `otra`, ni los `bloqueo` con una `entrega_tardia` que cuenta, en la misma fecha o hasta 7 días antes (S22, S63);
  - el score nunca baja de 0 ni pasa de 100; sin incidencias, 100;
  - `restan` es `[{ tipo, cantidad, puntos }]`, en el orden de `RESTA`, solo con los tipos que restan;
  - `noRestan` es `[{ motivo: "bloqueo_por_retraso" | "anulada" | "otra", tipo, cantidad }]`, para el texto gris.
- **DEBE** contar toda la historia del estudiante, sin filtrar por semestre (S63).

**API**

- **DEBE** agregar `score: { score, restan, noRestan }` a `GET /api/admin/cuentas/:id` (Specs 30 y 35), calculado con las mismas incidencias que devuelve.
- **DEBE** agregar a cada reserva de estudiante de la bandeja (`GET /api/admin/reservas`) `estudiante.id` y `estudiante.score` (solo el número). La bandeja lee las incidencias de todos los estudiantes de la página en **una sola consulta** (`in('perfil_id', ids)`), no una por reserva. Las reservas de profesor (DD-26) no llevan `score`.
- **NO DEBE** devolver el score en ninguna ruta que use un estudiante (`/api/sesion`, `/api/reservas`, `/api/mis-reservas`…), ni en los correos (CA-4.8.7).

**Cliente**

- **DEBE** cambiar el recuadro «Semestre» de `Perfil.jsx` a «Semestre y score», como en los wireframes:
  - debajo de «Editar semestre», una línea divisoria y «Score 80 / 100»;
  - después, lo que resta: «1 entrega tardía (−10) · 1 no retiro (−10)», con plural y puntos por grupo («2 daños (−50)»);
  - en gris, lo que no resta: «No restan: 1 bloqueo por la entrega tardía · 1 daño anulado · 1 «Otra»». Sin incidencias, «Sin incidencias.».
- **DEBE** armar esos textos con una función pura del cliente, `textosScore(score, idioma)`, para probarlos sin pantalla.
- **DEBE** cambiar en `Solicitudes.jsx`, en las tarjetas y en la columna «Para», la línea del semestre a «3.º semestre · score 80», en todas las secciones, y hacer del nombre del estudiante un enlace a `/admin/cuentas/:id`. Las reservas de profesor siguen como en la Spec 29.
- **NO DEBE** usar colores, iconos ni rangos para el score.
- **DEBE** poner los textos en `es.js` y `en.js` («Semester and score», «Score 80 / 100», «1 late return (−10)», «1 no pick-up (−10)», «2 damages (−50)», «1 loss», «1 fine», «1 block», «Not counted: 1 block from the late return · 1 voided damage · 1 "Other"», «No incidents.», «Semester 3 · score 80»), agregar el score a DESIGN.md citando DD-33, y las capturas en `scripts/captura.js`.

### Criterios de aceptación

- **CA-36.1 (CA-4.8.1):** DADO una entrega tardía, un no retiro y un daño, CUANDO se llama `calcularScore`, ENTONCES da 55, con `restan` en el orden de `RESTA`.
- **CA-36.2 (CA-4.8.2):** DADO una entrega tardía del `2026-12-04` y un bloqueo del `2026-12-04` o del `2026-12-11`, CUANDO se calcula, ENTONCES el bloqueo no resta y va en `noRestan` como `bloqueo_por_retraso`. Con el bloqueo del `2026-12-12`, sin entrega tardía antes o con la entrega tardía anulada, resta 25.
- **CA-36.3 (CA-4.8.3):** DADO un daño anulado y la «Otra» que lo anula, CUANDO se calcula, ENTONCES ninguno resta, y los dos van en `noRestan`. Las incidencias de Ana de los wireframes dan 80.
- **CA-36.4 (CA-4.8.4):** DADO incidencias que restan 135, una entrega tardía de 5 días o ninguna incidencia, CUANDO se calcula, ENTONCES da 0, resta 10 por esa entrega, o da 100. Las fechas de hace más de un semestre cuentan igual.
- **CA-36.5 (CA-4.8.5):** DADO Ana, CUANDO el admin pide `GET /api/admin/cuentas/:id`, ENTONCES `score` es el de `calcularScore` con sus incidencias. `textosScore` da los textos exactos de los wireframes, en los dos idiomas.
- **CA-36.6 (CA-4.8.6):** DADO la bandeja con reservas de Ana, de Bruno y de un profesor, CUANDO el admin la pide, ENTONCES las de Ana y Bruno traen `estudiante.id` y `score` (80 y 0), la del profesor no, y se hizo una sola lectura de `incidencias`.
- **CA-36.7 (CA-4.8.7):** DADO un estudiante con sesión, CUANDO pide su perfil de admin, la bandeja o cualquier ruta suya, ENTONCES las del admin responden 403 y ninguna de las suyas trae `score`.
- **CA-36.8 (pantallas):** DADO los wireframes de `docs/specs/36-score/wireframes/`, CUANDO se capturan sus estados a 390 px (y el perfil y Solicitudes también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. El enlace del nombre se usa con teclado, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-36.1 a CA-36.4 | Tests en `test/dominio/score.test.js` |
| CA-36.5 (textos) | Tests de `textosScore` en `test/cliente/score.test.js` |
| CA-36.5 a CA-36.7 | Tests en `test/cuentas.test.js` y `test/admin-reservas.test.js`, con un doble de Supabase que cuenta las lecturas de `incidencias` |
| CA-36.8 | Capturas con `npm run captura` y `--simular`, en `docs/specs/36-score/capturas/`, una por wireframe, y recorrido manual con la cuenta de admin del equipo |
| Todos | `npm test` en verde |

#### Resultados (12 dic 2026)

- **CA-36.1 a CA-36.4:** `test/dominio/score.test.js`, 7 tests: 55 en el orden de `RESTA`; el bloqueo del mismo día y de 7 días después no resta, y sí resta a los 8 días, sin entrega tardía, con la tardía anulada o con la tardía posterior; Ana da 80 con el daño anulado y la «Otra» en `noRestan`; Bruno da 0 y muestra todo lo que resta (135); una tardía de 5 días de 2025 resta 10; sin incidencias, 100.
- **CA-36.5:** `test/cuentas.test.js` («Score en el perfil»): `GET /:id` trae el score de Ana (80, con `restan` y `noRestan`) y 100 sin incidencias. Los textos, en `test/cliente/score.test.js`, en los dos idiomas, con plurales, puntos por grupo y «Sin incidencias.».
- **CA-36.6:** `test/admin-reservas.test.js` («Score en la bandeja»): Ana 80, Bruno 0 y Carla 100 con su `estudiante.id`; la reserva de profesor sin `estudiante` ni score; **una sola** lectura de `incidencias` por pedido, y ninguna si no hay reservas de estudiante. También en aprobadas y canceladas. `textoSemestre` da «3.º semestre · score 80» y sigue dando «Reserva de profesor».
- **CA-36.7:** 403 al estudiante en el perfil del admin y en la bandeja, sin leer `incidencias`. Un test comprueba que solo `routes/cuentas.js` y `routes/adminReservas.js`, las dos con `requerirAdmin`, usan `dominio/score`.
- **`npm test`:** 1136 tests, 0 fallos.
- **CA-36.8 (capturas):** `docs/specs/36-score/capturas/`, con `simulaciones/generar.js` (reusa los perfiles de la Spec 35 y calcula el score con `calcularScore`) y `simulaciones/capturar.js`: `perfil-movil`, `perfil-escritorio`, `perfil-sin-incidencias-movil`, `solicitudes-movil`, `solicitudes-escritorio`, `en-perfil-movil`, `en-solicitudes-movil`. Estructura, orden y textos coinciden con los wireframes. Diferencias que quedan (DT-109): el score va en 22 px y no en 20 px, y en la tabla de Solicitudes «· score 80» pasa a una segunda línea.
- **CA-36.8 (de punta a punta, solo lectura):** API local con Supabase, cuenta de admin del equipo. El perfil de Ana Pérez da `score` 65 (la entrega tardía 25 y el daño 26 de la Spec 35: −10 y −25); la bandeja trae 65 en sus reservas aprobadas y canceladas, 100 en las de Bruno Andrade y nada en la reserva de profesor 121. Con la cuenta de estudiante de prueba: 403 en el perfil del admin y en la bandeja, y `/api/sesion` y `/api/reservas` sin score. Capturas: `punta-a-punta-perfil-movil.png` y `punta-a-punta-solicitudes-escritorio.png`. No se creó ni cambió ninguna fila.

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Que el cliente valide la fórmula (S4, S22, S63): si cambia, solo cambian `RESTA` y `calcularScore`.
- El score en Cuentas y un historial del score en el tiempo.
- Rangos o colores para el score.

### Archivos

`src/dominio/score.js` · `src/dominio/bandeja.js` · `src/routes/cuentas.js` · `src/routes/adminReservas.js` · `test/dominio/score.test.js` · `test/cliente/score.test.js` · `test/cuentas.test.js` · `test/admin-reservas.test.js` · `client/src/reserva/score.js` · `client/src/pantallas/Perfil.jsx` · `client/src/pantallas/Solicitudes.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Pendientes

- **`estudiante.id` va en todas las reservas del admin**, no solo en la bandeja: se agrega en `armarReserva`, que también arma la respuesta de crear, aprobar o editar una reserva. Es el id del perfil, que el admin ya ve en Cuentas. El `score` sí va solo en `GET /api/admin/reservas`.
- **El score en la bandeja se calcula solo con `tipo`, `fecha` y `anula_id`**, sin leer las reservas ni los autores de las incidencias, para que sea una sola consulta.
- La fórmula sin validar, el score en Cuentas, su historial y los rangos o colores siguen fuera (DT-108). Las incidencias en la bandeja, también (DT-10).
- Score en 22 px y «· score 80» en dos líneas en la tabla (DT-109).
- **Revisión adversarial (intento 1):** el hallazgo alto (la tarjeta perdía el score al aprobar o marcar retirada) se corrigió: la reserva de la respuesta conserva el score de la tarjeta (`conservarScore`, con test) y la bandeja se recarga después de cada acción, para que «No retirada» y una «Devuelta» tarde actualicen las otras tarjetas del estudiante. Quedan, de severidad media y baja:
  - **[media] `client/src/reserva/bandeja.js`:** sin semestre (`perfiles.semestre` admite nulos), `textoSemestre` devuelve "" y el score no se ve en la bandeja. Arreglo: «score 80» con su clave en `es.js` y `en.js`, y su test.
  - **[media] `client/src/App.css`:** el enlace del nombre en las tarjetas y la tabla de Solicitudes mide unos 24 px de alto, menos que los 44 px de zona táctil de DESIGN.md. Arreglo: `display: inline-flex; align-items: center; min-height: 44px` en ese enlace, con margen negativo para no mover la maqueta.
  - **[baja] `src/routes/adminReservas.js`:** `conScore` lee las incidencias sin paginar; con más de 1000 filas (límite habitual de PostgREST) se truncarían sin error y el score saldría más alto. Arreglo: paginar con `.range()` o anotarlo como deuda.
