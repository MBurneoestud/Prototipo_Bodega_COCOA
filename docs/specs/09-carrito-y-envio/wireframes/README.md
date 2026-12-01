# Wireframes · Spec 09 · Armar el carrito y enviar la solicitud

Son para la Spec 09 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Parten de los wireframes del catálogo de la [Spec 08](../../08-catalogo-disponible/wireframes/README.md). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Tarjeta de equipo», «Tarjeta de ítem por cantidad», «Campo», «Botón deshabilitado», «Datos y textos» y «Pantallas del producto · Estudiante»).

## HU-3.3 · Armar el carrito

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-33--armar-el-carrito). No se dibujan CA-3.3.6 (vencimiento a la hora) ni CA-3.3.7 (aviso al cambiar las fechas), porque salen con el recorte del 2 dic (PRD §7).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Unidad elegida | [tarjeta-unidad-movil.svg](tarjeta-unidad-movil.svg) | CA-3.3.2 |
| Ítem por cantidad | [tarjeta-cantidad-movil.svg](tarjeta-cantidad-movil.svg) | CA-3.3.2 |
| Carrito con ítems | [carrito-barra-movil.svg](carrito-barra-movil.svg) | CA-3.3.1, CA-3.3.3, CA-3.3.5 |
| Revisar y enviar | [revisar-movil.svg](revisar-movil.svg) | CA-3.3.3, CA-3.3.4 |
| Ítem quitado | [revisar-quitado-movil.svg](revisar-quitado-movil.svg) | CA-3.3.8 |

### Decisiones

- **Botón de la tarjeta:** va debajo del selector, a todo el ancho, y es **secundario**. Así el único botón primario de la pantalla es «Revisar y enviar», en la barra inferior (DESIGN.md: «Uno por pantalla»).
- **Textos del botón:**
  - con una unidad elegida, «Agregar #2 a la reserva»;
  - en un ítem por cantidad, «Agregar 3 a la reserva»;
  - en kits y espacios, «Agregar a la reserva»;
  - sin unidad elegida, deshabilitado y con «Elige una unidad», porque el botón deshabilitado dice por qué (DESIGN.md);
  - con la unidad, el kit o el espacio ya en el carrito, deshabilitado y con «Ya está en tu reserva» (RN-13);
  - con el kit o el espacio «en uso» o en «mant.», deshabilitado y con el mismo motivo de la píldora.
- **Ítem por cantidad repetido:** si el producto ya está en el carrito, agregar suma a esa línea, hasta lo libre en tus fechas. Así el carrito no tiene dos líneas del mismo producto (RN-13).
- **Barra inferior:** está fija abajo y solo aparece con ítems en el carrito. A la izquierda va el resumen («3 ítems · mismas fechas», o «1 ítem») y a la derecha el botón primario «Revisar y enviar», que lleva a `/revisar`.
- **El carrito se guarda en el teléfono** (`localStorage`, junto con el rango). Sigue igual al cambiar de pestaña o recargar (CA-3.3.5) y no vence (recorte del 2 dic).
- **«Revisar y enviar» (`/revisar`), de arriba abajo:**
  - el título;
  - el bloque «Tus fechas» con «Cambiar»;
  - «Tu reserva · 7 ítems», con el total contado por piezas;
  - una línea por ítem con su etiqueta de DESIGN.md («Oculus quest #2», «3 × Avenger Steel Baby Stand») y el enlace «Quitar» a la derecha;
  - el campo «Nota para la bodega (opcional)», con la ayuda «Hasta 500 caracteres.»;
  - el botón primario «Enviar solicitud».
- **Quitar** no pide confirmación: la lista y el total se actualizan al momento. Si se quita el último ítem, se vuelve al catálogo.

## HU-3.4 · Enviar la solicitud

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-34--enviar-la-solicitud). La pantalla base es [revisar-movil.svg](revisar-movil.svg), de la parte de HU-3.3.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Enviando | [revisar-enviando-movil.svg](revisar-enviando-movil.svg) | CA-3.4.4, CA-3.4.2 |
| Error de disponibilidad | [revisar-error-movil.svg](revisar-error-movil.svg) | CA-3.4.3 |
| Solicitud enviada | [enviada-movil.svg](enviada-movil.svg) | CA-3.4.1, CA-3.4.5 |

CA-3.4.6 (carrito vacío o cuenta bloqueada) no tiene pantalla propia: lo rechaza la API. En la app, con el carrito vacío no aparece la barra inferior ni se puede llegar a enviar. Una cuenta bloqueada o dada de baja pierde la sesión al enviar y vuelve a «Entrar» con el mensaje de la API, como en la Spec 06.

### Decisiones

- **Enviando (DD-05):** el botón dice «Enviando solicitud…» y está deshabilitado. Mientras tanto, la nota y los enlaces «Quitar» tampoco se pueden usar. Cada visita a «Revisar y enviar» genera una clave de envío, que se reutiliza si se reintenta: si la misma solicitud llega dos veces, la API devuelve la misma reserva.
- **Error de disponibilidad (409):**
  - Arriba va el mensaje de error de DESIGN.md con el texto de la API, que nombra el primer ítem que falla.
  - Cada ítem que falla se marca en su propia línea con icono, nombre en negrita y el motivo corto: «Ya no está libre», «Está en mantenimiento» o «Solo quedan 13 libres».
  - Nada se quita solo: el estudiante decide con «Quitar» o «Cambiar».
  - El botón vuelve a «Enviar solicitud».
- **Otros errores:**
  - Un 400 (por ejemplo, fechas que ya no sirven) se muestra arriba con el mismo mensaje de error.
  - Sin conexión, el mensaje general de conexión, y el carrito no se toca.
- **Solicitud enviada:** es una pantalla propia (título «Solicitud enviada»), de arriba abajo:
  - el mensaje de pendiente de DESIGN.md con su icono;
  - la etiqueta «Pendiente de aprobación»;
  - las fechas, «Tu reserva · 3 ítems» con una línea por ítem y la nota, si la hay;
  - el botón secundario «Hacer otra reserva», que vuelve a «Tus fechas».

  El carrito se vacía, así que no hay barra inferior. En ningún lugar dice «confirmada» (CA-3.4.5).
