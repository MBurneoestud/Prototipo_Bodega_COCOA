# Wireframes · Spec 29 · Reserva hecha por el admin (HU-4.5)

Criterios CA-4.5.1 a CA-4.5.7 en [docs/backlog/E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md). Reglas: RN-49, S20 y DD-14.

| Estado | Archivos | Criterios |
|---|---|---|
| Solicitudes con «Nueva reserva» | [solicitudes-movil.svg](solicitudes-movil.svg), [solicitudes-escritorio.svg](solicitudes-escritorio.svg) | CA-4.5.6 (entrada) |
| ¿Para quién es? | [para-quien-movil.svg](para-quien-movil.svg) | CA-4.5.6 |
| Para un estudiante: su correo | [para-estudiante-movil.svg](para-estudiante-movil.svg) | CA-4.5.6 |
| Correo de una cuenta bloqueada | [correo-no-sirve-movil.svg](correo-no-sirve-movil.svg) | CA-4.5.6 |
| Para un profesor, sin nota | [nota-vacia-movil.svg](nota-vacia-movil.svg) | CA-4.5.4 |
| Cuentas con «Generar reserva» | [cuentas-movil.svg](cuentas-movil.svg), [cuentas-escritorio.svg](cuentas-escritorio.svg) | CA-4.5.5 |
| Fechas de la reserva para Ana | [fechas-movil.svg](fechas-movil.svg) | CA-4.5.5, CA-4.5.2 |
| Espacio solo para profesores | [espacio-profesores-movil.svg](espacio-profesores-movil.svg) | CA-4.5.3 |
| Revisar y crear | [revisar-movil.svg](revisar-movil.svg) | CA-4.5.1, CA-4.5.4 |
| Choque al crear | [choque-movil.svg](choque-movil.svg) | CA-4.5.2 |
| Reserva creada, ya aprobada | [creada-movil.svg](creada-movil.svg), [creada-escritorio.svg](creada-escritorio.svg) | CA-4.5.1, CA-4.5.7 |
| La ve Ana en «Mis reservas» | [mis-reservas-movil.svg](mis-reservas-movil.svg) | CA-4.5.7 |

## Decisiones

### Dónde se empieza la reserva

- **«Nueva reserva»** es un botón secundario a la derecha del título «Solicitudes», en el celular y en la computadora. Así se resuelve el pendiente de DESIGN.md. No es primario porque en Solicitudes el primario ya es «Aprobar la de …», y DESIGN.md pide uno por pantalla.
- **«Generar reserva»** es un secundario en la tarjeta o la fila de cada cuenta **activa**, entre «Bloquear» y «Dar de baja» (DD-13, DD-14).
  - En el celular va al lado de «Bloquear», y «Dar de baja» baja a la línea siguiente.
  - Las cuentas bloqueadas o dadas de baja no tienen el botón (S20). Así el admin no llega a un error.
  - Desde Cuentas, el flujo abre en «Fechas» con Ana ya elegida, y «← Cuentas» vuelve a Cuentas.

### Elegir para quién es

- **«Nueva reserva»** abre una pantalla con «¿Para quién es?» y dos opciones de radio grandes: «Un estudiante» y «Un profesor».
  - Al elegir una, aparece debajo su único campo.
  - El primario «Elegir las fechas» está deshabilitado hasta que se elige, con la ayuda «Elige para quién es la reserva.».
- **Para un estudiante,** el campo es «Correo institucional del estudiante», con la ayuda «Solo cuentas de estudiante activas.».
  - El correo se comprueba al tocar «Elegir las fechas». Si no sirve, el error va debajo del campo y no se pasa a las fechas.
  - Textos:
    - Correo que no es de ninguna cuenta: «No hay ninguna cuenta con ese correo.».
    - Correo que no es de estudiante (no termina en @estud.usfq.edu.ec, como el de un admin): «Ese correo no es de un estudiante. Usa uno que termina en @estud.usfq.edu.ec.».
    - Cuenta bloqueada: «La cuenta de Bruno Andrade está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.» (es la que se dibuja).
    - Cuenta dada de baja: «La cuenta de Bruno Andrade está dada de baja. No se le puede hacer una reserva.».
- **Para un profesor,** el campo es «Profesor y clase», con la ayuda «Va como nota de la reserva y se ve en Solicitudes.».
  - Vacío no deja seguir y dice debajo «Escribe el profesor y la clase.» (CA-4.5.4).
  - No hay un mensaje arriba: todavía no se intentaba crear nada.
- **Arriba de las fechas, del catálogo y de «Revisar y crear»** queda el recuadro «Reserva para».
  - Para un estudiante: su nombre y, debajo, su correo y su semestre.
  - Para un profesor: la nota y, debajo, «Reserva de profesor».
  - «Cambiar» vuelve a «¿Para quién es?» y conserva las fechas y los ítems.

### Fechas e ítems

- **Las fechas** son el selector del estudiante: los días cerrados se ven y no se eligen (CA-4.5.2). La ayuda dice que rigen el horario y los choques.
  - El primario dice «Ver lo libre en estas fechas», porque no son «tus» fechas.
- **El catálogo** es el del estudiante, con el título «Libre en estas fechas» y la barra inferior «3 ítems · mismas fechas» con el primario «Revisar y crear».
  - Los espacios «Solo profesores y admin» aparecen en las dos clases de reserva (la de un profesor y la de un estudiante), con la etiqueta y «No aparece en el catálogo del estudiante. Tú sí lo puedes incluir.» (RN-32, CA-4.5.3).
  - Un ítem ya agregado tiene el botón negro «En la reserva» y el enlace «Quitar de la reserva».

### Revisar y crear

- **«Revisar y crear»** muestra:
  - las fechas con «Cambiar fechas»;
  - «La reserva · 3 ítems», con «Quitar» en cada uno;
  - la nota.
- **La nota:**
  - En la de un profesor, la nota es la del paso anterior. Se puede corregir, pero no dejar vacía: «El profesor y la clase. No puede quedar vacía.».
  - En la de un estudiante, la nota es opcional: «Nota para la bodega (opcional)».
- **Crear:**
  - Debajo del formulario, la ayuda «Se crea ya aprobada: no pasa por Pendientes.».
  - El primario es «Crear reserva aprobada»; mientras guarda, «Creando reserva…» (DD-05).
  - «Cancelar» descarta todo sin preguntar y vuelve a Solicitudes, o a Cuentas si se empezó ahí.
- **Si al crear una unidad ya no está libre** (CA-4.5.2), la reserva no se crea.
  - Arriba, el mensaje de error de DESIGN.md: «La Sony PXW-Z90V #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas. La reserva no se creó.».
  - El ítem que choca lleva un borde de 3 px y debajo «Ya no está libre de 10:00 a 13:00.».
  - Los demás ítems siguen en pantalla.
  - Un horario fuera de la bodega no se puede elegir en el selector. Si llega a la API, se rechaza con el mismo error que al estudiante.

### La reserva creada

- **Al crear,** se vuelve a Solicitudes con «Creaste la reserva de Prof. López · Cine II. Ya está aprobada: retira el viernes 4 de diciembre desde las 09:00.».
  - Para un estudiante: «Creaste la reserva de Ana Torres. …».
  - La reserva va a «Por retirar» con un borde de 2 px hasta la siguiente acción, como lo recién creado en el catálogo.
- **En Solicitudes,** la reserva de un profesor no tiene estudiante.
  - Su tarjeta o fila se titula con la nota («Prof. López · Cine II») y lleva debajo «Reserva de profesor», donde la de un estudiante lleva el semestre.
  - La primera columna de la tabla pasa a llamarse «Para», porque ahora tiene estudiantes y profesores.
  - Las acciones son las de cualquier aprobada: «Marcar retirada», «Editar unidades» y «No retirada».
- **En «Mis reservas»,** Ana ve la reserva como cualquier otra aprobada (CA-4.5.7):
  - no hay ninguna marca de que la creó la bodega;
  - tiene «Cancelar reserva» y «Puedes cancelar hasta las 13:00, una hora antes de que empiece tu reserva.» (RN-22);
  - la nota del admin se ve como la de cualquier reserva.

### Lo que no se dibuja

- La versión en inglés: tiene la misma estructura.
- El correo de aprobación que recibe Ana: lo decide la spec, con los correos de la Spec 11.
