# Spec 11 · Correos de la solicitud, la aprobación y el rechazo

- **Historia:** HU-5.1 · Avisar al admin de una nueva solicitud (CA-5.1.1 y CA-5.1.2; sin CA-5.1.3, recorte del 2 dic), HU-5.2 · Avisar al estudiante de la aprobación o el rechazo (CA-5.2.1 a CA-5.2.4) y la parte de HU-5.3 que entra (correo de texto a seguridad). **Reglas:** RN-21, RN-35, RN-36. **Supuestos:** S12, S36, S47. **Decisiones:** DD-06.
- **Objetivo:** que el admin reciba un correo por cada solicitud nueva, y que el estudiante, el admin y seguridad reciban el de la aprobación (y el estudiante el del rechazo), sin que un fallo del correo frene la reserva.
- **Depende de:** la Spec 09 (`POST /api/reservas`) y la Spec 10 (aprobar y rechazar). **Requisito previo:** el SMTP de S12 configurado, con sus datos de acceso a mano.
- **Pantallas:** ninguna.

### Reglas

- **DEBE** crear `src/correo.js` con `crearCorreo({ transporte, remitente })`, que expone `enviar({ para, asunto, texto })`. `src/index.js` crea el transporte con `nodemailer` y las variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_CLAVE` y `CORREO_REMITENTE` (las mismas del SMTP de Supabase Auth, S12), con un tiempo de conexión máximo de 10 s. Lee además `CORREOS_ADMIN` (lista separada por comas) y `CORREO_SEGURIDAD`. Si falta alguna, la API arranca igual y escribe en la consola qué variable falta y que los correos están desactivados, sin mostrar valores.
- **DEBE** agregar las variables a `.env.example` sin valores, y pasar el correo a `crearApp({ correo })` para que los tests usen un doble.
- **DEBE** crear `src/correos/plantillas.js` con funciones puras que devuelven `{ asunto, texto }`, con fechas largas («el jueves 3 de diciembre»), horas en 24 h y en hora de Ecuador (CA-5.2.4):
  - **Nueva solicitud** (a `CORREOS_ADMIN`): asunto «Nueva solicitud de Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00»; texto con nombre, correo y semestre del estudiante, el rango, una línea por ítem con su etiqueta, la nota (o «Sin nota») y el enlace `<urlCliente>/admin/solicitudes` (CA-5.1.1).
  - **Aprobada, al estudiante:** asunto «Tu reserva está aprobada»; primera línea «Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.» (DD-06, sin artículo, recorte del 2 dic; con un solo ítem, sin «y … más»; «1 ítem más» en singular), después los ítems y «Devuélvela el viernes 4 de diciembre hasta las 17:00.».
  - **Aprobada, al admin y a seguridad** (RN-36): asunto «Reserva aprobada · Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00»; texto con el estudiante, el rango y los ítems. Sin PDF ni Excel (recorte del 2 dic).
  - **Rechazada, al estudiante:** asunto «Tu solicitud no fue aprobada»; texto «Tu solicitud de reserva del jueves 3 de diciembre desde las 09:00 no fue aprobada. Si tienes dudas, habla con la bodega.», sin motivo (RN-21).
- **DEBE** enviar el correo de nueva solicitud después de crear la reserva (no con una `clave` repetida), y los de aprobación y rechazo después de un `ok` de `cambiar_estado_reserva`. Si `enviar` falla, la ruta responde igual que sin correo y escribe el error en la consola, sin datos personales (CA-5.1.2).
- **NO DEBE** usar la palabra «confirmada» ni prometer nada que no esté aprobado (DESIGN.md, «Tono de voz»).
- **NO DEBE** incluir reintentos, el aviso de fallos en el panel, correos de cancelación ni recordatorios.

### Criterios de aceptación

- **CA-11.1 (CA-5.1.1):** DADO un doble de correo, CUANDO un estudiante envía una solicitud con la nota «Para el corto de Cine II», ENTONCES se envía un correo a `CORREOS_ADMIN` con el nombre del estudiante, el rango, las etiquetas de los ítems, la nota y el enlace al panel.
- **CA-11.2 (CA-5.1.2):** DADO un doble de correo que lanza un error, CUANDO el estudiante envía, ENTONCES `POST /api/reservas` responde 201 igual.
- **CA-11.3 (CA-5.2.1):** DADO una reserva de «Oculus quest #2», un kit y un espacio del `jue 3 dic · 09:00`, CUANDO el admin la aprueba, ENTONCES el estudiante recibe un correo que empieza con «Tu reserva de Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.», y `CORREOS_ADMIN` y `CORREO_SEGURIDAD` reciben el de reserva aprobada.
- **CA-11.4 (CA-5.2.2):** DADO una reserva rechazada, CUANDO se rechaza, ENTONCES el estudiante recibe «Tu solicitud no fue aprobada», sin motivo; y con un 409 no se envía nada.
- **CA-11.5 (CA-5.2.4):** DADO las plantillas con un servidor en UTC, CUANDO se arma un correo de una reserva del `jue 3 dic · 17:00` en Ecuador, ENTONCES dice «jueves 3 de diciembre» y «17:00», nunca «PM» ni «22:00».
- **CA-11.6 (CA-5.2.3, criterio de éxito 8):** DADO el SMTP real y una cuenta `@estud.usfq.edu.ec` del equipo, CUANDO el admin aprueba una reserva suya, ENTONCES el correo llega a la bandeja de entrada, no a spam ni a cuarentena.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-11.1 a CA-11.4 | Tests en `test/correos.test.js` (rutas con un doble de correo) |
| CA-11.5 | Tests en `test/correos/plantillas.test.js` |
| CA-11.6 | Prueba manual con la cuenta real del equipo; captura de la bandeja de entrada en `docs/specs/11-correos/capturas/`, sin datos personales que no hagan falta |
| Sin valores | `grep -rn "SMTP_CLAVE" src/` no muestra el valor en ningún mensaje de la consola |

**Resultados (1 dic 2026):**

- `npm test`: 410 tests, 410 pasan, 0 fallan (también con `TZ=UTC`).
- `test/correos.test.js` y `test/correos/plantillas.test.js`: 27 tests, todos pasan.
  - **CA-11.1:** a `CORREOS_ADMIN` llega un correo con «Nueva solicitud de Ana Pérez · jue 3 dic · 09:00 – vie 4 dic · 17:00», el correo y el semestre del estudiante, una línea por ítem, la nota y `<urlCliente>/admin/solicitudes`. Con una clave repetida (200) no se envía otro.
  - **CA-11.2:** con un doble que lanza el error y con otro que devuelve una promesa rechazada, la respuesta es 201 y la reserva queda `pendiente`. La consola registra una línea con el tipo de correo y el código del error, sin nombres, correos ni nota.
  - **CA-11.3:** el estudiante recibe un correo que empieza con la frase exacta. Admins y seguridad reciben «Reserva aprobada · Ana Pérez · …», en total 3 correos. Si falla el del estudiante, los otros dos salen igual.
  - **CA-11.4:** el rechazo manda el texto exacto, sin motivo. Con un 409 (por transición o por choque) y con un 404 no se envía nada.
  - **CA-11.5:** una reserva a las 17:00 en Ecuador (22:00 UTC) dice «jueves 3 de diciembre desde las 17:00», sin AM ni PM y sin «22:00». Una reserva que cruza la medianoche UTC queda en su día de Ecuador. Ningún correo dice «confirmada».
- **Arranque:** sin las variables de correo, la API arranca, escribe «Los correos están desactivados: falta configurar …» con los nombres de las variables que faltan, y nunca muestra sus valores (`test/index.test.js`). `grep -rn "SMTP_CLAVE" src/` solo devuelve el nombre de la variable y su paso a `nodemailer`; no aparece en ningún mensaje de la consola.
- **CA-11.6:** pendiente de prueba manual. Ver «Pendientes».

### Archivos

`src/correo.js` · `src/correos/plantillas.js` · `src/index.js` · `src/app.js` · `src/routes/reservas.js` · `src/routes/adminReservas.js` · `.env.example` · `package.json` (`nodemailer`) · `test/correos.test.js` · `test/correos/plantillas.test.js`

## Pendientes

- **CA-11.6, prueba manual:** poner en el `.env` de la API (y en Render) los datos reales del SMTP de S12 y los destinatarios (`SMTP_*`, `CORREO_REMITENTE`, `CORREOS_ADMIN`, `CORREO_SEGURIDAD`). Después, aprobar una reserva de una cuenta `@estud.usfq.edu.ec` del equipo y guardar la captura de la bandeja de entrada en `docs/specs/11-correos/capturas/`.
- **Archivo extra:** `src/correos/avisar.js`, que no estaba en la lista «Archivos». Envía en segundo plano y registra los fallos sin datos personales, para que ambas rutas lo hagan igual.
- Los correos tardan lo que tarde el SMTP, como máximo 10 s de conexión, pero no frenan la respuesta. El tiempo de menos de 5 min de S47 depende del proveedor y se comprueba en la prueba manual.
