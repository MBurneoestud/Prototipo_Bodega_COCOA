- **Historia:** HU-4.10 · Buscar en el panel (CA-4.10.1 a CA-4.10.4). **Reglas:** RN-27, RN-42. **Supuestos:** S60. **Decisiones:** DD-05, DD-11, DD-18, DD-20, DD-22, DD-26, DD-28, DD-29. Idea del equipo, no del cliente (D10): el cliente la valida.
- **Objetivo:** que el admin encuentre una reserva, un producto, una unidad o un estudiante escribiendo parte de su nombre (o «#3», para las unidades), sin recorrer las listas, y actúe sobre el resultado como siempre.
- **Depende de:**
  - la Spec 31: `normalizarBusqueda` en `client/src/catalogo/busqueda.js`;
  - las Specs 10, 13, 19 y 29: la bandeja y sus secciones;
  - las Specs 21 a 23: el catálogo del panel, `enUsoPor` y las estaciones;
  - las Specs 04 y 06: la lista de Cuentas.
- **Pantallas:** wireframes aprobados en `docs/specs/32-buscar-panel/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración.** Solicitudes y Cuentas filtran en el cliente lo que ya cargan. El catálogo necesita una ruta, porque el panel carga una pestaña a la vez y la lista no trae las unidades.

### Reglas

**Dominio (`src/dominio/busqueda.js`, funciones puras)**

- **DEBE** exportar `normalizarBusqueda(texto)`, con el mismo resultado que la del cliente de la Spec 31 (sin espacios en los extremos, minúsculas, sin tildes ni diéresis).
- **DEBE** exportar `numeroDeUnidad(texto)`: «#3», «# 3» o «#03» → `3`; cualquier otro texto («3», «#», «#3a», «tascam #3») → `null`.
- **DEBE** exportar `coincide(nombre, texto)`: el nombre normalizado contiene el texto normalizado.

**API (`src/routes/adminCatalogo.js`, con `requerirSesion` y `requerirAdmin`)**

- **DEBE** exponer `GET /api/admin/busqueda?texto=…`:
  - texto vacío o de solo espacios, o de más de 100 caracteres → 400 «Escribe qué buscar.»;
  - con `numeroDeUnidad(texto)` no nulo, responde `{ tipo: "unidad", numero, unidades: [{ id, nombre, grupo, estado, retiradaPor }] }`:
    - son las unidades con ese `unit_number`, de cualquier estado menos `baja`;
    - el nombre es «Tascam DR-40 #3», o «Laboratorio MS-204 · estación 3» si es una estación (DD-20);
    - `estado` es el de la pantalla de producto: `en_uso` con `retiradaPor` («Ana») cuando `enUsoPor` lo dice, y si no, `disponible`, `mantenimiento`, `dañado` o `extraviado`;
    - el orden es el de las pestañas (DD-08) y, dentro de cada una, por nombre;
  - con cualquier otro texto, responde `{ tipo: "nombre", productos, kits, espacios }`, con lo que `coincide`, en la misma forma que dan `GET /api/admin/productos`, `/kits` y `/espacios`, y con `grupo` en cada producto. Para eso, el armado de cada lista sale a una función que usan las dos rutas, sin copiar código;
  - lee de la base solo lo que necesita: `products`, `kits` y `spaces` por nombre, y las unidades y fotos solo de lo que coincide.
- **NO DEBE** buscar en las descripciones, en las series ni en las unidades dadas de baja.

**Cliente**

- **DEBE** agregar a `client/src/catalogo/busqueda.js` (Spec 31) dos funciones puras:
  - `filtrarReservas(reservas, texto)`: las reservas cuyo nombre de estudiante, nota (la de un profesor, DD-26) o etiqueta de algún ítem `coincide`, también las unidades asignadas dentro de un kit (DD-22) si la bandeja ya las trae;
  - `filtrarCuentas(cuentas, texto)`: las cuentas cuyo nombre o correo coincide.
- **DEBE** poner en las tres pantallas un campo como el de la Spec 31 (`type="search"`, etiqueta visible, borde de 2 px con texto, «×» de 44 px con `aria-label` «Borrar la búsqueda», 480 px en la computadora), con el contador «3 resultados para «bruno»» («1 resultado …») en una región `aria-live="polite"` y la lista vacía de los wireframes. Al vaciarlo, la pantalla vuelve como estaba y el foco queda en el campo.
- **DEBE**, en Solicitudes (`Solicitudes.jsx`):
  - el campo «Buscar en Solicitudes» debajo del título;
  - mientras hay texto, ocultar los contadores y las secciones sin resultados, y mostrar las demás con su título y en su orden;
  - mantener la búsqueda después de una acción, con la bandeja recargada.
- **DEBE**, en el catálogo (`CatalogoAdmin.jsx`):
  - el campo «Buscar en el catálogo» debajo de «Nuevo producto»;
  - pedir `GET /api/admin/busqueda` 300 ms después de la última pulsación, con «Buscando…» (DD-05), y descartar las respuestas que llegan tarde;
  - mientras hay texto, ninguna pestaña activa (en gris); tocar una borra la búsqueda y abre esa pestaña;
  - por nombre, las tarjetas o filas de siempre, cada una con su pantalla («Ver producto», «Ver kit», «Ver espacio»);
  - por número, «Unidades #3 (15)» con tarjetas (desde 1024 px, una tabla con Unidad, Pestaña, Estado y «Editar») que abren `/admin/unidades/:id`;
  - con un error de conexión, el mensaje de siempre.
- **DEBE**, en Cuentas (`Cuentas.jsx`), el campo «Buscar en Cuentas» debajo de «Estudiantes (n)», que sigue contando todas.
- **NO DEBE** guardar la búsqueda al cambiar de sección del panel.
- **DEBE** poner los textos en `es.js` y `en.js` (los del README de los wireframes), agregar los buscadores a DESIGN.md («Pantallas del producto · Admin») citando DD-29, quitar de «Pendientes» la búsqueda del panel (S60), y las capturas en `scripts/captura.js`.

### Criterios de aceptación

- **CA-32.1 (dominio):** DADO `normalizarBusqueda`, `numeroDeUnidad` y `coincide`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los resultados exactos, y `normalizarBusqueda` da lo mismo que la del cliente para «  Cámara », «FICCIÓN» y «Ramírez».
- **CA-32.2 (CA-4.10.1):** DADO una bandeja con reservas de Ana y de Bruno en pendientes, por retirar y retiradas, y la Sony PXW-Z90V #4 suelta en la de Ana y dentro del KIT Sony PXW-Z90V #1 en la de Diego, CUANDO se llama `filtrarReservas` con «bruno» y con «sony pxw-z90v #4», ENTONCES devuelve solo las de Bruno, en sus secciones, y solo las de Ana y Diego.
- **CA-32.3 (CA-4.10.2, por nombre):** DADO el catálogo demo en un doble de Supabase, CUANDO el admin pide `GET /api/admin/busqueda?texto=tascam`, ENTONCES responde `tipo: "nombre"` con la Grabadora portátil Tascam DR-05 y la Tascam DR-40, con su `grupo` y su resumen, y sin kits ni espacios. Con «sony», trae también los kits Sony.
- **CA-32.4 (CA-4.10.2, por número):** DADO unidades #3 disponible, en uso por Ana, dañada, extraviada y dada de baja, y la estación 3 de un espacio, CUANDO el admin busca «#3», ENTONCES responde `tipo: "unidad"` con todas menos la de baja, cada una con su estado, «Ana» en `retiradaPor` y la estación como «Laboratorio MS-204 · estación 3».
- **CA-32.5 (seguridad y errores):** DADO un estudiante con sesión, CUANDO pide `GET /api/admin/busqueda`, ENTONCES responde 403. Sin texto o con más de 100 caracteres, el admin recibe 400.
- **CA-32.6 (CA-4.10.3):** DADO José Ramírez y Daniela Ortiz (`daniela.ortiz.ramirez@…`), CUANDO se llama `filtrarCuentas` con «ramirez», «RAMÍREZ» o «ortiz.ram», ENTONCES devuelve las cuentas que coinciden por nombre o por correo.
- **CA-32.7 (CA-4.10.4 y pantallas):** DADO los wireframes de `docs/specs/32-buscar-panel/wireframes/`, CUANDO se capturan sus estados a 390 px (y los tres buscadores también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden; sin resultados, el secundario vuelve a la lista completa. El campo y el «×» se manejan con teclado, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-32.1 | Tests en `test/dominio/busqueda.test.js` |
| CA-32.2 y CA-32.6 | Tests en `test/cliente/busqueda.test.js` |
| CA-32.3 a CA-32.5 | Tests en `test/admin-catalogo.test.js`, con un doble de Supabase |
| CA-32.7 | Capturas con `npm run captura` y `--simular`, en `docs/specs/32-buscar-panel/capturas/`, una por wireframe, y recorrido manual con la cuenta de admin del equipo |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Buscar por número de serie, por fechas o en el historial de reservas antiguas.
- Una sola búsqueda para todo el panel.
- `normalizarBusqueda` queda en el servidor y en el cliente, porque uno es CommonJS y el otro ESM. CA-32.1 comprueba que den lo mismo.
- Que el cliente valide la búsqueda (S60).

### Archivos

`src/dominio/busqueda.js` · `src/routes/adminCatalogo.js` · `test/dominio/busqueda.test.js` · `test/admin-catalogo.test.js` · `test/cliente/busqueda.test.js` · `client/src/catalogo/busqueda.js` · `client/src/sesion/api.js` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/Cuentas.jsx` · `client/src/pantallas/admin/CatalogoAdmin.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Verificación (resultados)

- **`npm test`:** 1028 tests, 1028 en verde, 0 fallan (después de corregir los hallazgos de la revisión adversarial).
- **CA-32.1:** `test/dominio/busqueda.test.js`, 5 en verde. `normalizarBusqueda` de la API y la del cliente dan lo mismo para «  Cámara », «FICCIÓN» y «Ramírez». `numeroDeUnidad` da 3 con «#3», «# 3» y «#03», y `null` con «3», «#», «#3a», «tascam #3», «#-3» y vacío.
- **CA-32.2 y CA-32.6:** `test/cliente/busqueda.test.js`.
  - «bruno» deja solo las de Bruno en pendientes, por retirar y retiradas.
  - «sony pxw-z90v #4» encuentra la de Ana (suelta) y la de Diego (dentro del kit).
  - «ramirez» encuentra la nota de un profesor.
  - En Cuentas, «ramirez», «RAMÍREZ» y «ortiz.ram» dan José Ramírez y Daniela Ortiz por nombre o por correo.
- **CA-32.3 a CA-32.5:** `test/admin-catalogo.test.js`, con el doble de Supabase.
  - **Por nombre:**
    - «tascam» da las dos Tascam con `grupo: "audio"`, su resumen y su foto, sin kits ni espacios; el espacio dado de baja no aparece.
    - « SONY » da la cámara y el KIT Sony con la forma de `/kits`, y no busca en las descripciones.
    - «ficcion» encuentra el kit, y «laboratorio» el espacio, sin su producto de estaciones.
    - La búsqueda da lo mismo que `GET /productos?grupo=audio`.
  - **Por número:**
    - «#3» da las cinco unidades vivas en el orden de las pestañas: extraviada, dañada, en mantenimiento, `en_uso` con «Ana» y la estación «Laboratorio MS-204 · estación 3». La de baja no aparece.
    - Una unidad retirada pero en mantenimiento sale «mantenimiento», como en la pantalla de producto.
    - «# 03» da lo mismo que «#3»; «#99» da `[]`, y «tascam #3» busca por nombre.
  - **Seguridad y errores:** 403 al estudiante; 400 «Escribe qué buscar.» sin texto, vacío, de solo espacios, de 101 caracteres o con `texto` repetido en la URL.
  - Los tests de `/kits` y `/espacios` (Specs 22 y 23) siguen en verde con el armado de las listas compartido.
- **CA-32.7 (pantallas):** en `capturas/`, con `--simular` (`simulaciones/` y la base de la Spec 29), el reloj en el jue 10 dic y `--esperar 900` en el catálogo.
  - Cada wireframe está a 390 px, y los tres buscadores también a 1280 px; todas en español y en inglés (prefijo `en-`).
  - Hay tres capturas más: «Sin resultados» en Solicitudes y en el catálogo, y `catalogo-borrada-movil`, que vuelve a la pestaña Cámaras con el foco en el campo.
  - La estructura, el orden y los textos coinciden con los wireframes, salvo:
    - Los estados de las unidades dicen «Dañado», «Extraviado» y «Mantenimiento», como en la pantalla de producto, y no «Dañada», «Extraviada» y «En mantenimiento» como en el wireframe (DT-97).
    - En inglés, las estaciones se nombran «Laboratorio MS-204 · station 3» con `etiquetaItem`, como en la bandeja; el nombre del espacio queda como está en el catálogo (S50).
    - En la computadora, una búsqueda por nombre que da productos y kits muestra una tabla por tipo, cada una con sus columnas.
- **Recorrido real (CA-32.7):** con la API y el cliente locales, la cuenta de admin del equipo y sin `--simular`.
  - El catálogo con «#3» da «Unidades #3 (15)», en el orden de las pestañas y con sus estados (`real-catalogo-unidad-movil`).
  - El catálogo con «tascam» da las dos Tascam; en inglés, el resumen dice «3 units» (`en-real-catalogo-nombre-movil`).
  - Solicitudes con «sony» da 5 resultados en «Por retirar» y «Canceladas», también las unidades dentro de un kit.
  - Cuentas con «zapata» muestra la lista vacía.
  - Con el teclado: Tab lleva al «×» y Enter vacía la búsqueda; la pantalla vuelve como estaba (la pestaña Cámaras o la lista completa) y el foco queda en el campo (`real-catalogo-teclado-movil`).
  - Las capturas de Solicitudes y de Cuentas no se guardan, porque muestran datos de estudiantes.
  - Una consulta de solo lectura confirma que la base no tiene ninguna reserva retirada. Por eso el caso de «#N» con una unidad retirada por un profesor se comprueba solo con el test que rechaza null.
- **No comprobado:** el anuncio del lector de pantalla (`aria-live`), que se revisó en el código, no con un lector.
- **Observado, fuera de alcance:** en inglés, el nombre de la categoría («Grabadoras y Mezcladoras») queda en español, porque las categorías del catálogo no tienen nombre en inglés (S50). Pasa igual en la lista de siempre.

## Pendientes

- Buscar por número de serie, por fechas o en el historial de reservas antiguas, y una sola búsqueda para todo el panel (DT-93).
- `normalizarBusqueda` está en la API y en el cliente; CA-32.1 comprueba que den lo mismo (DT-94).
- Que el cliente valide la búsqueda (S60, DT-95).
- En inglés, Solicitudes no encuentra «station» ni «(complete)», porque busca en las etiquetas en español (DT-96).
- Los estados de la unidad en masculino en la pantalla y en femenino en DESIGN.md (DT-97).
- Sigue sin búsqueda el catálogo de la reserva del admin y «Agregar un ítem» (DT-91).
- Hallazgos de la revisión adversarial (intentos 1 y 2), todos corregidos:
  - el nombre de las estaciones en inglés («· station 3»), con `etiquetaItem`;
  - la nota de una reserva de estudiante ya no cuenta en la búsqueda de Solicitudes, con un test;
  - `enUsoPor` ya no pregunta por un estudiante null, con un test de «#3» y un doble que lo rechaza (DT-84);
  - el aviso de correos sin enviar (DD-24) se ve también mientras se busca;
  - el resumen de los productos se traduce en el cliente con `textoResumenProducto`, con sus tests en español y en inglés;
  - el campo acepta como máximo 100 caracteres, como la API;
  - HU-4.10 cita DD-29 y los wireframes de la Spec 32;
  - el recorrido real con la cuenta de admin y con el teclado (ver «Verificación»).
