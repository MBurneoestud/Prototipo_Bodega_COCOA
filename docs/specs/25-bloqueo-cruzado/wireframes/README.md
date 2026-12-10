# Wireframes · Spec 25 · Bloqueo cruzado entre kits, unidades, espacios y estaciones

Son para la Spec 25 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Cierran HU-3.2 con lo que quedó fuera del recorte del 2 dic (CA-3.2.5 y CA-3.2.6):

- un kit choca con las unidades sueltas de sus componentes, y al revés (S1);
- el espacio completo choca con sus estaciones, y al revés (S2).

Cambian la tarjeta de kit y la de espacio del catálogo del estudiante (Specs 08 y 23) y la bandeja del admin (Specs 10, 19 y 20). Las pantallas de la bandeja tienen wireframes de celular (390 px) y de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Tarjeta de equipo», «Pantallas del producto», «Tabla de solicitudes» y «Datos y textos») y los wireframes de las Specs [08](../../08-catalogo-disponible/wireframes/README.md), [20](../../20-modificar-reserva/wireframes/README.md) y [23](../../23-espacios/wireframes/README.md).

**Datos de ejemplo:**

- Los kits, productos y unidades son del catálogo demo: KIT Sony PXW-Z90V #1 y #2 (1 × Sony PXW-Z90V y 1 × Trípode Manfrotto MVH500A), KIT GODOX foto estudio #1, 8 Sony PXW-Z90V y 6 trípodes.
- Para que al KIT Sony PXW-Z90V le falte un trípode, se supone que los seis trípodes están en reservas aprobadas en esas fechas.
- Las tres estaciones del Laboratorio MS-204 son las de los wireframes de la Spec 23.
- Los estudiantes y sus reservas son inventados.
- La barra del panel tiene los cuatro enlaces de DD-21 (Spec 24). Si esta spec se implementa antes, el enlace «Horario» no aparece.

## HU-3.2 · Ver lo disponible en mis fechas

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-32--ver-lo-disponible-en-mis-fechas). CA-3.2.1 a CA-3.2.4 y CA-3.2.7 ya los cubre la Spec 08.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Kit sin piezas libres | [kit-sin-piezas-movil.svg](kit-sin-piezas-movil.svg) | CA-3.2.5 |
| Unidad asignada a un kit aprobado | [unidad-en-kit-movil.svg](unidad-en-kit-movil.svg) | CA-3.2.5 |
| Una estación aprobada bloquea el espacio completo | [estacion-ocupada-movil.svg](estacion-ocupada-movil.svg) | CA-3.2.6 |
| El espacio completo bloquea sus estaciones | [completo-ocupado-movil.svg](completo-ocupado-movil.svg) | CA-3.2.6 |
| Bandeja: aprobada con un kit y sus unidades | [bandeja-kit-movil.svg](bandeja-kit-movil.svg) · [bandeja-kit-escritorio.svg](bandeja-kit-escritorio.svg) | CA-3.2.5 |
| Bandeja: choques entre kit, unidad y espacio | [choque-cruzado-movil.svg](choque-cruzado-movil.svg) · [choque-cruzado-escritorio.svg](choque-cruzado-escritorio.svg) | CA-3.2.5, CA-3.2.6 |

Los dos estados de la bandeja no salen literalmente de los criterios. Muestran de dónde sale «una unidad asignada a un kit aprobado» (CA-3.2.5) y que el bloqueo cruzado también impide aprobar dos reservas que se pisan (RN-18, S35).

### Decisiones

- **Asignación de las unidades de un kit (opción A, aprobada por el usuario):**
  - Al aprobar una reserva con un kit, el servidor asigna una unidad concreta a cada pieza de cada componente, en la misma transacción que la aprobación.
  - Si `kit_items.asset_id` ya tiene una unidad, se usa esa (S1). Si no, se toman las unidades libres en el rango por número, primero las que no están en otra solicitud pendiente. Los ítems por cantidad del kit se descuentan de lo libre.
  - El admin no las elige. Las ve en la bandeja debajo del kit, una por línea y en gris («Sony PXW-Z90V #3», «Trípode Manfrotto MVH500A #2»). También las ve en «Editar la reserva» (DD-17). El estudiante y los correos solo nombran el kit.
  - Una reserva pendiente no tiene unidades asignadas y no bloquea nada (RN-17).
- **Cuándo un kit no se puede agregar (CA-3.2.5):**
  - en el rango, a algún componente no le quedan unidades libres suficientes, o cantidad libre suficiente si es por cantidad;
  - cuenta como ocupada una unidad en una reserva aprobada o retirada, suelta o asignada a un kit, o en mantenimiento. Las dañadas, extraviadas y de baja ya no se ven (RN-28).
- **Tarjeta de un kit sin piezas:**
  - lleva la píldora gris «faltan piezas» al lado del nombre;
  - debajo de cada línea de «Incluye» que no alcanza va «! ninguno libre en tus fechas», o «! solo 1 libre en tus fechas» si el kit pide más de las que quedan;
  - el botón deshabilitado dice «Falta una pieza en tus fechas».

  Un kit que choca con otra reserva del mismo kit sigue como hoy, con «en uso» y «En uso en tus fechas».
- **Unidad dentro de un kit aprobado:** se ve «en uso», como cualquier unidad ocupada (S17). El estudiante no ve que está en un kit.
- **Espacio y estaciones (CA-3.2.6):**
  - con una estación aprobada en el rango, «Completo» se ve gris con «en uso» y no se elige, y las demás estaciones siguen libres;
  - con el espacio completo aprobado, se ven «en uso» «Completo» y todas las estaciones, la tarjeta lleva la píldora «en uso» y el botón deshabilitado dice «En uso en tus fechas».

  Un espacio sin estaciones sigue como hoy.
- **Bandeja, choques nuevos** (con la estructura de los de hoy: icono, texto y sin «Aprobar», S35):
  - de una unidad con un kit aprobado: «Sony PXW-Z90V #3 choca con el KIT Sony PXW-Z90V #1 de la reserva de Ana»;
  - de una estación con el espacio completo: «Laboratorio MS-204 · estación 2 choca con el Laboratorio MS-204 completo de la reserva de Carla». Al revés: «Laboratorio MS-204 completo choca con la estación 2 de la reserva de Diego»;
  - de un kit sin piezas: «Al KIT Sony PXW-Z90V #2 le falta un Trípode Manfrotto MVH500A libre en esas fechas».

  «Editar unidades» y «Rechazar» siguen como en la Spec 20.
- **El espacio completo en la bandeja:** un espacio con estaciones se nombra «Laboratorio MS-204 (completo)» en la bandeja, en Mis reservas y en los correos, para no confundirlo con una estación. Un espacio sin estaciones sigue solo con su nombre.
- **Fuera de estos wireframes:**
  - cambiar a mano las unidades asignadas a un kit: «Editar unidades» (Spec 20) no las toca, así que para cambiarlas el admin quita el kit y lo vuelve a agregar;
  - las unidades fijas de un kit (`kit_items.asset_id`), que el panel todavía no edita (Spec 22);
  - la versión en inglés, que usa la misma estructura.
- **Textos nuevos que no están en DESIGN.md:** la píldora «faltan piezas», la nota «ninguno libre en tus fechas», el botón «Falta una pieza en tus fechas», los tres choques nuevos, «(completo)» y las unidades asignadas debajo del kit. Se agregan a DESIGN.md con la spec.
