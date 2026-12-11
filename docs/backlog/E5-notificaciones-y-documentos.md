# E5 · Notificaciones, documentos y reportes: historias de usuario

Épica: [epicas.md](epicas.md#e5--notificaciones-documentos-y-reportes). Fuente: [PRD](../prd/PRD.md). Los ids de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. Los correos siguen el tono y los textos de [DESIGN.md](../../DESIGN.md) (DD-01).

**Proveedor de correo:** el SMTP propio que el equipo configura en Supabase Auth para E1 (S12). La primera spec de esta épica decide si la API envía con ese mismo proveedor, cuidando que el correo llegue a la bandeja de entrada de una cuenta `@estud.usfq.edu.ec` (criterio de éxito 8).

### HU-5.1 · Avisar al admin de una nueva solicitud
Como admin, quiero recibir un correo por cada solicitud nueva, para no tener que revisar el sistema varias veces al día.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic): queda CA-5.1.3; el resto lo cubre la Spec 11.
- **Alcance:** 25 (nueva solicitud). **Reglas:** RN-35. **Supuestos:** S12, S30, S47.

**Criterios de aceptación:**

- **CA-5.1.1 · Correo al enviar**
  DADO un estudiante que envía una solicitud,
  CUANDO se crea la reserva `pendiente`,
  ENTONCES los dos admins reciben en menos de 5 min (S47) un correo con el estudiante, las fechas, los ítems con su número, la nota y un enlace a la reserva en el panel.
- **CA-5.1.2 · El correo no frena la solicitud**
  DADO el proveedor de correo caído,
  CUANDO el estudiante envía,
  ENTONCES la reserva se crea igual y el estudiante ve el mensaje de pendiente.
- **CA-5.1.3 · Reintento (S30)**
  DADO un correo que falló,
  CUANDO pasa el tiempo de reintento,
  ENTONCES se vuelve a intentar; si sigue fallando, el admin lo ve en el panel.

### HU-5.2 · Avisar al estudiante de la aprobación o el rechazo
Como estudiante, quiero recibir un correo cuando aprueban o rechazan mi reserva, para saber si puedo retirar los equipos.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 26. **Reglas:** RN-21, RN-36. **Supuestos:** S12, S30; DD-06.

**Criterios de aceptación:**

- **CA-5.2.1 · Aprobada (DD-06)**
  DADO una reserva aprobada de «Oculus quest #2» y 2 ítems más, del `jue 3 dic · 09:00`,
  CUANDO el admin la aprueba,
  ENTONCES el estudiante recibe un correo que nombra lo aprobado y el siguiente paso: «Tu reserva de la Oculus quest #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.»; y el admin recibe también un correo de la aprobación (RN-36).
- **CA-5.2.2 · Rechazada (RN-21)**
  DADO una reserva rechazada,
  CUANDO el admin la rechaza,
  ENTONCES el estudiante recibe un correo que lo dice, sin motivo.
- **CA-5.2.3 · Llega a la bandeja de entrada (criterio de éxito 8)**
  DADO una cuenta `@estud.usfq.edu.ec` real del equipo,
  CUANDO se aprueba una reserva suya,
  ENTONCES el correo llega a la bandeja de entrada, no a spam ni a cuarentena.
- **CA-5.2.4 · Fechas y horas**
  DADO cualquier correo de la reserva,
  CUANDO el estudiante lo lee,
  ENTONCES las fechas van en forma larga («el jueves 3 de diciembre»), las horas en 24 h y en hora de Ecuador.

### HU-5.3 · Enviar la reserva aprobada a seguridad
Como admin, quiero que al aprobar se genere el PDF y el Excel de la reserva y se envíen a seguridad, para dejar de imprimir papel.

- **Estado:** refinada, con una propuesta del equipo (S64) que el cliente valida. **Avance 3:** Should (vuelve del recorte del 2 dic): quedan el PDF y el Excel; la Spec 11 ya envía a seguridad un correo de texto al aprobar.
- **Alcance:** 27. **Reglas:** RN-36. **Supuestos:** S7, S39, S64.
- **Pantallas:** ninguna en la app. Lo único que se dibuja es el PDF.

**Criterios de aceptación:**

- **CA-5.3.1 · PDF y Excel al aprobar (RN-36)**
  DADO una reserva de Ana con la Sony FS5 #2 y 2 ítems más,
  CUANDO el admin la aprueba,
  ENTONCES seguridad y los admins reciben el correo de la Spec 11 con dos adjuntos, `reserva-<número>.pdf` y `reserva-<número>.xlsx`, y el correo del estudiante no cambia.
- **CA-5.3.2 · Qué lleva el PDF (S7, S64)**
  DADO esa reserva,
  CUANDO seguridad abre el PDF,
  ENTONCES ve en una página A4, en español: el número de la reserva, el estudiante con su correo, el retiro y la devolución, cada ítem con su número o su cantidad, quién la aprobó y cuándo, y un espacio para la firma del guardia. Una reserva hecha por el admin para un profesor (DD-26) lleva el nombre del profesor.
- **CA-5.3.3 · Qué lleva el Excel (S64)**
  DADO esa reserva,
  CUANDO seguridad abre el Excel,
  ENTONCES tiene una hoja con una fila por ítem y las columnas Reserva, Estudiante, Correo, Retiro, Devolución, Ítem, Número o cantidad y Aprobó, con el retiro y la devolución como fechas de Excel.
- **CA-5.3.4 · Reserva aprobada modificada (S39)**
  DADO una reserva aprobada,
  CUANDO el admin la modifica,
  ENTONCES el estudiante recibe un correo con la reserva actualizada, y seguridad y los admins un correo «Reserva modificada» con el PDF y el Excel nuevos, que dice que reemplazan a los anteriores.
- **CA-5.3.5 · Reserva aprobada cancelada (S39)**
  DADO una reserva aprobada,
  CUANDO el estudiante o el admin la cancela,
  ENTONCES seguridad y los admins reciben un correo «Reserva cancelada» con el estudiante, las fechas y los ítems, sin adjuntos. Una reserva pendiente que se cancela no avisa a seguridad.
- **CA-5.3.6 · Los adjuntos no frenan la aprobación (CA-5.1.2)**
  DADO un error al armar el PDF o el Excel, o el proveedor de correo caído,
  CUANDO el admin aprueba, modifica o cancela,
  ENTONCES el cambio se guarda igual y el correo que no salió queda registrado como los demás (DD-24).
- **CA-5.3.7 · Fechas y horas (CA-5.2.4)**
  DADO el PDF, el Excel y los correos de esta historia,
  CUANDO se leen,
  ENTONCES las horas van en 24 h y en hora de Ecuador, y el PDF y los correos usan la fecha larga («jueves 3 de diciembre»).

### HU-5.4 · Recordatorio y aviso de retraso
Como estudiante, quiero un recordatorio unos 10 min antes de mi reserva y un aviso si me atraso en devolver, para retirar a tiempo y no devolver tarde.

- **Estado:** refinada, con una propuesta del equipo (S65) que el cliente valida. **Avance 3:** Should (S31).
- **Alcance:** 28. **Reglas:** RN-37, RN-38. **Supuestos:** S30, S36, S40, S65.
- **Pantallas:** ninguna. Son dos correos de texto; sus textos van en los criterios.
- **Depende de:** HU-5.1 (CA-5.1.3, la cola de reintentos de la Spec 27). Que lleguen a los estudiantes depende del dominio del correo (D8, DT-29).

**Criterios de aceptación:**

- **CA-5.4.1 · Recordatorio (RN-37, S40)**
  DADO una reserva aprobada de Ana con la Sony FS5 #2 y 2 ítems más, del `jue 3 dic · 09:00`,
  CUANDO la tarea programada corre por primera vez cuando faltan 10 min o menos para el inicio (entre las 08:50 y las 08:55),
  ENTONCES Ana recibe el correo «Tu reserva empieza a las 09:00»: «Tu reserva de la Sony FS5 #2 y 2 ítems más empieza hoy a las 09:00. Retírala en la bodega.».
- **CA-5.4.2 · Solo una vez**
  DADO un recordatorio ya enviado,
  CUANDO la tarea vuelve a correr, o corren dos a la vez,
  ENTONCES Ana no recibe otro.
- **CA-5.4.3 · Cuándo no hay recordatorio**
  DADO una reserva pendiente, rechazada, cancelada o ya retirada, o una que se aprobó cuando faltaban menos de 10 min,
  CUANDO llega la hora del recordatorio,
  ENTONCES no sale ninguno.
- **CA-5.4.4 · Aviso de retraso (RN-38)**
  DADO una reserva retirada que vence el `jue 3 dic · 13:00` y no está marcada como devuelta,
  CUANDO la tarea corre a las 13:30 o después,
  ENTONCES Ana recibe el correo «Tu reserva venció a las 13:00»: «Tu reserva de la Sony FS5 #2 y 2 ítems más venció hoy a las 13:00. Devuélvela en la bodega lo antes posible.». Sale una sola vez, y no sale si la reserva se marcó como devuelta antes.
- **CA-5.4.5 · Corre aunque nadie use la app (S65)**
  DADO la API dormida en Render, sin peticiones desde hace horas,
  CUANDO llega la hora de un recordatorio o de un aviso,
  ENTONCES la tarea corre igual, cada 5 min. La ruta que la dispara responde 401 sin la clave de la tarea.
- **CA-5.4.6 · Si el correo falla (S30)**
  DADO el proveedor de correo caído,
  CUANDO sale un aviso de retraso, ENTONCES entra en la cola de reintentos como los demás correos;
  CUANDO sale un recordatorio, ENTONCES también, pero se descarta si el reintento llega después del inicio de la reserva, porque ya no sirve.
- **CA-5.4.7 · Fechas y horas (S36, CA-5.2.4)**
  DADO cualquiera de los dos correos,
  CUANDO se calcula si toca enviarlo y cuando se lee,
  ENTONCES la hora es la de Ecuador, en 24 h, aunque el servidor y la base de datos trabajen en UTC.

### HU-5.5 · Resumen diario al admin
Como admin, quiero un resumen diario con las reservas del día y las unidades en mantenimiento, para no tener que revisar el sistema varias veces al día.

- **Estado:** refinada, con una propuesta del equipo (S66) que el cliente valida. **Avance 3:** Should (S31).
- **Alcance:** 29. **Reglas:** RN-39. **Supuestos:** S36, S40, S66.
- **Pantallas:** ninguna. Es un correo de texto; sus textos van en los criterios.
- **Depende de:** HU-5.4 (la tarea programada de S65) y HU-2.6 (el horario y los feriados).

**Criterios de aceptación:**

- **CA-5.5.1 · Cuándo sale (S66)**
  DADO un día que la bodega abre,
  CUANDO la tarea programada corre por primera vez a partir de las 07:30 (hora de Ecuador),
  ENTONCES los dos admins reciben un solo correo «Resumen de la bodega · jue 3 dic», aunque la tarea vuelva a correr ese día.
- **CA-5.5.2 · Qué lleva (S40)**
  DADO el `jue 3 dic`,
  CUANDO llega el resumen,
  ENTONCES tiene, en este orden y con su número, solo las secciones que tienen algo:
  - «Por aprobar (2)»: «Bruno Andrade · vie 4 dic · 09:00 – 13:00 · Sony FS5 #2 y 1 ítem más»;
  - «Retiros de hoy (3)»: «09:00 · Ana Torres · Sony FS5 #2 y 2 ítems más»;
  - «Devoluciones de hoy (2)»: «13:00 · Ana Torres · Sony FS5 #2 y 2 ítems más»;
  - «Atrasadas (1)»: «Carla Mena · venció el mié 2 dic · 17:00 · Grabadora portátil Tascam DR-05 #1»;
  - «En mantenimiento (2)»: «Sony PXW-Z90V #3», una línea por unidad o espacio;
  y al final, el enlace a Solicitudes.
- **CA-5.5.3 · Recordatorio del mantenimiento (RN-39)**
  DADO unidades o espacios en mantenimiento,
  CUANDO llega el resumen,
  ENTONCES salen todos, todos los días, hasta que el admin los vuelve a poner como disponibles, con la frase «Siguen en mantenimiento hasta que los marques como disponibles.».
- **CA-5.5.4 · Un día tranquilo**
  DADO un día sin solicitudes, reservas ni unidades en mantenimiento,
  CUANDO corre la tarea,
  ENTONCES el resumen sale igual y dice «Hoy no hay reservas ni unidades en mantenimiento.», para que el admin sepa que no se cayó.
- **CA-5.5.5 · Días cerrados**
  DADO un sábado, un domingo o un feriado (HU-2.6),
  CUANDO corre la tarea,
  ENTONCES no sale resumen. El del día siguiente que abre incluye las pendientes y las atrasadas acumuladas.
- **CA-5.5.6 · Si el correo falla (S30)**
  DADO el proveedor de correo caído,
  CUANDO sale el resumen,
  ENTONCES entra en la cola de reintentos como los demás correos, y se descarta si el reintento llega después de las 17:20 de ese día.

### HU-5.6 · Reporte semestral
Como admin, quiero descargar en Excel los equipos más rentados del semestre, para saber qué equipos se usan más.

- **Estado:** refinada, con una propuesta del equipo (S67) que el cliente valida. **Avance 3:** Should (S31).
- **Alcance:** 30. **Reglas:** RN-41, RN-42. **Supuestos:** S41, S67.
- **Pantallas:** «Reporte de uso» en el panel, a la que se llega desde el catálogo del panel. Pasa por `/wireframes`.

**Criterios de aceptación:**

- **CA-5.6.1 · Elegir las fechas (S67)**
  DADO el admin en «Reporte de uso» el `jue 10 dic`,
  CUANDO abre la pantalla,
  ENTONCES ve «Desde» y «Hasta» con los últimos 6 meses (`10 jun 2026` a `10 dic 2026`), y puede cambiarlas para cubrir el semestre que quiera.
- **CA-5.6.2 · Cómo se cuenta (S41)**
  DADO reservas entre esas fechas,
  CUANDO se arma el reporte,
  ENTONCES cada producto, kit o espacio suma una reserva por cada reserva retirada o devuelta cuyo retiro cae dentro de las fechas, aunque lleve dos unidades del mismo producto. No cuentan las pendientes, las aprobadas sin retirar, las rechazadas, las canceladas ni las no retiradas.
- **CA-5.6.3 · Los más rentados en pantalla (RN-41)**
  DADO el reporte armado,
  CUANDO el admin lo ve,
  ENTONCES ve los 10 primeros, de más a menos reservas y, si empatan, por nombre: «1. Sony PXW-Z90V · 14 reservas».
- **CA-5.6.4 · Descargar el Excel**
  DADO el reporte armado,
  CUANDO el admin toca «Descargar Excel»,
  ENTONCES baja `reporte-de-uso-2026-06-10-a-2026-12-10.xlsx`, con una hoja que tiene las columnas Puesto, Ítem, Tipo (Producto, Kit o Espacio), Categoría y Reservas. Están todos los ítems, incluidos al final los que tienen 0, que también sirven para saber qué no se usa.
- **CA-5.6.5 · Sin reservas**
  DADO fechas sin reservas retiradas,
  CUANDO se arma el reporte,
  ENTONCES la pantalla dice «No hay reservas retiradas entre esas fechas.», y el Excel se puede descargar igual, todo en 0.
- **CA-5.6.6 · Fechas que no valen**
  DADO «Desde» después de «Hasta», o una fecha vacía,
  CUANDO se arma el reporte,
  ENTONCES no se arma, y debajo del campo dice «La fecha «Desde» tiene que ser anterior a «Hasta».» o «Elige una fecha.».
- **CA-5.6.7 · Solo el admin (RN-40)**
  DADO un estudiante con sesión,
  CUANDO pide el reporte o el Excel,
  ENTONCES recibe 403.
- **CA-5.6.8 · En los dos idiomas (RN-42)**
  DADO la pantalla en inglés,
  CUANDO el admin descarga el Excel,
  ENTONCES las columnas y los tipos del Excel también van en inglés.
