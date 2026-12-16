- **Historia:** HU-5.5 · Resumen diario al admin (CA-5.5.1 a CA-5.5.6). **Reglas:** RN-27, RN-39. **Supuestos:** S30, S36, S40, S66 (el cliente valida la propuesta). **Decisiones:** DD-24.
- **Objetivo:** que el admin sepa cada mañana qué tiene que aprobar, entregar y recibir, qué está atrasado y qué sigue en mantenimiento, sin entrar al sistema diez veces al día.
- **Depende de:**
  - la Spec 38: `POST /api/tareas/avisos`, la tarea de `pg_cron` y `vence_en` en la cola;
  - la Spec 24: los días del horario general y los feriados en la base de datos;
  - la Spec 27: la cola de reintentos.
  Si alguna todavía no está en `main`, esta spec espera.
- **Pantallas:** ninguna. Los textos del correo van en los criterios de HU-5.5.
- **Necesita migración:** `supabase/migrations/021_resumen_diario.sql`. Si el número ya está tomado, se usa el siguiente al mayor de la carpeta.

### Reglas

**Base de datos (`021_resumen_diario.sql`)**

- **DEBE** agregar a `configuracion_bodega` `ultimo_resumen date`, nulo al principio.
- **DEBE** crear `tomar_resumen(p_hoy date) returns boolean`, `security definer`, con `set search_path = ''`. En una sola sentencia, pone `ultimo_resumen = p_hoy` si era distinto o nulo, y devuelve si lo cambió. Así dos llamadas a la vez dan un solo `true`. Solo la puede ejecutar `service_role`.
- **DEBE** ampliar el `check` de `correos_pendientes.tipo` con `'resumen'`, y su `destino` sigue siendo `'admins'`.
- **DEBE** agregar `supabase/verificaciones/021_resumen_diario.sql` con dos llamadas el mismo día y una al día siguiente, dentro de una transacción con `rollback`.

**Dominio (funciones puras)**

- **DEBE** crear `tocaResumen(ahora, { dias, feriados })` en `src/dominio/horario.js`. Es verdadero si, en hora de Ecuador (S36), el día está en `dias` del horario general, no es feriado y la hora está entre las 07:30 y las 17:20. Los horarios especiales no cuentan.
- **DEBE** crear `resumenDiario({ hoy, pendientes, retiros, devoluciones, atrasadas, mantenimiento, urlCliente })` en `src/correos/plantillas.js`, que devuelve `{ asunto, texto }`:
  - el asunto es «Resumen de la bodega · jue 3 dic»;
  - van, en el orden y con las líneas de CA-5.5.2, solo las secciones con algo;
  - «En mantenimiento (n)» termina con «Siguen en mantenimiento hasta que los marques como disponibles.»;
  - sin nada, «Hoy no hay reservas ni unidades en mantenimiento.»;
  - al final, el enlace a Solicitudes (`urlCliente`), como en el correo de la nueva solicitud.
  Usa `loReservado`, `rango` y `hora`, sin copiarlos.

**API**

- **DEBE** agregar a `POST /api/tareas/avisos` (Spec 38), después de los recordatorios: si `tocaResumen(ahora, …)` y `tomar_resumen(hoy)` da `true`, lee y envía el resumen con `avisar`, con tipo `resumen`, a `correosAdmin`. Si falla, va a la cola con `vence_en` a las 17:20 de ese día. La respuesta suma `resumen: true | false`.
- **DEBE** leer para el resumen, con la clave secreta:
  - las `pendiente`, todas, por `inicio`;
  - las `aprobada` que empiezan hoy, por hora de retiro;
  - las `retirada` o `aprobada` que terminan hoy, por hora de devolución;
  - las atrasadas, con `estaAtrasada` de `src/dominio/bandeja.js`;
  - las unidades (`assets`) y los espacios (`spaces`) con `status = 'mantenimiento'`, con `etiquetaUnidad` y el nombre del espacio.
  Todo con las lecturas de la bandeja (`completar`), sin una consulta por reserva.
- **NO DEBE** enviar el resumen al estudiante ni a seguridad, ni escribir en la consola nombres o correos.

### Criterios de aceptación

- **CA-39.1 (CA-5.5.1):** DADO el `jue 3 dic`, CUANDO la tarea corre a las 07:25, a las 07:32 y a las 07:37, o dos llamadas llegan a la vez a las 07:32, ENTONCES sale un solo resumen, en la llamada de las 07:32, a los dos admins.
- **CA-39.2 (CA-5.5.2):** DADO 2 pendientes, 3 retiros y 2 devoluciones de hoy, 1 atrasada y 2 unidades en mantenimiento, CUANDO se llama `resumenDiario`, ENTONCES el texto tiene las cinco secciones en orden, con su número y las líneas exactas de CA-5.5.2, y termina con el enlace. Sin pendientes, no hay sección «Por aprobar».
- **CA-39.3 (CA-5.5.3):** DADO la Sony PXW-Z90V #3 y un espacio en mantenimiento, CUANDO corre el resumen dos días seguidos, ENTONCES salen los dos días. Cuando la unidad vuelve a `disponible`, deja de salir.
- **CA-39.4 (CA-5.5.4):** DADO un día sin nada, CUANDO corre, ENTONCES sale el resumen con «Hoy no hay reservas ni unidades en mantenimiento.».
- **CA-39.5 (CA-5.5.5):** DADO un sábado, un domingo o un feriado, CUANDO corre a las 07:32, ENTONCES `tocaResumen` es falso y no se llama a `tomar_resumen`. El lunes siguiente, el resumen trae las pendientes y las atrasadas del fin de semana.
- **CA-39.6 (CA-5.5.6):** DADO el transporte caído, CUANDO sale el resumen, ENTONCES queda en `correos_pendientes` con tipo `resumen` y `vence_en` a las 17:20, y `reintentarPendientes` lo borra sin enviarlo después de esa hora.
- **CA-39.7 (S36):** DADO el servidor con `TZ=UTC`, CUANDO son las 12:32 UTC del jueves, ENTONCES `tocaResumen` lo toma como las 07:32 del jueves en Ecuador. A las 02:00 UTC del viernes sigue siendo jueves en Ecuador.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-39.1 (doble llamada) | `supabase/verificaciones/021_resumen_diario.sql` con el MCP de Supabase, en una transacción con `rollback` |
| CA-39.5, CA-39.7 | Tests de `tocaResumen` en `test/dominio/horario.test.js` |
| CA-39.2 a CA-39.4 | Tests de `resumenDiario` en `test/correos/plantillas.test.js` |
| CA-39.1, CA-39.3, CA-39.6 | Tests en `test/tareas.test.js`, con dobles de Supabase y del transporte |
| Todos | `npm test` en verde |

**Resultados (16 dic 2026).** La migración y su verificación se llaman `023_resumen_diario`: 021 y 022 ya los usó el catálogo completo.

- `supabase/verificaciones/023_resumen_diario.sql`, con el MCP de Supabase, en una transacción con `rollback`:

  | Clave | Esperado | Obtenido |
  | --- | --- | --- |
  | 39.1_primera_llamada | true | true |
  | 39.1_segunda_mismo_dia | false | false |
  | 39.1_dia_siguiente | true | true |
  | 39.1_ultimo_resumen | 2026-12-04 | 2026-12-04 |
  | 39.6_cola_acepta_resumen | 1 | 1 |
  | seguridad_authenticated | false | false |
  | seguridad_anon | false | false |
  | seguridad_service_role | true | true |

- `get_advisors` (security): sin avisos nuevos. Siguen los de antes: las dos vistas del estudiante (a propósito, 001), `cuenta_activa` (a propósito, 004) y la protección de claves filtradas de Auth.
- Tests: `tocaResumen` en `test/dominio/horario.test.js` (CA-39.1, CA-39.5, CA-39.7) y `resumenDiario` en `test/correos/plantillas.test.js` (CA-39.2 a CA-39.4, CA-39.7). Los de la ruta (CA-39.1, CA-39.2, CA-39.3, CA-39.5 y CA-39.6) están en `test/correos.test.js`, junto a los de la Spec 38, porque su doble de Supabase ya cubre las lecturas de la bandeja (`completar`); `test/tareas.test.js` solo suma `resumen: false` a su respuesta.
- `npm test`: 1170 de 1170.

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Desde cuándo está en mantenimiento una unidad: ese dato no se guarda (S66).
- Que el admin elija la hora o el contenido del resumen.
- Que el resumen llegue a quien no es el dueño de Resend mientras no haya dominio (DT-29).
- Que el cliente valide la propuesta (S66).

### Archivos

`supabase/migrations/021_resumen_diario.sql` · `supabase/verificaciones/021_resumen_diario.sql` · `src/dominio/horario.js` · `src/correos/plantillas.js` · `src/routes/tareas.js` · `test/dominio/horario.test.js` · `test/correos/plantillas.test.js` · `test/tareas.test.js` · `docs/deuda-tecnica.md`

### Pendientes

- Lo que la spec deja fuera (la hora y el contenido que no elige el admin, desde cuándo está en mantenimiento una unidad, que el cliente valide S66): DT-113.
- El resumen solo llega a la cuenta dueña de Resend mientras el SMTP no tenga dominio (DT-29), y sale cuando la tarea de la Spec 38 tenga sus secretos en Vault y Render (DT-111).
- `tomar_resumen` marca el día antes de leer el resumen: si la lectura falla, ese día no sale (DT-114, como DT-112 con los avisos).
- Si el resumen falla cuatro veces antes de las 17:20, «Correos sin enviar» lo nombra «Reserva aprobada de un estudiante»: DESIGN.md no tiene texto para el tipo `resumen`, y agregarlo es una decisión de diseño fuera de esta spec (DT-114).
- **Revisión adversarial, intento 1.**
  - Se corrigió el hallazgo de severidad alta: si `leerDiasAbiertos` o `tomar_resumen` fallaban (por ejemplo, con el código desplegado antes de la 023), la tarea respondía 500 y perdía los recordatorios y avisos de retraso ya marcados por `tomar_avisos`. Ahora `tomarResumen` registra solo el código del error y responde `resumen: false`, y los avisos salen igual. Lo cubre el test «con tomar_resumen en error» de `test/correos.test.js`.
  - Quedan dos de severidad media. Los tests de la ruta no cubren los filtros de «Retiros de hoy» y «Devoluciones de hoy» de `leerResumen` (aprobada que empieza hoy, aprobada o retirada que termina hoy, el orden por hora y la exclusión de otros días), ni la etiqueta de una estación en mantenimiento: `resumenDiario` sí se prueba con esas secciones, pero con listas ya armadas. El otro es el nombre del tipo `resumen` en «Correos sin enviar» (DT-114, arriba).
- Además de lo que pide la spec:
  - la regla «Usa `rango`» se cumple con `rangoCorto`, que usa `rango` cuando la reserva dura más de un día y, si no, escribe el día una sola vez, como pide CA-5.5.2 («vie 4 dic · 09:00 – 13:00»);
  - sin correo configurado (`locals.correo`), la tarea no toma el resumen del día, para que no se marque como enviado sin enviarse;
  - se exportan `completar` (de `src/routes/adminReservas.js`) y `etiquetaUnidad` y `estaAtrasada` (de `src/dominio/bandeja.js`), sin cambiarlos.
