# DESIGN.md — Bodega COCOA

Sistema de diseño y guía de estilo de la plataforma de reservas de la bodega de equipos del COCOA (USFQ). Léelo antes de crear o modificar cualquier pantalla, componente, correo o PDF (DD-01).

**Fuentes:** [brand board v1.3](docs/diseno/brand-board-cocoa.pdf) (30 nov 2026; fuente editable en [brand-board-cocoa.html](docs/diseno/brand-board-cocoa.html)) y [PRD](docs/prd/PRD.md). Este archivo no contiene decisiones propias: todo sale del brand board o del PRD. Lo poco que no está en el brand board se registra en la [sección 10 del PRD](docs/prd/PRD.md#10-decisiones-de-diseño) con un código `DD-xx`, que se cita aquí. Si las fuentes se contradicen entre sí, manda el PRD (sección 10). Si este archivo contradice a alguna de las fuentes, mandan las fuentes y este archivo se corrige en el mismo commit; una decisión nueva se agrega primero al brand board o al PRD.

## Concepto

Todo el equipo que tu proyecto necesita, en una sola reserva clara de principio a fin. Se siente como un estudio de producción: ordenado y técnico.

**Palabras clave:** claro · confiable · ágil.

**Usuarios y contexto:**

- **Estudiantes** de COCOA que arman su reserva desde el celular, entre clases o en pleno rodaje.
- **Dos administradores** de la bodega, con los mismos permisos (RN-05), que aprueban, entregan y reciben equipos, casi siempre desde el celular y a veces desde la computadora.
- **Seguridad** solo ve, por correo, la reserva aprobada en PDF y Excel (RN-36), el PDF actualizado si el admin la modifica y un aviso si se cancela (S39).
- **Estudiantes de intercambio**, que pueden ver toda la página en inglés (RN-42).

## Principios

1. **El estado de cada reserva siempre visible y siempre con texto.**
2. **Nada se llama «confirmado» hasta que el admin lo aprueba.**
3. **Las fechas van primero** y en el catálogo solo se puede elegir lo libre en ese rango. Lo ocupado o en mantenimiento se ve, pero no se elige (RN-45, S17).
4. **Un solo botón primario por pantalla**, y es el único rojo de acción.
5. **Primero el celular**, también el panel del admin.
6. **Cada error dice qué pasó y qué hacer.**

## Logo

El logo oficial COCOA · USFQ se usa tal cual, sin deformarlo, recolorearlo ni rehacerlo.

| Versión | Uso |
|---|---|
| **Principal** | Gris `#7A7A7A` sobre blanco. Área de respeto: la altura de la «C» alrededor |
| **Negativo** | Blanco sobre negro, para barras y encabezados oscuros |
| **Reducido** | Solo la palabra COCOA y USFQ, sin la línea «Colegio de…». Para tamaños pequeños, como la barra del celular. Mínimo 18 px de alto |

Nunca sobre rojo.

## Color

Negro, rojo y blanco, con **un solo rojo**: el `#ED1C24` del manual de marca USFQ, el mismo del dragón del logo. El negro estructura y señala lo elegido; el rojo es la acción principal y las alertas. Usa solo estas variables; no escribas colores directamente en los componentes.

### Marca

| Variable | Valor | Nombre | Contraste | Uso |
|---|---|---|---|---|
| `--color-primario` | `#ED1C24` | Rojo USFQ | 4.79:1 con texto negro | Botón primario (con texto negro), filetes de marca, bordes e iconos de error. **Nunca como color de texto** |
| `--color-acento` | `#000000` | Negro | 21:1 | Barras, selección, enlaces subrayados y anillo de foco |
| `--color-texto` | `#1A1A1A` | Negro texto | 17.4:1 | Todo el texto, también el de los errores |
| `--color-texto-secundario` | `#5C5C5C` | Gris texto | 6.69:1 | Ayudas, fechas y etiquetas menores |
| `--color-fondo` | `#FFFFFF` | Blanco | — | Fondo de página |
| `--color-superficie` | `#EEEEED` | Gris claro | 5.76:1 | Superficies, tarjetas y zonas separadas |
| `--color-logo` | `#7A7A7A` | Gris del logo | — | **Solo en el logo.** Nunca en texto ni en la interfaz |

**Contraste:** todo texto cumple 4.5:1 o más. El blanco sobre `#ED1C24` solo da 4.38:1, así que sobre el rojo el texto va en negro (4.79:1). Nunca texto blanco sobre rojo ni texto rojo.

### Estados de la reserva

El verde, el azul y el ámbar **no son colores de marca**: son funcionales, solo para estados. Los estados que comparten color se distinguen por el texto, que siempre está.

| Estado | Texto | Fondo | Contraste |
|---|---|---|---|
| Pendiente de aprobación | `--estado-pendiente` `#8A5300` | `#FBF1DF` | 5.65:1 |
| Aprobada | `--estado-aprobada` `#2F6B3F` | `#E4F1E6` | 5.47:1 |
| Retirada | `--estado-retirada` `#2E5E8C` | `#E3ECF5` | 5.68:1 |
| Devuelta · Cancelada | `--estado-cerrada` `#4A4A4A` | `#EDEDEB` | 7.56:1 |
| Rechazada · No retirada | `--color-texto` `#1A1A1A`, borde `--color-error-borde` `#ED1C24` | `--color-error-fondo` `#FBECEA` | 15.2:1 |

Las variables de los fondos de estado (`--estado-*-fondo`) siguen DD-03.

### Estados de la unidad

| Estado | Par de color | Quién lo ve |
|---|---|---|
| Disponible | el de *aprobada* | Todos |
| En uso | el de *retirada* | Todos |
| Mantenimiento | el de *pendiente* | Todos |
| Dañado · Extraviado | el de error | Solo el admin |

### Errores

Los errores no usan otro rojo: texto negro `--color-texto`, fondo rosado `#FBECEA` y el rojo `#ED1C24` en el borde y el icono.

## Tipografía

Las del manual de marca USFQ para web:

- **Títulos:** NEXA Bold, siempre en MAYÚSCULAS (`--fuente-titulos`, DD-03).
- **Texto:** Roboto 400 y 700, cargada de Google Fonts (`--fuente-texto`, DD-03).

| Uso | Tamaño | Fuente | Variable |
|---|---|---|---|
| Título de página | 64 px (40 px en celular) | NEXA Bold | `--texto-pagina` (`--texto-pagina-celular`, DD-03) |
| Título de sección | 32 px | NEXA Bold | `--texto-seccion` |
| Título de tarjeta y de pantalla | 22 px | NEXA Bold | `--texto-tarjeta` |
| Botones | 19 px | Roboto 700 | `--texto-boton` |
| Texto general y campos | 16 px | Roboto 400 | `--texto-base` |
| Fechas y ayudas (mínimo) | 14 px | Roboto 400 | `--texto-minimo` |

Interlineado **1.1 en títulos** y **1.5 en texto** (`--interlineado-*`, DD-03). Ningún texto por debajo de 14 px. El título de página pasa de 64 a 40 px en celular con un media query.

> **Pendiente: NEXA.** Es una fuente con licencia y por ahora no hay acceso a ella. Mientras tanto, los títulos usan una fuente de reemplazo: Arial Black y, si no está, la sans-serif del sistema. Cuando llegue, sus archivos (`Nexa-Bold` y `Nexa-Light`) se copian en `fonts/`, junto al HTML, y los títulos la toman sin cambiar nada más, gracias al `@font-face` del archivo de tokens (DD-04).

## Espacio y forma

Escala de 4 px: 4 · 8 · 12 · 16 · 24 · 32 · 48.

| Variable | Valor | Uso típico |
|---|---|---|
| `--espacio-1` | 4 px | Entre icono y texto |
| `--espacio-2` | 8 px | Entre etiqueta y campo |
| `--espacio-3` | 12 px | Relleno de botones |
| `--espacio-4` | 16 px | Entre campos; margen lateral en celular |
| `--espacio-5` | 24 px | Relleno de tarjetas |
| `--espacio-6` | 32 px | Entre secciones |
| `--espacio-7` | 48 px | Margen de página en escritorio |

### Radios

Esquinas casi rectas.

| Variable | Valor | Uso |
|---|---|---|
| `--radio-control` | 4 px | Botones, campos, franjas del selector de hora, unidades |
| `--radio-tarjeta` | 8 px | Tarjetas y mensajes |
| `--radio-pildora` | 999 px | Etiquetas de estado y contadores del panel |

### Bordes y profundidad

**Sin sombras:** la profundidad la dan los bordes de 1 px y el gris claro `--color-superficie`.

## Tokens en CSS

Estas variables van en `styles/tokens.css`, que se importa una sola vez en la entrada de la app (DD-02):

```css
@font-face {
  font-family: "Nexa";
  src: url("../fonts/Nexa-Bold.woff2") format("woff2");
  font-weight: 700;
  font-display: swap;
}

:root {
  /* Marca */
  --color-primario: #ed1c24;
  --color-acento: #000000;
  --color-texto: #1a1a1a;
  --color-texto-secundario: #5c5c5c;
  --color-fondo: #ffffff;
  --color-superficie: #eeeeed;
  --color-logo: #7a7a7a;

  /* Error */
  --color-error-borde: #ed1c24;
  --color-error-fondo: #fbecea;

  /* Estados (funcionales, no de marca) */
  --estado-pendiente: #8a5300;
  --estado-pendiente-fondo: #fbf1df;
  --estado-aprobada: #2f6b3f;
  --estado-aprobada-fondo: #e4f1e6;
  --estado-retirada: #2e5e8c;
  --estado-retirada-fondo: #e3ecf5;
  --estado-cerrada: #4a4a4a;        /* devuelta, cancelada */
  --estado-cerrada-fondo: #ededeb;

  /* Tipografía */
  --fuente-titulos: "Nexa", "Arial Black", system-ui, sans-serif;
  --fuente-texto: "Roboto", system-ui, sans-serif;

  --texto-pagina: 64px;
  --texto-pagina-celular: 40px;     /* se aplica con un media query */
  --texto-seccion: 32px;
  --texto-tarjeta: 22px;
  --texto-boton: 19px;
  --texto-base: 16px;
  --texto-minimo: 14px;
  --interlineado-titulos: 1.1;
  --interlineado-texto: 1.5;

  /* Espacio */
  --espacio-1: 4px;
  --espacio-2: 8px;
  --espacio-3: 12px;
  --espacio-4: 16px;
  --espacio-5: 24px;
  --espacio-6: 32px;
  --espacio-7: 48px;

  /* Forma */
  --radio-control: 4px;
  --radio-tarjeta: 8px;
  --radio-pildora: 999px;

  --foco: 3px solid var(--color-acento);
}
```

## Componentes

| Componente | Cómo se ve | Reglas |
|---|---|---|
| **Botón primario** | Fondo `--color-primario`, texto negro Roboto 700 19 px | 44 px de alto. Uno por pantalla. Ej.: «Enviar solicitud» |
| **Botón secundario** | Borde de 1 px negro, fondo blanco, texto negro | 44 px de alto. Acciones de apoyo o cancelar. Ej.: «Cancelar reserva» |
| **Enlace** | Texto negro subrayado | Ej.: «Ver políticas de la bodega», «Rechazar» |
| **Botón deshabilitado** | Gris, sin rojo | Dice por qué: «Cancelar · ya no disponible» |
| **Foco** | Contorno de 3 px en negro (`--foco`) | En todos los controles |
| **Campo** | Etiqueta visible arriba, borde de 1 px, ayuda debajo | Ayuda: «Solo correos que terminan en @estud.usfq.edu.ec.» Con error: borde rojo, icono y mensaje en texto negro debajo («Usa tu correo que termina en @estud.usfq.edu.ec.»). Lo opcional se marca en la etiqueta: «Nota para la bodega (opcional)» |
| **Etiqueta de estado** | Píldora con el par de color del estado | Siempre con texto. Nunca solo un punto de color |
| **Tarjeta de equipo** | Foto con fondo neutro, nombre en NEXA mayúsculas, descripción, selector de unidades, botón | Las unidades se eligen **como tallas** (#1, #2…) y la elegida va en negro. Las no disponibles se ven, pero no se eligen y dicen por qué («en uso», «mant.»). El botón nombra la unidad: «Agregar #2 a la reserva». Un espacio con estaciones (DD-20) lleva el mismo selector con la etiqueta «Qué reservas»: «Completo» (dos columnas) y «Est. 1», «Est. 2»…; el botón dice «Elige qué reservas» (deshabilitado), «Agregar el espacio completo a la reserva» o «Agregar estación 2 a la reserva». Una estación ocupada deja «Completo» en «en uso»; el espacio completo ocupado deja todas sus estaciones en «en uso», y con todo ocupado la tarjeta lleva la píldora «en uso» y el botón deshabilitado «En uso en tus fechas» (DD-22). La tarjeta de kit lista «Incluye» («1 × Sony PXW-Z90V»); si a un kit le falta una pieza en tus fechas, lleva la píldora gris «faltan piezas», debajo de la línea que no alcanza «! ninguno libre en tus fechas» (o «! solo 1 libre en tus fechas») en gris, y el botón deshabilitado «Falta una pieza en tus fechas» (en inglés: «missing pieces», «none free on your dates», «A piece is missing on your dates»; DD-22). Sin foto: recuadro en `--color-superficie` con «Sin foto» en gris de texto secundario, sin iconos (DD-07) |
| **Tarjeta de ítem por cantidad** | Como la tarjeta de equipo, con un selector numérico en lugar del de unidades | Botones «−» y «+» de 44 px con el número entre ellos, de 1 hasta lo libre en tus fechas. El botón nombra lo que agrega: «Agregar 3 a la reserva» (DD-09) |
| **Selector de hora** | Cuadrícula de franjas | Franjas de 30 min, formato 24 h, las del horario general (de 08:30 a 17:00 por defecto, S37) y las de los horarios especiales de ese día (DD-21). Inicio y fin en negro con su rótulo. Los días que no abren y los feriados se ven como «cerrado», pero no se eligen. Un día que solo abre por el horario especial de un espacio dice «solo esp.» y, al elegirlo, la línea gris «El sáb 5 dic solo hay espacios disponibles, de 09:00 a 13:00.» |
| **Mensaje de carga** | Solo texto, en gris de texto secundario (DD-05) | Sin spinners. Dice qué se está cargando (DD-05): «Buscando equipos libres en tus fechas…». El botón que envía se deshabilita y cambia su texto, «Enviando solicitud…», para evitar envíos dobles (DD-05) |
| **Mensaje de pendiente** | Par de *pendiente*, icono | Texto del alcance 9 del PRD, que sigue lo que pidió el cliente: «Tu solicitud está siendo procesada. Espera el correo de aprobación.» La etiqueta de estado dice «Pendiente de aprobación» |
| **Mensaje de éxito** | Par de *aprobada*, icono de visto | Nombra lo que se logró y el siguiente paso, con fecha y hora (DD-06): «Tu reserva de la FS5 #2 y 2 ítems más está aprobada. Retírala el jueves 3 de diciembre desde las 09:00.» |
| **Mensaje de error** | Fondo `--color-error-fondo`, borde e icono rojos, texto negro | Dice qué pasó y qué hacer: «La FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.» |
| **Lista vacía** | Texto y una acción secundaria | Siempre ofrece el siguiente paso: «No hay equipos libres de esta categoría en tus fechas.» + «Cambiar fechas» |
| **Confirmación** | Recuadro en `--color-superficie` con la pregunta en negrita, la consecuencia en texto normal, el botón primario «Sí, …» y el enlace «No»; contorno de foco a su alrededor (DD-36) | Antes de una acción que no se deshace (RN-50), en su lugar y nunca en una ventana encima: reemplaza todas las acciones de la tarjeta o fila (en la tabla, la celda «Acciones»). Una abierta a la vez. Nombra lo que cambia: «¿Rechazar la solicitud de Ana?» («Sí, rechazar»), «¿Quitar el bloqueo de Ana?» + «Va a poder entrar de inmediato.». Al abrirse, el foco pasa a la pregunta; con «No», vuelve al botón que la abrió. Mientras envía, el primario dice «Rechazando…» y nada se puede tocar (DD-05). En un formulario del panel con cambios sin guardar, «Cancelar», «←», la barra o «atrás» abren «¿Salir sin guardar?» + «Se pierden los cambios.», con «Sí, salir sin guardar» y el enlace «Seguir editando», en el lugar de la fila de botones |

## Pantallas del producto

### Estudiante (celular)

- **Fechas primero:** arriba, un bloque «Tus fechas» con el rango (`jue 3 dic · 09:00 – vie 4 dic · 17:00`) y el enlace «Cambiar».
- **Categorías** en pestañas: Cámaras, Audio, Luces, Otros, Kits, Espacios. Cada categoría del catálogo cae en una de ellas (DD-08). La activa va en negro.
- **Fechas y categorías fijas:** al bajar por el catálogo, el bloque «Tus fechas» y la fila de pestañas quedan fijos arriba de la pantalla, sobre fondo blanco, para cambiar de categoría sin volver a subir. La barra superior se va con el scroll (DD-12).
- **Catálogo** con tarjetas de equipo y de kit, cada una con su estado. Un ítem con horario especial dice debajo del nombre «Horario: lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00» en gris; si tus fechas no caen en él, lleva la píldora gris «fuera de horario», la línea «Tus fechas no caen en ese horario.» y el botón deshabilitado «Fuera de su horario» (DD-21). En un día «solo esp.», solo la pestaña Espacios, con el aviso «El sáb 5 dic solo hay espacios disponibles. Para llevar equipos, elige un día de lunes a viernes.».
- **Buscar en el catálogo** (DD-28, S59): entre «Tus fechas» y las pestañas, fijo con ellas, el campo «Buscar en el catálogo» con el ejemplo «Nombre del equipo, kit o espacio». Con texto lleva borde de 2 px y un «×» de 44 px («Borrar la búsqueda»). Busca solo en el nombre, sin mayúsculas ni tildes, en todas las pestañas. Mientras busca, ninguna pestaña va en negro (todas en gris), arriba de la lista va «2 resultados para «tascam»» en negrita y cada tarjeta lleva su pestaña en gris arriba del nombre, en el orden de las pestañas. Sin resultados: «No hay equipos con «dron» en tus fechas.», «Revisa cómo lo escribiste o mira todo el catálogo.» en gris y el botón secundario «Ver todo el catálogo». Al borrar, vuelve a la pestaña de antes; tocar una pestaña también borra. La búsqueda no se guarda. En inglés: «Search the catalog», «Equipment, kit or space name», «Clear search», «2 results for "tascam"», «No equipment called "dron" in your dates.», «Check the spelling or see the whole catalog.» y «See the whole catalog». Desde 768 px, el campo ocupa todo el ancho y los resultados van en la grilla.
- **Barra inferior fija** con el resumen («3 ítems · mismas fechas») y el único botón primario: «Revisar y enviar».
- **Vencimiento del carrito** (DD-23, S5): tras 1 h sin actividad se vacía el carrito, no las fechas. Arriba de las pestañas del catálogo va el aviso gris «Tu reserva se vació porque pasó 1 h sin actividad. Vuelve a agregar lo que necesitas.» hasta la siguiente acción (agregar un ítem, cambiar de pestaña o de fechas), y no hay barra inferior. Si vence en «Tus fechas» o en «Revisar y enviar», se vuelve al catálogo con el mismo aviso.
- **Cambiar las fechas con ítems** (DD-23): nada se borra solo.
  - En «Tus fechas», debajo del subtítulo, el aviso gris «Tienes 3 ítems en tu reserva. Si cambias las fechas, te diremos cuáles ya no están libres.» (con 1: «Tienes 1 ítem en tu reserva. Si cambias las fechas, te diremos si ya no está libre.»).
  - En el catálogo, arriba de las pestañas, el mensaje de error «2 ítems de tu reserva ya no están libres en las nuevas fechas. Revísalos antes de enviar.» (con 1: «1 ítem de tu reserva ya no está libre en las nuevas fechas. Revísalo antes de enviar.») con el enlace «Revisar mi reserva», y la barra dice «3 ítems · 2 no libres» (el total cuenta piezas, DD-09; «no libres», líneas).
  - En «Revisar y enviar», debajo de «Tus fechas», el mensaje de error «2 ítems ya no están libres en tus fechas. Quítalos o cambia las fechas.» («1 ítem ya no está libre en tus fechas. Quítalo o cambia las fechas.»). Cada ítem marcado lleva el nombre en negrita y, debajo, el icono y su motivo: «Ya no está libre en tus fechas», «Está en mantenimiento», «Falta una pieza en tus fechas», «Ya no se puede reservar en tus fechas», «Solo quedan 2 libres en tus fechas» («Solo queda 1 libre…», «Ya no quedan libres en tus fechas»). «Enviar solicitud» queda deshabilitado con «Quita los 2 ítems que no están libres o cambia las fechas.» («Quita el ítem que no está libre o cambia las fechas.») debajo.
  - En inglés: «Your booking was emptied because there was no activity for 1 hour. Add what you need again.», «2 items in your booking are no longer free on the new dates. Check them before sending.», «Review my booking», «3 items · 2 not free», «No longer free on your dates», «Under maintenance», «A piece is missing on your dates», «Can no longer be booked on your dates», «Only 2 left on your dates» y «None left on your dates».
- **Políticas de la bodega** (`/politicas`, DD-30): en «Revisar y enviar», el enlace «Ver políticas de la bodega» va justo arriba de «Enviar solicitud»; no hay casilla de «acepto». La página lleva la barra del estudiante, «← Volver a tu reserva», el título «Políticas de la bodega», la línea gris «Lo que aceptas al enviar una solicitud.» y cinco apartados con título de 20 px, en este orden: «Horario de retiro y devolución», «Fines de semana y feriados», «Cancelar tu reserva», «Si no retiras» y «Retrasos en la devolución». Al final, el secundario «Volver a tu reserva». El horario general y hasta tres próximos feriados («vie 25 dic y vie 1 ene») salen de la configuración (DD-21); mientras carga, el primer apartado dice «Cargando el horario…». Volver deja la reserva como estaba, con la nota a medio escribir; si se entró directo, va al catálogo. Textos provisionales hasta que el cliente entregue los suyos. En inglés: «See the equipment room policies», «Equipment room policies», «What you agree to when you send a request.», «← Back to your booking», «Pick-up and return hours», «Weekends and holidays», «Cancelling your booking», «If you don't pick up», «Late returns» y «Back to your booking».
- Barra superior negra con el logo reducido en negativo, «Mis reservas», el enlace de idioma y «Salir», el último (DD-15). En el aviso de privacidad, el enlace de idioma y «Salir». Sin sesión (Entrar, Recuperar, Crear tu clave, Crear una clave nueva), solo el enlace de idioma, a la derecha del logo.
- **Enlace de idioma** (S68): nombra el otro idioma en ese idioma, «English» en la página en español y «Español» en la página en inglés, con su `lang`. Es la única excepción a «una pantalla, un idioma». Mismo estilo que los demás enlaces de la barra, zona táctil de 44 px; cambia al instante, sin mensaje.

### Estudiante (computadora, desde 768 px)

La misma estructura que en el celular, adaptada al ancho (DD-11). Ninguna pantalla queda pegada a la izquierda:

- **Formularios y listas de una columna** (Entrar, Recuperar, Crear clave, Aviso de privacidad, Tus fechas, Revisar y enviar, Políticas de la bodega, Solicitud enviada, Mis reservas): ancho máximo de 480 px, **centrados** en cuanto la pantalla es más ancha que la columna (desde unos 512 px), no solo desde 768 px.
- **Catálogo:** centrado en un ancho máximo de 1200 px. «Tus fechas» y las pestañas arriba, fijos al bajar como en el celular (DD-12); las tarjetas en una **grilla** de columnas de al menos 260 px (2 columnas a 768 px, 4 a 1280 px).
- **Barra inferior del carrito:** sigue a todo el ancho, con el resumen y «Revisar y enviar» alineados a los bordes del catálogo.

### Admin (panel de la bodega)

- Barra superior negra con el logo en negativo, «Panel de la bodega» y la fecha, y los enlaces «Solicitudes», «Catálogo», «Cuentas» y «Horario», con el activo en negrita y subrayado (DD-10, DD-18, DD-21). En el celular, en dos filas: arriba, el logo reducido y, a la derecha, el enlace de idioma y «Salir»; abajo, los cuatro enlaces, que por debajo de 390 px se acercan para caber desde 320 px. En la computadora, una fila, con el enlace de idioma y «Salir» después de la fecha (DD-15, S68).
- **Catálogo** (`/admin/catalogo`, DD-18): el título «Catálogo», el primario «Nuevo producto» y las pestañas Cámaras, Audio, Luces y Otros (DD-08). En el celular, cada producto es una tarjeta que se toca entera: miniatura (o «Sin foto», DD-07), nombre, categoría, «3 unidades · 1 en mantenimiento» y, si tiene, la etiqueta «Nivel 2». Desde 1024 px, una tabla con foto, producto, categoría, nivel, unidades y «Ver producto». Un producto por cantidad dice «Por cantidad · 18» (DD-09).
- **Producto** (`/admin/catalogo/:id`): «← Catálogo», las fotos, el nombre, «Categoría · Pestaña», el nivel («Sin nivel» si no tiene), la descripción y el secundario «Editar producto». Después, «Unidades (3)»: cada una con «#2», «Serie …» o «Sin número de serie», su estado (Disponible, En uso con «retirada por Ana», En mantenimiento, Dañada, Extraviada) y el enlace «Editar». Las dadas de baja no aparecen: debajo, «Dadas de baja: #4». Al final, «Agregar unidad», con la serie (opcional) y el secundario «Agregar la unidad #4»; la recién agregada lleva un borde de 2 px. Desde 1024 px, los datos en una columna de 400 px a la izquierda y las unidades en tabla a la derecha.
- **Formulario de producto** («Nuevo producto» y «Editar …»): una columna de 480 px, como Cuentas. Nombre, nombre en inglés (opcional), descripción y descripción en inglés, categoría (debajo, en qué pestaña aparece), nivel («Sin nivel» o 1 a 3), «Fotos» (hasta dos, JPG o PNG, cada una con «Quitar») y, solo al crear, «Número de unidades» (1 a 50). Primario «Crear producto» o «Guardar cambios» y secundario «Cancelar». Al crear: «Creaste Tascam DR-40 con 3 unidades. Ya se ve en la pestaña Audio.».
- **Kits** (pestaña Kits del catálogo, `/admin/catalogo?pestana=kits`, DD-19): la pestaña va después de Otros, y con ella activa el primario dice «Nuevo kit» (en las demás, «Nuevo producto»). En el celular, cada kit es una tarjeta que se toca entera: miniatura (o «Sin foto», DD-07), su nombre propio (RN-31) y «2 productos · 2 piezas»; las filas repetidas del demo se suman. Desde 1024 px, una tabla con Foto, Kit, Contenido («1 × Sony PXW-Z90V, 1 × Trípode Manfrotto MVH500A», cortado con «…»), Piezas («10 piezas») y «Ver kit». Al crear, vuelve a esta pestaña con «Creaste KIT Sony PXW-Z90V #3 con 2 productos. Ya se ve en la pestaña Kits.» y el kit nuevo con borde de 2 px hasta la siguiente acción. En inglés: «New kit», «Contents», «Pieces», «View kit», «2 products · 2 pieces».
- **Kit** (`/admin/kits/:id`, DD-19): «← Catálogo» (vuelve a la pestaña Kits), la foto, el nombre, «Kit · pestaña Kits», la descripción y el secundario «Editar kit». Después, «Contenido (3)»: cada componente como «1 × Sony PXW-Z90V» con su categoría, en el orden del kit, y la línea gris «Las unidades se asignan al aprobar cada reserva.». Al guardar: «Guardaste los cambios de KIT Sony PXW-Z90V #1.» y, por cada componente quitado, «Sony VPLL - Converter ya se puede reservar suelto.»; debajo del contenido, «Ya no está en el kit: Sony VPLL - Converter.» hasta salir.
- **Formulario de kit** («Nuevo kit» y «Editar KIT …», DD-19): una columna de 480 px, como el de producto. «Nombre», con la ayuda «Un nombre propio, con el modelo: «KIT Sony PXW-Z90V #3». No uno genérico («Kit foto estudio»).» (sin nombre en inglés: es un nombre propio, S50); «Descripción (opcional)» y «Descripción en inglés (opcional)»; «Foto (opcional)», una sola, con «Agregar foto», «Cambiar foto» y «Quitar foto»; «Componentes (2)», con la ayuda «Lo que trae el kit. Las unidades concretas se eligen al aprobar cada reserva.», y cada componente en un recuadro con su nombre, su categoría, «−» la cantidad «+» (de 44 px, de 1 a 50; en 1, «−» deshabilitado, DD-09) y el enlace «Quitar». Un componente quitado de un kit guardado deja la línea gris «Quitaste Sony VPLL - Converter. Se quita del kit al guardar.» con «Deshacer» (separar, RN-31, sin confirmación). Debajo, la lista «Agregar un producto» («Elige un producto») y el secundario «Agregar componente»: un producto que ya está sube su cantidad. Primario «Crear kit» o «Guardar cambios» («Creando kit…» o «Guardando…», DD-05) y el enlace «Cancelar». Sin nombre ni componentes, arriba «Falta el nombre y al menos un componente. El kit no se creó.» («Falta el nombre.» o «Falta al menos un componente.» si falta uno) y en cada campo «Escribe el nombre del kit.» y «Agrega al menos un componente.» (debajo: «Un kit sin componentes no se crea.»). Con un nombre repetido: «Ya hay un kit con ese nombre. Cambia el número o el modelo.».
- **Espacios** (pestaña Espacios del catálogo, `/admin/catalogo?pestana=espacios`, DD-20): la pestaña va después de Kits, y con ella activa el primario dice «Nuevo espacio». En el celular, cada espacio es una tarjeta que se toca entera: miniatura (o «Sin foto», DD-07), nombre, «3 estaciones» o «Sin estaciones» y, si corresponde, la etiqueta «Solo profesores y admin». Orden alfabético; los de baja no aparecen. Desde 1024 px, una tabla con Foto, Espacio, Estaciones (el número, o «—»), «Quién lo reserva» («Estudiantes, profesores y admin» o la etiqueta) y «Ver espacio». Al crear, vuelve a esta pestaña con «Creaste Sala de edición. Ya se ve en la pestaña Espacios.» y el espacio nuevo con borde de 2 px. Con seis pestañas, por debajo de 390 px las pestañas pierden su relleno para caber en una fila desde 320 px.
- **Espacio** (`/admin/espacios/:id`, DD-20): «← Catálogo» (vuelve a la pestaña Espacios), la foto, el nombre, «Espacio · pestaña Espacios», quién lo reserva («Lo reservan estudiantes, profesores y admin.», o la etiqueta «Solo profesores y admin» con «No aparece en el catálogo del estudiante. Lo puedes incluir en las reservas que haces.»), la descripción y el secundario «Editar espacio». Después, «Estaciones (3)», con la ayuda «Cada estación se reserva sola, como una unidad, y el espacio completo va aparte (RN-33).»: cada una con «Estación 2», la serie o «Sin número de serie», su estado y «Editar», que abre la pantalla de unidad. Sin estaciones: «Este espacio no tiene estaciones. Agrégalas si se reservan por separado.». Al final, «Agregar estación», con la serie (opcional) y el secundario «Agregar la estación 4»; al agregar, «Agregaste la estación 4 del Laboratorio MS-204.» y la nueva con borde de 2 px. Desde 1024 px, como la pantalla de producto. Al guardar: «Guardaste los cambios de Estudio de TV.» y, si cambió la casilla, «Ya no aparece en el catálogo del estudiante.» o «Ya aparece en el catálogo del estudiante.».
- **Formulario de espacio** («Nuevo espacio» y «Editar Estudio de TV», DD-20): una columna de 480 px. «Nombre» («Escribe el nombre del espacio.», «Ya hay un espacio con ese nombre.»), «Nombre en inglés (opcional)» con «Si lo dejas vacío, en inglés se ve el nombre en español.» (S50), «Descripción (opcional)», «Descripción en inglés (opcional)», «Foto (opcional)» (una sola, como el kit) y la casilla «Solo para profesores y admin» de 24 px con la ayuda «No aparece en el catálogo del estudiante y no se puede reservar desde una cuenta de estudiante. Tú sí lo puedes incluir en las reservas que haces.» (RN-32). Primario «Crear espacio» o «Guardar cambios» («Creando…» o «Guardando…») y el enlace «Cancelar». Las estaciones no van aquí.
- **Unidad** (`/admin/unidades/:id`): «← Producto», el título «Tascam DR-40 #2», la serie y el estado como opciones (Disponible, En mantenimiento, Dañada, Extraviada; nunca «En uso», RN-27), «Guardar cambios» y, al final, el enlace «Dar de baja la unidad», que se confirma en otra pantalla como la baja de una cuenta. Si está en una reserva pendiente o aprobada, la baja no se hace: «La #3 está en la reserva de Ana del jue 3 dic. Cámbiala en esa reserva antes de darla de baja.». Una estación (DD-20) usa la misma pantalla con «← Laboratorio MS-204», el título «Laboratorio MS-204 · estación 2», y vuelve al espacio.
- **Horario** (`/admin/horario`, DD-21): el título «Horario» y «Cuándo se retira y se devuelve en la bodega.». Tres bloques, cada uno con su secundario y sus mensajes:
  - «Horario general»: los días lun … dom como tallas (los marcados en negro), «Inicio» y «Fin» lado a lado, la ayuda «Franjas cada 30 min, en 24 h. El fin es la última franja para retirar o devolver.» y «Guardar horario general». Con error, arriba «El horario general no se guardó. Revisa las horas marcadas.» y el mensaje en cada campo; al guardar, «Guardaste el horario general.».
  - «Fin de semestre»: «Fecha», «Ninguna reserva puede terminar después de esta fecha.» y «Guardar fin de semestre».
  - «Feriados (2)»: «Ese día no se retira ni se devuelve.», la lista con «vie 25 dic 2026», su nombre y «Quitar», que pregunta «¿Quitar el feriado del vie 25 dic 2026?» con «Sí, quitar» (DD-36), y «Agregar feriado» con «Fecha» y «Nombre». El nuevo lleva un borde de 2 px y el mensaje «Agregaste el feriado del viernes 25 de diciembre. Ese día no se puede elegir para retirar ni para devolver.».

  Desde 1024 px, horario general y fin de semestre en una columna de 480 px a la izquierda y los feriados en tabla a la derecha, dentro de 1200 px.
- **Horario especial** (en Producto y en Espacio, DD-21): sobre «Unidades» o «Estaciones», «Horario especial». Sin él, «Usa el horario general: lun a vie · 08:30 – 17:00.» y el secundario «Agregar horario especial». Con él, «Reemplaza al horario general solo para este espacio. Los demás días está cerrado.», sus tramos en un recuadro con «Lo ve el estudiante al elegir las fechas.», el secundario «Editar horario especial» y el enlace «Volver al horario general». El formulario (`…/:id/horario`) tiene un recuadro por tramo («Tramo 1», sus días como tallas, «Inicio» y «Fin»; desde el tramo 2, «Quitar tramo»), con los días de otros tramos en gris, «Agregar tramo», el primario «Guardar horario especial» y «Cancelar». Con error: «El horario no se guardó. Revisa el tramo 2.».
- **Importar desde Excel** (`/admin/catalogo/importar`, DD-31): en el Catálogo del panel, el secundario «Importar desde Excel» va debajo de «Nuevo producto» en el celular y a su izquierda desde 768 px. La pantalla, de una columna angosta, lleva «← Catálogo», el título, la línea gris «Carga o actualiza el catálogo completo. Primero revisamos el archivo: nada cambia hasta que confirmes.» y el campo «Archivo del catálogo»: el secundario «Elegir archivo» o, ya elegido, un recuadro con el nombre en negrita, el tamaño en gris («84 KB») y el enlace «Cambiar»; debajo, la ayuda «Un Excel (.xlsx) con las hojas del catálogo: productos, unidades, ítems por cantidad y kits. Hasta 5 MB.», que pasa a error «Sube un Excel (.xlsx) de hasta 5 MB.» con otro formato o más peso. Primario «Revisar el archivo» («Revisando el archivo…») y «Cancelar». Con errores, el mensaje de error «No se puede importar: 3 filas tienen errores. Corrígelas en el Excel y vuelve a subirlo.» y «Filas con errores (3)»: cada fila con «Hoja Unidades · filas 22 y 31» en negrita y su motivo debajo, y «y 12 filas más con errores» si pasan de 50. Si una unidad que falta está en una reserva, el mensaje de la baja manual y el enlace «Ver la reserva de Ana». La revisión («Revisa la importación») muestra el archivo en gris con «Cambiar archivo», «Qué va a cambiar» con una fila por tipo («41 nuevas · 96 se actualizan · 3 pasan a baja»), «Pasan a baja (3)» con su ayuda gris y la lista, la nota gris «Las reservas no cambian: cada una sigue con sus unidades, sus fechas y su estado.», el primario «Importar el catálogo» («Importando…», todo deshabilitado) y «Cancelar». Al terminar vuelve al Catálogo con el mensaje de éxito debajo del título: «Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.». En inglés: «Import from Excel», «Catalog file», «Check the file», «Review the import», «What will change», «Retired (3)», «Import the catalog» y «Rows with errors (3)»; los motivos de cada fila llegan en español (DT-103).
- **Reporte de uso** (`/admin/catalogo/reporte`, DD-35, S67): en el Catálogo del panel, el enlace «Reporte de uso» va a la derecha del título, en el celular y en la computadora; la barra no cambia. La pantalla lleva «← Catálogo», el título, la línea gris «Reservas retiradas o devueltas, por fecha de retiro.», «Desde» y «Hasta» lado a lado (los últimos 6 meses al abrir) y el primario «Ver reporte». Se arma una vez al abrir y luego solo al tocarlo; mientras arma, el primario dice «Armando el reporte…», los campos quedan deshabilitados, la lista anterior se quita y debajo va el mismo texto como mensaje de carga (DD-05). Después, «Los 10 más rentados» («Los 4 más rentados» si hay menos con reservas; «El más rentado» con uno) y, en gris, «Del 10 jun al 10 dic 2026»: una lista numerada con el nombre en negrita, la categoría en gris debajo («Kit» o «Espacio» si no es un producto) y «14 reservas» («1 reserva») a la derecha. Debajo de la lista, el secundario «Descargar Excel» («Descargando…», deshabilitado) con la nota gris «El Excel trae todos los ítems, también los que no se rentaron.»; baja con las fechas del último reporte armado. Sin reservas: el recuadro gris «No hay reservas retiradas entre esas fechas.» y el Excel igual, con «El Excel se descarga igual, con todos en 0.». Con una fecha vacía, «Elige una fecha.»; con «Desde» después de «Hasta», «La fecha «Desde» tiene que ser anterior a «Hasta».»: el campo con borde de error y el mensaje debajo, en todo el ancho. Desde 1024 px, las fechas, «Ver reporte» y el Excel en una columna de 400 px a la izquierda, y a la derecha una tabla con Puesto, Ítem, Tipo, Categoría («—» en un kit o un espacio) y Reservas. En inglés: «Usage report», «Bookings picked up or returned, by pick-up date.», «From», «To», «See report», «Building the report…», «Top 10 most rented», «From Jun 10 to Dec 10, 2026», «14 reservations», «Download Excel», «Downloading…», «No bookings were picked up between those dates.», «Pick a date.» y «The «From» date has to be before «To».».
- **Buscar en el panel** (DD-29, S60): Solicitudes, Catálogo y Cuentas tienen un campo como el del catálogo del estudiante (DD-28): «Buscar en Solicitudes» debajo del título, «Buscar en el catálogo» debajo de «Nuevo producto» y «Buscar en Cuentas» debajo de «Estudiantes (24)», que sigue contando todas. Etiqueta visible, borde de 2 px con texto, «×» de 44 px («Borrar la búsqueda») y 480 px de ancho en la computadora. Filtra mientras se escribe, sin mayúsculas, tildes ni espacios en los extremos, y arriba de los resultados dice «3 resultados para «bruno»» («1 resultado para …»).
  - **Solicitudes** busca en el nombre del estudiante, la nota de un profesor y los ítems, también las unidades dentro de un kit (DD-22). Mientras busca, los contadores se ocultan y solo se ven las secciones con resultados (Pendientes, Por retirar, Canceladas, Retiradas), con su título y en su orden. Después de una acción, la búsqueda sigue.
  - **Catálogo** pregunta a la API un momento después de la última pulsación, con «Buscando…» (DD-05). Mientras busca, ninguna pestaña va en negro; tocar una borra la búsqueda y la abre. Por nombre, las tarjetas o filas de siempre de productos, kits y espacios. Con «#3», «Unidades #3 (15)»: cada unidad con su nombre («Tascam DR-40 #3», o «Laboratorio MS-204 · estación 3», DD-20), su pestaña en gris, su estado (con «retirada por Ana» si está en uso) y «Editar»; incluye las dañadas y extraviadas, no las dadas de baja. Desde 1024 px, una tabla con Unidad, Pestaña, Estado y «Editar».
  - **Cuentas** busca en el nombre y el correo, también las cuentas dadas de baja.
  - **Sin resultados:** «No hay reservas con «zapata».», «No hay productos ni unidades con «zapata».» o «No hay cuentas con «zapata».» en negrita, «Revisa cómo lo escribiste o mira …» en gris y el secundario «Ver todas las solicitudes», «Ver todo el catálogo» o «Ver todas las cuentas», que vacía la búsqueda. Al vaciarla, la pantalla vuelve como estaba y el foco queda en el campo. La búsqueda no se guarda al cambiar de sección.
  - En inglés: «Search requests», «Search the catalog», «Search accounts», «Clear search», «3 results for "bruno"», «Units #3 (15)», «No bookings with "zapata".», «No products or units with "zapata".», «No accounts with "zapata".», «See all requests», «See the whole catalog» y «See all accounts».
- **Contadores** en píldoras: Pendientes, Hoy, Retiradas, Atrasadas.
- **Tabla de solicitudes:** «Para» (el estudiante con semestre e incidencias, o la nota del profesor con «Reserva de profesor», DD-26), ítems, fechas y estado. Los **conflictos se marcan** en la fila con icono y texto («FS5 #2 choca con la reserva de Ana») (S35). Los del bloqueo cruzado nombran con qué chocan: «Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana», «Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla», «Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego» y «Al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas» (DD-22).
- **Piezas de un kit** (DD-22): en una reserva aprobada, retirada o cancelada, debajo del kit van las unidades que le asignó el servidor al aprobar («Sony PXW-Z90V #3», «3 × Avenger Steel Baby Stand»), una por línea, con sangría y en gris, en las tarjetas, en la tabla y en «Editar la reserva». El estudiante y los correos solo nombran el kit. Un espacio con estaciones se nombra «Laboratorio MS-204 (completo)» («(whole space)» en inglés) en la bandeja, en Mis reservas y en los correos.
- Acciones: primario «Aprobar la de Ana», secundario «Editar unidades», enlace «Rechazar».
- **En el celular, la tabla pasa a tarjetas:** nombre y semestre con incidencias arriba, etiqueta de estado, ítems, fechas, el conflicto marcado y las acciones debajo. Una solicitud con conflicto no ofrece «Aprobar», porque no se puede aprobar (RN-18, S35): solo «Editar unidades» y «Rechazar».
- **Canceladas por el estudiante:** una reserva aprobada que el estudiante cancela sigue a la vista del admin con la etiqueta «Cancelada» (RN-48, S58), en una sección propia, «Canceladas», entre «Por retirar» y «Retiradas» (DD-16):
  - debajo del título, la línea gris «Las canceló el estudiante: no prepares el equipo.» (en inglés: «Cancelled» y «The student cancelled these: don't prepare the equipment.»);
  - solo se muestra si hay alguna; van por inicio, la que empieza antes primero, y salen de la bandeja a su hora de inicio;
  - la tarjeta tiene la estructura de una aprobada, con la etiqueta «Cancelada» (par de `--estado-cerrada`) y, debajo de las fechas, «Cancelada el mié 2 dic · 16:40» en texto secundario («Cancelled Wed Dec 2 · 16:40»). Sin botones ni enlaces y sin fondo resaltado;
  - en la tabla, la última columna se llama «Cancelada» («Cancelled») y muestra `mié 2 dic · 16:40` en lugar de acciones;
  - ningún contador las cuenta;
  - si el admin marca retirada o no retirada una que ya se canceló, el error dice «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «… como no retirada.») y la bandeja se recarga.
- **Editar unidades** (DD-17, S38): botón secundario en las pendientes (con o sin choque) y en las aprobadas de «Por retirar»; nunca en las retiradas ni en las canceladas. En el celular, el primario va solo en su fila a todo el ancho y debajo van «Editar unidades» y el enlace («Rechazar» o «No retirada»); en la tabla, primario, secundario y enlace en una fila, a la derecha. Debajo del rango y de la nota, si la reserva se modificó, la línea gris «Modificada por Santiago · mié 2 dic · 15:20» («Changed by Santiago · Wed Dec 2 · 15:20»).
- **Editar la reserva** (`/admin/solicitudes/:id/editar`, DD-17): «← Solicitudes», el título «Editar la reserva de Bruno», la etiqueta de estado, el rango y «Bruno Andrade · 4.º semestre». Después, «Ítems», con un recuadro por ítem y «Quitar» a la derecha:
  - unidades y kits con el selector como tallas: la elegida en negro, el primer nombre de quien tiene cada una ocupada debajo, las ocupadas no elegidas en gris y sin elegir, y, si la elegida choca, el recuadro de error «#1 choca con la reserva de Ana (jue 3 dic · 13:00 – 16:00).»;
  - ítems por cantidad con «−», el número y «+», hasta lo libre; espacios, solo con su nombre;
  - un ítem agregado y sin guardar lleva la píldora negra «Nuevo»;
  - con un solo ítem, «Quitar» deshabilitado y debajo «No puedes quitar el único ítem. Si la reserva ya no sirve, recházala.» (en una aprobada, solo la primera frase).

  Debajo, el secundario «Agregar un ítem», el primario «Guardar cambios» (mientras guarda, «Guardando…» y nada se puede tocar, DD-05) y el enlace «Cancelar», que con cambios pregunta «¿Salir sin guardar?» (DD-36). Al final, «Cambios»: cada línea con «mié 2 dic · 11:40 · Luis Daniel» en gris y lo que hizo («Envió la solicitud.», «La aprobó.», «La rechazó.», «La marcó como retirada.», «Cambió Grabadora portátil Tascam DR-05 #1 por la #2.», «Agregó Tascam DR-40 #4.», «Quitó KIT Sony PXW-Z90V #1.», «Cambió Avenger Steel Baby Stand de 3 a 2.»). Desde 1024 px, «Cambios» va en una columna de 400 px a la derecha.
  - Al guardar: «Guardaste los cambios de la reserva de Bruno.» en Solicitudes. Si choca: arriba, «No se guardaron los cambios: la Grabadora portátil Tascam DR-05 #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.», con los cambios en pantalla y las unidades recargadas. Sin conexión: «No se pudieron guardar los cambios. Revisa tu conexión y vuelve a intentarlo.».
  - Una reserva que ya no se modifica se titula «Reserva de Elena», con el aviso «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».», los ítems sin controles, «Volver a Solicitudes» y «Cambios».
- **Agregar un ítem** (`/admin/solicitudes/:id/agregar`, DD-17): «← Editar la reserva de Bruno», el título «Agregar un ítem», «Libre el jue 3 dic · 09:00 – 13:00», las pestañas del catálogo (DD-08) y tarjetas sin foto con el selector y «Agregar #4 a la reserva». Debajo de cada unidad ocupada, de quién es; la que ya está en la reserva dice «esta». Al agregar, vuelve a «Editar la reserva» con el ítem «Nuevo».
- **Correos sin enviar** (DD-24, S30): un correo de la API que falla se reintenta solo a 1, 5 y 30 min. Después del cuarto intento:
  - Solicitudes muestra arriba de los contadores un mensaje de error, «2 correos no salieron después de 4 intentos.» («1 correo no salió…»), con el enlace «Ver correos sin enviar» (en inglés: «2 emails were not sent after 4 attempts.», «See unsent emails»). Sin correos sin enviar, no aparece;
  - «Correos sin enviar» (`/admin/correos`, con «Solicitudes» activa en la barra): «← Solicitudes», el título «Correos sin enviar (2)» y la ayuda gris «Se reintentaron solos tres veces. Reintenta cuando el correo vuelva a funcionar. El texto del correo no se muestra aquí.». Cada correo, del más antiguo al más nuevo, dice qué es («Nueva solicitud de Bruno Andrade», «Aprobación para Carla Mena», «Reserva aprobada de Carla Mena», «Rechazo para Carla Mena»), «Para: los admins» («Carla Mena (estudiante)», «seguridad»), «Reserva: jue 3 dic · 09:00 – 13:00» y, en gris, «4 intentos · último jue 3 dic · 10:40». Sin nombre, «un estudiante». Nunca el texto ni las direcciones;
  - acciones: el secundario «Reintentar» y el enlace «Descartar», que pregunta «¿Descartar el correo de nueva solicitud de Bruno?» + «Ya no se va a enviar.» con «Sí, descartar» (DD-36). Mientras envía, «Reintentando…» y nada se puede tocar (DD-05). Si sale, «Se envió el correo de nueva solicitud de Bruno Andrade.» arriba y la fila desaparece; si falla, dentro de la fila, «El correo sigue sin salir. Vuelve a intentarlo más tarde o revisa la configuración del correo.» y el contador sube. Sin correos: «Todos los correos salieron.»;
  - en el celular, tarjetas como las de Solicitudes; desde 1024 px, una tabla con Correo, Para, Reserva, Intentos y Acciones, centrada en 1200 px.
- **Nueva cuenta de estudiante:** correo, nombre, semestre y carrera; solo si la carrera es Cine aparece además «Nivel de conocimiento», de 1 a 3, como tallas (RN-47, S56, DD-25). Al cambiar de carrera, el nivel elegido se descarta. El mensaje de éxito nombra la carrera entre paréntesis y la cuenta nueva lleva borde de 2 px en la lista hasta la siguiente acción. Estos campos solo existen en el formulario del admin.
- **Cuentas, en el celular:** cada tarjeta lleva sus acciones. Una activa: «Bloquear» y «Generar reserva» (secundarios) en una línea y «Dar de baja» en la siguiente. Una bloqueada: «Quitar bloqueo» y «Dar de baja». Una dada de baja no tiene acciones ni «Generar reserva» (S20). Sin desplazamiento horizontal (DD-13). En la tabla, «Bloquear», «Generar reserva» y el enlace «Baja» («Quitar bloq.» en una bloqueada) en una fila, y el correo cortado con «…» (DD-26).
- **Perfil del estudiante** (`/admin/cuentas/:id`, DD-27, S23): se abre desde el nombre de cada cuenta en Cuentas, que es un enlace subrayado en la tarjeta y en la tabla, también si está bloqueada o dada de baja.
  - Arriba, «← Cuentas», el nombre como título, el correo en gris, la carrera («Cine · nivel 2», o «Sin carrera» en gris) y la etiqueta de la cuenta, como en Cuentas. Sin acciones de la cuenta: siguen en Cuentas.
  - «Semestre»: un recuadro con «3.º semestre», «Actualizado el lun 10 ago» en gris y el secundario «Editar semestre» (una cuenta dada de baja no lo tiene). Al tocarlo, en el mismo recuadro: el campo «Semestre» con el valor actual, la ayuda «Solo el número, por ejemplo 5.», la línea gris «Ahora: 3.º semestre · actualizado el lun 10 ago», el primario «Guardar semestre» («Guardando…», DD-05) y el enlace «Cancelar». Con error, el mensaje en el campo («Escribe el semestre como un número entero, por ejemplo 5.»); sin conexión, «No se pudo guardar el semestre. Revisa tu conexión y vuelve a intentarlo.». Al guardar, arriba del recuadro, «Guardaste el semestre de Ana Torres: 4.º semestre.» y la fecha de hoy. El foco vuelve a «Editar semestre».
  - **Score** (DD-33, S63): el recuadro se titula «Semestre y score». Debajo de «Editar semestre» (o del campo, al editar), una línea divisoria, «Score 80 / 100» con el tamaño del número del semestre, lo que resta agrupado por tipo en el orden de la fórmula («1 entrega tardía (−10) · 1 no retiro (−10)», «2 daños (−50)») y, en gris, lo que no resta («No restan: 1 bloqueo por la entrega tardía · 1 daño anulado · 1 «Otra»»). Sin incidencias, «Score 100 / 100» y «Sin incidencias.». Con el score en 0 se muestra todo lo que resta. Sin colores, iconos ni rangos. En inglés: «Semester and score», «1 late return (−10) · 1 no pick-up (−10)», «Not counted: 1 block from the late return · 1 voided damage · 1 "Other"», «No incidents.».
  - «Reservas (4)»: todas, en cualquier estado, de la que empieza más tarde a la primera, sin acciones. En el celular, una tarjeta con la etiqueta de estado, el rango y los ítems resumidos («Sony FS5 #2 y 1 ítem más»). Sin reservas: «Ana Torres todavía no tiene reservas.».
  - Mientras carga, «Cargando el perfil…»; si no existe, «No encontramos esa cuenta.» y «Volver a Cuentas».
  - En inglés: «← Accounts», «Semester», «Updated Mon Aug 10», «Edit semester», «Save semester», «Saving…», «Now: Semester 3 · updated Mon Aug 10», «You saved Ana Torres's semester: Semester 4.», «Bookings (4)», «Sony FS5 #2 and 1 more item», «Ana Torres has no bookings yet.».
  - **«Incidencias (5)»** (DD-32, S62), entre «Semestre» y «Reservas», con el secundario «Registrar incidencia» a la derecha del título. Todas, de la fecha más reciente a la más antigua (el mismo día, la última registrada primero). Cada una es una tarjeta: el tipo en negrita con su dato («Daño», «Extravío», «Multa», «Otra», «No retiro», «Bloqueo · hasta el vie 1 ene», «Entrega tardía · 2 días» o «· 1 día») y la fecha a la derecha en gris; debajo, la reserva («Reserva del jue 3 dic · 10:00 – 13:00»), la nota y, en gris, quién y cómo: «Registrada por Luis Daniel», «Se registró al bloquear la cuenta · Santiago», «Se registró al marcar «Devuelta» · Santiago», «Se registró al marcar «No retirada» · Luis Daniel». Sin nombre (un admin sin perfil), «Registrada por un admin» o solo cómo. Sin «Editar» ni «Borrar»: la «Otra» que anula dice «Anula el daño del mié 9 dic.», y la anulada lleva junto al tipo la píldora gris «Anulada» y al final, en negrita, «La anuló la incidencia del jue 10 dic.». Sin incidencias: «Ana Torres no tiene incidencias.». Al volver de registrar una, arriba de «Semestre», «Registraste un daño en el historial de Ana Torres.» («un extravío», «una multa», «una incidencia») y la nueva con borde de 2 px hasta la siguiente acción.
  - **«Registrar incidencia»** (`/admin/cuentas/:id/incidencia`, DD-32): «← Ana Torres», el título, la línea gris «Se agrega al historial de Ana Torres.», «Tipo» con cuatro opciones de radio de 48 px, una debajo de otra, sin ninguna elegida (la elegida con borde de 2 px y en negrita); «Fecha» con hoy («Hoy o un día anterior.»; no deja pasar de hoy); «Reserva (opcional)», una lista que empieza en «Sin reserva» con sus reservas por rango («Solo las reservas de Ana Torres.»); solo con «Otra», «Anula (opcional)», que empieza en «No anula ninguna» y trae las no anuladas («Daño · mié 9 dic»); «Nota» («Hasta 500 caracteres. No se edita después.»); el primario «Registrar incidencia» («Registrando…», DD-05) y el enlace «Cancelar», que vuelve al perfil; con algo escrito, antes pregunta «¿Salir sin guardar?» (DD-36). Con errores, arriba «Falta el tipo y la nota. No se registró nada.» (lo que falta en «Falta…»; una fecha futura o una nota larga en «Revisa…») y en cada campo su mensaje («Elige el tipo.», «Escribe qué pasó.»). Lo escrito se conserva.
  - En inglés: «Incidents (5)», «Log incident», «Damage», «Loss», «Fine», «Other», «No pick-up», «Block · until Fri Jan 1», «Late return · 2 days», «Logged by Luis Daniel», «Logged when blocking the account · Santiago», «Logged when marking it "Returned" · Santiago», «Logged by an admin», «Voided», «Voids the damage from Wed Dec 9.», «Voided by the incident from Thu Dec 10.», «Ana Torres has no incidents.», «You logged a damage in Ana Torres's history.», «It's added to Ana Torres's history.», «Type», «Date», «Booking (optional)», «No booking», «Voids (optional)», «Note», «Logging…», «Missing the type and the note. Nothing was logged.».
- **Score en Solicitudes** (DD-33): en las tarjetas y en la columna «Para», en todas las secciones, la línea del semestre dice «3.º semestre · score 80» («Semester 3 · score 80») y el nombre del estudiante es un enlace subrayado a su perfil. La reserva de un profesor (DD-26) no lleva score ni enlace.
- **Reserva hecha por el admin** (DD-14, DD-26):
  - **Entradas:** «Nueva reserva», secundario a la derecha del título «Solicitudes» (el primario de esa pantalla es «Aprobar la de …»), y «Generar reserva» en cada cuenta activa, que abre las fechas con ese estudiante ya elegido y «← Cuentas». En la barra queda activa la pestaña donde se empezó.
  - **«¿Para quién es?»** (`/admin/reservas/nueva`): «← Solicitudes», el título «Nueva reserva», «Se crea ya aprobada. Después eliges las fechas y los ítems.» y dos opciones de radio de 72 px, «Un estudiante» («Con su correo institucional.») y «Un profesor» («Con el profesor y la clase en la nota.»); la elegida en negro. Debajo, el campo de la elegida: «Correo institucional del estudiante» («Solo cuentas de estudiante activas.»), que se comprueba al seguir, o «Profesor y clase» («Va como nota de la reserva y se ve en Solicitudes.»; vacío, «Escribe el profesor y la clase.»). El primario «Elegir las fechas» está deshabilitado hasta elegir, con «Elige para quién es la reserva.». Al final, «Cancelar».
  - **«Reserva para»**, arriba de las fechas, del catálogo y de «Revisar y crear»: recuadro gris con el nombre del estudiante y, debajo, su correo y su semestre; o la nota del profesor y «Reserva de profesor». «Cambiar» vuelve a «¿Para quién es?» sin perder fechas ni ítems.
  - **Fechas, catálogo y revisar** son los del estudiante, con sus textos: «Fechas» y «Valen para toda la reserva. Rigen el horario de la bodega y los choques, como en la de un estudiante.», el primario «Ver lo libre en estas fechas»; el catálogo titulado «Libre en estas fechas» y la barra con «Revisar y crear». Los espacios «Solo profesores y admin» llevan esa etiqueta y «No aparece en el catálogo del estudiante. Tú sí lo puedes incluir.». Lo ya agregado muestra el bloque negro «En la reserva» y el enlace «Quitar de la reserva».
  - **«Revisar y crear»:** «← Seguir agregando», «Cambiar fechas», «La reserva · 3 ítems», la nota («Nota», obligatoria en la de un profesor: «El profesor y la clase. No puede quedar vacía.»; «Nota para la bodega (opcional)» en la de un estudiante), la ayuda «Se crea ya aprobada: no pasa por Pendientes.», el primario «Crear reserva aprobada» («Creando reserva…», DD-05) y «Cancelar», que descarta todo y vuelve a donde se empezó; con ítems elegidos, antes pregunta «¿Salir sin guardar?» (DD-36). Con un choque, arriba el mensaje de la API y «La reserva no se creó.», y el ítem con su línea de error. Sin conexión: «No se pudo crear la reserva. Revisa tu conexión y vuelve a intentarlo.».
  - **Al crear:** Solicitudes con «Creaste la reserva de Prof. López · Cine II. Ya está aprobada: retira el viernes 4 de diciembre desde las 09:00.» y la reserva en «Por retirar» con borde de 2 px hasta la siguiente acción.
  - **En la bandeja,** la de un profesor se titula con su nota, lleva «Reserva de profesor» donde va el semestre y no repite la nota debajo; en «Editar la reserva», «Editar la reserva de Prof. López · Cine II». Un choque con ella la nombra con la nota completa. El estudiante ve la suya en «Mis reservas» como cualquier aprobada.

### Admin (computadora, desde 768 px)

Las pantallas del panel también se centran (DD-11):

- **Solicitudes:** centrada en un ancho máximo de 1200 px. De 768 a 1023 px, las tarjetas van en una **grilla de 2 columnas**. Desde 1024 px, la tabla, dentro de ese ancho.
- **Cuentas:** centrada en un ancho máximo de 1200 px. Desde 1024 px, el formulario «Nueva cuenta de estudiante» va en una **columna de 320 px a la izquierda** y la tabla de estudiantes a su derecha, con la columna «Carrera» después de «Sem.». En el celular, la carrera va en su propia línea debajo del correo; sin carrera, «Sin carrera» en gris (DD-25).
- **Perfil del estudiante:** centrado en un ancho máximo de 1200 px. Desde 1024 px, los datos y el semestre en una **columna de 400 px a la izquierda** y las reservas en una tabla a la derecha, con Estado, Fechas e Ítems, como en la pantalla de producto (DD-18, DD-27). Las incidencias van en esa columna derecha, arriba de las reservas (DD-32).
- **Catálogo y Producto:** centrados en un ancho máximo de 1200 px (DD-18). La pestaña Kits usa el mismo ancho (DD-19). Horario, también (DD-21), y Reporte de uso (DD-35).
- **Bloquear, Confirmar baja, Registrar incidencia, formulario de producto, formulario de kit, formulario de horario especial, Kit, Unidad y su baja:** ancho máximo de 480 px, centrados a cualquier ancho, como los formularios del estudiante.

## Datos y textos

- **Fechas:** forma corta con día de la semana, `jue 3 dic`. En mensajes y correos, la larga: «el jueves 3 de diciembre».
- **Horarios:** siempre 24 h (`17:00`, nunca `5:00 PM`), en franjas de 30 min. Rango: `jue 3 dic · 09:00 – vie 4 dic · 17:00`; si es el mismo día, la fecha una vez: `jue 3 dic · 10:00 – 13:00`.
- **Cantidades:** no hay cantidades sueltas. Cada unidad con su número («FS5 #2», nunca «cantidad: 2»); dos unidades iguales son dos líneas (RN-13). La única excepción son los ítems sin serie que se piden por cantidad: una sola línea con la cantidad delante, «3 × Avenger Steel Baby Stand» (S3, DD-09). El total se cuenta en ítems, y cada pieza cuenta: «1 ítem», «3 ítems».
- **Kits y espacios:** con su nombre propio, «KIT FS5 FICCIÓN #2» o «Estudio de fotografía».
- **Textos:** español por defecto, y toda la página se puede ver en inglés: interfaz, políticas, correos y contenido del catálogo, incluidas las descripciones (alcance 32, RN-42). Los textos van aparte del código.

### Estados de una reserva: textos exactos

Los estados son los de RN-16. Se muestran siempre como etiqueta de estado (píldora con texto):

| Estado (API) | En pantalla | Quién lo ve |
|---|---|---|
| `pendiente` | Pendiente de aprobación (en tablas: «Pendiente») | Estudiante y admin |
| `aprobada` | Aprobada | Estudiante y admin |
| `rechazada` | Rechazada | Estudiante y admin |
| `retirada` | Retirada | Estudiante y admin |
| `devuelta` | Devuelta | Estudiante y admin |
| `no retirada` | No retirada | Estudiante y admin |
| `cancelada` | Cancelada | Estudiante y admin |

Una reserva nunca se muestra como «confirmada». El rechazo no muestra motivo, ni en pantalla ni en el correo (RN-21).

## Tono de voz

Como un buen encargado de bodega: directo, amable y exacto con horas y unidades. Tuteamos al estudiante y nunca prometemos lo que todavía no está aprobado.

| Así sí | Así no |
|---|---|
| «Tu solicitud está siendo procesada. Espera el correo de aprobación.» | «¡Listo! Tu reserva está confirmada.» |
| «Puedes cancelar hasta las 08:00, una hora antes de que empiece tu reserva.» | «Cancellation not allowed.» |
| «La FS5 #2 ya no está libre de 10:00 a 13:00. Elige otra unidad.» | «Error: conflicto de disponibilidad.» |

### Palabras que usamos

| Usamos | Evitamos |
|---|---|
| reserva, solicitud | pedido, orden, compra |
| pendiente de aprobación | confirmada |
| retirar, devolver | check-out, check-in |
| unidad #2 | cantidad: 2 |
| 17:00 | 5:00 PM |
| enviar solicitud | pagar, checkout |

## Accesibilidad

- Contraste de texto de 4.5:1 o más.
- Un `<label>` real en cada campo.
- Estados y errores llevan texto (y los errores, icono), nunca solo color.
- Zonas táctiles de 44 px como mínimo, también en el panel admin.
- Foco visible al navegar con teclado: contorno de 3 px en negro (`--foco`).
- Botones con `<button>` y enlaces con `<a href>`, nunca un `div` con `onClick`.

## No hacemos

- Precios, carritos de compra ni lenguaje de tienda: la bodega no cobra.
- Mezclar español e inglés en una misma pantalla.
- Horas en AM y PM.
- Mostrar al estudiante unidades dañadas o extraviadas.
- Sombras, degradados ni animaciones decorativas.
- Deformar, recolorear o rehacer el logo COCOA · USFQ, ni ponerlo sobre rojo.
- Usar otros rojos, texto en rojo ni texto blanco sobre rojo.
- Fotos de banco de imágenes, emojis ni iconos de librerías (solo SVG en línea, los mínimos).
- Librerías de UI o de CSS (Tailwind, Bootstrap, MUI…).

## Pendientes

- Acceso a la fuente NEXA (ver Tipografía).
- Fotos de los equipos del catálogo completo. El catálogo demo ya trae las suyas; los equipos sin foto usan el recuadro «Sin foto» (S13, DD-07).
- Logo COCOA en archivo, entregado por el cliente.
