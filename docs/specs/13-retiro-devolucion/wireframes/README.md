# Wireframes · Spec 13 · Marcar el retiro, la devolución y el no retiro

Son para la Spec 13 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Amplían la bandeja de la [Spec 10](../../10-bandeja-admin/wireframes/README.md): misma barra, título «Solicitudes» y tarjetas, con los cuatro contadores y dos secciones nuevas. Es una pantalla del panel del admin: hay wireframes de celular (390 px) y, para la bandeja y la reserva retirada, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Etiqueta de estado», «Botón deshabilitado», «Mensaje de éxito», «Mensaje de error», «Lista vacía», «Estados de una reserva: textos exactos» y «Tono de voz»).

Datos de ejemplo: son las 10:00 del mar 1 dic. Hay una pendiente (Bruno), dos aprobadas por retirar (Carla, que empieza hoy a las 14:00, y Diego, del jue 3 dic) y dos retiradas (Ana, que debía devolver el lun 30 nov a las 13:00, y Elena, que devuelve hoy a las 17:00).

## HU-4.4 · Marcar el retiro, la devolución y el no retiro

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-44--marcar-el-retiro-la-devolución-y-el-no-retiro). También cubre el resto de CA-4.1.1 de [HU-4.1](../../../backlog/E4-gestion-de-reservas.md#hu-41--ver-las-solicitudes-pendientes): los contadores Hoy, Retiradas y Atrasadas.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Bandeja con secciones | [bandeja-movil.svg](bandeja-movil.svg) · [bandeja-escritorio.svg](bandeja-escritorio.svg) | CA-4.1.1, CA-4.4.1, CA-4.4.2, CA-4.4.3, CA-4.4.5 |
| Marcando | [marcando-movil.svg](marcando-movil.svg) | CA-4.4.1 (DD-05) |
| Retirada | [retirada-movil.svg](retirada-movil.svg) · [retirada-escritorio.svg](retirada-escritorio.svg) | CA-4.4.1 |
| Devuelta | [devuelta-movil.svg](devuelta-movil.svg) | CA-4.4.2, CA-4.4.5 |
| No retirada | [no-retirada-movil.svg](no-retirada-movil.svg) | CA-4.4.3 |
| Error al marcar (409) | [error-marcar-movil.svg](error-marcar-movil.svg) | CA-4.4.4 |
| Secciones vacías | [secciones-vacias-movil.svg](secciones-vacias-movil.svg) | CA-4.1.1 |

CA-4.4.1 y CA-4.4.2 también piden que las unidades pasen a «en uso» y luego dejen de estarlo. Eso se ve en el catálogo del estudiante, no en el panel, y se comprueba en la base de datos (CA-13.5 de la spec). Los wireframes de retirada y devuelta lo dicen en su anotación.

### Decisiones

- **Contadores:** las cuatro píldoras van debajo del título, en este orden: «Pendientes · 1», «Hoy · 1», «Retiradas · 2» y «Atrasadas · 1». En el celular pasan a dos filas.
  - «Hoy» cuenta las aprobadas cuyo inicio cae hoy en Ecuador.
  - «Atrasadas» cuenta las retiradas cuyo fin ya pasó.
  - Las píldoras son solo informativas, no filtran.
- **Orden de la pantalla:** primero las pendientes, como en la Spec 10, sin título propio. Debajo, la sección «Por retirar» y después «Retiradas», cada una con su título.
- **Por retirar:** las aprobadas, la que empieza antes primero.
  - La tarjeta tiene la misma estructura que la de una pendiente, con la etiqueta «Aprobada».
  - Las acciones son el botón primario «Marcar retirada» y, a su derecha, el enlace «No retirada».
- **Retiradas:** la que vence antes primero, así las atrasadas quedan arriba.
  - La tarjeta lleva la etiqueta «Retirada» y el botón primario «Marcar devuelta».
  - Una retirada no se marca «no retirada» (RN-16), así que no tiene enlace.
- **Atrasada:** junto a «Retirada», una segunda etiqueta «Atrasada» con icono y el par de error, nunca solo color. La tarjeta se resalta con fondo y borde de 2 px, como la pendiente vencida de la Spec 10.
- **Escritorio:** una tabla por sección, con las columnas de la Spec 10 (Estudiante, Ítems, Fechas, Estado y Acciones). Cada fila tiene su botón primario, como en la Spec 10.
- **Marcando (DD-05):** el botón dice «Marcando…» y está deshabilitado. Mientras tanto, también se deshabilitan los demás botones y enlaces de la pantalla. Lo mismo con «Marcar devuelta» y con «No retirada».
- **No retirada sin confirmación**, como «Rechazar»: es el enlace secundario y está separado del botón. El sistema nunca la marca solo (RN-23).
- **Éxito:** arriba, el mensaje de éxito con icono de visto. La reserva cambia de sección o sale de la lista, y los contadores se actualizan. Los textos:
  - «Marcaste como retirada la reserva de Carla.»
  - «Marcaste como devuelta la reserva de Ana.»
  - «Marcaste como no retirada la reserva de Carla.»
- **Error (409):** arriba, el mensaje de error con el texto de la API, por ejemplo «Esta reserva no se puede marcar como retirada.» (o «devuelta», «no retirada»), y la bandeja se recarga para mostrar el estado real. Un 404 o un fallo de conexión se muestran igual.
- **Secciones vacías:** los títulos «Por retirar» y «Retiradas» se ven siempre, para que el admin sepa que la sección existe. Si una está vacía, lleva una línea gris: «No hay reservas por retirar.» o «No hay reservas retiradas.». Las pendientes vacías siguen como en la Spec 10: «No hay solicitudes pendientes.» y «Actualizar».
- No hay «Editar unidades»: HU-4.2 sale con el recorte del 2 dic.
