# Wireframes · Spec 24 · Horarios y feriados

Son para la Spec 24 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al panel la sección «Horario» (horario general, fin de semestre y feriados) y el horario especial en la pantalla de cada producto y de cada espacio. También cambian «Tus fechas» y el catálogo del estudiante para los días en que solo abren espacios. Las pantallas del panel tienen wireframes de celular (390 px) y, para Horario y la pantalla del espacio, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto», «Campo», «Selector de hora», «Tarjeta de equipo», «Mensaje de éxito», «Mensaje de error», «Datos y textos» y «Tono de voz») y los wireframes de las Specs [08](../../08-catalogo-disponible/wireframes/README.md), [21](../../21-productos-unidades/wireframes/README.md) y [23](../../23-espacios/wireframes/README.md).

**Datos de ejemplo:**

- El horario general, el fin de semestre (`vie 18 dic 2026`) y el feriado del `vie 1 ene 2027` son los de la migración 005.
- El feriado del 25 dic se dibuja como si todavía no estuviera cargado, porque CA-2.6.2 lo pone como ejemplo de lo que marca el admin.
- El horario especial del Estudio Podcast (lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00) es inventado: el cliente todavía no dijo qué espacios abren los sábados ni en qué horario (S57). El de la Sala de sonido (lun a vie · 14:00 – 17:00) y el nuevo fin de semestre (`vie 8 ene 2027`) también son inventados.
- En las pantallas del estudiante, «hoy» es el `jue 3 dic`, para que el `sáb 5 dic` de CA-2.6.6 entre en los 14 días de la cuadrícula.

## HU-2.6 · Configurar horarios y feriados

Historia y criterios: [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-26--configurar-horarios-y-feriados).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Horario | [horario-movil.svg](horario-movil.svg) · [horario-escritorio.svg](horario-escritorio.svg) | CA-2.6.1, CA-2.6.2, CA-2.6.3 |
| Feriado agregado | [feriado-agregado-movil.svg](feriado-agregado-movil.svg) | CA-2.6.2 |
| Fin de semestre guardado | [semestre-guardado-movil.svg](semestre-guardado-movil.svg) | CA-2.6.3 |
| Error en el horario general | [horario-error-movil.svg](horario-error-movil.svg) | CA-2.6.5 |
| Espacio con horario especial | [espacio-horario-movil.svg](espacio-horario-movil.svg) · [espacio-horario-escritorio.svg](espacio-horario-escritorio.svg) | CA-2.6.4, CA-2.6.6 |
| Producto con el horario general | [producto-sin-horario-movil.svg](producto-sin-horario-movil.svg) | CA-2.6.4 |
| Formulario de horario especial | [horario-especial-movil.svg](horario-especial-movil.svg) | CA-2.6.4, CA-2.6.6 |
| Error en el horario especial | [horario-especial-error-movil.svg](horario-especial-error-movil.svg) | CA-2.6.5 |
| Tus fechas con un sábado de solo espacios | [fechas-sabado-movil.svg](fechas-sabado-movil.svg) | CA-2.6.6, CA-2.6.2 |
| Hora del retiro el sábado | [fechas-sabado-hora-movil.svg](fechas-sabado-hora-movil.svg) | CA-2.6.6, CA-2.6.4 |
| Catálogo de un sábado | [catalogo-solo-espacios-movil.svg](catalogo-solo-espacios-movil.svg) | CA-2.6.6 |
| Ítem fuera de su horario | [catalogo-fuera-horario-movil.svg](catalogo-fuera-horario-movil.svg) | CA-2.6.4 |

CA-2.6.1 (el horario por defecto) no tiene pantalla propia: es lo que muestra «Horario» en una instalación nueva. Del lado del estudiante, un feriado (CA-2.6.2) se ve como «cerrado» desde la Spec 08. Aquí cambia solo que ahora lo carga el admin. «Ninguna reserva puede terminar después» del fin de semestre (CA-2.6.3) ya es el error de la Spec 02 («Puedes reservar hasta el viernes 18 de diciembre.»), que ahora usa la fecha que guarda el admin.

### Decisiones

- **Sección «Horario»** (`/admin/horario`):
  - Es el cuarto enlace de la barra del panel, después de Cuentas. En el celular va en la segunda fila con los otros tres, y en la computadora antes de la fecha.
  - Tiene tres bloques, en este orden: «Horario general», «Fin de semestre» y «Feriados (N)». Cada bloque se guarda por separado, con su botón secundario. Ninguno es el primario, porque ninguno es la acción principal de la pantalla.
  - Desde 1024 px, el horario general y el fin de semestre van en una columna de 480 px a la izquierda, y los feriados, en una tabla a la derecha (Fecha, Nombre, «Quitar»). El formulario «Agregar feriado» va en una sola fila debajo de la tabla.
- **Horario general:**
  - Lleva los días como casillas con forma de talla (lun … dom, los marcados en negro), «Inicio» y «Fin» lado a lado y la ayuda «Franjas cada 30 min, en 24 h. El fin es la última franja para retirar o devolver.».
  - Las horas se escriben (`08:30`), no se eligen de una lista, así que una hora como `08:45` sí se puede escribir. Por eso existe la validación de CA-2.6.5.
  - Errores: arriba, «El horario general no se guardó. Revisa las horas marcadas.»; en el campo, «Usa una hora en punto o y media: 08:30.» o «Pon un fin después del inicio.». La validación se hace en el servidor, no solo en el cliente.
- **Fin de semestre:** un campo de fecha con la ayuda «Ninguna reserva puede terminar después de esta fecha.». Al guardar aparece «Guardaste el fin de semestre: viernes 8 de enero. Ninguna reserva puede terminar después.». Cambiar la fecha no toca las reservas que ya existen.
- **Feriados:**
  - Se listan solo los que vienen, ordenados por fecha. Cada uno lleva su fecha (`vie 25 dic 2026`), su nombre y «Quitar», que no pide confirmación.
  - «Agregar feriado» pide «Fecha» y «Nombre». Al agregar uno, aparece «Agregaste el feriado del viernes 25 de diciembre. Ese día no se puede elegir para retirar ni para devolver.» y el nuevo lleva un borde de 2 px hasta la siguiente acción.
  - Una fecha que ya es feriado no se agrega dos veces: `feriados.fecha` es la clave primaria.
- **Horario especial (RN-11, S21, S57):**
  - Va en la pantalla de cada producto y de cada espacio, debajo de «Editar …» y antes de las unidades o las estaciones. Los kits y las unidades no tienen horario propio.
  - Sin horario especial, la sección dice «Usa el horario general: lun a vie · 08:30 – 17:00.» y lleva el botón secundario «Agregar horario especial».
  - Con horario especial, la sección muestra los tramos (`lun a vie · 08:30 – 17:00`, `sáb · 09:00 – 13:00`), la línea «Lo ve el estudiante al elegir las fechas.», el secundario «Editar horario especial» y el enlace «Volver al horario general», que lo quita sin pedir confirmación.
  - El horario especial **reemplaza** al general (CA-2.6.4): los días que no tiene, el ítem está cerrado. Por eso el formulario se abre con un primer tramo igual al horario general, y el admin agrega otro tramo para el sábado.
- **Formulario de horario especial** (`/admin/espacios/:id/horario` y `/admin/catalogo/:id/horario`):
  - Arriba van «← Estudio Podcast», el título «Horario de Estudio Podcast» y la ayuda «Reemplaza al horario general solo para este espacio. Los días que no marques, está cerrado.».
  - Cada tramo va en un recuadro con «Tramo N», los días, «Inicio» y «Fin». Desde el segundo tramo aparece el enlace «Quitar tramo».
  - Un día va en un solo tramo: los días que ya están en otro tramo se ven grises y no se pueden marcar.
  - Las horas van de 00:00 a 23:30, cada 30 min, para que quepa la madrugada de las computadoras de la sala de edición (S21).
  - Debajo van el secundario «Agregar tramo», el primario «Guardar horario especial» (mientras guarda, «Guardando…», DD-05) y el enlace «Cancelar».
  - Errores (CA-2.6.5): arriba, «El horario no se guardó. Revisa el tramo 2.», y en cada campo los mismos textos del horario general.
- **Tus fechas (estudiante):**
  - Un día cerrado para el horario general en el que algún ítem visible para el estudiante tiene horario especial se puede elegir y dice «solo esp.» debajo de la fecha. Se abrevia, como «mant.», para que quepa en la celda.
  - Debajo de la cuadrícula va la ayuda «"solo esp.": ese día solo abre algún espacio, no se retiran equipos.».
  - Sin ningún espacio con horario ese día, el día sigue «cerrado» (CA-2.6.6, S57).
  - La cuadrícula de horas de un día muestra las franjas del horario general más las de los horarios especiales de ese día. Un día «solo esp.» muestra solo las de sus espacios (09:00 a 13:00), con el aviso gris «El sáb 5 dic solo hay espacios disponibles, de 09:00 a 13:00.».
- **Catálogo (estudiante):**
  - Si el retiro o la devolución caen en un día «solo esp.», solo aparece la pestaña Espacios, con el aviso «El sáb 5 dic solo hay espacios disponibles. Para llevar equipos, elige un día de lunes a viernes.». Solo se ofrecen los espacios abiertos en el retiro y en la devolución.
  - La tarjeta de un ítem con horario especial dice su horario («Horario: lun a vie · 08:30 – 17:00 y sáb · 09:00 – 13:00»).
  - Si el retiro o la devolución quedan fuera de ese horario, la tarjeta se ve pero no se elige: lleva la píldora «fuera de horario», la línea «Tus fechas no caen en ese horario.» y el botón deshabilitado «Fuera de su horario». La API rechaza igual una solicitud con ese ítem (CA-2.6.4).
- **Fuera de estos wireframes:**
  - la versión en inglés, que usa la misma estructura;
  - qué pasa con las reservas que ya existen cuando se agrega un feriado o cambia un horario: no se tocan, y el admin las ve en la bandeja como siempre;
  - quién entrega y recibe los sábados o de madrugada (S21, S57), que no tiene pantalla.
- **Textos nuevos que no están en DESIGN.md:**
  - Todos los textos de la sección «Horario» y del horario especial, la etiqueta «solo esp.» del selector de hora y la píldora «fuera de horario».
  - Se agregan a DESIGN.md con la spec. El cuarto enlace de la barra del panel amplía DD-10 y DD-18. Estas decisiones están en el PRD como DD-21.
