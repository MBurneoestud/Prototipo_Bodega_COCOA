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

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic).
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

### HU-4.5 · Reservar para un profesor o un estudiante
Como admin, quiero crear una reserva en nombre de un profesor con una nota de su clase, porque los profesores no tienen cuenta, o en nombre de cualquier estudiante, por ejemplo uno que no tiene computadora o se quedó sin celular.

- **Estado:** refinada. **Avance 3:** Should (vuelve del recorte del 2 dic). La demo del 2 dic la amplía a estudiantes (D7).
- **Alcance:** 18. **Reglas:** RN-08 a RN-10, RN-18, RN-49. **Supuestos:** S20. **Decisiones:** DD-14.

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
- **CA-4.5.5 · Desde la cuenta del estudiante (DD-14)**
  DADO Ana con cuenta activa en Cuentas,
  CUANDO el admin toca «Generar reserva» en su tarjeta (o su fila),
  ENTONCES se abre el formulario de reserva con Ana ya elegida, y después siguen las fechas y los ítems.
- **CA-4.5.6 · Nueva reserva para un estudiante (DD-14)**
  DADO el admin en «Nueva reserva»,
  CUANDO elige «Estudiante»,
  ENTONCES el formulario le pide el correo institucional del estudiante antes de las fechas; con un correo que no es de una cuenta de estudiante, o de una cuenta bloqueada o dada de baja, no deja seguir y dice por qué (S20).
- **CA-4.5.7 · Queda a nombre del estudiante (S20)**
  DADO una reserva que el admin creó para Ana,
  CUANDO se guarda,
  ENTONCES queda `aprobada`, con las mismas reglas de horario y choques (CA-4.5.2), y Ana la ve en «Mis reservas» como cualquier otra, con la cancelación hasta 1 h antes (RN-22).

### HU-4.6 · Ver el perfil del estudiante
Como admin, quiero ver el semestre, los materiales retirados y el nivel de uso de un estudiante, para decidir con contexto.

- **Estado:** criterios parciales. **Avance 3:** Should (vuelve del recorte del 2 dic).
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

- **Estado:** refinada, con una propuesta del equipo (S62) que el cliente valida. **Avance 3:** Should (vuelve del recorte del 2 dic).
- **Alcance:** 20. **Reglas:** RN-06, RN-07, RN-23, RN-40. **Supuestos:** S4, S62. Daños y multas solo se registran; su gestión queda fuera (§5).
- **Amplía:** HU-4.6 (el perfil del estudiante, Spec 30). **De ella depende:** HU-4.8 (el score cuenta estas incidencias, S4).

**Criterios de aceptación:**

- **CA-4.7.1 · Registrar una incidencia**
  DADO el perfil de Ana,
  CUANDO el admin registra una incidencia de tipo «Daño», con la fecha `mié 9 dic`, la reserva del `jue 3 dic · 10:00 – 13:00` y la nota «Devolvió el trípode Manfrotto con el plato roto.»,
  ENTONCES queda en su historial con el tipo, la fecha, la reserva, la nota, quién la registró y cuándo.
- **CA-4.7.2 · Tipos que se registran a mano (S4, S62)**
  DADO el formulario de incidencia,
  CUANDO el admin elige el tipo,
  ENTONCES puede elegir «Daño», «Extravío», «Multa» u «Otra»; la reserva es opcional y solo ofrece reservas de ese estudiante.
- **CA-4.7.3 · Datos obligatorios**
  DADO el formulario de incidencia,
  CUANDO el admin lo envía sin tipo, sin nota, con una nota de más de 500 caracteres o con una fecha futura,
  ENTONCES no se guarda y cada campo dice qué falta o qué corregir.
- **CA-4.7.4 · Las que se registran solas (S62)**
  DADO una acción que ya existe en el panel,
  CUANDO el admin bloquea una cuenta (Spec 06), marca una reserva como «No retirada» (RN-23) o la marca «Devuelta» después de su hora de fin,
  ENTONCES se agrega sola una incidencia «Bloqueo» (con la fecha de fin del bloqueo), «No retiro» o «Entrega tardía» (con los días de retraso, contados en hora de Ecuador: hasta 24 h tarde es 1 día), con la reserva que la originó y sin nota obligatoria.
- **CA-4.7.5 · Ver el historial**
  DADO Ana con incidencias,
  CUANDO el admin abre su perfil,
  ENTONCES ve «Incidencias (n)», la más reciente primero, cada una con su tipo, su fecha, la reserva si tiene y la nota; sin incidencias, «Ana Torres no tiene incidencias.».
- **CA-4.7.6 · No se editan ni se borran: se anulan (S62)**
  DADO una incidencia registrada,
  CUANDO el admin quiere corregirla,
  ENTONCES no puede editarla ni borrarla: registra una «Otra» que la anula, con el motivo en la nota. La anulada sigue en el historial, marcada «Anulada», y cada incidencia se anula una sola vez.
- **CA-4.7.7 · Privado (RN-40)**
  DADO un estudiante con sesión,
  CUANDO pide incidencias, suyas o de otro, o intenta registrar una por la API o desde la base de datos,
  ENTONCES se le niega, y en ninguna pantalla suya aparecen.

### HU-4.8 · Ver el score del estudiante
Como admin, quiero ver un score rápido de cada estudiante, para no revisar todo su historial.

- **Estado:** refinada, con una propuesta del equipo (S63) que el cliente valida junto con la fórmula. **Avance 3:** Should (S31).
- **Alcance:** 21. **Reglas:** RN-40. **Supuestos:** S4, S22, S62, S63.
- **Depende de:** HU-4.7 (las incidencias que cuenta) y HU-4.6 (el perfil donde se ve).

**Criterios de aceptación:**

- **CA-4.8.1 · Cálculo (S4)**
  DADO Ana con una entrega tardía, un no retiro y un daño,
  CUANDO el admin ve su score,
  ENTONCES es 55: parte de 100, resta 10 por cada entrega tardía o no retiro y 25 por cada daño, extravío, multa o bloqueo.
- **CA-4.8.2 · Sin doble castigo (S22, S63)**
  DADO una entrega tardía registrada el `vie 4 dic` y un bloqueo registrado ese mismo día o hasta 7 días después,
  CUANDO se calcula el score,
  ENTONCES el bloqueo no resta; un bloqueo sin una entrega tardía en los 7 días anteriores resta 25.
- **CA-4.8.3 · Lo que no cuenta (S62, S63)**
  DADO una incidencia anulada y una «Otra»,
  CUANDO se calcula el score,
  ENTONCES ninguna de las dos resta: al anular un daño, el score sube 25.
- **CA-4.8.4 · Límites y alcance (S63)**
  DADO un estudiante,
  CUANDO se calcula su score,
  ENTONCES cuenta toda su historia, no solo el semestre; una entrega tardía resta 10 aunque sean varios días; sin incidencias es 100, y nunca baja de 0.
- **CA-4.8.5 · En el perfil**
  DADO el perfil de Ana,
  CUANDO el admin lo abre,
  ENTONCES ve «Score 55 / 100» junto a su semestre (S22) y, debajo, de dónde sale: «1 entrega tardía (−10) · 1 no retiro (−10) · 1 daño (−25)».
- **CA-4.8.6 · En Solicitudes**
  DADO una solicitud de Ana en la bandeja,
  CUANDO el admin la revisa,
  ENTONCES ve el score junto al nombre y el semestre («3.º semestre · score 55»), con un enlace a su perfil.
- **CA-4.8.7 · Privado (RN-40)**
  DADO un estudiante con sesión,
  CUANDO pide su score o el de otro por la API,
  ENTONCES se le niega, y en ninguna pantalla suya aparece.

### HU-4.9 · Ver las reservas aprobadas que el estudiante canceló
Como admin, quiero ver las reservas aprobadas que un estudiante canceló, para no preparar equipo que ya no se va a retirar.

- **Estado:** refinada. **Prioridad:** la pidió el cliente en la demo del 2 dic (D1); después del primer avance.
- **Alcance:** 14. **Reglas:** RN-16, RN-22, RN-48. **Supuestos:** S58.
- **Amplía:** HU-4.1 y HU-4.4 (la bandeja de las Specs 10 y 13).

**Criterios de aceptación:**

- **CA-4.9.1 · No desaparece**
  DADO una reserva `aprobada` de Ana para el `jue 3 dic · 10:00`,
  CUANDO Ana la cancela,
  ENTONCES el admin la sigue viendo en el panel, con la etiqueta «Cancelada», el nombre de Ana, sus ítems, sus fechas y la hora en que la canceló.
- **CA-4.9.2 · Sin acciones**
  DADO una reserva cancelada en el panel,
  CUANDO el admin la ve,
  ENTONCES no ofrece «Marcar retirada» ni «No retirada», y los contadores no la cuentan como por retirar.
- **CA-4.9.3 · Hasta cuándo se ve (S58)**
  DADO una reserva aprobada cancelada,
  CUANDO pasa la hora de inicio que tenía,
  ENTONCES deja de verse en la bandeja y queda en el historial.
- **CA-4.9.4 · Las pendientes canceladas no**
  DADO una reserva `pendiente` que el estudiante cancela,
  CUANDO el admin ve el panel,
  ENTONCES no aparece, como hoy: todavía no había nada que preparar.

### HU-4.10 · Buscar en el panel
Como admin, quiero buscar en Solicitudes, en el catálogo y en Cuentas, para encontrar una reserva, un equipo o un estudiante sin recorrer las listas.

- **Estado:** refinada. **Prioridad:** idea del equipo, no del cliente (S60, D10); el cliente la valida. Después del primer avance.
- **Alcance:** 14, 22, 5. **Supuestos:** S60. **Decisiones:** DD-11, DD-29; dónde va el campo y cómo se ve, en los wireframes de la Spec 32 (`docs/specs/32-buscar-panel/wireframes/`).
- **Depende de:** HU-2.2 para buscar en el catálogo del admin.

**Criterios de aceptación:**

- **CA-4.10.1 · Solicitudes**
  DADO la bandeja con reservas de Ana y de Bruno,
  CUANDO el admin busca «bruno» o «Sony PXW-Z90V #4»,
  ENTONCES ve solo las reservas de ese estudiante o con ese ítem, en todas las secciones (pendientes, por retirar y retiradas).
- **CA-4.10.2 · Catálogo**
  DADO el catálogo del admin,
  CUANDO busca «tascam» o «#3»,
  ENTONCES ve los productos cuyo nombre contiene el texto, o las unidades con ese número, con su estado, incluidas las dañadas y extraviadas.
- **CA-4.10.3 · Cuentas**
  DADO la lista de Cuentas,
  CUANDO el admin busca por parte del nombre o del correo,
  ENTONCES ve solo las cuentas que coinciden, sin importar mayúsculas ni tildes.
- **CA-4.10.4 · Sin resultados**
  DADO una búsqueda que no coincide con nada,
  CUANDO el admin la escribe,
  ENTONCES ve un mensaje que lo dice y cómo volver a la lista completa.

### HU-4.11 · Confirmar las acciones que no se deshacen
Como admin, quiero que la página me pregunte si estoy seguro antes de una acción que no se puede deshacer, para no rechazar una reserva ni borrar algo por un toque equivocado en el celular.

- **Estado:** refinada; se implementa en la Spec 43. **Prioridad:** la pidió el cliente el 16 dic 2026 (PRD §6).
- **Alcance:** 5, 16, 17, 22, 25, 33 (transversal: toca pantallas de E1, E2, E4 y E5). **Reglas:** RN-16, RN-21, RN-42, RN-50. **Decisiones:** DD-05; el patrón de la confirmación se registra como DD nueva con los wireframes de la Spec 43.
- **Patrón:** el de «Cancelar reserva» de la Spec 12 (`docs/specs/12-mis-reservas/wireframes/`): el botón se reemplaza, en la misma tarjeta o fila, por un recuadro gris con la pregunta, el botón primario «Sí, …» y el enlace «No».
- **Cambia:** CA-4.3.2 y CA-4.4.1 a CA-4.4.3 (Rechazar, Marcar retirada, Marcar devuelta y No retirada pasan por la confirmación) y DESIGN.md, que hoy dice «sin confirmación» para «Quitar» un feriado y «Descartar» un correo.

**Inventario de acciones del 16 dic 2026** (todas las de la página que cambian o borran datos):

| Acción | Pantalla | ¿Se deshace? | Hoy | Esta historia |
| --- | --- | --- | --- | --- |
| Rechazar | Solicitudes | No (RN-16); le llega un correo al estudiante | Se aplica al tocar | Confirma |
| No retirada | Solicitudes | No (RN-16) | Se aplica al tocar | Confirma |
| Descartar un correo | Correos sin enviar | No: el correo ya no sale | Se aplica al tocar (DESIGN.md) | Confirma |
| Quitar un feriado | Horario | Solo volviéndolo a crear | Se aplica al tocar (DESIGN.md) | Confirma |
| Quitar bloqueo | Cuentas | Solo volviendo a bloquear; el estudiante entra de inmediato | Se aplica al tocar | Confirma |
| Cancelar reserva (estudiante) | Mis reservas | No | Confirma en la tarjeta (Spec 12) | Sin cambios |
| Dar de baja una cuenta | Cuentas | No | Pantalla de confirmación | Sin cambios |
| Dar de baja una unidad o estación | Catálogo | No | Pantalla de confirmación | Sin cambios |
| Importar el catálogo | Catálogo | No | Revisión antes de importar (DD-31) | Sin cambios |
| Marcar retirada, Marcar devuelta | Solicitudes | No (RN-16) | Se aplica al tocar | Confirma |
| Quitar un ítem (editar reserva), una foto o un componente de kit | Formularios | Sí: no cambia nada hasta «Guardar» (el kit tiene «Deshacer») | — | Fuera |
| Quitar del carrito, Borrar la búsqueda | Estudiante | Sí | — | Fuera |
| «Cancelar» en un formulario con cambios | Formularios del panel | Se pierden los cambios sin guardar | Sale sin preguntar | Avisa antes de salir |

**Criterios de aceptación:**

- **CA-4.11.1 · Rechazar pregunta antes**
  DADO una pendiente de Ana,
  CUANDO el admin pulsa «Rechazar»,
  ENTONCES en la misma tarjeta (o fila) aparece «¿Rechazar la solicitud de Ana?», con el botón «Sí, rechazar» y el enlace «No», y la reserva sigue `pendiente`.
- **CA-4.11.2 · Confirmar**
  DADO esa pregunta abierta,
  CUANDO el admin pulsa «Sí, rechazar»,
  ENTONCES pasa lo de CA-4.3.2: queda `rechazada`, sin motivo (RN-21). Mientras se envía, dice «Rechazando…» y nada de la tarjeta se puede tocar (DD-05).
- **CA-4.11.3 · Arrepentirse**
  DADO esa pregunta abierta,
  CUANDO el admin pulsa «No»,
  ENTONCES vuelven los botones de antes, no se envía nada a la API y la reserva sigue `pendiente`.
- **CA-4.11.4 · Las demás acciones del inventario**
  DADO las acciones marcadas «Confirma» en el inventario,
  CUANDO el admin pulsa cualquiera de ellas,
  ENTONCES pregunta igual antes de aplicarla, nombrando lo que cambia: «¿Marcar como retirada la reserva de Ana?» («Sí, marcar retirada»), «¿Marcar como devuelta la reserva de Ana?» («Sí, marcar devuelta»), «¿Marcar como no retirada la reserva de Ana?» («Sí, marcar no retirada»), «¿Descartar el correo de nueva solicitud de Bruno? Ya no se va a enviar.» («Sí, descartar»), «¿Quitar el feriado del vie 25 dic 2026?» («Sí, quitar») y «¿Quitar el bloqueo de Ana? Va a poder entrar de inmediato.» («Sí, quitar el bloqueo»).
- **CA-4.11.5 · Una a la vez**
  DADO una pregunta abierta en la reserva de Ana,
  CUANDO el admin pulsa una acción en la de Bruno,
  ENTONCES la de Ana se cierra sin aplicarse y se abre la de Bruno.
- **CA-4.11.6 · En los dos idiomas (RN-42)**
  DADO la página en inglés,
  CUANDO aparece una confirmación,
  ENTONCES la pregunta y los botones están en inglés («Decline Ana’s request?», «Yes, decline», «No»; «Decline» es el texto actual de «Rechazar»), sin mezclar idiomas.
- **CA-4.11.7 · En el celular y con teclado**
  DADO una pantalla de 360 px,
  CUANDO aparece una confirmación,
  ENTONCES cabe sin desplazamiento horizontal, sus botones miden al menos 44 px y el foco pasa a la pregunta, que el lector de pantalla anuncia.
- **CA-4.11.8 · Lo que ya confirma no cambia**
  DADO las acciones marcadas «Sin cambios» en el inventario,
  CUANDO se usan,
  ENTONCES siguen como están y no piden una segunda confirmación.

- **CA-4.11.9 · Salir de un formulario sin guardar**
  DADO un formulario de la página con cambios sin guardar (por ejemplo, «Editar producto» con el nombre cambiado),
  CUANDO el admin pulsa «Cancelar», el enlace de volver o un enlace de la barra,
  ENTONCES no sale: aparece «¿Salir sin guardar? Se pierden los cambios.», con el botón «Sí, salir sin guardar» y el enlace «Seguir editando», que vuelve al formulario con los cambios intactos.
- **CA-4.11.10 · Formulario sin cambios**
  DADO el mismo formulario sin cambios, o con cambios que ya se guardaron,
  CUANDO el admin sale,
  ENTONCES sale sin preguntar.
- **CA-4.11.11 · Atrás, cerrar o recargar**
  DADO un formulario con cambios sin guardar,
  CUANDO el admin usa el botón atrás del navegador,
  ENTONCES se queda en el formulario y aparece la misma pregunta de CA-4.11.9; y CUANDO cierra la pestaña o la recarga, ENTONCES el navegador muestra su propio aviso de salir sin guardar (su texto no se puede cambiar).
