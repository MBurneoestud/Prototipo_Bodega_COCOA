# Wireframes · Spec 22 · Mantener kits

Son para la Spec 22 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan a la sección «Catálogo» del panel (DD-18, Spec 21) la pestaña Kits, el formulario de kit (nuevo y editar) y la pantalla de un kit con su contenido. Son pantallas del panel, así que hay wireframes de celular (390 px) y, para la lista y el formulario nuevo, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Campo», «Mensaje de éxito», «Mensaje de error», «Datos y textos» y «Tono de voz») y los wireframes de la [Spec 21](../../21-productos-unidades/wireframes/README.md).

Datos de ejemplo del catálogo demo: los cinco kits (`kits` y `kit_items`). El kit que se crea, «KIT Sony PXW-Z90V #3», es el de CA-2.3.1: un Sony PXW-Z90V y un Trípode Manfrotto MVH500A, como los kits #1 y #2. Para separar (CA-2.3.2) se usa «KIT Sony PXW-Z90V #1» con un lente añadido, el Sony VPLL - Converter (Óptica). En el demo ese kit no trae lente.

## HU-2.3 · Mantener kits

Historia y criterios: [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-23--mantener-kits).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo, pestaña Kits | [kits-movil.svg](kits-movil.svg) · [kits-escritorio.svg](kits-escritorio.svg) | CA-2.3.1 |
| Nuevo kit | [nuevo-kit-movil.svg](nuevo-kit-movil.svg) · [nuevo-kit-escritorio.svg](nuevo-kit-escritorio.svg) | CA-2.3.1 |
| Nuevo kit con errores | [nuevo-kit-error-movil.svg](nuevo-kit-error-movil.svg) | CA-2.3.3 |
| Kit creado | [kit-creado-movil.svg](kit-creado-movil.svg) | CA-2.3.1 |
| Kit | [kit-movil.svg](kit-movil.svg) | CA-2.3.2 |
| Editar kit (separar) | [editar-kit-movil.svg](editar-kit-movil.svg) | CA-2.3.2 |
| Kit separado | [kit-separado-movil.svg](kit-separado-movil.svg) | CA-2.3.2 |

CA-2.3.2 también dice que el lente «se puede reservar suelto». En el panel, eso se ve en el mensaje y en la línea «Ya no está en el kit». En el catálogo del estudiante no cambia nada visible: el lente ya aparecía en su pestaña. Lo que cambia es que reservar el kit ya no ocupa una unidad del lente (S1). Se comprueba en la base de datos.

### Decisiones

- **Un componente es un producto con su cantidad (S1):** no es una unidad concreta, como en el catálogo demo (`kit_items.asset_id` vacío). Las unidades se asignan al aprobar cada reserva. La pantalla del kit lo dice: «Las unidades se asignan al aprobar cada reserva.». Elegir unidades fijas para un kit queda fuera de esta spec.
- **Pestaña Kits:**
  - En el catálogo del panel se agrega la pestaña Kits, después de Otros. En el celular caben las cinco pestañas en una fila.
  - Con Kits activa, el botón primario dice «Nuevo kit». En las demás pestañas sigue diciendo «Nuevo producto», así que hay un solo botón primario por pantalla.
  - En el celular, cada kit es una tarjeta que se toca entera: foto (o «Sin foto», DD-07), su nombre propio y «2 productos · 2 piezas». Van en orden alfabético.
  - En escritorio, desde 1024 px, va una tabla con Foto, Kit, Contenido (con la cantidad delante y cortada con «…»), Piezas y «Ver kit».
  - Si el demo repite un producto en varias filas de `kit_items` (el kit ikan tiene tres filas del Onyx), se muestra sumado: «3 × Onyx Half x 1 Bi-Color LED».
- **Formulario de kit:** es el mismo para «Nuevo kit» y «Editar KIT Sony PXW-Z90V #1», con una columna como el de producto. Los campos, en este orden:
  - «Nombre», con la ayuda «Un nombre propio, con el modelo: «KIT Sony PXW-Z90V #3». No uno genérico («Kit foto estudio»).» (RN-31). No lleva nombre en inglés, porque es un nombre propio y se ve igual en los dos idiomas.
  - «Descripción (opcional)» y «Descripción en inglés (opcional)» (RN-42). Un kit del demo no tiene descripción.
  - «Foto (opcional)», una sola foto, porque `kits` tiene una sola imagen.
  - «Componentes (N)», con la ayuda «Lo que trae el kit. Las unidades concretas se eligen al aprobar cada reserva.». Cada componente se muestra con su nombre, su categoría, la cantidad con «−» y «+» (de 44 px, como DD-09) y «Quitar».
  - «Agregar un producto», una lista con los productos del catálogo, y el botón secundario «Agregar componente». Si el producto ya está en el kit, no se repite: se le sube la cantidad.
  - El botón primario dice «Crear kit» o «Guardar cambios», y debajo va el enlace «Cancelar». Mientras guarda, el botón dice «Creando kit…» o «Guardando…» (DD-05). En escritorio, el formulario va en una columna de 480 px centrada (DD-11).
- **Lo que falta (CA-2.3.3):**
  - Arriba, un mensaje de error que nombra lo que falta: «Falta el nombre y al menos un componente. El kit no se creó.». Si falta solo uno: «Falta el nombre.» o «Falta al menos un componente.».
  - En cada campo, su mensaje: «Escribe el nombre del kit.» y «Agrega al menos un componente.».
  - Lo mismo vale al editar: un kit no se guarda sin nombre ni sin componentes. La API valida lo mismo y responde 400.
- **Separar (CA-2.3.2, RN-31):**
  - Separar es editar el kit, tocar «Quitar» en un componente y guardar. No hay una acción aparte.
  - Antes de guardar, el componente quitado deja una línea gris «Quitaste Sony VPLL - Converter. Se quita del kit al guardar.» con «Deshacer».
  - No hay pantalla de confirmación, porque el cambio se deshace volviendo a agregar el producto.
- **Reservas existentes:** una reserva guarda el kit (`kit_id`), no su contenido. Las reservas del kit que todavía no se retiraron se preparan con el contenido que tenga al retirarlas. Avisar al admin de esas reservas queda fuera de esta spec.
- **Nombre repetido:** dos kits no tienen el mismo nombre (sin distinguir mayúsculas). Si ya existe, el campo dice «Ya hay un kit con ese nombre. Cambia el número o el modelo.».
- **Pantalla del kit:**
  - Arriba van «← Catálogo», la foto, el nombre, «Kit · pestaña Kits», la descripción y el botón secundario «Editar kit».
  - Debajo, «Contenido (N)», con cada componente como «1 × Sony PXW-Z90V» y su categoría.
- **Mensajes de éxito:**
  - «Creaste KIT Sony PXW-Z90V #3 con 2 productos. Ya se ve en la pestaña Kits.» El kit nuevo se resalta con borde de 2 px hasta la siguiente acción, como la unidad agregada de la Spec 21.
  - «Guardaste los cambios de KIT Sony PXW-Z90V #1. Sony VPLL - Converter ya se puede reservar suelto.» Si no se quitó nada, solo la primera oración. Debajo del contenido queda la línea gris «Ya no está en el kit: Sony VPLL - Converter.» hasta salir de la pantalla.
- **Fuera de estos wireframes:**
  - borrar un kit entero, porque los criterios solo piden crear, editar y separar;
  - asignar unidades fijas a un kit, y editar un kit que ya tenga alguna (`kit_items.asset_id`; ninguno del demo);
  - el nombre en inglés del kit (`kits.name_en` queda vacío y en inglés se ve el nombre propio, S50);
  - el bloqueo cruzado entre kits y componentes (HU-3.2, CA-3.2.5);
  - el estado y la disponibilidad del kit en el panel;
  - espacios (HU-2.4).
- **Textos nuevos que no están en DESIGN.md:** los títulos y campos de estas pantallas, las ayudas y los mensajes de arriba. Se agregan a DESIGN.md con la spec. La pestaña Kits en el catálogo del panel amplía DD-18 y se registra en el PRD con la spec.
