# E4 · Gestión de reservas del admin: historias de usuario

Épica: [epicas.md](epicas.md#e4--gestión-de-reservas-del-admin). Fuente: [PRD](../prd/PRD.md). Los ids de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. Los textos de pantalla salen de [DESIGN.md](../../DESIGN.md), «Admin (panel de la bodega)».

Todo el panel funciona en el celular: el admin aprueba desde ahí (alcance 31, criterio de éxito 8).

### HU-4.1 · Ver las solicitudes pendientes
Como admin, quiero ver las reservas pendientes con sus conflictos marcados, para decidir rápido sin revisar el sistema diez veces al día.

- **Estado:** refinada. **2 dic:** Must (Specs 10 y 13).
- **Alcance:** 14. **Reglas:** RN-17, RN-18. **Supuestos:** S18, S35.

**Criterios de aceptación:**

- **CA-4.1.1 · Bandeja**
  DADO tres reservas pendientes,
  CUANDO el admin abre el panel,
  ENTONCES ve los contadores Pendientes, Hoy, Retiradas y Atrasadas, y una fila (tarjeta en el celular) por pendiente con estudiante, semestre, ítems, fechas y estado, la que empieza antes primero.
- **CA-4.1.2 · Conflicto marcado (S35)**
  DADO una pendiente que pide «Oculus quest #2» y una aprobada de Ana que la usa a menos de 30 min,
  CUANDO el admin ve la bandeja,
  ENTONCES la fila muestra «Oculus quest #2 choca con la reserva de Ana» con icono, y no ofrece «Aprobar».
- **CA-4.1.3 · Dos pendientes iguales (RN-17)**
  DADO dos pendientes que piden la misma unidad en el mismo horario,
  CUANDO el admin ve la bandeja,
  ENTONCES las dos se pueden aprobar hasta que se aprueba una; después, la otra se marca con conflicto.
- **CA-4.1.4 · Pendiente vencida (S18)**
  DADO una pendiente cuya hora de inicio ya pasó,
  CUANDO el admin ve la bandeja,
  ENTONCES sigue `pendiente` y se ve resaltada.
- **CA-4.1.5 · Solo el admin**
  DADO un estudiante con sesión iniciada,
  CUANDO pide la bandeja por la API,
  ENTONCES se le niega el acceso.

### HU-4.2 · Modificar una reserva
Como admin, quiero cambiar unidades, agregar o quitar ítems de una reserva, para resolver choques sin rechazarla.

- **Estado:** refinada. **2 dic:** sale (PRD §7, «Recorte del primer avance»).
- **Alcance:** 15. **Reglas:** RN-18, RN-19. **Supuestos:** S27, S38.

**Criterios de aceptación:**

- **CA-4.2.1 · Cambiar la unidad**
  DADO una pendiente con «Oculus quest #1» que choca,
  CUANDO el admin pulsa «Editar unidades» y la cambia por la #2, que está libre,
  ENTONCES la reserva queda con la #2 y el conflicto desaparece.
- **CA-4.2.2 · Cambio que choca**
  DADO una unidad ocupada por otra aprobada en el rango,
  CUANDO el admin intenta ponerla en la reserva,
  ENTONCES no se guarda el cambio y se le muestra con qué reserva choca.
- **CA-4.2.3 · Agregar y quitar**
  DADO una reserva con 3 ítems,
  CUANDO el admin quita uno o agrega otro libre,
  ENTONCES la reserva queda con los ítems nuevos; no se puede dejar sin ítems.
- **CA-4.2.4 · Hasta cuándo (S38)**
  DADO una reserva `retirada`, `devuelta`, `rechazada`, `no retirada` o `cancelada`,
  CUANDO el admin intenta modificarla,
  ENTONCES no se permite.
- **CA-4.2.5 · Registro de cambios (S27)**
  DADO un cambio hecho por Santiago,
  CUANDO cualquier admin ve la reserva,
  ENTONCES ve quién hizo el cambio y cuándo.
- **CA-4.2.6 · El estudiante no modifica (S38)**
  DADO un estudiante,
  CUANDO intenta cambiar los ítems de su reserva por la API,
  ENTONCES se rechaza.

### HU-4.3 · Aprobar o rechazar una reserva
Como admin, quiero aprobar o rechazar la reserva completa, sin poder aprobar dos que chocan, para que ningún equipo se preste dos veces.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 10 (separación), 16. **Reglas:** RN-16, RN-18, RN-20, RN-21. **Supuestos:** S27, S35.

**Criterios de aceptación:**

- **CA-4.3.1 · Aprobar**
  DADO una pendiente de Ana sin conflictos,
  CUANDO el admin pulsa «Aprobar la de Ana»,
  ENTONCES queda `aprobada`, se registra quién y cuándo (S27), y sus unidades se ven «en uso» para otros en ese rango.
- **CA-4.3.2 · Rechazar sin motivo (RN-21)**
  DADO una pendiente,
  CUANDO el admin pulsa «Rechazar»,
  ENTONCES queda `rechazada` sin pedir ni mostrar motivo.
- **CA-4.3.3 · Choque al aprobar (RN-18, S35)**
  DADO una pendiente cuya unidad queda a menos de 30 min de otra aprobada,
  CUANDO se intenta aprobar por la API,
  ENTONCES no se aprueba y se responde con el conflicto.
- **CA-4.3.4 · Dos admins a la vez (S35)**
  DADO dos pendientes que chocan,
  CUANDO los dos admins las aprueban al mismo tiempo,
  ENTONCES solo una queda `aprobada` y la otra sigue `pendiente` con el conflicto.
- **CA-4.3.5 · Reserva completa (RN-20)**
  DADO una pendiente con 3 ítems,
  CUANDO el admin la aprueba o la rechaza,
  ENTONCES el cambio aplica a los 3; no hay aprobación por ítem.
- **CA-4.3.6 · Solo desde pendiente (RN-16)**
  DADO una reserva que no está `pendiente`,
  CUANDO se intenta aprobar o rechazar,
  ENTONCES se rechaza la acción.

### HU-4.4 · Marcar el retiro, la devolución y el no retiro
Como admin, quiero marcar cuándo el estudiante retira, devuelve o no retira, para saber qué está fuera de la bodega.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 17. **Reglas:** RN-16, RN-23, RN-27.

**Criterios de aceptación:**

- **CA-4.4.1 · Retirada**
  DADO una reserva `aprobada`,
  CUANDO el admin la marca como retirada,
  ENTONCES queda `retirada` y sus unidades pasan a «en uso» hasta que se devuelva (RN-27).
- **CA-4.4.2 · Devuelta**
  DADO una reserva `retirada`,
  CUANDO el admin la marca como devuelta,
  ENTONCES queda `devuelta` y sus unidades dejan de estar «en uso».
- **CA-4.4.3 · No retirada (RN-23)**
  DADO una reserva `aprobada`,
  CUANDO el admin la marca como no retirada,
  ENTONCES queda `no retirada` y sus unidades quedan libres. El sistema nunca la marca solo.
- **CA-4.4.4 · Transiciones no válidas (RN-16)**
  DADO una reserva `pendiente`, `devuelta` o `cancelada`,
  CUANDO se intenta marcar retirada o devuelta,
  ENTONCES se rechaza.
- **CA-4.4.5 · Atrasadas**
  DADO una reserva `retirada` cuyo fin ya pasó,
  CUANDO el admin ve el panel,
  ENTONCES cuenta en «Atrasadas».

### HU-4.5 · Reservar para un profesor
Como admin, quiero crear una reserva en nombre de un profesor con una nota de su clase, porque los profesores no tienen cuenta.

- **Estado:** refinada. **2 dic:** sale (PRD §7, «Recorte del primer avance»).
- **Alcance:** 18. **Reglas:** RN-08 a RN-10, RN-18. **Supuestos:** S20.

**Criterios de aceptación:**

- **CA-4.5.1 · Crear**
  DADO el admin,
  CUANDO crea una reserva con fechas, ítems y la nota «Prof. López · Cine II»,
  ENTONCES queda `aprobada` directamente (S20), con la nota visible en el panel.
- **CA-4.5.2 · Mismas reglas (S20)**
  DADO un horario fuera de la bodega o una unidad que choca,
  CUANDO el admin crea la reserva,
  ENTONCES se rechaza igual que la de un estudiante.
- **CA-4.5.3 · Espacios solo para profesores**
  DADO un espacio marcado como solo para profesores y admin,
  CUANDO el admin lo incluye,
  ENTONCES se permite.
- **CA-4.5.4 · Nota obligatoria**
  DADO el admin creando la reserva,
  CUANDO deja la nota vacía,
  ENTONCES no se crea y se le pide indicar el profesor y la clase.

### HU-4.6 · Ver el perfil del estudiante
Como admin, quiero ver el semestre, los materiales retirados y el nivel de uso de un estudiante, para decidir con contexto.

- **Estado:** criterios parciales. **2 dic:** sale (PRD §7, «Recorte del primer avance»).
- **Alcance:** 19. **Reglas:** RN-40. **Supuestos:** S6, S23.

**Criterios de aceptación (parte del 2 dic):**

- **CA-4.6.1 · Perfil**
  DADO un estudiante con reservas,
  CUANDO el admin abre su perfil,
  ENTONCES ve nombre, correo, semestre con la fecha de su última actualización (S23) y la lista de sus reservas con estado.
- **CA-4.6.2 · Editar el semestre (S23)**
  DADO el perfil,
  CUANDO el admin cambia el semestre,
  ENTONCES se guarda y se actualiza la fecha.
- **CA-4.6.3 · Privado (RN-40)**
  DADO un estudiante,
  CUANDO pide su propio perfil de admin o el de otro por la API,
  ENTONCES se le niega.

### HU-4.7 · Registrar incidencias
Como admin, quiero registrar y ver las incidencias de un estudiante (bloqueos, daños, multas y entregas tardías), para tener su historial a mano.

- **Estado:** por refinar. **2 dic:** sale (PRD §7, «Recorte del primer avance»).
- **Alcance:** 20. **Reglas:** RN-40. Daños y multas solo se registran; su gestión queda fuera (§5).

### HU-4.8 · Ver el score del estudiante
Como admin, quiero ver un score rápido de cada estudiante, para no revisar todo su historial.

- **Estado:** por refinar; el cliente valida la fórmula. **2 dic:** después.
- **Alcance:** 21. **Reglas:** RN-40. **Supuestos:** S4, S22.
