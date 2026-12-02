# Wireframes · Spec 12 · Mis reservas y cancelar

Son para la Spec 12 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Es una pantalla del estudiante: solo hay wireframes de celular (390 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Estudiante», «Etiqueta de estado», «Botón deshabilitado», «Mensaje de carga», «Mensaje de éxito», «Mensaje de error», «Lista vacía», «Estados de una reserva: textos exactos» y «Tono de voz»).

Datos de ejemplo: hoy es el mar 1 dic. El estudiante tiene una reserva aprobada hoy de 14:00 a 17:00, una pendiente del jue 3 dic y dos anteriores, una devuelta y una rechazada.

## HU-3.5 · Ver mis reservas

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-35--ver-mis-reservas).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Lista | [lista-movil.svg](lista-movil.svg) | CA-3.5.1, CA-3.5.3, CA-3.6.4 |
| Sin reservas | [vacia-movil.svg](vacia-movil.svg) | CA-3.5.4 |
| Cargando | [cargando-movil.svg](cargando-movil.svg) | DD-05 |
| Solicitud enviada (cambio de la Spec 09) | [enviada-movil.svg](enviada-movil.svg) | Spec 12 |

CA-3.5.2 (solo sus reservas) no tiene pantalla: lo filtra la API.

### Decisiones

- **Barra superior:** «Mis reservas» va activo, en negrita y subrayado, como los enlaces del panel (DD-10). En las demás pantallas del estudiante es un enlace normal.
- **Orden:**
  - arriba, las que no han terminado, de la más próxima a la más lejana;
  - debajo del título «Reservas anteriores», las que ya terminaron, de la más reciente a la más antigua.

  El título solo aparece si hay reservas anteriores.
- **Tarjeta, de arriba abajo:**
  - el rango en negrita (`jue 3 dic · 09:00 – vie 4 dic · 17:00`);
  - la etiqueta de estado con el texto de DESIGN.md («Pendiente de aprobación», «Aprobada», «Devuelta», «Rechazada», «Cancelada»…);
  - una línea por ítem con su etiqueta;
  - la nota como «Nota: …», solo si la hay;
  - si se puede cancelar, el aviso del límite y el botón secundario «Cancelar reserva».
- **Sin cuenta regresiva ni motivo de rechazo** (CA-3.5.3, RN-21): una rechazada muestra solo su etiqueta.
- **Sin reservas:** «Todavía no tienes reservas.» y el botón secundario «Hacer una reserva», que lleva a «Tus fechas».
- **Cargando:** solo el texto «Buscando tus reservas…», sin spinner.
- **Solicitud enviada:** solo cambia el pie. Debajo del botón secundario «Hacer otra reserva» va el enlace «Ver mis reservas», centrado. El resto es el wireframe de la [Spec 09](../../09-carrito-y-envio/wireframes/enviada-movil.svg).

## HU-3.6 · Cancelar mi reserva

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-36--cancelar-mi-reserva). La reserva cancelable aparece en [lista-movil.svg](lista-movil.svg) y no tiene wireframe propio.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Ya no cancelable | [no-cancelable-movil.svg](no-cancelable-movil.svg) | CA-3.6.3, CA-3.6.2 |
| Confirmar | [confirmar-movil.svg](confirmar-movil.svg) | CA-3.6.1 |
| Cancelando | [cancelando-movil.svg](cancelando-movil.svg) | CA-3.6.1 |
| Cancelada | [cancelada-movil.svg](cancelada-movil.svg) | CA-3.6.1, CA-3.6.5 |
| Error al cancelar (409) | [error-cancelar-movil.svg](error-cancelar-movil.svg) | CA-3.6.2, CA-3.6.3, CA-3.6.5 |

### Decisiones

- **Aviso del límite (CA-3.6.4):** va en gris, encima del botón.
  - Si el límite cae hoy: «Puedes cancelar hasta las 13:00, una hora antes de que empiece tu reserva.».
  - Si cae otro día, con el día: «Puedes cancelar hasta el jue 3 dic a las 08:00, una hora antes de que empiece tu reserva.».
- **Ya no cancelable (S10):** una `pendiente` o `aprobada` que pasó su límite no muestra el aviso. En su lugar va el botón deshabilitado «Cancelar · ya no disponible». Las reservas en otros estados no tienen botón.
- **Confirmar en la misma tarjeta:** «Cancelar reserva» se reemplaza por un recuadro gris con «¿Cancelar esta reserva?», el botón primario «Sí, cancelar» y el enlace «No», que vuelve al botón sin cambios. Es el único botón primario de la pantalla.
- **Cancelando (DD-05):** «Cancelando…» queda deshabilitado, igual que «No» y los demás «Cancelar reserva» de la lista.
- **Cancelada:**
  - arriba, el mensaje de éxito «Cancelaste tu reserva del jueves 3 de diciembre.»;
  - la reserva queda en su lugar con la etiqueta «Cancelada» y sin botón.
- **Error (409):** arriba, el mensaje de error con el texto de la API, y la lista se recarga.
  - Si pasó el límite: «Ya no puedes cancelar esta reserva desde el sistema. Habla con la bodega.».
  - Si su estado ya no se cancela: «Esta reserva ya no se puede cancelar.».
- **Otros errores:** un 404 o un fallo de conexión se muestran con el mismo mensaje de error, y la lista se recarga.
- **Sin correo:** cancelar no envía correo (la Spec 12 lo deja para después).
