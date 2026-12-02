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

- **Estado:** por refinar. **Avance 3:** Should (vuelve del recorte del 2 dic): quedan el PDF y el Excel; la Spec 11 ya envía a seguridad un correo de texto al aprobar.
- **Alcance:** 27. **Reglas:** RN-36. **Supuestos:** S7, S39.

### HU-5.4 · Recordatorio y aviso de retraso
Como estudiante, quiero un recordatorio unos 10 min antes de mi reserva y un aviso si me atraso en devolver, para retirar a tiempo y no devolver tarde.

- **Estado:** por refinar. **Avance 3:** Should (S31).
- **Alcance:** 28. **Reglas:** RN-37, RN-38. **Supuestos:** S36, S40.

### HU-5.5 · Resumen diario al admin
Como admin, quiero un resumen diario con las reservas del día y las unidades en mantenimiento, para no tener que revisar el sistema varias veces al día.

- **Estado:** por refinar. **Avance 3:** Should (S31).
- **Alcance:** 29. **Reglas:** RN-39. **Supuestos:** S40.

### HU-5.6 · Reporte semestral
Como admin, quiero descargar en Excel los equipos más rentados del semestre, para saber qué equipos se usan más.

- **Estado:** por refinar. **Avance 3:** Should (S31).
- **Alcance:** 30. **Reglas:** RN-41. **Supuestos:** S41.
