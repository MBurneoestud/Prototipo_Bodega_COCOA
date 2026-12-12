- **Historia:** HU-3.8 · Buscar en el catálogo (CA-3.8.1 a CA-3.8.4). **Reglas:** RN-28, RN-42. **Supuestos:** S17, S50, S51, S59. **Decisiones:** DD-05, DD-08, DD-11, DD-12, DD-28. Idea del equipo, no del cliente (D9): el cliente la valida.
- **Objetivo:** que el estudiante encuentre un producto, un kit o un espacio por su nombre, en todas las pestañas a la vez, sin salir de sus fechas ni perder su carrito.
- **Depende de:**
  - la Spec 08: `GET /api/catalogo` y sus pestañas;
  - la Spec 17: la cabecera fija del catálogo;
  - las Specs 22 y 23: las tarjetas de kit y de espacio.
- **Pantallas:** wireframes aprobados en `docs/specs/31-buscar-catalogo/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración ni rutas nuevas:** la búsqueda filtra en el cliente el catálogo que ya cargó `GET /api/catalogo` para esas fechas. Así respeta los mismos estados y exclusiones que las pestañas (CA-3.8.2, RN-28, S51).

### Reglas

**Dominio del cliente (`client/src/catalogo/busqueda.js`, funciones puras)**

- **DEBE** exportar `normalizarBusqueda(texto)`: sin espacios en los extremos, en minúsculas y sin tildes ni diéresis (`normalize("NFD")` y quitar las marcas). «  Cámara » → «camara», «FICCIÓN» → «ficcion». Un texto vacío o de solo espacios → «».
- **DEBE** exportar `buscarEnCatalogo(pestanas, texto, idioma)`, que devuelve `[{ pestana, item }]`:
  - con `normalizarBusqueda(texto)` vacío, `[]`;
  - incluye cada ítem cuyo nombre normalizado contiene el texto normalizado. El nombre es el del idioma (`nombreEnIdioma(item.nombre, item.nombreEn)`; sin `nombreEn`, el español, S50);
  - recorre las pestañas en el orden de DD-08 (`camaras`, `audio`, `luces`, `otros`, `kits`, `espacios`) y, dentro de cada una, respeta su orden;
  - no cambia los ítems: cada uno llega con sus unidades y sus estados tal como vino de la API.
- **NO DEBE** buscar en la descripción, la marca, la serie ni el contenido de los kits.

**Cliente (`client/src/pantallas/Catalogo.jsx`)**

- **DEBE** agregar el campo de búsqueda entre «Tus fechas» y las pestañas, dentro de `catalogo__cabecera` (DD-12):
  - `<input type="search">` con la etiqueta visible «Buscar en el catálogo» y el texto de ejemplo «Nombre del equipo, kit o espacio»;
  - con texto, el borde de 2 px y, a la derecha, un botón «×» de 44 px con `aria-label` «Borrar la búsqueda»;
  - filtra en cada pulsación, sin botón y sin pedir nada al servidor.
- **DEBE**, mientras la búsqueda no está vacía:
  - recordar la pestaña que estaba activa al empezar;
  - dejar todas las pestañas con `aria-selected="false"` y en gris (texto secundario). Tocar una borra la búsqueda y abre esa pestaña;
  - mostrar arriba el contador «2 resultados para «tascam»» («1 resultado para «tascam»»), en una región `aria-live="polite"`;
  - mostrar los resultados con la `Tarjeta` de su pestaña, con la pestaña en gris arriba del nombre («Audio»), con la clave `${pestana}-${item.id}`;
  - agregar al carrito igual que desde la pestaña (`alAgregar`).
- **DEBE**, sin resultados, mostrar «No hay equipos con «dron» en tus fechas.», debajo «Revisa cómo lo escribiste o mira todo el catálogo.» y el secundario «Ver todo el catálogo».
- **DEBE**, al vaciar la búsqueda (con «×», con el teclado o con «Ver todo el catálogo»), volver a la pestaña recordada sin tocar el carrito, y dejar el foco en el campo.
- **NO DEBE** guardar la búsqueda: al salir del catálogo o al cambiar las fechas, el campo vuelve vacío.
- **DEBE** funcionar igual en la computadora: el campo a todo el ancho del catálogo y los resultados en la grilla (DD-11).
- **DEBE** poner los textos en `es.js` y `en.js` («Search the catalog», «Equipment, kit or space name», «Clear search», «2 results for "tascam"», «1 result for "tascam"», «No equipment called "dron" in your dates.», «Check the spelling or see the whole catalog.», «See the whole catalog»), agregar el buscador a DESIGN.md («Pantallas del producto · Estudiante») citando DD-28, quitar de «Pendientes» la parte de la búsqueda del estudiante (S59), y la captura en `scripts/captura.js`.

### Criterios de aceptación

- **CA-31.1 (CA-3.8.1):** DADO un catálogo con la Grabadora portátil Tascam DR-05 y la Tascam DR-40 en Audio, la Sony PXW-Z90V en Cámaras y el KIT Sony PXW-Z90V #1 en Kits, CUANDO se llama `buscarEnCatalogo` con «tascam», «TASCAM» o « Tascam », ENTONCES devuelve las dos Tascam con `pestana: "audio"`, y con «sony», la cámara antes que el kit.
- **CA-31.2 (CA-3.8.1, tildes e idioma):** DADO un producto «Cámara Canon» y un kit «KIT FICCIÓN Nro. 1», CUANDO se busca «camara» y «ficcion», ENTONCES se encuentran. Un espacio con `nombreEn: "TV studio"` se encuentra con «studio» en inglés y no en español. Un texto vacío o de solo espacios devuelve `[]`.
- **CA-31.3 (CA-3.8.2):** DADO un producto con una unidad «en uso» y otra «mant.» en el catálogo de la API, CUANDO aparece en los resultados, ENTONCES el ítem es el mismo objeto que en su pestaña, con los mismos estados. Una unidad que la API no trae, como una dañada, no aparece.
- **CA-31.4 (CA-3.8.3):** DADO la búsqueda «dron», CUANDO no hay coincidencias, ENTONCES la pantalla muestra el mensaje y «Ver todo el catálogo», que vuelve a la pestaña anterior.
- **CA-31.5 (CA-3.8.4):** DADO la pestaña Audio activa y 2 ítems en el carrito, CUANDO el estudiante busca «sony», agrega la Sony PXW-Z90V #1 desde los resultados y borra el texto, ENTONCES vuelve a Audio y el carrito tiene 3 ítems, guardados como siempre.
- **CA-31.6 (pantallas):** DADO los wireframes de `docs/specs/31-buscar-catalogo/wireframes/`, CUANDO se capturan sus estados a 390 px, ENTONCES la estructura, el orden y los textos coinciden. A 1280 px, los resultados van en la grilla, como describe el README. La cabecera con el buscador queda fija al bajar, el campo y el «×» se manejan con teclado, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-31.1 a CA-31.3 | Tests en `test/cliente/busqueda.test.js` |
| CA-31.4 a CA-31.6 | Capturas con `npm run captura` y `--simular`, en `docs/specs/31-buscar-catalogo/capturas/`, una por wireframe, y recorrido manual con una cuenta de estudiante del equipo |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Buscar por descripción, marca, número de serie o contenido de un kit.
- La búsqueda del panel (HU-4.10) y la de «Agregar un ítem» al editar una reserva.
- Que el cliente valide la búsqueda (S59).

### Archivos

`client/src/catalogo/busqueda.js` · `test/cliente/busqueda.test.js` · `client/src/pantallas/Catalogo.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Resultado de la verificación

- **CA-31.1 a CA-31.3:** `test/cliente/busqueda.test.js` (8 tests) en verde. `test/cliente/busquedaIngles.test.js` comprueba los textos en inglés (parte de CA-31.6).
- **CA-31.4 y CA-31.6:** capturas con `--simular` (`simulaciones/catalogo.json`, datos del README de los wireframes; reloj mié 2 dic, fechas jue 3 dic 10:00 – 13:00 y 2 ítems en el carrito) en `capturas/`: `catalogo-movil`, `resultados-movil`, `resultados-estados-movil`, `sin-resultados-movil` y `borrada-movil` a 390 px, y `resultados-escritorio` a 1280 px, cada una también con prefijo `en-`. La estructura, el orden y los textos coinciden con los wireframes. En «sony», la #8 dañada no aparece y la #3 y la #5 salen «en uso» y «mant.».
- **CA-31.5:** `agregar-y-borrar-movil.png` (simulada: Audio activa, 3 ítems) y, con la API real y la cuenta de estudiante de prueba (lun 14 dic), `real-sony-movil.png` (6 resultados, la Sony #2 en mantenimiento) y `real-agregar-y-borrar-movil.png`: tras agregar la Sony PXW-Z90V #1 y borrar, vuelve a Audio con «1 ítem · mismas fechas».
- `npm test` en verde, Prettier y `vite build` sin errores.
- **No comprobado a mano:** el manejo con teclado y el anuncio del lector de pantalla (`aria-live`); se revisó en el código, no con un lector. La cabecera fija con el buscador se ve en las capturas de página completa, no se probó bajando en un teléfono.

## Pendientes

- La búsqueda solo mira el nombre (DT-90).
- No hay búsqueda en el panel, en el catálogo de la reserva del admin ni en «Agregar un ítem» (DT-91).
- El COCOA no ha validado la búsqueda (S59, DT-92).
