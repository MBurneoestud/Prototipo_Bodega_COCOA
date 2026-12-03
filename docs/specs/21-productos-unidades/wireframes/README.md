# Wireframes · Spec 21 · Mantener productos y unidades

Son para la Spec 21 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al panel del admin la sección «Catálogo», con cuatro pantallas nuevas: la lista de productos, el formulario de producto (nuevo y editar), la pantalla de un producto con sus unidades y la de editar una unidad, más la confirmación de la baja. Son pantallas del panel, así que hay wireframes de celular (390 px) y, para la lista, el formulario nuevo y el producto, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Campo», «Tarjeta de equipo», «Etiqueta de estado», «Mensaje de éxito», «Mensaje de error», «Estados de la unidad», «Datos y textos» y «Tono de voz»). El cliente pidió un formulario como el de Cuentas (demo del 2 dic, D3): etiqueta arriba, ayuda debajo y los mismos mensajes de error por campo.

Datos de ejemplo del catálogo demo: la Grabadora portátil Tascam DR-05 (Audio, unidades #1 a #3, dos fotos) y la Tascam DR-40, que es el ejemplo de CA-2.2.7. El producto que se crea, «Zoom H6», es inventado, porque un producto nuevo no puede estar en el catálogo. Los productos por cantidad (DD-09) son los soportes Avenger, en la pestaña Luces.

## HU-2.2 · Mantener productos y unidades

Historia y criterios: [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-22--mantener-productos-y-unidades).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo | [catalogo-movil.svg](catalogo-movil.svg) · [catalogo-escritorio.svg](catalogo-escritorio.svg) | CA-2.2.1 |
| Nuevo producto | [nuevo-producto-movil.svg](nuevo-producto-movil.svg) · [nuevo-producto-escritorio.svg](nuevo-producto-escritorio.svg) | CA-2.2.1, CA-2.2.8, CA-2.2.9 |
| Producto creado | [creado-movil.svg](creado-movil.svg) | CA-2.2.1, CA-2.2.8 |
| Producto | [producto-movil.svg](producto-movil.svg) · [producto-escritorio.svg](producto-escritorio.svg) | CA-2.2.2, CA-2.2.3, CA-2.2.9 |
| Unidad agregada | [unidad-agregada-movil.svg](unidad-agregada-movil.svg) | CA-2.2.2 |
| Editar unidad | [editar-unidad-movil.svg](editar-unidad-movil.svg) | CA-2.2.3, CA-2.2.7 |
| Confirmar la baja | [confirmar-baja-movil.svg](confirmar-baja-movil.svg) | CA-2.2.4 |
| Unidad dada de baja | [dada-de-baja-movil.svg](dada-de-baja-movil.svg) | CA-2.2.4 |
| Editar producto (dos fotos) | [editar-producto-movil.svg](editar-producto-movil.svg) | CA-2.2.5, CA-2.2.7 |

CA-2.2.6 (un estudiante que intenta crear, editar o cambiar el estado) no tiene pantalla. El estudiante no tiene acceso a `/admin/catalogo`: ve «Acceso denegado», como en el resto del panel. La base de datos rechaza la escritura con las políticas de la migración 001 (S54), y se comprueba con una verificación.

CA-2.2.7 también pide que las reservas existentes sigan apuntando a la misma unidad. Eso no se ve en pantalla: se comprueba en la base de datos.

### Decisiones

- **Barra del panel en el celular (dos filas):** arriba, el logo reducido y «Salir»; debajo, «Solicitudes», «Catálogo» y «Cuentas», con el activo en negrita y subrayado. Cabe desde 320 px sin achicar textos. En la computadora, una sola fila: «Catálogo» va entre «Solicitudes» y «Cuentas». Esto cambia DD-10 y DD-15 y se registra en el PRD.
- **Catálogo (lista):**
  - El título es «Catálogo» y debajo va el botón primario «Nuevo producto».
  - Siguen las pestañas Cámaras, Audio, Luces y Otros (DD-08), sin Kits ni Espacios, que llegan con HU-2.3 y HU-2.4. Empieza en Cámaras.
  - En el celular, cada producto es una tarjeta que se toca entera para abrirlo: foto pequeña (o «Sin foto», DD-07), nombre, categoría, unidades («3 unidades · 1 en mantenimiento») y, si tiene nivel, la etiqueta «Nivel 2».
  - Orden alfabético. Las unidades dadas de baja no cuentan en el total.
  - En escritorio, desde 1024 px, una tabla con Foto, Producto, Categoría, Nivel, Unidades y «Ver producto».
- **Productos por cantidad (DD-09):** aparecen en la lista con «Por cantidad · 18», y se editan sus datos (nombre, descripción, categoría, nivel y fotos). Cambiar la cantidad o crear un producto por cantidad queda fuera de esta spec y se anota como pendiente.
- **Formulario de producto:** el mismo para «Nuevo producto» y «Editar Tascam DR-40». Los campos, en este orden:
  - «Nombre»;
  - «Nombre en inglés (opcional)», con «Si lo dejas vacío, en inglés se ve el nombre en español.» (S50);
  - «Descripción»;
  - «Descripción en inglés (opcional)»;
  - «Categoría», una lista con las categorías del catálogo y debajo «Se ve en la pestaña Audio.»;
  - «Nivel», con «Sin nivel», «Nivel 1», «Nivel 2» y «Nivel 3», y debajo «Nivel mínimo para reservarlo, de 1 a 3. Por ahora no impide ninguna reserva.» (S55);
  - «Fotos (máximo dos)», con dos casillas: «Agregar foto» o la foto con «Quitar». La primera es la principal;
  - solo al crear, «Número de unidades», de 1 a 50, con «Se numeran #1, #2… y quedan «Disponible». El número de serie se pone en cada unidad.».

  Son obligatorios el nombre, la descripción, la categoría y, al crear, el número de unidades. Mientras guarda, el botón dice «Creando…» o «Guardando…» (DD-05). En escritorio, el formulario va en una columna de 480 px centrada (DD-11).
- **Fotos (CA-2.2.5, RN-34):** con dos fotos, «Agregar otra foto» se ve deshabilitado y debajo va el aviso «Cada producto tiene como máximo dos fotos. Quita una para agregar otra.». La API también rechaza una tercera. Los productos del demo que traen tres fotos muestran las dos primeras (S13).
- **Pantalla del producto:**
  - Arriba van «← Catálogo», las fotos, el nombre, «categoría · pestaña», la etiqueta de nivel («Sin nivel» si no tiene), la descripción y el botón secundario «Editar producto».
  - Debajo, «Unidades (3)»: cada unidad con su número, su serie (o «Sin número de serie»), la etiqueta de estado y «Editar».
  - Al final, «Agregar unidad», con «Número de serie (opcional)» y el botón secundario «Agregar la unidad #4», que ya dice qué número recibirá.
  - En escritorio, desde 1024 px, los datos van en una columna de 400 px a la izquierda y las unidades en una tabla a la derecha.
- **Número de unidad (S53):** una unidad nueva recibe el número siguiente al mayor del producto, contando las dadas de baja. Así un número nunca se vuelve a usar.
- **Estados de la unidad (RN-27):**
  - las etiquetas son «Disponible», «En uso», «Mantenimiento», «Dañado» y «Extraviado», con los pares de color de DESIGN.md;
  - «En uso» lo calcula el sistema y dice quién la tiene retirada («retirada por Elena»);
  - en «Editar unidad», el estado se elige con cuatro opciones (Disponible, Mantenimiento, Dañado y Extraviado), nunca «En uso», y debajo dice «“En uso” lo pone el sistema mientras la unidad está retirada. No se elige.».
- **Editar unidad:** tiene «← Tascam DR-40», el título «Tascam DR-40 #2», cuántas reservas tiene, el campo «Número de serie», el estado y los botones «Guardar cambios» y «Cancelar». Abajo, separado, el enlace «Dar de baja la unidad». Cambiar la serie no cambia el número ni las reservas (CA-2.2.7). Con 200, vuelve al producto con «Guardaste los cambios de la unidad #2.».
- **Dar de baja (CA-2.2.4, S49):**
  - Se confirma en una pantalla, como «Confirmar baja» de Cuentas (Spec 06). Dice qué pasa: «Deja de aparecer en todos los catálogos y no se puede reservar. Sus 6 reservas pasadas y su historial se conservan.», y «La baja es definitiva.». El botón primario es «Dar de baja la #3», con el enlace «Cancelar».
  - Una unidad que está en una reserva pendiente, aprobada o retirada que todavía no terminó no se da de baja: «La #3 está en la reserva de Ana del jue 3 dic. Cámbiala en esa reserva antes de darla de baja.».
  - Después de la baja, la unidad sale de la lista y del total, y al final queda la línea gris «Dadas de baja: #3».
- **Mensajes de éxito:**
  - «Creaste Zoom H6 con 4 unidades. Ya se ve en la pestaña Audio.»
  - «Agregaste la unidad #4 de Grabadora portátil Tascam DR-05.»
  - «Diste de baja la unidad #3 de Grabadora portátil Tascam DR-05.»
  - «Guardaste los cambios de Tascam DR-40.»
  - La unidad recién agregada se resalta con borde de 2 px hasta la siguiente acción.
- **Fuera de estos wireframes:** dar de baja un producto entero (los criterios solo piden la baja de unidades), kits (HU-2.3), espacios (HU-2.4), la búsqueda (HU-4.10) y la cantidad de los productos por cantidad.
- **Textos nuevos que no están en DESIGN.md:** los títulos y campos de las pantallas, las ayudas y los mensajes de arriba. Se agregan a DESIGN.md con la spec.
