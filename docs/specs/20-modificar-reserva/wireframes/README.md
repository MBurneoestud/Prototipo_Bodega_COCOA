# Wireframes · Spec 20 · Modificar una reserva

Son para la Spec 20 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Amplían la bandeja de las Specs [10](../../10-bandeja-admin/wireframes/README.md) y [13](../../13-retiro-devolucion/wireframes/README.md) con «Editar unidades», y agregan dos pantallas nuevas: «Editar la reserva» y «Agregar un ítem». Son pantallas del panel del admin, así que hay wireframes de celular (390 px) y, para la bandeja y la edición, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Tarjeta de equipo», «Etiqueta de estado», «Mensaje de éxito», «Mensaje de error», «Datos y textos» y «Tono de voz»).

Datos de ejemplo: son las 15:18 del mié 2 dic y el admin es Santiago. Bruno pidió la Grabadora portátil Tascam DR-05 #1 y 3 × Avenger Steel Baby Stand para el jue 3 dic · 09:00 – 13:00. La #1 choca con la aprobada de Ana (13:00 – 16:00, a menos de 30 min) y la #3 está en la aprobada de Carla (08:30 – 12:00). La #2 está libre. Se usa la DR-05 porque en el catálogo demo tiene tres unidades; la Oculus quest tiene una sola.

## HU-4.2 · Modificar una reserva

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-42--modificar-una-reserva).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Bandeja con «Editar unidades» | [bandeja-movil.svg](bandeja-movil.svg) · [bandeja-escritorio.svg](bandeja-escritorio.svg) | CA-4.2.1, CA-4.2.4 |
| Editar la reserva | [editar-movil.svg](editar-movil.svg) · [editar-escritorio.svg](editar-escritorio.svg) | CA-4.2.1, CA-4.2.2, CA-4.2.3, CA-4.2.5 |
| Agregar un ítem | [agregar-item-movil.svg](agregar-item-movil.svg) | CA-4.2.3 |
| Último ítem | [ultimo-item-movil.svg](ultimo-item-movil.svg) | CA-4.2.3 |
| Guardando | [guardando-movil.svg](guardando-movil.svg) | CA-4.2.1 (DD-05) |
| Guardada | [guardada-movil.svg](guardada-movil.svg) | CA-4.2.1, CA-4.2.5 |
| Error al guardar (409) | [error-guardar-movil.svg](error-guardar-movil.svg) | CA-4.2.2 |
| No se puede modificar | [no-modificable-movil.svg](no-modificable-movil.svg) | CA-4.2.4 |

CA-4.2.6 (el estudiante no modifica por la API) no tiene pantalla: el estudiante no tiene ninguna acción para modificar, y la API lo rechaza. Se comprueba con los tests.

### Decisiones

- **Dónde se edita:** «Editar unidades» abre una pantalla propia, `/admin/solicitudes/:id/editar`. La tarjeta de la bandeja no crece en el celular.
- **«Editar unidades» en la bandeja:** es un botón secundario, en las pendientes (con o sin choque) y en las aprobadas de «Por retirar». No va en las retiradas ni en «Canceladas» (Spec 19), porque no se pueden modificar (S38).
  - **Celular:** arriba, el botón primario a todo el ancho («Aprobar la de Bruno» o «Marcar retirada»). Debajo, «Editar unidades» y, a su derecha, el enlace («Rechazar» o «No retirada»). Una pendiente con choque no tiene primario (S35): queda solo la fila de abajo.
  - **Escritorio:** las acciones se alinean a la derecha en este orden: primario, secundario y enlace. Las columnas se acomodan para que quepan las tres. Un rango de varios días va en dos líneas.
- **Pantalla «Editar la reserva»:** tiene, de arriba abajo:
  - el enlace «← Solicitudes»;
  - el título «Editar la reserva de Bruno»;
  - la etiqueta de estado, el rango y el estudiante con su semestre;
  - «Ítems», con un recuadro por ítem;
  - el botón secundario «Agregar un ítem»;
  - el botón primario «Guardar cambios» y el enlace «Cancelar»;
  - «Cambios», el registro de la reserva.
- **Cada ítem**, según su tipo, lleva su nombre y el enlace «Quitar» a la derecha:
  - **Unidad:** un selector de unidades como tallas (como en el catálogo). La unidad elegida va en negro. Debajo de cada unidad que tiene otra reserva aprobada en ese rango (contando los 30 min) va el primer nombre de quien la tiene. Una unidad ocupada que no está elegida se ve gris y no se elige (CA-4.2.2). Si la elegida choca, debajo va el recuadro del choque con el rango de la otra reserva: «#1 choca con la reserva de Ana (jue 3 dic · 13:00 – 16:00).». Las pendientes no ocupan (RN-17), igual que en la bandeja.
  - **Por cantidad:** un control «−», el número y «+», hasta lo que haya libre.
  - **Kit:** su selector de números, como una unidad.
  - **Espacio:** solo el nombre y «Quitar».
- **Todo junto:** nada se guarda hasta «Guardar cambios», que valida todos los cambios a la vez en la base de datos y deja un solo registro. «Cancelar» descarta los cambios sin preguntar y vuelve a Solicitudes. Un ítem agregado que todavía no se guardó lleva la etiqueta «Nuevo».
- **Agregar un ítem:** se abre en una pantalla, con el enlace «← Editar la reserva de Bruno» y el rango («Libre el jue 3 dic · 09:00 – 13:00»).
  - Tiene las mismas pestañas que el catálogo (Cámaras, Audio, Luces, Otros, Kits, Espacios, DD-08) y tarjetas sin foto, con los nombres en mayúsculas, el selector y el botón «Agregar #4 a la reserva».
  - Muestra lo libre en ese rango con las reglas del catálogo del estudiante, salvo que debajo de cada unidad ocupada dice de quién es. La que ya está en la reserva dice «esta».
  - Al agregar, se vuelve a «Editar la reserva» con el ítem «Nuevo».
- **Último ítem (CA-4.2.3):** si queda un solo ítem, «Quitar» se ve deshabilitado y debajo dice «No puedes quitar el único ítem. Si la reserva ya no sirve, recházala.». En una aprobada, que no se puede rechazar, la segunda frase no va. La API también rechaza una reserva sin ítems.
- **Guardando (DD-05):** el botón dice «Guardando…», está deshabilitado, y ningún otro control de la pantalla se puede usar mientras tanto.
- **Guardada:** se vuelve a Solicitudes con el mensaje de éxito «Guardaste los cambios de la reserva de Bruno.». La tarjeta muestra los ítems nuevos y, si ya no choca, vuelve a ofrecer «Aprobar». Modificar no cambia el estado: la reserva sigue «Pendiente» o «Aprobada».
- **Quién y cuándo (CA-4.2.5, S27):**
  - En la tarjeta y en la fila de la bandeja, debajo del rango y de la nota, una línea gris con el último cambio: «Modificada por Santiago · mié 2 dic · 15:20». Solo aparece si la reserva se modificó.
  - En «Editar la reserva», la sección «Cambios» lista todos los cambios, del más nuevo al más viejo: fecha y hora, quién lo hizo y qué hizo. Por ejemplo: «Quitó KIT Sony PXW-Z90V #1.», «Cambió Grabadora portátil Tascam DR-05 #1 por la #2.», «Agregó Tascam DR-40 #4.», «Envió la solicitud.», «La aprobó.», «La marcó como retirada.».
  - En escritorio, desde 1024 px, «Cambios» va en una columna de 400 px a la derecha.
- **Error al guardar (409, CA-4.2.2):** si otra reserva aprobada tomó la unidad mientras el admin editaba, no se guarda nada.
  - Arriba se ve el mensaje de error con el ítem, el primer nombre y el rango de la otra reserva: «No se guardaron los cambios: la Grabadora portátil Tascam DR-05 #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.».
  - Los cambios del admin siguen en pantalla y las unidades se recargan, con el choque marcado en el ítem.
  - Un fallo de conexión se muestra igual, con «No se pudieron guardar los cambios. Revisa tu conexión y vuelve a intentarlo.».
- **No se puede modificar (CA-4.2.4):** si se abre la edición de una reserva retirada, devuelta, rechazada, no retirada o cancelada (por el enlace directo, o porque cambió de estado), la pantalla se titula «Reserva de Elena».
  - Debajo de los datos, el aviso: «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».».
  - Los ítems se muestran sin selectores, sin «Quitar» y sin «Agregar un ítem», con el botón secundario «Volver a Solicitudes» y el registro de cambios.
  - Si el estado cambia mientras se edita, «Guardar cambios» recibe un 409 con el mismo texto.
- **Fuera de estos wireframes:** cambiar las fechas de la reserva (los criterios solo piden ítems) y los correos al estudiante y a seguridad cuando se modifica una aprobada (S39).
- **Textos nuevos que no están en DESIGN.md:** los títulos de las dos pantallas, «Cambios», «Modificada por…», los mensajes de éxito, de error y de último ítem, y los textos del registro. Se agregan a DESIGN.md con la spec.
