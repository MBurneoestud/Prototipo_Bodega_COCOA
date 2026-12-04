# Spec 21 · Mantener productos y unidades desde el panel

- **Historia:** HU-2.2 · Mantener productos y unidades (CA-2.2.1 a CA-2.2.9). **Reglas:** RN-27, RN-28, RN-29, RN-30, RN-34, RN-42. **Supuestos:** S3, S13, S46, S48, S49, S50, S53, S54, S55. **Decisiones:** DD-05, DD-07, DD-08, DD-09, DD-10, DD-11, DD-15, DD-18. **Origen:** en la demo del 2 dic, el cliente pidió un formulario como el de Cuentas y no un Excel externo (D3).
- **Objetivo:** que el admin mantenga el catálogo desde el panel, también desde el celular:
  - crear un producto con sus unidades;
  - editar sus datos (en español y en inglés), su categoría, su nivel y sus fotos;
  - agregar unidades, cambiarles la serie y el estado, y darlas de baja sin perder su historial.
- **Depende de:** la migración 001 (estados, `unit_number`, `es_admin`, `admin gestiona`, vistas del estudiante), la Spec 04 (barra del panel, formulario de Cuentas), la Spec 06 (patrón de «Confirmar baja»), la Spec 07 (reservas, para la baja y «En uso») y la Spec 18 (`BarraPanel` con «Salir»). **Requisito previo:** el bucket público `catalogo` en Supabase Storage, con las fotos del demo (`catalogo_demo_estudiantes/LEEME.md`).
- **Pantallas:** wireframes aprobados en `docs/specs/21-productos-unidades/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/009_catalogo_admin.sql`; si la Spec 20 todavía no tomó el 008, se usa el número siguiente al mayor de la carpeta)**

- **DEBE** agregar a `products` la columna `nivel smallint`, nula o de 1 a 3 (S55), con `add column if not exists` y su `check`. Como las demás columnas de la 001, se pierde si se restaura `catalogo_demo.sql`, así que la migración se vuelve a correr después (S48).
- **DEBE** agregar a `product_images` un trigger `before insert` que rechace la foto si el producto ya tiene dos (RN-34), con `errcode = '23514'` y el mensaje «máximo dos fotos». No toca las tres fotos que ya traen tres productos del demo (S13).
- **DEBE** crear `crear_producto(p_nombre, p_nombre_en, p_descripcion, p_descripcion_en, p_categoria bigint, p_nivel smallint, p_unidades integer)`, `security definer`, con `set search_path = ''`, que devuelve el id. En una sola transacción:
  - inserta el producto con un `slug` único, sacado del nombre (sin tildes, en minúsculas, con guiones y `-2`, `-3`… si ya existe);
  - inserta `p_unidades` unidades (1 a 50), con `name` = nombre del producto, `status = 'disponible'` y el número del trigger `asignar_numero_unidad` (#1 a #N, S53).
- **DEBE** crear `dar_de_baja_unidad(p_asset_id bigint)`, `security definer`, que devuelve `jsonb`:
  1. bloquea la unidad (`for update`) y toma el candado de las aprobaciones (`reservas_aprobar`), para que nadie la apruebe mientras se da de baja;
  2. sin unidad, responde `no_existe`; si ya está de baja, `ya_baja`;
  3. si está en una reserva `pendiente` o `aprobada` cuyo `fin` no pasó, o en una `retirada`, responde `{ ok: false, motivo: 'en_reserva', reserva_id, inicio, estudiante_nombre }` con la que empieza antes;
  4. si no, pone `status = 'baja'` y responde `{ ok: true }`.

  La fila y sus `reserva_items` no se borran (S49).
- **DEBE** dar permiso de ejecutar las dos funciones solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/009_catalogo_admin.sql` con los casos de CA-21.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/productos.js`, funciones puras)**

- **DEBE** crear `validarProducto(cuerpo, { crear })`, que devuelve `{ datos }` o `{ detalles }` por campo:
  - «Escribe el nombre del producto.» (de 1 a 120 caracteres; `nombreEn` es opcional, con el mismo largo);
  - «Escribe una descripción.» (hasta 2000; `descripcionEn` es opcional);
  - «Elige una categoría.»;
  - «Elige un nivel de 1 a 3 o «Sin nivel».» (`nivel` es `null` o un entero de 1 a 3);
  - solo con `crear`, «Indica entre 1 y 50 unidades.».

  Los textos se recortan, y un texto opcional vacío se guarda como `null` (S50).
- **DEBE** crear `validarUnidad(cuerpo)`:
  - `serie` es opcional, hasta 60 caracteres, y vacía se guarda como `null`;
  - `estado` es `disponible`, `mantenimiento`, `dañado` o `extraviado`. Cualquier otro, incluidos `en uso` y `baja`, da «Elige un estado: Disponible, Mantenimiento, Dañado o Extraviado.» (RN-27).
- **DEBE** crear `resumenUnidades(unidades)`, que da el texto de la lista: «3 unidades · 1 en mantenimiento», «9 unidades · 1 dañada», «1 unidad». Las bajas no cuentan, y los estados que tienen unidades van en orden: mantenimiento, dañada, extraviada.

**API** (rutas bajo `/api/admin`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403. Escriben con la clave secreta, como el resto de la API)

- **DEBE** exponer `GET /api/admin/categorias`: `{ categorias: [{ id, nombre, grupo }] }`, ordenadas por nombre.
- **DEBE** exponer `GET /api/admin/productos?grupo=camaras|audio|luces|otros`, con los productos de ese grupo en orden alfabético (`localeCompare` en español):
  - cada uno trae `{ id, nombre, categoria, grupo, nivel, foto, tipo, resumen }`;
  - `tipo` es `unidad` o `cantidad` (DD-09), y `resumen` sale de `resumenUnidades` o es «Por cantidad · 18»;
  - un grupo que no existe responde 400.
- **DEBE** exponer `GET /api/admin/productos/:id`, con el producto y además:
  - las dos primeras fotos `[{ id, url }]`;
  - `unidades` sin las de baja: `[{ id, numero, serie, estado, enUsoPor }]`. `estado` es el de la tabla y `enUsoPor` es el primer nombre del estudiante si la unidad está en una reserva `retirada` (RN-27);
  - `bajas` (los números dados de baja);
  - `siguienteNumero` (el mayor número más uno, contando las bajas).

  Con un producto que no existe o un id que no es entero, responde 404 «No encontramos ese producto.».
- **DEBE** exponer `POST /api/admin/productos` (`validarProducto` con `crear`, después `crear_producto`), que responde 201 con el producto. Y `PATCH /api/admin/productos/:id`, que cambia solo los datos del producto, nunca sus unidades (CA-2.2.7). Los dos responden 400 con `detalles` si un campo no es válido, o si la categoría no existe.
- **DEBE** exponer las rutas de las unidades:
  - `POST /api/admin/productos/:id/unidades` con `{ serie }` crea una unidad `disponible` con el número siguiente y responde 201 (CA-2.2.2). Si dos admins agregan a la vez y choca el índice único `(product_id, unit_number)`, se reintenta una vez;
  - `GET /api/admin/unidades/:id` da la unidad con su producto y cuántas reservas tiene por estado, para «En 4 reservas (1 aprobada, 3 pasadas)»;
  - `PATCH /api/admin/unidades/:id` cambia `{ serie, estado }` con `validarUnidad` (CA-2.2.3, CA-2.2.7). Una unidad de baja responde 409 «Esta unidad está dada de baja y ya no se modifica.».
- **DEBE** exponer `POST /api/admin/unidades/:id/baja`, que llama a `dar_de_baja_unidad`:
  - `ok` → 200;
  - `en_reserva` → 409 «La #3 está en la reserva de Ana del jue 3 dic. Cámbiala en esa reserva antes de darla de baja.» (fecha en Ecuador, S36);
  - `ya_baja` → 409;
  - `no_existe` → 404.
- **DEBE** subir las fotos con una URL firmada de Storage, para que el cuerpo de la petición no lleve la imagen:
  - `POST /api/admin/productos/:id/fotos/subida` con `{ tipo }` (`image/jpeg` o `image/png`; si no, 400) responde con `{ ruta, token }` de `createSignedUploadUrl` en el bucket `catalogo`, con la ruta `productos/<id>/<uuid>.<ext>`. Si el producto ya tiene dos fotos, responde 409 «Cada producto tiene como máximo dos fotos. Quita una para agregar otra.» (CA-2.2.5);
  - `POST /api/admin/productos/:id/fotos` con `{ ruta }` registra la foto en `product_images`, con su URL pública y el siguiente `sort_order`. La primera es `is_primary`. Si el trigger la rechaza, responde el mismo 409. Una ruta que no es de ese producto responde 400;
  - `DELETE /api/admin/productos/:id/fotos/:fotoId` borra la fila y el archivo. Si se borró la principal, la otra pasa a ser la principal.
- **NO DEBE** dar de baja productos enteros, crear productos por cantidad ni cambiar `stock_items`, ni leer o mostrar el costo, el AIN o las notas internas de las unidades.

**Cliente**

- **DEBE** cambiar `BarraPanel` (DD-18):
  - en el celular, dos filas: el logo reducido y «Salir» arriba, y «Solicitudes», «Catálogo» y «Cuentas» abajo;
  - en la computadora, «Catálogo» va entre «Solicitudes» y «Cuentas».

  El cambio vale en todas las pantallas del panel, sin desplazamiento horizontal desde 320 px.
- **DEBE** crear las pantallas de los wireframes:
  - `/admin/catalogo`: la lista con las pestañas Cámaras, Audio, Luces y Otros, y «Nuevo producto». Las tarjetas se tocan enteras; desde 1024 px, la tabla;
  - `/admin/catalogo/nuevo` y `/admin/catalogo/:id/editar`: el formulario de una columna, de hasta 480 px;
  - `/admin/catalogo/:id`: el producto, con sus unidades y «Agregar la unidad #N». Desde 1024 px, los datos a la izquierda (400 px) y la tabla a la derecha;
  - `/admin/unidades/:id`: «Editar unidad», con el estado en cuatro opciones y «Dar de baja la unidad» al final;
  - `/admin/unidades/:id/baja`: «Dar de baja la unidad #3».
- **DEBE** mostrar los campos, ayudas y errores por campo como en el formulario de Cuentas: etiqueta arriba, ayuda debajo, y con error, borde, icono y mensaje. Los textos son los del README de los wireframes.
- **DEBE**, al crear con fotos, crear primero el producto y después subir cada foto: pide la URL firmada, sube el archivo con `uploadToSignedUrl` del cliente de Supabase (con la clave publicable, nunca la secreta) y la registra. Si una foto falla, el producto queda creado, y la pantalla del producto muestra «El producto se creó, pero no se pudo subir una foto. Vuelve a intentarlo desde «Editar producto».».
- **DEBE** deshabilitar «Agregar otra foto» con dos fotos y mostrar el aviso de RN-34. Mientras envía, los botones dicen «Creando…», «Guardando…», «Agregando…» o «Dando de baja…» (DD-05). Y debe mostrar los mensajes de éxito del README de los wireframes.
- **DEBE** mostrar el nivel como etiqueta («Nivel 2» o «Sin nivel») solo en el panel. **NO DEBE** usarlo para impedir reservas ni mostrarlo al estudiante mientras S55 no se confirme (CA-2.2.9).
- **DEBE** poner los textos nuevos en `es.js` y `en.js`, y agregar a DESIGN.md la sección «Catálogo» del panel, la barra en dos filas y los textos, citando DD-18.

### Criterios de aceptación

- **CA-21.1 (CA-2.2.1, CA-2.2.8, CA-2.2.9):** DADO un cuerpo con nombre «Zoom H6», descripción, la categoría Grabadoras y Mezcladoras, `nivel: 2` y `unidades: 4`, CUANDO el admin lo envía, ENTONCES responde 201 y se llamó a `crear_producto` con esos datos. Después, `GET /api/admin/productos?grupo=audio` lo trae con `nivel: 2` y «4 unidades».
- **CA-21.2 (validación):** DADO un cuerpo sin nombre, con `nivel: 4` y `unidades: 0`, CUANDO el admin lo envía, ENTONCES responde 400 con los tres mensajes en `detalles` y no llama a `crear_producto`. Un `nombreEn` vacío se guarda como `null`.
- **CA-21.3 (CA-2.2.2):** DADO la Tascam DR-05 con #1 a #3, CUANDO el admin agrega una unidad con la serie «18A0021», ENTONCES responde 201 con `numero: 4` y `estado: "disponible"`. Y si la #3 está de baja, la nueva sigue siendo la #4.
- **CA-21.4 (CA-2.2.3):** DADO una unidad `disponible`, CUANDO el admin la cambia a `mantenimiento`, `dañado`, `extraviado` y de vuelta a `disponible`, ENTONCES cada cambio responde 200. Con `en uso` o `baja`, responde 400 con el mensaje de `validarUnidad`.
- **CA-21.5 (CA-2.2.4):** DADO que `dar_de_baja_unidad` responde `ok`, CUANDO el admin da de baja la #3, ENTONCES responde 200 y `GET /api/admin/productos/:id` ya no la trae en `unidades`, pero sí en `bajas`. Con `en_reserva`, responde 409 con el mensaje que nombra la reserva.
- **CA-21.6 (CA-2.2.5):** DADO un producto con dos fotos, CUANDO el admin pide subir una tercera, ENTONCES responde 409 «Cada producto tiene como máximo dos fotos. Quita una para agregar otra.» y no pide URL firmada.
- **CA-21.7 (CA-2.2.7):** DADO la Tascam DR-40, CUANDO el admin cambia su nombre, descripción, categoría o nivel, o la serie de su #2, ENTONCES responde 200, se actualizó solo esa fila, y no se tocaron `assets.id` ni `reserva_items`.
- **CA-21.8 (CA-2.2.6, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/productos`, `/api/admin/unidades` o `/api/admin/categorias`, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.».
- **CA-21.9 (BD, CA-2.2.4, CA-2.2.5, CA-2.2.6, CA-2.2.7, CA-2.2.8):** DADO Supabase, dentro de una transacción con `rollback`:
  - `crear_producto` con 4 unidades deja #1 a #4 `disponible`, con un `slug` único;
  - una tercera foto en `product_images` falla;
  - `dar_de_baja_unidad` de una unidad con una reserva aprobada futura responde `en_reserva`, y de una con solo reservas pasadas, `ok`. Esta última deja la fila con `status = 'baja'`, fuera de `v_unidades_estudiante` y con sus `reserva_items` intactos;
  - cambiar la serie no cambia el `asset_id` de sus reservas;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, insertar o actualizar en `products` o `assets` falla (S54), y no se pueden ejecutar las funciones.
- **CA-21.10 (dominio):** DADO `validarProducto`, `validarUnidad` y `resumenUnidades`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los mensajes y textos exactos.
- **CA-21.11 (pantallas):** DADO los wireframes de `docs/specs/21-productos-unidades/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Catálogo», «Nuevo producto» y «Producto» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: la barra del panel cabe en dos filas a 320 px en Solicitudes, Catálogo y Cuentas, no hay desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-21.12 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea «Zoom H6» con 4 unidades y una foto, ENTONCES el estudiante lo ve en la pestaña Audio de su catálogo con la foto y las unidades #1 a #4. Después del recorrido, el producto de prueba se borra.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-21.1 a CA-21.8 | Tests en `test/admin-catalogo.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`) |
| CA-21.10 | Tests en `test/dominio/productos.test.js` |
| CA-21.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/009_catalogo_admin.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-21.11 | Capturas con `npm run captura` y `--simular`, en `docs/specs/21-productos-unidades/capturas/`, una por wireframe, más la barra a 320 px |
| CA-21.12 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas, y borrado del producto de prueba al terminar |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Dar de baja un producto entero.
- Crear productos por cantidad y cambiar sus existencias (DD-09).
- Kits (HU-2.3), espacios (HU-2.4), importar el Excel (HU-2.7) y la búsqueda (HU-4.10).
- Avisar de las reservas aprobadas afectadas cuando una unidad pasa a `dañado` o `extraviado`.
- Usar el nivel para impedir reservas (S55).

### Resultados de la verificación

**Número de migración.** La 009 ya la usó la Spec 20 (`009_modificar_reserva.sql`), así que la migración de esta spec es `supabase/migrations/010_catalogo_admin.sql` y su verificación `supabase/verificaciones/010_catalogo_admin.sql`.

**CA-21.1 a CA-21.8 y CA-21.10:** 42 tests en `test/admin-catalogo.test.js` y 11 en `test/dominio/productos.test.js`; `npm test` en verde.

**CA-21.9:** la migración se aplicó desde fuera de VS Code (`apply_migration` declina en la extensión). La verificación se ejecutó con `execute_sql` en una transacción que terminó con un error a propósito, para devolver los resultados sin confirmar nada; después, no quedó ningún producto `verif-producto%` ni el usuario de prueba.

| Consulta | Resultado |
| --- | --- |
| 21.9_1_unidades | `1:disponible,2:disponible,3:disponible,4:disponible` |
| 21.9_1_slug | `verif-producto\|verif-producto-2` |
| 21.9_2_tercera_foto | `23514\|máximo dos fotos` |
| 21.9_3_baja_en_reserva | `en_reserva\|reserva=true\|Verif Eva` |
| 21.9_3_baja_pasadas | `{"ok": true}` |
| 21.9_3_estado | `baja` |
| 21.9_3_en_vista | `0` |
| 21.9_3_items_intactos | `1` |
| 21.9_3_otra_vez | `{"ok": false, "motivo": "ya_baja"}` |
| 21.9_3_no_existe | `{"ok": false, "motivo": "no_existe"}` |
| 21.9_4_serie_misma_res | `true` |
| 21.9_5_insert_products, insert_assets, crear_producto, dar_de_baja | `42501` |
| 21.9_5_update_products, update_assets | `0 filas` |
| 21.9_6_permisos | `service_role=t\|t authenticated=f\|f anon=f\|f` |
| 21.9_6_costo_api | `false` |
| 21.9_6_nivel | `23514` |

`get_advisors` (security): ningún aviso nuevo. Siguen los anteriores a esta spec: `security_definer_view` en `v_catalogo_estudiante` y `v_unidades_estudiante`, `cuenta_activa()` ejecutable por `authenticated` y la protección de claves filtradas apagada.

**CA-21.11:** capturas con `--simular` (`docs/specs/21-productos-unidades/simulaciones/`) en `docs/specs/21-productos-unidades/capturas/`: `catalogo-390`, `catalogo-1280`, `producto-390`, `producto-1280`, `nuevo-producto-390`, `nuevo-producto-1280`, `creado-390`, `unidad-agregada-390`, `editar-unidad-390`, `confirmar-baja-390`, `baja-en-reserva-390`, `dada-de-baja-390`, `editar-producto-390`, `errores-390` y la barra del panel a 320 px en Solicitudes, Catálogo y Cuentas (`barra-*-320`). La estructura, el orden y los textos coinciden con los wireframes, salvo lo que dice «Pendientes». Ninguna pantalla tiene desplazamiento horizontal a 320, 390, 768, 1024 ni 1280 px.

**CA-21.12:** recorrido con Playwright, con la API y el cliente conectados a Supabase y las sesiones guardadas de una cuenta de admin y una de estudiante del equipo:

1. El admin llenó «Nuevo producto» con «Zoom H6», la categoría Grabadoras y Mezcladoras, una foto JPG y 4 unidades (`e2e-1-formulario-390`), y tocó «Crear producto». La API respondió con el producto 34 (`slug` `zoom-h6`) y la pantalla dijo «Creaste Zoom H6 con 4 unidades. Ya se ve en la pestaña Audio.». En su pantalla, «Unidades (4)» con #1 a #4 «Disponible» (`e2e-2-producto-390`, tomada después de quitar la foto en el paso 3).
2. El estudiante, con fechas elegidas, abrió la pestaña Audio: la tarjeta «Zoom H6» tiene la foto subida al bucket `catalogo` (cargada en el navegador) y el selector con #1, #2, #3 y #4 (`e2e-3-estudiante-audio-390`).
3. El admin quitó la foto desde «Editar producto»: después, `product_images` del producto tenía 0 filas y `storage.objects` 0 archivos bajo `productos/34/`.
4. Las 4 unidades y el producto se borraron con SQL; ninguna estaba en una reserva.

**Decisiones al implementar:**

- La API usa la clave secreta, que en este proyecto no recibe permisos automáticos: la 010 le da permisos por columna sobre `assets` (sin costo, AIN ni notas) y solo los `update` que usa el panel.
- Al quitar una foto, el archivo del bucket se borra solo si su ruta empieza por `productos/<id>/`: las fotos del demo las comparten los kits.
- Al editar, los cambios de fotos se aplican al guardar, junto con los datos; si una foto falla, el producto se guarda igual y el aviso lo dice.
- Un campo opcional demasiado largo responde «Usa como máximo N caracteres.».
- `scripts/captura.js`: en una lista, `--rellenar` elige la opción por su texto.

### Pendientes

- Kits, espacios, baja de un producto entero, productos por cantidad, aviso al dañar una unidad y el nivel como regla: DT-01, DT-45, DT-46, DT-47.
- La pestaña del catálogo del panel no va en la URL: DT-48. Archivos huérfanos en el bucket: DT-49.
- Los mensajes de la API solo existen en español, y el idioma está fijo en español (DT-12): los textos en inglés están en `en.js`, pero no se comprobaron en pantalla.
- No se capturó el formulario con una foto recién elegida (el selector de archivos no se maneja con `scripts/captura.js`). En algunas capturas, las fotos del bucket no alcanzan a cargar.
- La tabla «Verificación» y «Archivos» de arriba (texto de la tarjeta) todavía dicen 009; los archivos reales son `010_catalogo_admin.sql`.
- De la revisión adversarial (intento 1), sin corregir:
  - `POST /api/admin/productos/:id/unidades` no revisa si el producto es por cantidad (tiene `stock_items`): solo el frontend esconde «Agregar unidad». Falta responder 409 y su test.
  - `crear_producto` elige el slug con `while exists` sin candado: dos admins que crean a la vez productos con el mismo nombre chocan en el índice único y reciben un 500. Falta un `pg_advisory_xact_lock` sobre el slug base.
  - CA-21.11 queda parcial en inglés (RN-42): no se capturó ninguna pantalla en inglés y los mensajes de la API solo existen en español (DT-12).
  - `limitar_fotos_producto` usa `new.product_id::int` en el candado: fallaría si un id de `products` pasa de 2^31. Usar la versión de un argumento `bigint`.

### Archivos

`supabase/migrations/009_catalogo_admin.sql` · `supabase/verificaciones/009_catalogo_admin.sql` · `src/dominio/productos.js` · `src/routes/adminCatalogo.js` · `src/app.js` · `test/admin-catalogo.test.js` · `test/dominio/productos.test.js` · `client/src/pantallas/Comunes.jsx` (`BarraPanel`) · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioProducto.jsx`, `Producto.jsx`, `Unidad.jsx`, `BajaUnidad.jsx`) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`
