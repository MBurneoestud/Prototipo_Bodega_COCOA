# E3 · Reserva del estudiante: historias de usuario

Épica: [epicas.md](epicas.md#e3--reserva-del-estudiante). Fuente: [PRD](../prd/PRD.md). Los ids de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. Los textos de pantalla salen de [DESIGN.md](../../DESIGN.md).

Todas las horas son de Ecuador (`America/Guayaquil`, S36). En los ejemplos, el `jue 3 dic 2026` es un jueves laborable.

### HU-3.1 · Elegir las fechas primero
Como estudiante, quiero elegir primero el inicio y el fin de mi reserva, para ver solo lo que puedo pedir en ese rango.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 6, 10. **Reglas:** RN-08, RN-09, RN-10, RN-12, RN-14, RN-15. **Supuestos:** S36, S37.

**Criterios de aceptación:**

- **CA-3.1.1 · Rango válido**
  DADO un estudiante en «Tus fechas»,
  CUANDO elige `jue 3 dic · 09:00 – vie 4 dic · 17:00`,
  ENTONCES el rango se guarda, se muestra arriba del catálogo con el enlace «Cambiar» y vale para toda la reserva (RN-12).
- **CA-3.1.2 · Franjas de 30 min en 24 h (RN-09)**
  DADO el selector de hora,
  CUANDO el estudiante lo abre,
  ENTONCES solo ofrece 08:30, 09:00 … 17:00, en 24 h; una petición a la API con 09:15 o 17:30 se rechaza.
- **CA-3.1.3 · Fuera del horario (RN-08)**
  DADO un inicio a las 08:00 o un fin a las 17:30,
  CUANDO se envía a la API,
  ENTONCES se rechaza con un mensaje que dice el horario de la bodega.
- **CA-3.1.4 · Fines de semana y feriados (RN-10)**
  DADO el `sáb 5 dic` o un feriado configurado,
  CUANDO el estudiante mira el selector,
  ENTONCES el día se ve como «cerrado» y no se puede elegir ni como inicio ni como fin; la API también lo rechaza.
- **CA-3.1.5 · Fin antes del inicio**
  DADO un inicio `jue 3 dic · 13:00` y un fin `jue 3 dic · 10:00` (o igual al inicio),
  CUANDO se envía,
  ENTONCES se rechaza.
- **CA-3.1.6 · Sin anticipación mínima (RN-15)**
  DADO que son las 22:00 del miércoles,
  CUANDO el estudiante elige `jue 3 dic · 08:30 – 10:00`,
  ENTONCES el rango es válido; un inicio en el pasado se rechaza.
- **CA-3.1.7 · Máximo un semestre (RN-14, S37)**
  DADO el fin del semestre configurado,
  CUANDO el estudiante elige un fin posterior,
  ENTONCES se rechaza y se le dice hasta qué fecha puede reservar.
- **CA-3.1.8 · Zona horaria (S36)**
  DADO un servidor en UTC,
  CUANDO se valida `jue 3 dic · 17:00` en Ecuador (22:00 UTC),
  ENTONCES el rango es válido; y `jue 3 dic · 08:00` en Ecuador (13:00 UTC) se rechaza.

### HU-3.2 · Ver lo disponible en mis fechas
Como estudiante, quiero ver qué unidades, kits y espacios están libres en mis fechas, para no pedir algo que ya está prestado.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic): quedan CA-3.2.5 y CA-3.2.6; el resto lo cubre la Spec 08.
- **Alcance:** 6, 7. **Reglas:** RN-17, RN-18, RN-45. **Supuestos:** S1, S2, S3, S17.

**Criterios de aceptación:**

- **CA-3.2.1 · Ocupada por una aprobada (S17)**
  DADO «Oculus quest #2» en una reserva `aprobada` el `jue 3 dic · 10:00 – 13:00`,
  CUANDO un estudiante elige `jue 3 dic · 11:00 – 12:00`,
  ENTONCES la #2 se ve como «en uso» y no se puede elegir.
- **CA-3.2.2 · Separación de 30 min (RN-18)**
  DADO la misma reserva aprobada que termina a las 13:00,
  CUANDO el estudiante elige un inicio a las 13:00, o un fin a las 10:00,
  ENTONCES la #2 sigue «en uso»; con inicio a las 13:30 o fin a las 09:30, está libre.
- **CA-3.2.3 · Una pendiente no bloquea (RN-17)**
  DADO «Oculus quest #2» solo en una reserva `pendiente` en ese rango,
  CUANDO otro estudiante elige el mismo rango,
  ENTONCES la #2 se ve libre y se puede elegir.
- **CA-3.2.4 · Ítem por cantidad (S3, DD-09)**
  DADO 18 «Avenger Steel Baby Stand» y 5 en una reserva aprobada que se cruza con el rango,
  CUANDO el estudiante ve la tarjeta,
  ENTONCES el selector numérico va de 1 a 13.
- **CA-3.2.5 · Kits (S1)**
  DADO un kit cuyo componente no tiene unidades libres en el rango,
  CUANDO el estudiante ve la pestaña Kits,
  ENTONCES ese kit no se puede agregar; y una unidad asignada a un kit aprobado se ve «en uso».
- **CA-3.2.6 · Espacio y estaciones (S2)**
  DADO el «Laboratorio MS-204» reservado completo y aprobado en el rango,
  CUANDO el estudiante ve sus estaciones,
  ENTONCES se ven «en uso»; y al revés, una estación aprobada en el rango deja el espacio completo sin poder agregarse.
- **CA-3.2.7 · Lista vacía**
  DADO una pestaña sin nada libre en el rango,
  CUANDO el estudiante la abre,
  ENTONCES ve «No hay equipos libres de esta categoría en tus fechas.» y la acción «Cambiar fechas».

### HU-3.3 · Armar el carrito
Como estudiante, quiero agregar varias unidades, kits y espacios a una misma reserva, para pedir todo de una vez sin que se borre.

- **Estado:** refinada. **Avance 3:** Must (vuelve del recorte del 2 dic): quedan CA-3.3.6 y CA-3.3.7; el resto lo cubre la Spec 09.
- **Alcance:** 8. **Reglas:** RN-12, RN-13. **Supuestos:** S3, S5; DD-09.

**Criterios de aceptación:**

- **CA-3.3.1 · Varios ítems**
  DADO un estudiante con fechas elegidas,
  CUANDO agrega «Oculus quest #2», «KIT Sony PXW-Z90V #1» y el «Estudio Podcast»,
  ENTONCES la barra inferior dice «3 ítems · mismas fechas» y el botón «Revisar y enviar».
- **CA-3.3.2 · El botón nombra lo que agrega**
  DADO la tarjeta de «Oculus quest» con la #2 elegida,
  CUANDO el estudiante la mira,
  ENTONCES el botón dice «Agregar #2 a la reserva»; y en un ítem por cantidad con 3, «Agregar 3 a la reserva».
- **CA-3.3.3 · Dos unidades iguales (RN-13)**
  DADO «Oculus quest #1» en el carrito,
  CUANDO agrega la #2,
  ENTONCES el carrito tiene dos líneas, una por unidad; y la misma unidad no se puede agregar dos veces.
- **CA-3.3.4 · Ítem por cantidad (DD-09)**
  DADO 3 «Avenger Steel Baby Stand» en el carrito,
  CUANDO lo revisa,
  ENTONCES ve una línea «3 × Avenger Steel Baby Stand», y el total cuenta 3 ítems.
- **CA-3.3.5 · El carrito no se borra**
  DADO un carrito con 3 ítems,
  CUANDO el estudiante cambia de pestaña, recarga la página o vuelve en menos de 1 h,
  ENTONCES el carrito sigue igual.
- **CA-3.3.6 · Vencimiento (S5)**
  DADO un carrito sin actividad durante 1 h,
  CUANDO el estudiante vuelve,
  ENTONCES el carrito está vacío y se le dice por qué.
- **CA-3.3.7 · Cambiar las fechas**
  DADO un carrito con ítems,
  CUANDO el estudiante cambia las fechas,
  ENTONCES los ítems que ya no están libres en el nuevo rango se le señalan antes de enviar, sin borrarlos en silencio.
- **CA-3.3.8 · Quitar un ítem**
  DADO un carrito con 3 ítems,
  CUANDO quita uno,
  ENTONCES quedan 2 y el resumen se actualiza.

### HU-3.4 · Enviar la solicitud
Como estudiante, quiero enviar mi carrito como una solicitud con una nota opcional, y saber que queda pendiente de aprobación.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 9. **Reglas:** RN-12, RN-16, RN-17, RN-25, RN-35. **Supuestos:** S5; DD-05.

**Criterios de aceptación:**

- **CA-3.4.1 · Envío correcto**
  DADO un carrito con 3 ítems libres,
  CUANDO el estudiante pulsa «Enviar solicitud» con la nota «Para el corto de Cine II»,
  ENTONCES se crea una reserva `pendiente` con esos ítems, esas fechas y la nota, el carrito se vacía y ve «Tu solicitud está siendo procesada. Espera el correo de aprobación.» con la etiqueta «Pendiente de aprobación».
- **CA-3.4.2 · Nota opcional (RN-25)**
  DADO un carrito sin nota,
  CUANDO envía,
  ENTONCES la solicitud se crea igual. El campo se llama «Nota para la bodega (opcional)».
- **CA-3.4.3 · Revalidar al enviar (S5)**
  DADO «Oculus quest #2» en el carrito y una reserva que se aprueba para ella antes de enviar,
  CUANDO el estudiante envía,
  ENTONCES la solicitud no se crea y se le dice «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.»
- **CA-3.4.4 · Envío doble (DD-05)**
  DADO el estudiante que pulsa «Enviar solicitud»,
  CUANDO la respuesta no ha llegado,
  ENTONCES el botón dice «Enviando solicitud…», está desactivado y otra pulsación no crea una segunda reserva.
- **CA-3.4.5 · Nunca «confirmada»**
  DADO una solicitud enviada,
  CUANDO el estudiante ve el mensaje,
  ENTONCES en ningún lugar dice «confirmada» ni da a entender que ya está aprobada.
- **CA-3.4.6 · Carrito vacío o cuenta bloqueada**
  DADO un carrito vacío, o un estudiante bloqueado,
  CUANDO se intenta enviar por la API,
  ENTONCES se rechaza y no se crea ninguna reserva.

### HU-3.5 · Ver mis reservas
Como estudiante, quiero ver el estado y el historial de mis reservas, para saber si me aprobaron aunque no me llegue el correo.

- **Estado:** refinada. **2 dic:** Must (S29).
- **Alcance:** 11. **Reglas:** RN-16. **Supuestos:** S29.

**Criterios de aceptación:**

- **CA-3.5.1 · Lista**
  DADO un estudiante con una reserva pendiente y dos pasadas,
  CUANDO abre «Mis reservas»,
  ENTONCES ve las tres, la más próxima primero, cada una con sus fechas, sus ítems y la etiqueta de su estado con los textos de DESIGN.md.
- **CA-3.5.2 · Solo las suyas**
  DADO dos estudiantes con reservas,
  CUANDO uno consulta «Mis reservas» o pide por la API la reserva del otro,
  ENTONCES solo ve las suyas.
- **CA-3.5.3 · Sin cuenta regresiva**
  DADO una reserva aprobada,
  CUANDO el estudiante la ve,
  ENTONCES no hay cuenta regresiva (fuera de alcance, §5). Una rechazada no muestra motivo (RN-21).
- **CA-3.5.4 · Sin reservas**
  DADO un estudiante sin reservas,
  CUANDO abre «Mis reservas»,
  ENTONCES ve un mensaje que se lo dice y la acción para empezar una reserva.

### HU-3.6 · Cancelar mi reserva
Como estudiante, quiero cancelar mi reserva hasta 1 h antes de que empiece, para liberar los equipos si ya no los necesito.

- **Estado:** refinada. **2 dic:** Should, entra.
- **Alcance:** 12. **Reglas:** RN-16, RN-22. **Supuestos:** S10.

**Criterios de aceptación:**

- **CA-3.6.1 · Con tiempo**
  DADO una reserva `pendiente` o `aprobada` que empieza a las 09:00,
  CUANDO el estudiante la cancela a las 07:59,
  ENTONCES queda `cancelada` y sus ítems vuelven a estar libres.
- **CA-3.6.2 · El límite exacto**
  DADO la misma reserva,
  CUANDO intenta cancelarla a las 08:00 en punto o a las 08:01,
  ENTONCES a las 08:00 queda `cancelada`; a las 08:01 se rechaza.
- **CA-3.6.3 · Fuera de tiempo (S10)**
  DADO una reserva que empieza en menos de 1 h,
  CUANDO el estudiante la mira,
  ENTONCES el botón dice «Cancelar · ya no disponible», no se puede usar, y la API también rechaza la cancelación.
- **CA-3.6.4 · Aviso del límite**
  DADO una reserva que empieza a las 09:00,
  CUANDO el estudiante la mira con tiempo,
  ENTONCES ve «Puedes cancelar hasta las 08:00, una hora antes de que empiece tu reserva.»
- **CA-3.6.5 · Estados que no se cancelan (RN-16)**
  DADO una reserva `retirada`, `devuelta`, `rechazada`, `no retirada` o ya `cancelada`,
  CUANDO se intenta cancelar,
  ENTONCES se rechaza.

### HU-3.7 · Leer las políticas de la bodega
Como estudiante, quiero leer las políticas básicas antes de enviar, para saber a qué me comprometo.

- **Estado:** refinada. **Avance 3:** Should (vuelve del recorte del 2 dic). Falta el texto de las políticas del cliente.
- **Alcance:** 13. **Reglas:** RN-07, RN-08, RN-10, RN-22, RN-23.
- **Pendiente del cliente:** el texto de las políticas. Mientras tanto se arma con las reglas del PRD citadas.

**Criterios de aceptación:**

- **CA-3.7.1 · Acceso antes de enviar**
  DADO el estudiante en «Revisar y enviar»,
  CUANDO pulsa «Ver políticas de la bodega»,
  ENTONCES las lee sin perder su carrito.
- **CA-3.7.2 · Contenido mínimo**
  DADO la página de políticas,
  CUANDO el estudiante la lee,
  ENTONCES encuentra el horario de retiro y devolución, que no se atiende fines de semana ni feriados, la cancelación hasta 1 h antes, la espera de 30 min por un no retiro y la regla de 1 día de retraso = 2 semanas sin sistema.

### HU-3.8 · Buscar en el catálogo
Como estudiante, quiero buscar un equipo por su nombre, para encontrarlo sin recorrer todas las pestañas.

- **Estado:** refinada. **Prioridad:** idea del equipo, no del cliente (S59, D9); el cliente la valida. Después del primer avance.
- **Alcance:** 6, 7. **Supuestos:** S17, S59. **Decisiones:** DD-11, DD-12; dónde va el campo se define con sus wireframes (DESIGN.md, «Pendientes»).

**Criterios de aceptación:**

- **CA-3.8.1 · Buscar por nombre**
  DADO el catálogo de `jue 3 dic · 10:00 – 13:00`,
  CUANDO el estudiante escribe «tascam»,
  ENTONCES ve solo los productos, kits y espacios cuyo nombre contiene ese texto, sin importar mayúsculas ni tildes, de todas las pestañas.
- **CA-3.8.2 · Respeta las fechas**
  DADO la búsqueda «sony» con una unidad ocupada por una aprobada,
  CUANDO el estudiante ve los resultados,
  ENTONCES cada unidad se muestra con el mismo estado que en su pestaña («en uso», «mant.»), y las dañadas o extraviadas no aparecen (RN-28).
- **CA-3.8.3 · Sin resultados**
  DADO una búsqueda que no coincide con nada,
  CUANDO el estudiante la escribe,
  ENTONCES ve un mensaje que dice que no hay equipos con ese nombre en sus fechas y cómo volver al catálogo completo.
- **CA-3.8.4 · Volver al catálogo**
  DADO una búsqueda con resultados,
  CUANDO el estudiante borra el texto,
  ENTONCES vuelve a la pestaña en la que estaba, y el carrito no cambia.
