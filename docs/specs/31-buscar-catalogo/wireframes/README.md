# Wireframes · Spec 31 · Buscar en el catálogo (HU-3.8)

Son para la Spec 31 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan un buscador al catálogo del estudiante (S59). Son pantallas del estudiante, así que solo hay wireframes de celular (390 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Tarjeta de equipo», «Lista vacía», «Pantallas del producto · Estudiante») y los wireframes de las Specs [25](../../25-bloqueo-cruzado/wireframes/README.md) y [26](../../26-carrito-vence/wireframes/README.md).

**Datos de ejemplo:**

- Las fechas son `jue 3 dic · 10:00 – 13:00`, y el carrito ya tiene 2 ítems.
- Los productos son del catálogo demo:
  - «tascam» encuentra la Grabadora portátil Tascam DR-05 (3 unidades, la #2 en uso) y la Tascam DR-40 (9 unidades), las dos de Audio;
  - «sony» encuentra seis: Sony PXW-Z90V y Sony VPLL - Converter (Cámaras), Sony Lavalier UWP-D11 y Sony lavalier UWP-V1 (Audio), y KIT Sony PXW-Z90V #1 y #2 (Kits).
- Que la Sony PXW-Z90V #3 esté en uso, la #5 en mantenimiento y la #8 dañada es inventado.

## HU-3.8 · Buscar en el catálogo

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-38--buscar-en-el-catálogo).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo con el buscador vacío | [catalogo-movil.svg](catalogo-movil.svg) | CA-3.8.1, CA-3.8.4 |
| Resultados de «tascam» | [resultados-movil.svg](resultados-movil.svg) | CA-3.8.1 |
| Resultados de «sony» con estados | [resultados-estados-movil.svg](resultados-estados-movil.svg) | CA-3.8.2 |
| Sin resultados | [sin-resultados-movil.svg](sin-resultados-movil.svg) | CA-3.8.3 |
| Texto borrado | [borrada-movil.svg](borrada-movil.svg) | CA-3.8.4 |

**Sin pantalla aparte:**

- Que no importen las mayúsculas ni las tildes (CA-3.8.1). Lo muestra «tascam», que encuentra «Tascam», y también vale para «camara», que encuentra «Cámara», o «FICCION», que encuentra «KIT FICCIÓN Nro. 1».
- Que las unidades dañadas o extraviadas no aparezcan (CA-3.8.2). No se ve en la pantalla porque no están: la Sony PXW-Z90V #8 no está entre las unidades del resultado. La búsqueda usa los mismos datos que las pestañas (`v_unidades_estudiante`, RN-28, S51).
- La pantalla «Texto borrado» es igual a la de partida, y eso es lo que pide CA-3.8.4: la misma pestaña, el mismo carrito y la tarjeta que se veía antes de buscar.

### Decisiones

- **Dónde va el buscador:**
  - entre «Tus fechas» y las pestañas, dentro de la cabecera fija (DD-12), para buscar también después de bajar por el catálogo;
  - es un campo con la etiqueta visible «Buscar en el catálogo» y el texto de ejemplo «Nombre del equipo, kit o espacio», en gris;
  - con texto, el borde pasa a 2 px y aparece a la derecha un botón «×» de 44 px («Borrar la búsqueda» para el lector de pantalla), que lo vacía.
- **Cómo busca:**
  - mientras se escribe, sin botón «Buscar», desde el primer carácter y sin pedir de nuevo al servidor: filtra lo que el catálogo ya cargó para esas fechas;
  - compara el nombre sin mayúsculas, sin tildes y sin espacios de sobra en los extremos; un texto con solo espacios cuenta como vacío;
  - busca en el nombre en el idioma de la pantalla: en inglés, en el nombre en inglés si lo tiene (S50).
- **Resultados:**
  - mientras hay texto, ninguna pestaña está activa y se ven en gris. Tocar una borra la búsqueda y abre esa pestaña;
  - arriba, «2 resultados para «tascam»» («1 resultado para …» si es uno);
  - van en el orden de las pestañas (Cámaras, Audio, Luces, Otros, Kits, Espacios) y, dentro de cada una, en el mismo orden que en ella;
  - cada tarjeta es la misma de su pestaña, con su selector, sus estados («en uso», «mant.», «faltan piezas», «fuera de horario») y su botón, y lleva arriba del nombre la pestaña a la que pertenece, en gris;
  - agregar desde un resultado funciona igual que desde la pestaña, y la barra inferior se actualiza.
- **Sin resultados:** «No hay equipos con «dron» en tus fechas.», debajo «Revisa cómo lo escribiste o mira todo el catálogo.» en gris, y el secundario «Ver todo el catálogo», que borra la búsqueda y vuelve a la pestaña en la que estaba (DESIGN.md, «Lista vacía»).
- **Al borrar el texto,** con «×», con el teclado o con «Ver todo el catálogo», vuelve la pestaña que estaba activa antes de buscar. El carrito no cambia.
- **Lo que no guarda:** la búsqueda no se recuerda al salir del catálogo ni al cambiar las fechas. Al volver, el campo está vacío.
- **Fuera de estos wireframes:**
  - la computadora, que usa la misma estructura con el campo a todo el ancho del catálogo (1200 px) y los resultados en la grilla (DD-11);
  - la versión en inglés, que usa la misma estructura («Search the catalog», «Equipment, kit or space name», «2 results for "tascam"», «No equipment called "dron" in your dates.», «Check the spelling or see the whole catalog.», «See the whole catalog», «Clear search»);
  - buscar por descripción, marca o número de serie, y la búsqueda del panel (HU-4.10).
- **Textos nuevos que no están en DESIGN.md:** la etiqueta, el texto de ejemplo, el nombre del «×», el contador de resultados y los textos de la lista vacía. Se agregan a DESIGN.md con la spec, que además resuelve el pendiente «Dónde va la búsqueda del catálogo del estudiante (S59)». La decisión ya está en el PRD (DD-28).
