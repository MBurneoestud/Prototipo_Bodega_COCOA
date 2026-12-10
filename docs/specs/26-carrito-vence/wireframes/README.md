# Wireframes · Spec 26 · Vencimiento del carrito y cambio de fechas

Son para la Spec 26 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Cierran HU-3.3 con lo que quedó fuera del recorte del 2 dic: el vencimiento a la hora (CA-3.3.6, S5) y el aviso al cambiar las fechas (CA-3.3.7). Cambian «Tus fechas», el catálogo y «Revisar y enviar» del estudiante (Specs 08 y 09). Todas las pantallas son del estudiante, así que solo hay wireframes de celular (390 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Mensaje de error», «Botón deshabilitado», «Pantallas del producto · Estudiante», «Datos y textos») y los wireframes de las Specs [08](../../08-catalogo-disponible/wireframes/README.md) y [09](../../09-carrito-y-envio/wireframes/README.md).

**Datos de ejemplo:** el carrito tiene la Sony PXW-Z90V #2, el KIT GODOX foto estudio #1 y el Estudio Podcast, del catálogo demo. Los criterios usan «Oculus quest #2», pero en el demo solo hay una unidad de ese producto. Las fechas cambian de `jue 3 dic · 09:00 – 13:00` a `vie 4 dic · 09:00 – 13:00`, y el vie 4 dic la #2 está ocupada y al kit le falta una pieza (S1, Spec 25).

## HU-3.3 · Armar el carrito

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-33--armar-el-carrito). CA-3.3.1 a CA-3.3.5 y CA-3.3.8 ya los cubre la Spec 09.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Carrito vencido | [vencido-movil.svg](vencido-movil.svg) | CA-3.3.6 |
| Tus fechas con ítems en el carrito | [fechas-con-reserva-movil.svg](fechas-con-reserva-movil.svg) | CA-3.3.7 |
| Catálogo después de cambiar las fechas | [catalogo-no-libres-movil.svg](catalogo-no-libres-movil.svg) | CA-3.3.7 |
| Revisar con ítems que no están libres | [revisar-no-libres-movil.svg](revisar-no-libres-movil.svg) | CA-3.3.7 |

### Decisiones

- **Vencimiento (S5):**
  - Cuentan como actividad agregar, quitar o cambiar un ítem, cambiar las fechas y abrir «Tus fechas», el catálogo o «Revisar y enviar». Ver una tarjeta sin tocarla no cuenta.
  - La hora de la última actividad se guarda en el teléfono junto al carrito (`localStorage`). El vencimiento se revisa al abrir la app, al volver a ella y al abrir cada una de esas pantallas.
  - Al vencer se vacía **solo el carrito**: las fechas se mantienen, para no empezar de cero. Si el retiro ya pasó, «Tus fechas» lo rechaza como hoy (Spec 08).
  - Arriba del catálogo va el aviso gris «Tu reserva se vació porque pasó 1 h sin actividad. Vuelve a agregar lo que necesitas.», hasta la siguiente acción. Sin ítems no hay barra inferior.
  - Si vence en «Revisar y enviar», se vuelve al catálogo con el mismo aviso.
  - El servidor no participa: al enviar, ya revalida todo (CA-3.4.3).
- **Tus fechas con ítems:** debajo del subtítulo va la línea gris «Tienes 3 ítems en tu reserva. Si cambias las fechas, te diremos cuáles ya no están libres.», que solo sale con ítems en el carrito.
- **Después de cambiar las fechas:**
  - el cliente compara cada ítem del carrito con el catálogo del nuevo rango. No está libre si sale «en uso», «mant.» o «faltan piezas», si ya no aparece, o si pide más cantidad que la libre;
  - **nada se borra solo**;
  - arriba del catálogo va un mensaje de error: «2 ítems de tu reserva ya no están libres en las nuevas fechas. Revísalos antes de enviar.» (con 1: «1 ítem de tu reserva ya no está libre…»), con el enlace «Revisar mi reserva», que lleva a `/revisar`;
  - la barra inferior dice «3 ítems · 2 no libres».
- **Revisar y enviar:**
  - arriba, el mensaje de error «2 ítems ya no están libres en tus fechas. Quítalos o cambia las fechas.»;
  - cada ítem que falla lleva el icono, el nombre en negrita y el motivo: «Ya no está libre en tus fechas», «Está en mantenimiento», «Falta una pieza en tus fechas» o «Solo quedan 2 libres en tus fechas». Revisar no tiene selector de cantidad: un ítem por cantidad que pide de más se quita y se vuelve a agregar;
  - «Enviar solicitud» queda deshabilitado, con «Quita los 2 ítems que no están libres o cambia las fechas.» debajo, hasta que no quede ninguno marcado.
- **Al volver a fechas en las que todo está libre**, las marcas y los mensajes desaparecen.
- **Fuera de estos wireframes:**
  - el error de conexión al pedir el catálogo del nuevo rango, que sigue como hoy;
  - la versión en inglés, que usa la misma estructura.
- **Textos nuevos que no están en DESIGN.md:** los avisos de vencimiento y de cambio de fechas, «2 no libres» en la barra, los motivos de cada ítem y la ayuda del botón deshabilitado. Se agregan a DESIGN.md con la spec.
