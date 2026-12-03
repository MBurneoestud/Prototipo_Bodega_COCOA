# Wireframes · Spec 23 · Mantener espacios

Son para la Spec 23 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan a la sección «Catálogo» del panel (DD-18, Spec 21) la pestaña Espacios, el formulario de espacio (nuevo y editar) y la pantalla de un espacio con sus estaciones. También cambian la tarjeta de un espacio con estaciones en el catálogo del estudiante (Spec 08). Las pantallas del panel tienen wireframes de celular (390 px) y, para la lista, el formulario y el laboratorio, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto», «Campo», «Tarjeta de equipo», «Etiqueta de estado», «Mensaje de éxito», «Estados de la unidad», «Datos y textos» y «Tono de voz») y los wireframes de las Specs [21](../../21-productos-unidades/wireframes/README.md) y [22](../../22-kits/wireframes/README.md).

Datos de ejemplo: los cinco espacios del Excel del cliente que crea la migración 001 (S52): Estudio de TV, Estudio Podcast, H104, Laboratorio MS-204 y Sala de sonido. El Estudio de TV es el ejemplo de CA-2.4.2 y el Laboratorio MS-204, el de CA-2.4.4. Ningún espacio tiene foto. Las tres estaciones del laboratorio son inventadas, porque el cliente todavía no dijo cuántas tiene (revisión de catálogos, pregunta 11).

## HU-2.4 · Mantener espacios

Historia y criterios: [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-24--mantener-espacios).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo, pestaña Espacios | [espacios-movil.svg](espacios-movil.svg) · [espacios-escritorio.svg](espacios-escritorio.svg) | CA-2.4.1, CA-2.4.2 |
| Editar espacio | [editar-espacio-movil.svg](editar-espacio-movil.svg) · [editar-espacio-escritorio.svg](editar-espacio-escritorio.svg) | CA-2.4.1, CA-2.4.2 |
| Espacio guardado | [espacio-guardado-movil.svg](espacio-guardado-movil.svg) | CA-2.4.1, CA-2.4.2 |
| Laboratorio con estaciones | [laboratorio-movil.svg](laboratorio-movil.svg) · [laboratorio-escritorio.svg](laboratorio-escritorio.svg) | CA-2.4.4 |
| Estación agregada | [estacion-agregada-movil.svg](estacion-agregada-movil.svg) | CA-2.4.4 |
| Catálogo del estudiante, pestaña Espacios | [catalogo-estudiante-movil.svg](catalogo-estudiante-movil.svg) | CA-2.4.2, CA-2.4.4 |

CA-2.4.3 (un estudiante que envía por la API una solicitud con un espacio solo para profesores y admin) no tiene pantalla. Ya lo cubre la Spec 09 (CA-09.5), con el 400 «Ese espacio no se puede reservar desde tu cuenta.».

CA-2.4.2 también dice que el espacio «sigue disponible para las reservas que hace el admin (HU-4.5)». Esa pantalla todavía no existe. Aquí solo se ve en el texto de ayuda de la casilla y en la pantalla del espacio.

### Decisiones

- **Pestaña Espacios:**
  - En el catálogo del panel se agrega la pestaña Espacios, después de Kits. Con las seis pestañas (DD-08), la fila se ve igual que en el catálogo del estudiante.
  - Con Espacios activa, el botón primario dice «Nuevo espacio».
  - En el celular, cada espacio es una tarjeta que se toca entera: foto (o «Sin foto», DD-07), nombre, estaciones («3 estaciones» o «Sin estaciones») y, si corresponde, la etiqueta «Solo profesores y admin». Van en orden alfabético, y los espacios de baja no aparecen.
  - En escritorio, desde 1024 px, va una tabla con Foto, Espacio, Estaciones, «Quién lo reserva» («Estudiantes, profesores y admin» o la etiqueta) y «Ver espacio».
- **Formulario de espacio:** es el mismo para «Nuevo espacio» y «Editar Estudio de TV», con una columna como los de producto y kit. Los campos, en este orden:
  - «Nombre», el único obligatorio: «Escribe el nombre del espacio.». Dos espacios no tienen el mismo nombre (`spaces.name` es único): «Ya hay un espacio con ese nombre.»;
  - «Nombre en inglés (opcional)», con «Si lo dejas vacío, en inglés se ve el nombre en español.» (S50). A diferencia del kit, el nombre de un espacio se traduce («TV Studio»);
  - «Descripción (opcional)» y «Descripción en inglés (opcional)»;
  - «Foto (opcional)», una sola foto, porque `spaces` tiene un solo `image_path`;
  - la casilla «Solo para profesores y admin», con la ayuda «No aparece en el catálogo del estudiante y no se puede reservar desde una cuenta de estudiante. Tú sí lo puedes incluir en las reservas que haces.» (RN-32).

  El botón primario dice «Crear espacio» o «Guardar cambios», y debajo va el enlace «Cancelar». Mientras guarda, dice «Creando…» o «Guardando…» (DD-05). Las estaciones no van en el formulario.
- **Pantalla del espacio:**
  - Arriba van «← Catálogo», la foto, el nombre, «Espacio · pestaña Espacios», quién lo reserva, la descripción y el botón secundario «Editar espacio».
  - Quién lo reserva: «Lo reservan estudiantes, profesores y admin.», o la etiqueta «Solo profesores y admin» con «No aparece en el catálogo del estudiante. Lo puedes incluir en las reservas que haces.».
  - Debajo, «Estaciones (N)», con la ayuda «Cada estación se reserva sola, como una unidad, y el espacio completo va aparte (RN-33).». Sin estaciones: «Este espacio no tiene estaciones. Agrégalas si se reservan por separado.».
  - Al final, «Agregar estación», con «Número de serie (opcional)» y el botón secundario «Agregar la estación 4», que ya dice qué número recibirá.
  - En escritorio, desde 1024 px, los datos van en una columna de 400 px a la izquierda y las estaciones en una tabla a la derecha, como la pantalla de producto.
- **Estaciones (RN-33):**
  - Todo espacio puede tener estaciones, no solo los laboratorios.
  - Cada estación es una unidad (`assets` con `space_id`) de un producto propio del espacio, «Estación · Laboratorio MS-204», que se crea con la primera estación. Ese producto no aparece en las pestañas de equipos, ni del panel ni del estudiante.
  - Las estaciones se numeran como las unidades (S53): la nueva recibe el número siguiente, contando las de baja.
  - Cada fila lleva «Estación N», la serie (o «Sin número de serie»), la etiqueta de estado (RN-27) y «Editar». «Editar» abre la pantalla de unidad de la Spec 21, con su serie, su estado y «Dar de baja la unidad».
- **Catálogo del estudiante (CA-2.4.4):**
  - La tarjeta de un espacio con estaciones lleva el selector como tallas de la «Tarjeta de equipo», con la etiqueta «Qué reservas»: «Completo» (el espacio entero) y «Est. 1», «Est. 2»… (cada estación).
  - Una estación en mantenimiento se ve pero no se elige, y dice «mant.».
  - El botón nombra lo elegido: «Agregar estación 2 a la reserva» o «Agregar el espacio completo a la reserva».
  - En la reserva, la bandeja y los correos, la estación va como «Laboratorio MS-204 · estación 2».
  - Un espacio sin estaciones sigue como en la Spec 08, sin selector.
- **Mensajes de éxito:**
  - «Creaste Sala de edición. Ya se ve en la pestaña Espacios.», con el espacio resaltado con borde de 2 px en la lista.
  - «Guardaste los cambios de Estudio de TV.» Si se marcó la casilla, sigue «Ya no aparece en el catálogo del estudiante.»; si se desmarcó, «Ya aparece en el catálogo del estudiante.».
  - «Agregaste la estación 4 del Laboratorio MS-204.» La estación nueva se resalta con borde de 2 px hasta la siguiente acción.
- **Reservas existentes:** marcar un espacio como solo para profesores y admin no cambia las reservas que ya lo tienen. Una solicitud pendiente de un estudiante con ese espacio la decide el admin en la bandeja.
- **Fuera de estos wireframes:**
  - el bloqueo cruzado entre el espacio completo y sus estaciones (S2, HU-3.2, CA-3.2.6);
  - cambiar el estado del espacio (mantenimiento o baja) y borrarlo;
  - la reserva del admin con espacios solo para profesores (HU-4.5);
  - el error de validación, que ningún criterio pide y sigue el patrón del formulario de producto.
- **Textos nuevos que no están en DESIGN.md:** los títulos, campos, ayudas y mensajes de arriba, y el selector «Qué reservas» de la tarjeta del espacio. Se agregan a DESIGN.md con la spec. La pestaña Espacios del panel y las estaciones amplían DD-18 y se registran en el PRD con la spec.
