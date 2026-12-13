
- **Historia:** HU-5.4 · Recordatorio y aviso de retraso (CA-5.4.1 a CA-5.4.7). **Reglas:** RN-37, RN-38. **Supuestos:** S30, S36, S40, S65 (el cliente valida la propuesta). **Decisiones:** DD-24.
- **Objetivo:** que el estudiante retire a tiempo y devuelva a tiempo, con un correo 10 min antes del inicio y otro 30 min después del vencimiento, aunque nadie esté usando la app.
- **Depende de:**
  - la Spec 11: los correos de la API;
  - la Spec 13: el retiro y la devolución;
  - la Spec 27: la cola `correos_pendientes` y `reintentarPendientes`. Si todavía no está en `main`, esta spec espera.
- **Pantallas:** ninguna. Los textos de los correos van en los criterios de HU-5.4.
- **Necesita migración:** `supabase/migrations/020_avisos_programados.sql`. Si el número ya está tomado, se usa el siguiente al mayor de la carpeta.

### Reglas

**Base de datos (`020_avisos_programados.sql`)**

- **DEBE** activar `pg_cron` y `pg_net` (`create extension if not exists`), y agregar a `reservas` `recordatorio_en timestamptz` y `aviso_retraso_en timestamptz`, nulos hasta que se envía cada uno.
- **DEBE** crear `tomar_avisos(p_ahora timestamptz)`, `security definer`, con `set search_path = ''`. En una sola sentencia por tipo (`for update skip locked`), marca y devuelve `{ reserva_id, tipo }`:
  - `recordatorio`: aprobadas con `recordatorio_en` nulo, con `inicio` entre `p_ahora` y `p_ahora + 10 min`, y sin un evento `aprobada` en `reserva_eventos` posterior a `inicio − 10 min`;
  - `retraso`: retiradas con `aviso_retraso_en` nulo y `fin <= p_ahora − 30 min`.
  Solo la puede ejecutar `service_role`; `revoke` de `public`, `anon` y `authenticated`.
- **DEBE** ampliar el `check` de `correos_pendientes.tipo` (Spec 27) con `'recordatorio'` y `'retraso'`, y agregar `vence_en timestamptz`: un correo con `vence_en` pasado no se reintenta.
- **DEBE** programar con `cron.schedule('avisos-programados', '*/5 * * * *', …)` un `net.http_post` a la URL guardada en Vault como `url_tareas` (`https://<api>/api/tareas/avisos`), con la cabecera `x-clave-tarea` guardada como `clave_tareas` y `timeout_milliseconds := 60000`, para que la API alcance a despertar. Si la tarea ya existe, `cron.unschedule` antes, para poder volver a ejecutar la migración.
- **NO DEBE** escribir la URL ni la clave en la migración: se cargan una vez en Vault desde el panel de Supabase, como dice la sección «Despliegue» de `README.md`.
- **DEBE** agregar `supabase/verificaciones/020_avisos_programados.sql`, dentro de una transacción con `rollback`, con los casos de CA-38.1 a CA-38.4 y la doble llamada de CA-38.2.

**API**

- **DEBE** crear `POST /api/tareas/avisos` en `src/routes/tareas.js`:
  - compara la cabecera `x-clave-tarea` con `CLAVE_TAREAS` con `crypto.timingSafeEqual`. Sin cabecera, con una clave distinta o sin `CLAVE_TAREAS` en el entorno, responde 401 sin hacer nada;
  - llama a `tomar_avisos(ahora)` y responde 200 `{ recordatorios, retrasos }` con los conteos, sin esperar los correos;
  - lee esas reservas con `leerReserva` y envía con `avisar`. El tipo es `recordatorio` o `retraso` y el destino, `estudiante`. Un recordatorio que falla va a la cola con `vence_en` igual al inicio de la reserva;
  - llama también a `reintentarPendientes`, para que la cola de la Spec 27 avance aunque no haya tráfico.
- **DEBE** agregar a `src/correos/plantillas.js` `recordatorioEstudiante` y `retrasoEstudiante`, con los asuntos y textos exactos de CA-5.4.1 y CA-5.4.4: «Tu reserva de Sony FS5 #2 y 2 ítems más…», con `loReservado`, y hora de Ecuador en 24 h (`hora`). Si la reserva empieza otro día que el de envío, «hoy» se cambia por la fecha larga.
- **DEBE** hacer que `reintentarPendientes` borre sin enviar los correos con `vence_en <= ahora`.
- **DEBE** agregar `CLAVE_TAREAS` a `.env.example`, sin valor, y a la sección «Despliegue» de `README.md` (se crea si no existe; hoy los pasos están en `docs/specs/14-desplegar-render.md`) los pasos: crear la clave, ponerla en Render y en Vault con la URL de la API.
- **NO DEBE** escribir en la consola la clave, los destinatarios ni los textos.

### Criterios de aceptación

- **CA-38.1 (CA-5.4.1):** DADO una reserva aprobada del `jue 3 dic · 09:00`, CUANDO la tarea corre a las 08:52 (hora de Ecuador), ENTONCES `tomar_avisos` la devuelve como `recordatorio` y Ana recibe el correo con el asunto y el texto de CA-5.4.1. A las 08:45 no la devuelve.
- **CA-38.2 (CA-5.4.2):** DADO ese recordatorio enviado, CUANDO la tarea corre a las 08:57, o dos llamadas llegan a la vez, ENTONCES no la devuelve de nuevo y sale un solo correo.
- **CA-38.3 (CA-5.4.3):** DADO reservas pendientes, rechazadas, canceladas, retiradas, o una aprobada a las 08:55 para las 09:00, CUANDO la tarea corre a las 08:52 y a las 08:57, ENTONCES no devuelve ninguna.
- **CA-38.4 (CA-5.4.4):** DADO una reserva retirada que vence a las 13:00, CUANDO la tarea corre a las 13:25, ENTONCES no la devuelve. A las 13:32 la devuelve como `retraso` y sale el correo de CA-5.4.4; a las 13:37, ya no. Si se marcó como devuelta a las 13:20, no sale.
- **CA-38.5 (CA-5.4.5):** DADO `POST /api/tareas/avisos` sin cabecera, con otra clave o sin `CLAVE_TAREAS`, CUANDO se llama, ENTONCES responde 401 y no llama a `tomar_avisos`. Con la clave correcta, responde 200 con los conteos. En Supabase, `cron.job` tiene la tarea cada 5 min.
- **CA-38.6 (CA-5.4.6):** DADO el transporte caído, CUANDO sale un aviso de retraso, ENTONCES queda en `correos_pendientes` con tipo `retraso`. Un recordatorio queda con `vence_en` = inicio, y `reintentarPendientes` lo borra sin enviarlo si ya pasó.
- **CA-38.7 (CA-5.4.7):** DADO el servidor con `TZ=UTC`, CUANDO se arman los correos de una reserva de las 09:00 de Ecuador, ENTONCES dicen 09:00, no 14:00.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-38.1 a CA-38.4 (base de datos) | `supabase/verificaciones/020_avisos_programados.sql` con el MCP de Supabase, en una transacción con `rollback` |
| CA-38.1, CA-38.4, CA-38.7 (textos) | Tests en `test/correos/plantillas.test.js` |
| CA-38.5, CA-38.6 | Tests en `test/tareas.test.js` y `test/correos.test.js`, con dobles de Supabase y del transporte |
| CA-38.5 (en vivo) | Después del despliegue, `cron.job_run_details` y los registros de Render muestran una llamada cada 5 min con 200 |
| Todos | `npm test` en verde |

**Resultados (12 dic 2026).** La migración `020_avisos_programados` se aplicó con `apply_migration`. La verificación, en una transacción con `rollback`, usa diez reservas de prueba del jue 3 dic, y todos sus casos dieron `ok = true`:

| Clave | Esperado | Obtenido |
| --- | --- | --- |
| 38.1_08:45 | 0 | 0 |
| 38.1_08:52 | recordatorio:recordatorio | recordatorio:recordatorio |
| 38.1_modificada (aprobada días antes, editada a las 08:55) | 08:52:recordatorio | 08:52:recordatorio |
| 38.2_repetida (segunda llamada a las 08:52 y la de las 08:57) | 0 | 0 |
| 38.2_marca (`recordatorio_en`) | 2026-12-03 13:52:00+00 | 2026-12-03 13:52:00+00 |
| 38.3_ninguna (pendiente, rechazada, cancelada, retirada, aprobada a las 08:55, de profesor) | 0 | 0 |
| 38.4_13:25 | 0 | 0 |
| 38.4_13:32 | retraso:retraso | retraso:retraso |
| 38.4_13:37_y_devuelta | 0 | 0 |
| 38.5_cron | `*/5 * * * *` activa | `*/5 * * * *` activa |
| 38.5_permisos | service_role=si authenticated=no anon=no | igual |
| 38.6_cola (`retraso` y `recordatorio` con `vence_en`) | retraso,recordatorio | retraso,recordatorio |

`get_advisors` (security) no muestra avisos nuevos: siguen solo DT-13, DT-14 y la protección de claves filtradas. `npm test`: 1154 de 1154 en verde.

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El aviso de retraso al admin, y repetirlo (S65). El admin ya ve las atrasadas en la bandeja.
- Que estos correos lleguen a los estudiantes mientras el SMTP no tenga dominio (DT-29, D8).
- Que el estudiante elija si recibe los avisos, y avisos por otro canal que no sea el correo.
- Que el cliente valide la propuesta (S65).

### Archivos

`supabase/migrations/020_avisos_programados.sql` · `supabase/verificaciones/020_avisos_programados.sql` · `src/routes/tareas.js` · `src/app.js` · `src/correos/plantillas.js` · `src/correos/reintentar.js` · `.env.example` · `README.md` · `test/tareas.test.js` · `test/correos.test.js` · `test/correos/plantillas.test.js` · `docs/deuda-tecnica.md`

### Pendientes

- **CA-38.5 en vivo:** la tarea `avisos-programados` ya está en `cron.job`, pero falla hasta que se carguen `url_tareas` y `clave_tareas` en Vault y `CLAVE_TAREAS` en Render (README, «Despliegue», paso 5). Después de eso, falta revisar `cron.job_run_details` y los registros de Render (DT-111).
- Lo que esta spec deja fuera (el aviso al admin, repetirlo, desactivarlos, otro canal, que el cliente valide S65) y las reservas de profesor, que no reciben avisos: DT-110.
- Los avisos solo llegan a la cuenta dueña de Resend mientras el SMTP no tenga dominio (DT-29).
- Además de lo que pide la spec, el panel «Correos sin enviar» nombra los dos tipos nuevos («Recordatorio para…», «Aviso de retraso para…», en español y en inglés), porque si no los mostraba como «Reserva aprobada de…».
- **Revisión adversarial, intento 1.** Se corrigieron dos hallazgos:
  - Una reserva aprobada que el admin editaba en los 10 min previos perdía el recordatorio. Ahora `tomar_avisos` ignora los eventos aprobada → aprobada; se volvió a aplicar la migración y se agregó el caso a la verificación.
  - El texto sin artículo (DD-06) ya está en CA-5.4.1, CA-5.4.4 y el PRD.

  Quedan pendientes (DT-112):
  - [media] `tomar_avisos` marca la reserva antes de armar el correo. Si `leerReserva` falla o la API se reinicia entre medias, el aviso no se encola y no vuelve a salir.
  - [baja] Un aviso de retraso o un recordatorio en la cola se reintenta aunque la reserva ya esté devuelta o cancelada.
  - [baja] `render.yaml` no declara `CLAVE_TAREAS` con `sync: false`, así que un Blueprint nuevo no la pide.
