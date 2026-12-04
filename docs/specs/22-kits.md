# Spec 22 · Mantener kits desde el panel

- **Historia:** HU-2.3 · Mantener kits (CA-2.3.1 a CA-2.3.3). **Reglas:** RN-31, RN-42. **Supuestos:** S1, S13, S48, S50, S54. **Decisiones:** DD-05, DD-07, DD-08, DD-09, DD-11, DD-18, DD-19.
- **Objetivo:** que el admin mantenga los kits desde el panel, también desde el celular:
  - crear un kit con su nombre propio y lo que trae;
  - editar su nombre, su descripción y su foto;
  - separarlo, es decir, quitarle un componente para que se reserve suelto.
- **Depende de:**
  - la Spec 21: la sección «Catálogo» del panel (DD-18), `src/routes/adminCatalogo.js`, la subida de fotos con URL firmada y el formulario de producto, que este reutiliza;
  - la migración 001: la política `admin gestiona` en `kits` y `kit_items`, y `es_admin`;
  - la Spec 08: `v_kits` y `contenidoDe` en el catálogo del estudiante.
- **Pantallas:** wireframes aprobados en `docs/specs/22-kits/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/010_kits.sql`; si 008 o 009 todavía no están tomados, se usa el número siguiente al mayor de la carpeta)**

`kits` y `kit_items` ya tienen RLS, con lectura para todos y escritura solo del admin (migración 001). Esta migración no crea tablas.

- **DEBE** crear `guardar_kit(p_kit_id bigint, p_nombre text, p_descripcion text, p_descripcion_en text, p_componentes jsonb)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. `p_componentes` es `[{ "producto_id": 24, "cantidad": 1 }, …]`. En una sola transacción:
  1. con `p_kit_id` nulo, crea el kit; si no, bloquea el kit (`for update`), y si no existe responde `{ ok: false, motivo: 'no_existe' }`;
  2. si el nombre recortado está vacío o pasa de 120 caracteres, o si `p_componentes` está vacío, responde `{ ok: false, motivo: 'incompleto' }`;
  3. si otro kit tiene el mismo nombre (`lower(trim(name))`), responde `nombre_repetido`. Si un producto no existe o una cantidad no está entre 1 y 50, responde `componente_invalido`;
  4. si el kit editado tiene alguna fila de `kit_items` con `asset_id`, responde `unidades_fijas` y no lo cambia. Ninguno del demo la tiene;
  5. al crear, inserta en `kits` con un `slug` único sacado del nombre, como en `crear_producto` (`kit-sony-pxw-z90v-3`), `total_count = 1`, `available_count = 1` y `name_en` nulo (S50). Al editar, cambia el nombre (y su `slug`) y las descripciones;
  6. reescribe `kit_items`: borra las filas del kit e inserta una por producto, sumando las cantidades de un mismo producto repetido, con `source = 'panel'`;
  7. responde `{ ok: true, id, quitados: [<nombres de los productos que ya no están>] }`.
- **DEBE** crear `cambiar_foto_kit(p_kit_id bigint, p_ruta text, p_url text)`, `security definer`. Guarda `image_path` e `image_url` (o los pone en nulo, si `p_ruta` es nula) y devuelve la ruta anterior.
- **DEBE** dar permiso de ejecutar las dos funciones solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/010_kits.sql` con los casos de CA-22.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/kits.js`, funciones puras)**

- **DEBE** crear `validarKit(cuerpo)`, que devuelve `{ datos }` o `{ error, detalles }`:
  - `nombre`: «Escribe el nombre del kit.» (de 1 a 120 caracteres, recortado);
  - `descripcion` y `descripcionEn`: opcionales, hasta 2000 caracteres. Vacías se guardan como `null`;
  - `componentes`: «Agrega al menos un componente.» si viene vacío o no es una lista. Cada uno es `{ productoId, cantidad }`, con `productoId` entero y `cantidad` entera de 1 a 50; si no, «Cada componente lleva entre 1 y 50 piezas.». Un producto repetido se suma en una sola línea;
  - `error`, el resumen de arriba: «Falta el nombre y al menos un componente. El kit no se creó.», «Falta el nombre.» o «Falta al menos un componente.». Si el problema es otro: «Revisa los campos marcados.».
- **DEBE** crear `resumenKit(contenido)`, que da «2 productos · 2 piezas», «1 producto · 1 pieza» o «3 productos · 12 piezas». Las líneas del mismo producto se suman con `contenidoDe`, que se exporta de `src/dominio/catalogo.js` sin cambiarlo.

**API** (rutas bajo `/api/admin`, en `src/routes/adminCatalogo.js`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403)

- **DEBE** exponer `GET /api/admin/kits`, con los kits en orden alfabético (`localeCompare` en español): `[{ id, nombre, foto, contenido: [{ productoId, producto, cantidad }], resumen }]`.
- **DEBE** exponer `GET /api/admin/kits/:id`, con `{ id, nombre, descripcion, descripcionEn, foto, contenido: [{ productoId, producto, categoria, cantidad }] }`. Con un kit que no existe o un id que no es entero, responde 404 «No encontramos ese kit.».
- **DEBE** exponer `GET /api/admin/kits/productos`, para la lista «Agregar un producto»: `{ productos: [{ id, nombre, categoria }] }`, todos los productos en orden alfabético. Va antes de `/kits/:id`.
- **DEBE** exponer `POST /api/admin/kits` (201) y `PATCH /api/admin/kits/:id` (200), que validan con `validarKit` y llaman a `guardar_kit`. Responden el kit y `quitados`. Los motivos de la función se responden así:
  - `incompleto` → 400, como `validarKit`;
  - `nombre_repetido` → 400 con `detalles.nombre` «Ya hay un kit con ese nombre. Cambia el número o el modelo.»;
  - `componente_invalido` → 400 con `detalles.componentes` «Elige productos del catálogo, con entre 1 y 50 piezas cada uno.»;
  - `unidades_fijas` → 409 «Este kit tiene unidades asignadas y todavía no se edita desde el panel.»;
  - `no_existe` → 404.
- **DEBE** subir la foto del kit como las de producto (Spec 21):
  - `POST /api/admin/kits/:id/foto/subida` con `{ tipo }` (`image/jpeg` o `image/png`; si no, 400) responde `{ ruta, token }` en el bucket `catalogo`, con la ruta `kits/<id>/<uuid>.<ext>`;
  - `POST /api/admin/kits/:id/foto` con `{ ruta }` la registra con `cambiar_foto_kit`. Una ruta que no es de ese kit responde 400;
  - `DELETE /api/admin/kits/:id/foto` la quita.

  Al cambiar o quitar la foto, se borra el archivo anterior **solo si** su ruta empieza por `kits/<id>/`. Los kits del demo comparten fotos (#1 y #2 usan `478365.jpg`), y esas no se borran.
- **NO DEBE** borrar kits, asignar unidades fijas (`asset_id`) ni cambiar `reserva_items`. Tampoco el cálculo de disponibilidad del catálogo del estudiante, que sigue como hasta ahora: el bloqueo cruzado es de HU-3.2.

**Cliente**

- **DEBE** agregar la pestaña Kits al catálogo del panel, después de Otros. Con Kits activa, el botón primario dice «Nuevo kit» en lugar de «Nuevo producto» (DD-19). La pestaña activa va en la URL (`/admin/catalogo?pestana=kits`), para volver a ella después de crear o al tocar «← Catálogo».
- **DEBE** crear las pantallas de los wireframes:
  - la lista de kits: en el celular, tarjetas que se tocan enteras, con foto o «Sin foto» (DD-07), nombre y resumen; desde 1024 px, la tabla con Foto, Kit, Contenido (cortado con «…»), Piezas y «Ver kit»;
  - `/admin/kits/nuevo` y `/admin/kits/:id/editar`: el formulario de una columna, de hasta 480 px;
  - `/admin/kits/:id`: el kit con «Editar kit» y «Contenido (N)».
- **DEBE** armar los componentes en el formulario, sin llamar a la API hasta guardar:
  - «Agregar componente» agrega el producto elegido con cantidad 1, o le sube la cantidad si ya está;
  - «−» y «+» cambian la cantidad de 1 a 50, y en 1 «−» se ve deshabilitado;
  - «Quitar» lo saca y deja la línea gris «Quitaste <producto>. Se quita del kit al guardar.» con «Deshacer». En un kit nuevo, la línea no aparece.
- **DEBE** mostrar los errores como en el formulario de producto: arriba el resumen de `error`, y en cada campo su mensaje de `detalles`, con borde, icono y texto (CA-2.3.3). Mientras envía, los botones dicen «Creando kit…» o «Guardando…» (DD-05).
- **DEBE**, al crear con foto, crear primero el kit y después subir la foto, como en la Spec 21. Si la foto falla, el kit queda creado y su pantalla muestra «El kit se creó, pero no se pudo subir la foto. Vuelve a intentarlo desde «Editar kit».».
- **DEBE** mostrar los mensajes de éxito del README de los wireframes:
  - al crear, vuelve a la pestaña Kits con «Creaste KIT Sony PXW-Z90V #3 con 2 productos. Ya se ve en la pestaña Kits.», y el kit resaltado con borde de 2 px;
  - al guardar, vuelve al kit con «Guardaste los cambios de <kit>.» y, por cada producto de `quitados`, «<producto> ya se puede reservar suelto.». Debajo del contenido va «Ya no está en el kit: <productos>.».
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, el nombre del kit y de los productos no se traduce, S50) y agregar a DESIGN.md los kits del panel y sus textos, citando DD-19.

### Criterios de aceptación

- **CA-22.1 (CA-2.3.1):** DADO el cuerpo `{ nombre: "KIT Sony PXW-Z90V #3", componentes: [{ productoId: 24, cantidad: 1 }, { productoId: 28, cantidad: 1 }] }`, CUANDO el admin lo envía, ENTONCES responde 201 y se llamó a `guardar_kit` con esos datos. Después, `GET /api/admin/kits` lo trae con ese nombre, su contenido y «2 productos · 2 piezas».
- **CA-22.2 (CA-2.3.3):** DADO un cuerpo sin nombre y con `componentes: []`, CUANDO el admin lo envía, ENTONCES responde 400 con `error` «Falta el nombre y al menos un componente. El kit no se creó.» y los dos mensajes en `detalles`, y no llama a `guardar_kit`. Con solo el nombre vacío, `error` es «Falta el nombre.». Al editar (`PATCH`) vale lo mismo.
- **CA-22.3 (CA-2.3.2):** DADO un kit con Sony PXW-Z90V, Trípode Manfrotto MVH500A y Sony VPLL - Converter, CUANDO el admin lo guarda sin el lente, ENTONCES responde 200 con `quitados: ["Sony VPLL - Converter"]`, y `GET /api/admin/kits/:id` trae solo la cámara y el trípode.
- **CA-22.4 (validación):** DADO un nombre que ya usa otro kit, un producto que no existe o una cantidad de 0, CUANDO el admin envía el kit, ENTONCES responde 400 con el mensaje de cada caso en `detalles`. Un producto repetido en el cuerpo se envía sumado a `guardar_kit`.
- **CA-22.5 (unidades fijas):** DADO que `guardar_kit` responde `unidades_fijas`, CUANDO el admin edita ese kit, ENTONCES responde 409 con su mensaje.
- **CA-22.6 (foto):** DADO el KIT Sony PXW-Z90V #1 con la foto del demo `478365.jpg`, CUANDO el admin sube una foto nueva, ENTONCES `image_path` pasa a `kits/1/<uuid>.jpg` y no se borra `478365.jpg`. Con `tipo: "image/gif"`, responde 400.
- **CA-22.7 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/kits`, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-22.8 (dominio):** DADO `validarKit` y `resumenKit`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los mensajes y textos exactos.
- **CA-22.9 (BD, CA-2.3.1, CA-2.3.2, CA-2.3.3, S54):** DADO Supabase, dentro de una transacción con `rollback`:
  - `guardar_kit` crea «KIT Sony PXW-Z90V #3» con `slug` `kit-sony-pxw-z90v-3`, y `v_kits` lo trae con sus dos componentes;
  - volver a guardarlo sin el trípode deja en `v_kits` solo la cámara, y `quitados` nombra el trípode;
  - sin nombre o sin componentes responde `incompleto` y no crea nada; con un nombre repetido responde `nombre_repetido`;
  - un kit con una fila con `asset_id` responde `unidades_fijas` y queda igual;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, insertar en `kits` o `kit_items` falla, y no se pueden ejecutar las funciones.
- **CA-22.10 (pantallas):** DADO los wireframes de `docs/specs/22-kits/wireframes/`, CUANDO se capturan sus estados a 390 px (y la pestaña Kits y «Nuevo kit» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: las cinco pestañas caben a 320 px sin desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-22.11 (de punta a punta, CA-2.3.1 y CA-2.3.2):** DADO la app con Supabase, CUANDO el admin crea «KIT Prueba Z90V» con cámara, trípode y el Sony VPLL - Converter, y después le quita el lente, ENTONCES el estudiante ve el kit en su pestaña Kits solo con cámara y trípode, y puede agregar al carrito una unidad del Sony VPLL - Converter suelta. Después del recorrido, el kit de prueba se borra.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-22.1 a CA-22.7 | Tests en `test/admin-kits.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`) |
| CA-22.8 | Tests en `test/dominio/kits.test.js` |
| CA-22.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/010_kits.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-22.10 | Capturas con `npm run captura` y `--simular`, en `docs/specs/22-kits/capturas/`, una por wireframe, más las pestañas a 320 px |
| CA-22.11 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas, y borrado del kit de prueba al terminar |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Borrar un kit entero.
- Asignar unidades fijas a un kit (`kit_items.asset_id`, S1) y editar los kits que ya tengan alguna.
- El nombre en inglés del kit (`kits.name_en` queda nulo, S50).
- Avisar al admin de las reservas que tienen un kit cuyo contenido cambió.
- El bloqueo cruzado entre kits y sus componentes (HU-3.2, CA-3.2.5) y la disponibilidad del kit en el panel.

### Archivos

`supabase/migrations/010_kits.sql` · `supabase/verificaciones/010_kits.sql` · `src/dominio/kits.js` · `src/dominio/catalogo.js` (exportar `contenidoDe`) · `src/routes/adminCatalogo.js` · `test/admin-kits.test.js` · `test/dominio/kits.test.js` · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioKit.jsx`, `Kit.jsx`) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Resultados de la verificación

**CA-22.1 a CA-22.8:** `npm test` en verde (675 tests). `test/admin-kits.test.js` (20 tests: CA-22.1 a CA-22.7 y el orden del contenido), `test/dominio/kits.test.js` (12 tests, CA-22.8), `test/cliente/kitsPanel.test.js` (9 tests: armar los componentes del formulario) y `test/cliente/navegacion.test.js` (las rutas `/admin/kits/…`).

**CA-22.9:** la migración se llama `011_kits.sql`, porque la 010 ya la usó la Spec 21. Se aplicó desde fuera de VS Code (`apply_migration` declina en la extensión), y después otra vez con el contenido final de `guardar_kit`, que inserta los componentes en el orden del formulario. `supabase/verificaciones/011_kits.sql` se ejecutó en el SQL Editor, con el `select` final cambiado por un `raise exception`: así devolvió los resultados sin confirmar nada (el `execute_sql` del MCP también declina porque escribe).

| Clave | Resultado |
| --- | --- |
| 22.9_1_creado | `ok=true\|slug=kit-sony-pxw-z90v-3\|name_en=null\|1/1` |
| 22.9_1_v_kits | `Sony PXW-Z90V x1, Trípode Manfrotto MVH500A x1` |
| 22.9_1_source | `panel` |
| 22.9_2_quitados | `["Trípode Manfrotto MVH500A"]` |
| 22.9_2_v_kits | `Sony PXW-Z90V x3` |
| 22.9_3_sin_nombre | `incompleto\|kits=igual` |
| 22.9_3_sin_componentes | `incompleto\|kits=igual` |
| 22.9_3_repetido | `nombre_repetido` |
| 22.9_3_invalido | `componente_invalido\|componente_invalido\|componente_invalido` |
| 22.9_4_unidades_fijas | `unidades_fijas\|igual` |
| 22.9_4_no_existe | `no_existe` |
| 22.9_5_insert_kits | `42501` |
| 22.9_5_insert_items | `42501` |
| 22.9_5_guardar_kit | `42501` |
| 22.9_5_cambiar_foto | `42501` |
| 22.9_6_permisos | `service_role=t\|t authenticated=f\|f anon=f\|f` |
| 22.9_6_foto | `478365.jpg\|kits/1/x.jpg\|null` |

Después, en la base no quedó ningún kit de prueba. `get_advisors` (security): ningún aviso nuevo. Siguen los anteriores a esta spec: `security_definer_view` en `v_catalogo_estudiante` y `v_unidades_estudiante`, `cuenta_activa()` ejecutable por `authenticated` y la protección de claves filtradas apagada.

**CA-22.10:** capturas con `--simular` (`docs/specs/22-kits/simulaciones/`, con los kits y productos reales del demo) en `docs/specs/22-kits/capturas/`: `kits-390`, `kits-1280`, `nuevo-kit-390`, `nuevo-kit-1280`, `nuevo-kit-error-390`, `kit-creado-390`, `kit-390`, `editar-kit-390`, `kit-separado-390` y `pestanas-320`. La estructura, el orden y los textos coinciden con los wireframes, salvo lo que dice «Pendientes». Las cinco pestañas caben a 320 px sin desplazamiento horizontal. Las 56 claves de texto nuevas existen en `en.js`, sin textos en español.

**CA-22.11:** recorrido con Playwright, con la API y el cliente conectados a Supabase y las sesiones guardadas de una cuenta de admin y una de estudiante del equipo:

1. El admin llenó «Nuevo kit» con «KIT Prueba Z90V», agregó Sony PXW-Z90V, Trípode Manfrotto MVH500A y Sony VPLL - Converter, y tocó «Crear kit» (`e2e-1-creando-390`, con el botón en «Creando kit…»). En la base quedó el kit 10, con `slug` `kit-prueba-z90v`, `name_en` nulo y los tres componentes en ese orden, con `source = 'panel'`. En la pestaña Kits del panel aparece con «3 productos · 3 piezas» (`e2e-2-pestana-kits-390`).
2. El admin abrió «Editar KIT Prueba Z90V», tocó «Quitar» en el Sony VPLL - Converter (aparece la línea «Quitaste Sony VPLL - Converter. Se quita del kit al guardar.») y guardó (`e2e-3-guardando-390`). Después, `kit_items` y `v_kits` del kit 10 tenían solo la cámara y el trípode.
3. El estudiante, con fechas elegidas (mié 9 dic · 10:00 – 12:00), abrió la pestaña Kits: «KIT Prueba Z90V» trae «1 × Sony PXW-Z90V» y «1 × Trípode Manfrotto MVH500A» (`e2e-4-estudiante-kits-390`). En la pestaña Cámaras eligió la #1 del Sony VPLL - Converter y la agregó suelta: «Revisar y enviar» la muestra como «Sony VPLL - Converter #1» (`e2e-5-estudiante-lente-390`). La solicitud no se envió.
4. El kit de prueba se borró con SQL al terminar (no estaba en ninguna reserva).

**Decisiones al implementar:**

- El contenido de un kit se lista en el orden en que se agregó (`kit_items.id`), como en los wireframes, y no en orden alfabético.
- El resumen («2 productos · 2 piezas») se arma en el cliente con los textos del idioma de la pantalla. El `resumen` de la API queda en español, como pide la spec.
- La pestaña activa va en `?pestana=`. `navegar` y `alHacerClic` conservan el query, y `useRuta` vuelve a dibujar cuando solo cambia el query. «← Catálogo» desde un producto vuelve a la pestaña de ese producto (antes se recordaba en memoria). Paga la DT-48.
- `guardar_kit` toma un candado (`pg_advisory_xact_lock`) para que dos admins no creen a la vez dos kits con el mismo nombre. Primero valida la forma de cada componente y después sus valores, porque SQL no garantiza el orden de un `or`.
- Si el kit se crea pero la foto falla, se va a la pantalla del kit con el aviso, en vez de a la pestaña Kits.
- Al editar, si la foto no se puede cambiar, el kit se guarda igual y el aviso lo dice: «Guardaste los cambios, pero no se pudo cambiar la foto. Vuelve a intentarlo desde «Editar kit».».

### Pendientes

- Borrar un kit entero, asignarle unidades fijas y editar los que ya tienen alguna: DT-50.
- El nombre en inglés del kit (`kits.name_en` queda nulo, S50): DT-51.
- Avisar de las reservas con un kit cuyo contenido cambió, la disponibilidad del kit en el panel y el bloqueo cruzado (HU-3.2, CA-3.2.5): DT-52.
- En el formulario con error, el campo «Nombre» muestra el mensaje en lugar de la ayuda (`Campo` muestra uno solo). El wireframe muestra los dos.
- En la tabla de escritorio solo el enlace «Ver kit» abre el kit, no la fila entera, igual que en la tabla de productos de la Spec 21.
- No se capturó el formulario con una foto recién elegida, porque `scripts/captura.js` no maneja el selector de archivos. En algunas capturas, las fotos del bucket no alcanzan a cargar.
