# Wireframes · Spec 32 · Buscar en el panel (HU-4.10)

Son para la Spec 32 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan un buscador a tres pantallas del panel: Solicitudes, el catálogo y Cuentas (S60). Hay wireframes de celular (390 px) y, para cada pantalla con su búsqueda, de computadora (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Lista vacía», «Pantallas del producto · Admin») y los wireframes de las Specs [21](../../21-productos-unidades/wireframes/README.md), [25](../../25-bloqueo-cruzado/wireframes/README.md), [29](../../29-reserva-admin/wireframes/README.md) y [31](../../31-buscar-catalogo/wireframes/README.md), cuyo buscador sigue.

**Datos de ejemplo:**

- Hoy es jue 10 dic. Bruno Andrade tiene una reserva pendiente, una aprobada y una retirada.
- Ana Torres y Diego Salazar tienen la Sony PXW-Z90V #4: Ana la pidió suelta, y a Diego se la asignaron dentro del KIT Sony PXW-Z90V #1 (DD-22).
- Los productos y unidades son del catálogo demo. Unas 15 de sus unidades llevan el #3. Sus estados son inventados.
- José Ramírez, Daniela Ortiz y los demás nombres son inventados.

## HU-4.10 · Buscar en el panel

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-410--buscar-en-el-panel).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Solicitudes con «bruno» | [solicitudes-estudiante-movil.svg](solicitudes-estudiante-movil.svg) · [solicitudes-estudiante-escritorio.svg](solicitudes-estudiante-escritorio.svg) | CA-4.10.1 |
| Solicitudes con «Sony PXW-Z90V #4» | [solicitudes-item-movil.svg](solicitudes-item-movil.svg) | CA-4.10.1 |
| Catálogo con «tascam» | [catalogo-nombre-movil.svg](catalogo-nombre-movil.svg) · [catalogo-nombre-escritorio.svg](catalogo-nombre-escritorio.svg) | CA-4.10.2 |
| Catálogo con «#3» | [catalogo-unidad-movil.svg](catalogo-unidad-movil.svg) | CA-4.10.2 |
| Cuentas con «ramirez» | [cuentas-movil.svg](cuentas-movil.svg) · [cuentas-escritorio.svg](cuentas-escritorio.svg) | CA-4.10.3 |
| Sin resultados | [sin-resultados-movil.svg](sin-resultados-movil.svg) | CA-4.10.4 |

**Sin pantalla aparte:** «Sin resultados» se dibuja en Cuentas. Solicitudes y el catálogo usan la misma estructura con sus textos (ver «Decisiones»).

### Decisiones

**En las tres pantallas**

- **El campo:**
  - va debajo del título y antes de los contadores, las pestañas o la lista. En Cuentas, debajo de «Estudiantes (24)», porque ahí se busca en la lista y no en el formulario;
  - tiene la etiqueta visible «Buscar en Solicitudes», «Buscar en el catálogo» o «Buscar en Cuentas», con el borde de 2 px mientras tiene texto y el botón «×» («Borrar la búsqueda», 44 px);
  - en la computadora mide 480 px;
  - funciona como el del catálogo del estudiante (Spec 31, DD-28): filtra mientras se escribe, sin botón, sin importar mayúsculas, tildes ni espacios en los extremos. Solicitudes y Cuentas filtran lo que ya cargaron; el catálogo, que carga una pestaña a la vez, pregunta a la API un momento después de la última pulsación, con «Buscando…» (DD-05).
- **Resultados:** arriba, «3 resultados para «bruno»» («1 resultado para …»). Cada resultado se ve igual que en la lista, con sus acciones.
- **Sin resultados:** un título en negrita, «Revisa cómo lo escribiste o mira …» en gris y un secundario que vacía la búsqueda:
  - Solicitudes: «No hay reservas con «zapata».» · «Ver todas las solicitudes»;
  - catálogo: «No hay productos ni unidades con «zapata».» · «Ver todo el catálogo»;
  - Cuentas: «No hay cuentas con «zapata».» · «Ver todas las cuentas».
- **Al vaciar la búsqueda,** la pantalla vuelve como estaba: la misma pestaña en el catálogo y los contadores en Solicitudes.
- **No se guarda:** al cambiar de sección del panel, el campo vuelve vacío. Después de una acción (aprobar, bloquear…), la búsqueda se mantiene y la lista se recarga con ella.

**Solicitudes**

- Busca en el nombre del estudiante, en la nota de una reserva de profesor (DD-26) y en las etiquetas de los ítems, también en las unidades asignadas dentro de un kit (la #4 de Diego).
- Mientras se busca:
  - los contadores se ocultan, porque cuentan toda la bandeja;
  - se ven las secciones que tienen resultados (Pendientes, Por retirar, Canceladas, Retiradas), con su título y en su orden;
  - las que no tienen resultados no se muestran.
- Las acciones de cada reserva son las de siempre. En la tabla, el primario es «Aprobar», sin nombre, como en la Spec 29.

**Catálogo**

- Mientras se busca, ninguna pestaña está activa y se ven en gris. Tocar una borra la búsqueda y abre esa pestaña.
- Un texto que es `#` seguido de un número («#3», «# 3») busca unidades por número:
  - el título es «Unidades #3 (15)»;
  - cada unidad va en su tarjeta, con su nombre («Tascam DR-40 #3»), su pestaña en gris, su estado («Disponible», «En uso» con «retirada por Ana», «En mantenimiento», «Dañada», «Extraviada») y el enlace «Editar», que abre la pantalla de la unidad;
  - incluye las dañadas y las extraviadas; las dadas de baja no aparecen, como en la pantalla del producto;
  - las estaciones aparecen como «Laboratorio MS-204 · estación 3» (DD-20).
- Cualquier otro texto busca por nombre en productos, kits y espacios de todas las pestañas, con la tarjeta o la fila de siempre.
- Desde 1024 px:
  - por nombre, la tabla de la Spec 21 con los productos que coinciden;
  - por número, una tabla con Unidad, Pestaña, Estado y «Editar».

**Cuentas**

- Busca en el nombre y en el correo: «ramirez» encuentra a José Ramírez por su nombre y a Daniela Ortiz por su correo.
- Las cuentas dadas de baja también aparecen, como en la lista.
- El contador del título, «Estudiantes (24)», sigue contando todas.
- Desde 1024 px, el formulario sigue a la izquierda y el campo va arriba de la tabla.

**Fuera de estos wireframes**

- La versión en inglés, que usa la misma estructura:
  - «Search requests», «Search the catalog», «Search accounts», «Clear search» y «3 results for "bruno"»;
  - «Units #3 (15)», «No bookings with "zapata".», «No products or units with "zapata".» y «No accounts with "zapata".»;
  - «See all requests», «See the whole catalog» y «See all accounts».
- Buscar en el historial de reservas antiguas, que el panel todavía no muestra, por número de serie o por fechas.

**Textos nuevos que no están en DESIGN.md:** las etiquetas, los contadores y los textos sin resultados. Se agregan a DESIGN.md con la spec, que además resuelve el pendiente «Dónde va la búsqueda … del panel (S60)». La decisión ya está en el PRD (DD-29).
