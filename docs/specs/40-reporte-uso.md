- **Historia:** HU-5.6 · Reporte semestral (CA-5.6.1 a CA-5.6.8). **Reglas:** RN-40, RN-41, RN-42. **Supuestos:** S41, S51, S67 (el cliente valida la propuesta). **Decisiones:** DD-05, DD-10, DD-11, DD-18, DD-35.
- **Objetivo:** que el admin sepa qué equipos se usan más (y cuáles no) en el semestre que elija, en pantalla y en Excel.
- **Depende de:**
  - las Specs 21, 22 y 23: productos, kits, espacios y estaciones en el panel;
  - la Spec 13: el retiro y la devolución.
  Si la Spec 37 ya está en `main`, `exceljs` ya está instalado; si no, esta spec lo agrega.
- **Pantallas:** wireframes aprobados en `docs/specs/40-reporte-uso/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración:** todo sale de `reservas`, `reserva_items` y el catálogo.

### Reglas

**Dominio (`src/dominio/reporte.js`, funciones puras)**

- **DEBE** exportar `validarFechasReporte({ desde, hasta })` → `{ datos }` o `{ detalles }`, con fechas `AAAA-MM-DD`: vacía, «Elige una fecha.»; `desde` posterior a `hasta`, en `desde`, «La fecha «Desde» tiene que ser anterior a «Hasta».».
- **DEBE** exportar `armarReporte({ reservas, items, catalogo, desde, hasta })`, que devuelve `[{ puesto, nombre, tipo, categoria, reservas }]`:
  - cuentan las reservas `retirada` y `devuelta` cuyo `inicio`, en hora de Ecuador (S36), cae entre `desde` y `hasta`, incluidos;
  - un ítem `unidad` suma a su producto, y uno `cantidad` también. Una unidad de un producto de estaciones (`products.space_id`) suma a su espacio. `kit` y `espacio` suman a sí mismos;
  - cada reserva suma 1 a cada producto, kit o espacio que lleva, aunque lleve varias unidades del mismo;
  - están todos los productos, kits y espacios que no están de `baja`, también los que tienen 0. Los productos de estaciones no van solos;
  - el orden es por `reservas`, de mayor a menor, y por nombre (`localeCompare` en español) si empatan. El `puesto` es la posición, sin repetir números;
  - `tipo` es `producto`, `kit` o `espacio`; `categoria` es el nombre de la categoría del producto, o `null`.

**API (`src/routes/adminReporte.js`, con `requerirSesion` y `requerirAdmin`)**

- **DEBE** crear `GET /api/admin/reporte?desde=&hasta=`:
  - valida con `validarFechasReporte`; con errores, 400 «El reporte no se armó. Revisa las fechas.», con `detalles`;
  - lee las reservas `retirada` y `devuelta` del rango con un margen de un día a cada lado, sus ítems, los productos, `assets` (solo `id`, `product_id`) y los kits y espacios, con la clave secreta. Son lecturas con `in`, no una por reserva;
  - responde `{ desde, hasta, items }` con todo `armarReporte`. El cliente muestra los 10 primeros con reservas.
- **DEBE** crear `GET /api/admin/reporte/excel?desde=&hasta=&idioma=es|en`, con la misma validación y lectura. Responde un `.xlsx` hecho con `exceljs`:
  - `Content-Disposition: attachment; filename="reporte-de-uso-2026-06-10-a-2026-12-10.xlsx"`;
  - una hoja con las columnas Puesto, Ítem, Tipo, Categoría y Reservas, o en inglés Rank, Item, Type, Category y Reservations;
  - los tipos Producto, Kit y Espacio, o Product, Kit y Space; la fila de títulos en negrita; y todos los ítems.
- **NO DEBE** responder a un estudiante (403), ni exponer `assets` a nadie que no sea el admin (S51).

**Cliente**

- **DEBE** agregar el enlace «Reporte de uso» a la derecha del título de `CatalogoAdmin.jsx` y la pantalla `ReporteUso.jsx` en `/admin/catalogo/reporte`, resuelta antes que `/admin/catalogo/:id`. Como en los wireframes:
  - «← Catálogo», el título y el subtítulo;
  - «Desde» y «Hasta», con los últimos 6 meses en hora de Ecuador (`hoyEnEcuador`);
  - «Ver reporte»: arma al abrir y al tocarlo; mientras arma, «Armando el reporte…», y los campos deshabilitados;
  - la lista numerada «Los 10 más rentados» (o «Los 4 más rentados» si hay menos con reservas), con «Del 10 jun al 10 dic 2026»;
  - «Descargar Excel», con «Descargando…» mientras baja, para el último reporte armado;
  - sin reservas, «No hay reservas retiradas entre esas fechas.», y los errores debajo de cada campo;
  - desde 1024 px, las fechas a la izquierda en 400 px y la tabla a la derecha (DD-11).
- **DEBE** bajar el Excel con `fetch` y el token (no con un enlace), y guardarlo con el nombre de `Content-Disposition`. El error de conexión sigue el patrón de siempre.
- **DEBE** poner los textos en `es.js` y `en.js` (los del README de los wireframes; «14 reservas» y «1 reserva»), pedir el Excel en el idioma de la pantalla, agregar la pantalla a DESIGN.md citando DD-35, y las capturas en `scripts/captura.js`.

### Criterios de aceptación

- **CA-40.1 (CA-5.6.2):** DADO reservas retiradas, devueltas, aprobadas, canceladas y no retiradas, una de dos unidades de la Sony PXW-Z90V, un kit, una estación y una reserva retirada a las 23:30 del 10 dic en Ecuador (04:30 UTC del 11), CUANDO se llama `armarReporte` hasta el 10 dic, ENTONCES solo cuentan las retiradas y devueltas, la de dos unidades suma 1, la estación suma a su espacio y la de las 23:30 cuenta.
- **CA-40.2 (CA-5.6.3):** DADO dos ítems con 5 reservas, CUANDO se ordena, ENTONCES van por nombre con puestos 8 y 9, y los de 0 van al final.
- **CA-40.3 (CA-5.6.6):** DADO `desde` vacío o posterior a `hasta`, CUANDO se valida o se llama la API, ENTONCES da los mensajes de las reglas y un 400 con `detalles`.
- **CA-40.4 (CA-5.6.4, CA-5.6.8):** DADO el reporte, CUANDO se pide el Excel en `es` y en `en`, ENTONCES el nombre del archivo es el de las reglas, y al leerlo con `exceljs` tiene las columnas en cada idioma y todos los ítems, incluidos los de 0.
- **CA-40.5 (CA-5.6.7):** DADO un estudiante con sesión, o una petición sin sesión, CUANDO pide el reporte o el Excel, ENTONCES recibe 403 o 401.
- **CA-40.6 (CA-5.6.1, CA-5.6.5, pantallas):** DADO los wireframes de `docs/specs/40-reporte-uso/wireframes/`, CUANDO se capturan sus estados a 390 px (y el reporte también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Las fechas por defecto son las de los últimos 6 meses, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-40.1 a CA-40.3 | Tests en `test/dominio/reporte.test.js` (con `TZ=UTC`) |
| CA-40.3 a CA-40.5 | Tests en `test/admin-reporte.test.js`, con un doble de Supabase |
| CA-40.6 | Capturas con `npm run captura` y `--simular`, en `docs/specs/40-reporte-uso/capturas/`, una por wireframe, y la descarga real del Excel con la cuenta de admin del equipo |
| Todos | `npm test` en verde |

**Resultados (16 dic 2026).**

- `test/dominio/reporte.test.js` (con `TZ=UTC`):
  - CA-40.1: solo cuentan las retiradas y devueltas; la reserva con dos unidades de la Sony suma 1; la estación suma al Laboratorio MS-204 y su producto no va solo; la de las 23:30 del 10 dic en Ecuador cuenta y la de las 00:30 del 11 no; los espacios de baja no van.
  - CA-40.2: con los diez del wireframe, los dos de 5 van por nombre en los puestos 8 y 9, y los de 0 al final, por nombre («Ábaco» antes que «Zoom H6», `localeCompare` en español).
  - CA-40.3: los dos mensajes, con una fecha vacía y con una que no existe (`2026-02-30`).
- `test/admin-reporte.test.js`, con un doble de Supabase:
  - CA-40.3: 400 con «El reporte no se armó. Revisa las fechas.» y `detalles`, también en `/excel`.
  - CA-40.4: el nombre del archivo, la fila de títulos en negrita y todos los ítems, los de 0 incluidos, en `es` y en `en`. En inglés también van en inglés el nombre y la categoría que tienen `name_en`.
  - CA-40.5: 403 al estudiante y 401 sin sesión, en las dos rutas. De `assets` solo se leen `id` y `product_id`.
- CA-40.6:
  - `test/cliente/reporte.test.js` y `reporteIngles.test.js` comprueban los 6 meses por defecto, el rango, el título, «14 reservas» y «1 reserva», y que en inglés ningún texto queda en español.
  - Las capturas de `docs/specs/40-reporte-uso/capturas/` se sacaron con `node docs/specs/40-reporte-uso/simulaciones/capturar.js`: `catalogo-movil`, `reporte-movil`, `reporte-escritorio`, `armando-movil`, `sin-reservas-movil` y `error-fechas-movil`, y en inglés `en-reporte-movil`, `en-reporte-escritorio` y `en-sin-reservas-movil`. La estructura, el orden y los textos coinciden con los wireframes.
  - Diferencias: el campo de fecha es el del navegador («10/06/2026», no «10 jun 2026»), y el Catálogo ya tiene «Buscar en el catálogo» (Spec 32), que el wireframe no dibuja.
  - Descarga real, con la API sobre Supabase y la cuenta de admin del equipo (`real-reporte-movil.png`): bajó `reporte-de-uso-2026-06-16-a-2026-12-16.xlsx`, con la hoja «Reporte de uso», la fila de títulos en negrita y 594 ítems. Solo uno tiene reservas, «Auray DUSM-1», porque en esas fechas hay una sola reserva devuelta (se comprobó con una consulta de lectura).
- `npm test`: 1195 de 1195.

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El reporte por unidad (qué número se usa más), por estudiante o con días de uso.
- Guardar el inicio del semestre: el admin elige las fechas (S67).
- Que el cliente valide la propuesta (S67).

### Archivos

`package.json` (`exceljs`, si no está) · `src/dominio/reporte.js` · `src/routes/adminReporte.js` · `src/app.js` · `test/dominio/reporte.test.js` · `test/admin-reporte.test.js` · `client/src/pantallas/admin/ReporteUso.jsx` · `client/src/pantallas/admin/CatalogoAdmin.jsx` · `client/src/App.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Pendientes

- Lo que la spec deja fuera (el reporte por unidad, por estudiante o con días de uso; guardar el inicio del semestre; que el cliente valide S67): DT-115.
- `exceljs` trae 8 avisos de `npm audit` en producción, 2 de ellos altos (DT-116). La API solo escribe con él un Excel armado con sus propios datos.
- `products` no tiene estado de baja: un producto con todas sus unidades de baja sigue en el reporte, con 0 (DT-115). Los kits tampoco tienen estado; los espacios de baja no van.
- **Revisión adversarial, intento 1.**
  - Se corrigió el hallazgo de severidad alta: Supabase corta cada lectura en 1000 filas sin avisar, y `assets` ya tiene 965. `leerReporte` ahora lee por páginas de 1000, ordenadas por `id`, y busca los ítems con los ids de reserva en lotes de 200, para no alargar la URL. Lo cubre el test «lee por páginas y en lotes» de `test/admin-reporte.test.js`, con un doble que corta en 1000 filas y 1100 reservas.
  - El de severidad baja también quedó resuelto: se quitó `Access-Control-Expose-Headers`, que no hace falta con rutas relativas.
- **Revisión adversarial, intento 2.**
  - Se corrigió el hallazgo de severidad alta: los dos mensajes de fechas de la API (en español) se muestran en el idioma de la pantalla con `errorFecha` (`client/src/catalogo/reporte.js`), como `errorSemestre` del perfil. En inglés son «Pick a date.» y «The «From» date has to be before «To».», y están en DESIGN.md. Lo cubren `test/cliente/reporte.test.js` y `reporteIngles.test.js`, y la captura `en-error-fechas-movil.png`.
  - Quedan tres hallazgos sin resolver:
    - (media) Ningún test comprueba que `resolverRuta` lleve `/admin/catalogo/reporte` a `reporteUso` antes que `/admin/catalogo/:id`, ni que un estudiante no llegue ahí. La API ya responde 403 al estudiante (CA-40.5).
    - (baja) El test de CA-40.1 usa el estado `no_retirada`, cuando el nombre real es `no retirada` (RN-16). Igual queda fuera, porque solo cuentan `retirada` y `devuelta`.
    - (baja) Los mensajes de las dos fechas van juntos, en todo el ancho, debajo de la fila de fechas. Si solo «Hasta» está vacía, su «Elige una fecha.» no queda debajo de ese campo, y con las dos vacías el mensaje sale dos veces.
- Además de lo que pide la spec:
  - `armarReporte` también devuelve `id`, `nombreEn` y `categoriaEn`. Así, en inglés, la pantalla y el Excel muestran el nombre y la categoría en inglés cuando los tienen (RN-42, S50); sin ellos, los de español.
  - Con un solo ítem con reservas, el título dice «El más rentado» («Most rented»), no «Los 1 más rentados». El rango con dos años lleva el año en las dos fechas («Del 1 dic 2025 al 31 ene 2026»).
  - Los textos en inglés que el README de los wireframes no da: el subtítulo, «Building the report…», «Downloading…», el rango («From Jun 10 to Dec 10, 2026»), las notas del Excel, la lista vacía y el error de descarga. Están en DESIGN.md.
  - La tabla de escritorio reusa el estilo de la tabla de Solicitudes (`tabla-solicitudes`), con «Puesto» y «Reservas» más angostas.
  - En desarrollo, StrictMode pide el reporte dos veces al abrir; en producción, una sola.
