- **Historia:** HU-5.3 · Enviar la reserva aprobada a seguridad (CA-5.3.1 a CA-5.3.7). **Reglas:** RN-36, RN-42. **Supuestos:** S7, S39, S64 (el cliente valida la propuesta). **Decisiones:** DD-06, DD-24, DD-26, DD-34.
- **Objetivo:** que seguridad reciba cada reserva aprobada en PDF y en Excel, y sepa cuándo cambia o se cancela, para dejar de imprimir papel.
- **Depende de:**
  - la Spec 11: los correos de la aprobación;
  - la Spec 20: modificar los ítems de una reserva;
  - la Spec 12: la cancelación del estudiante;
  - la Spec 27: el registro de los correos que no salieron (DD-24);
  - la Spec 29: las reservas para un profesor (DD-26).
  Si la 27 o la 29 todavía no están en `main`, esta spec espera.
- **Pantallas:** wireframes aprobados del PDF y del Excel en `docs/specs/37-pdf-seguridad/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración:** quién aprobó y quién modificó ya están en `reserva_eventos` (`hecho_por`), y `leerDetalle` los trae con su nombre.
- **Dependencias nuevas:** `pdfkit` (el PDF) y `exceljs` (el `.xlsx`). Un CSV no cumple RN-36, y armar un PDF o un `.xlsx` a mano no es razonable.

### Reglas

**Dominio (`src/dominio/documento.js`, funciones puras)**

- **DEBE** exportar `datosDocumento(reserva, { generadoEn, reemplazaA })`, que devuelve lo que lleva el PDF, ya en texto y en el orden de los wireframes:
  - el número y el título «Reserva aprobada n.º 128»;
  - quién: «Estudiante» con nombre y correo, o «Profesor» con «Prof. López · Cine II» y «Reserva hecha por el admin» (DD-26);
  - el retiro y la devolución en fecha larga y 24 h, en hora de Ecuador;
  - los ítems como `[{ item, numeroOCantidad }]`: `#2` para una unidad, `3` para una cantidad;
  - `aprobo` y, si la reserva se modificó después de aprobarse, `modifico`. La aprobación de una reserva del admin dice «Santiago · al crearla, …»;
  - `reemplaza` («Reemplaza al PDF del mar 1 dic · 14:20.») solo si llega `reemplazaA`;
  - el pie: «Generado el …».
- **DEBE** exportar `filasExcel(reserva)`: una fila por ítem, con las columnas Reserva, Estudiante, Correo, Retiro, Devolución, Ítem, Número o cantidad y Aprobó. Retiro y Devolución van como `Date`.
- **DEBE** usar los formatos de fecha de `src/correos/plantillas.js` (`fechaLarga`, `fechaCortaConHora`), sin copiarlos.

**API**

- **DEBE** crear `src/correos/adjuntos.js` con `crearPdf(datos)` y `crearExcel(filas)`, que devuelven un `Buffer`:
  - el PDF es una página A4 con la fuente Helvetica de `pdfkit`, sin imágenes ni colores;
  - el Excel tiene una hoja «Reserva 128», la fila de títulos en negrita y el formato `dd/mm/aaaa hh:mm` en las fechas, en hora de Ecuador.
- **DEBE** aceptar en `correo.enviar` un campo opcional `adjuntos: [{ nombre, contenido }]`, que pasa a `attachments` de nodemailer.
- **DEBE** agregar los dos adjuntos, `reserva-<número>.pdf` y `reserva-<número>.xlsx`, a los correos de la aprobación que van a los admins y a seguridad (Spec 11). Se arman dentro de `avisar`, después de responder; el correo del estudiante no cambia.
- **DEBE** enviar al modificar los ítems de una reserva **aprobada** (`PUT /api/admin/reservas/:id/items`):
  - al estudiante, un correo con la reserva actualizada;
  - a seguridad y a los admins, «Reserva modificada · …» con el PDF y el Excel nuevos. El PDF lleva `reemplaza` con la fecha de la aprobación o de la última modificación.
  Modificar una reserva pendiente no envía correos.
- **DEBE** enviar, cuando el estudiante cancela una reserva **aprobada** (`POST /api/reservas/:id/cancelar`), un correo de texto «Reserva cancelada · …» a seguridad y a los admins, con el estudiante, las fechas y los ítems, sin adjuntos. Cancelar una pendiente no avisa a seguridad.
- **DEBE** tratar un error al armar el PDF o el Excel como un correo que no salió (DD-24): la aprobación, la modificación o la cancelación ya respondió `ok`.
- **NO DEBE** escribir en la consola ni en el registro de correos datos del estudiante ni el contenido de los adjuntos.
- **NO DEBE** traducir el PDF ni el Excel: van solo en español (S64). Los correos al estudiante siguen en el idioma de siempre.

### Criterios de aceptación

- **CA-37.1 (CA-5.3.1):** DADO una reserva de Ana con la Sony FS5 #2 y 2 ítems más, CUANDO el admin la aprueba, ENTONCES los correos a seguridad y a los admins llevan `reserva-128.pdf` y `reserva-128.xlsx`, y el del estudiante no lleva adjuntos.
- **CA-37.2 (CA-5.3.2):** DADO esa reserva y una de un profesor, CUANDO se llama `datosDocumento`, ENTONCES devuelve los textos y el orden de `pdf-aprobada.svg` y de `pdf-profesor.svg`. `crearPdf` devuelve un `Buffer` que empieza por `%PDF` y tiene una sola página.
- **CA-37.3 (CA-5.3.3):** DADO esa reserva, CUANDO se llama `filasExcel` y se lee de vuelta con `exceljs` lo que da `crearExcel`, ENTONCES hay una hoja «Reserva 128» con los títulos y 3 filas, y Retiro y Devolución son fechas.
- **CA-37.4 (CA-5.3.4):** DADO una reserva aprobada, CUANDO el admin cambia sus ítems, ENTONCES el estudiante recibe la reserva actualizada, y seguridad y los admins «Reserva modificada» con los dos adjuntos, con la línea «Reemplaza al PDF del …» en el PDF. Con la reserva pendiente, no sale ningún correo.
- **CA-37.5 (CA-5.3.5):** DADO una reserva aprobada, CUANDO el estudiante la cancela, ENTONCES seguridad y los admins reciben «Reserva cancelada» sin adjuntos. Con una pendiente, no sale ninguno.
- **CA-37.6 (CA-5.3.6):** DADO `crearPdf` que lanza un error, o el transporte caído, CUANDO el admin aprueba, ENTONCES la respuesta es `ok`, la reserva queda aprobada y el correo queda registrado como no enviado (DD-24), sin datos personales en la consola.
- **CA-37.7 (CA-5.3.7):** DADO una reserva del `jue 3 dic · 09:00 – 13:00`, CUANDO se arman el PDF, el Excel y los correos, ENTONCES el PDF y los correos dicen «jueves 3 de diciembre · 09:00», y el Excel `03/12/2026 09:00`, aunque el servidor no esté en hora de Ecuador.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-37.2, CA-37.3, CA-37.7 | Tests en `test/dominio/documento.test.js` y `test/correos/adjuntos.test.js` (con `TZ=UTC`) |
| CA-37.1, CA-37.4 a CA-37.6 | Tests en `test/admin-reservas.test.js` y `test/mis-reservas.test.js`, con el doble del transporte que guarda los `attachments` |
| CA-37.2, CA-37.3 (aspecto) | `node scripts/muestras-seguridad.js` escribe un PDF y un Excel de ejemplo en `docs/specs/37-pdf-seguridad/muestras/`, que se comparan con los wireframes; y un envío real a la cuenta de seguridad de prueba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Que el admin configure la dirección de seguridad (S7): sigue en `CORREO_SEGURIDAD`.
- El aviso a seguridad cuando el admin cancela, porque el admin todavía no puede cancelar reservas. Cuando pueda, usa el mismo correo.
- La integración con el sistema de seguridad (11 nov): por ahora, solo correo.
- Que el cliente valide el contenido del PDF y del Excel (S64).

### Archivos

`package.json` (`pdfkit`, `exceljs`) · `src/dominio/documento.js` · `src/correos/adjuntos.js` · `src/correos/plantillas.js` · `src/correos/avisar.js` · `src/correo.js` · `src/routes/adminReservas.js` · `src/routes/reservas.js` · `scripts/muestras-seguridad.js` · `test/dominio/documento.test.js` · `test/correos/adjuntos.test.js` · `test/correos/plantillas.test.js` · `test/admin-reservas.test.js` · `test/mis-reservas.test.js` · `docs/deuda-tecnica.md`

### Resultados

**Tests:** `npm test` da 1226 de 1226 en verde. Los nuevos:
- `test/dominio/documento.test.js` y `test/correos/adjuntos.test.js` (con `TZ=UTC`): CA-37.2, CA-37.3 y CA-37.7. `datosDocumento` da los textos y el orden de los tres wireframes del PDF; `crearPdf` da un `%PDF` de una página; el Excel, leído de vuelta con `exceljs`, tiene la hoja «Reserva 128», títulos en negrita, 3 filas y Retiro y Devolución como fechas (`2026-12-03T09:00`, formato `dd/mm/yyyy hh:mm`).
- `test/correos.test.js`: CA-37.1 (los adjuntos van solo a seguridad y a los admins), CA-37.5 (cancelar una aprobada avisa sin adjuntos; una pendiente, no), CA-37.6 (con `crearPdf` que lanza o con el transporte caído, la aprobación responde `ok` y los correos van a la cola, sin datos personales en la consola) y el reintento, que vuelve a armar los adjuntos o falla con `RESERVA_NO_APROBADA` si la reserva ya no está aprobada.
- `test/admin-reservas.test.js`: CA-37.4 (modificar una aprobada: «Tu reserva cambió» al estudiante, «Reserva modificada» con los adjuntos a seguridad y a los admins; una pendiente, ningún correo).
- `test/correos/plantillas.test.js`, `test/correos/pendientes.test.js`, `test/cliente/correos.test.js` y `correosIngles.test.js`: los textos nuevos y sus nombres en «Correos sin enviar».

**Muestras (CA-37.2, CA-37.3, aspecto):** `node scripts/muestras-seguridad.js` escribe en `docs/specs/37-pdf-seguridad/muestras/` los PDF de los tres wireframes y `reserva-128.xlsx`. Comparados con `pdf-aprobada.svg`, `pdf-profesor.svg` y `pdf-modificada.svg`: mismo orden y mismos textos, el recuadro «Reemplaza al PDF del mar 1 dic · 14:20.» arriba, Retiro y Devolución lado a lado, la tabla de dos columnas, la línea de la firma y el pie con «Página 1 de 1».

**Base de datos:** la spec decía «Sin migración», pero la cola de correos (DD-24) no aceptaba los tipos `modificación` y `cancelación`. Con el plan aprobado se agregó `supabase/migrations/024_correos_seguridad.sql`, aplicada con `apply_migration`. `supabase/verificaciones/024_correos_seguridad.sql`, con `rollback`:

| Clave | Esperado | Obtenido |
| --- | --- | --- |
| `37.6_cola_acepta_modificacion` | 1 | 1 |
| `37.6_cola_acepta_cancelacion` | 1 | 1 |
| `37.6_tipos_de_antes` | 6 | 6 |
| `37.6_tipo_desconocido` | rechazado | rechazado |

`get_advisors` (security) no muestra avisos nuevos: los tres que salen son de antes (DT-13, DT-14 y la protección de claves filtradas).

**Decisiones del plan aprobado, además de la spec:**
- La reserva que crea el admin (DD-26) nace aprobada, así que también manda a seguridad y a los admins la aprobación con el PDF y el Excel (RN-36). CA-29.1 cambió: antes no salía ningún correo.
- La cola no guarda los adjuntos: al reintentar, se vuelven a armar desde la reserva, solo si sigue aprobada.
- «Correos sin enviar» nombra los tipos nuevos: «Cambio de reserva para …», «Reserva modificada de …» y «Reserva cancelada de …», en español y en inglés.
- `pdfkit` no agrega avisos de `npm audit`: siguen los 8 de `exceljs` (DT-116).

### Pendientes

- **Envío real a la cuenta de seguridad de prueba:** no se hizo. La API local corre sin `CORREOS_ADMIN` ni `CORREO_SEGURIDAD`, y sin dominio en Resend no llegaría (DT-29, DT-119).
- «Aprobó» y «Modificó» dicen «Alguien de la bodega» en lugar del nombre del admin, porque los admins no tienen perfil (DT-106, DT-118).
- Fuera de alcance, en DT-118: la dirección de seguridad la configura el admin (S7), el aviso cuando el admin cancele, la integración con el sistema de seguridad y la validación del cliente (S64).
- Un reintento de una reserva que ya no está aprobada falla hasta el cuarto intento en lugar de descartarse solo (DT-119).

De la revisión adversarial (intento 1). La alta, guardar una aprobada sin cambios enviaba «Reserva modificada», quedó corregida: `modificarItems` no avisa si `modificar_reserva` responde `sin_cambios`, con su test. Quedan:
- (media) El reintento manda el `asunto` y el `texto` guardados en la cola con adjuntos rearmados del estado actual: si la aprobación a seguridad falla y después se modifica la reserva, el cuerpo lleva los ítems viejos y el PDF los nuevos, sin «Reemplaza», y puede llegar después de «Reserva modificada». Arreglo: rearmar también el asunto y el texto, o descartar los pendientes anteriores de esa reserva al modificarla o cancelarla.
- (media) El test de la ruta de CA-37.4 no comprueba que el PDF enviado lleve «Reemplaza al PDF del …»: solo lo prueba el dominio. Arreglo: espiar `adjuntos.crearPdf` y afirmar `datos.reemplaza`, en el envío y en el reintento.
- (media) Los textos nuevos del panel («Cambio de reserva para …», «Reserva modificada de …», «Reserva cancelada de …», en español y en inglés) y los asuntos de los correos nuevos no están en DESIGN.md ni registrados en el PRD.
- (baja) El aviso de cancelación decide con el estado leído antes del RPC: si el admin aprueba entre la lectura y la cancelación, seguridad recibe el PDF y nunca la cancelación. Arreglo: que `cambiar_estado_reserva` devuelva el estado anterior, o mirar el último evento.
- (baja) CA-37.7 dice que los correos muestran «jueves 3 de diciembre · 09:00», pero los de seguridad y los admins usan la forma corta de la Spec 11 («jue 3 dic · 09:00»). Hay que corregir la redacción del criterio.

De la revisión adversarial (intento 2). La alta, una tabla que no cabía en una página separaba el ítem de su número y dejaba páginas casi vacías, quedó corregida. `crearPdf` mide cada fila antes de dibujarla, salta de página con la cabecera repetida y mantiene juntos Aprobó, Modificó y la firma. «Página n de m» numera cada página, con un test de 50 ítems y un kit de 20 piezas (3 páginas) revisado a ojo. **Una reserva que no cabe en una página A4 lleva varias:** la spec pedía una sola, y achicar la letra hasta que quepa la volvería ilegible para el guardia. Quedan:
- (media) El reintento exige `aprobada`: si la reserva pasa a `retirada` o `devuelta` antes del reintento, seguridad nunca recibe el PDF. Arreglo: rechazar solo `cancelada` y `rechazada`.
- (media) Sigue lo del intento 1: el reintento con asunto y texto viejos, el test de «Reemplaza» en la ruta y en el reintento de una «modificación», y los textos nuevos en DESIGN.md y el PRD.
- (baja) Helvetica solo cubre WinAnsi: un nombre o una nota con «ć» o un emoji sale ilegible en el PDF.
- (baja) La spec sigue diciendo «Sin migración», y su lista de Archivos no nombra la 024, `reintentar.js`, `pendientes.js`, los textos de `client/` ni las muestras.
