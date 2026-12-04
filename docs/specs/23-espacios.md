# Spec 23 · Mantener espacios y estaciones desde el panel

- **Historia:** HU-2.4 · Mantener espacios (CA-2.4.1, CA-2.4.2 y CA-2.4.4; CA-2.4.3 ya lo cubre la Spec 09). **Reglas:** RN-13, RN-27, RN-32, RN-33, RN-42. **Supuestos:** S2, S48, S50, S51, S52, S53, S54. **Decisiones:** DD-05, DD-07, DD-08, DD-11, DD-18, DD-20.
- **Objetivo:** que el admin mantenga los espacios desde el panel, también desde el celular:
  - crear y editar un espacio con su nombre, su descripción (en español y en inglés) y su foto;
  - marcarlo como solo para profesores y admin, para que el estudiante no lo vea ni lo reserve;
  - agregarle estaciones (estación 1, 2…), que el estudiante reserva como unidades, aparte del espacio completo.
- **Depende de:**
  - la Spec 21: la sección «Catálogo» del panel (DD-18), `src/routes/adminCatalogo.js`, la subida de fotos con URL firmada y la pantalla de unidad;
  - la Spec 22: la pestaña Kits. Si todavía no está, Espacios va después de Otros;
  - la migración 001: `spaces` con RLS, `assets.space_id`, `asignar_numero_unidad` y `v_unidades_estudiante` con `space_id`;
  - las Specs 08, 09 y 12: el catálogo, la solicitud, Mis reservas y las etiquetas de los ítems.
- **Pantallas:** wireframes aprobados en `docs/specs/23-espacios/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/011_espacios.sql`; si los números anteriores todavía no están tomados, se usa el siguiente al mayor de la carpeta)**

`spaces` ya tiene RLS, con lectura para los usuarios con sesión y escritura solo del admin (migración 001). Esta migración no crea tablas.

- **DEBE** agregar a `products` la columna `space_id bigint references public.spaces(id)`, con un índice único donde no es nula: es el producto de las estaciones de un espacio. Se usa `add column if not exists`. Como `nivel` (Spec 21), se pierde si se restaura `catalogo_demo.sql`, y la migración se vuelve a correr después (S48).
- **DEBE** crear `agregar_estacion(p_space_id bigint, p_serie text)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. En una sola transacción:
  1. bloquea el espacio (`for update`). Si no existe o está de `baja`, responde `{ ok: false, motivo: 'no_existe' }`;
  2. busca el producto del espacio (`products.space_id`). Si no hay, lo crea con el nombre «Estación · <espacio>», un `slug` único y `category_id` nulo;
  3. inserta la unidad con `name = 'Estación'`, la serie (nula si viene vacía), `status = 'disponible'` y `space_id`. El trigger `asignar_numero_unidad` le da el número siguiente, contando las de baja (S53);
  4. responde `{ ok: true, id, numero }`.
- **DEBE** dar permiso de ejecutar la función solo a `service_role`. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/011_espacios.sql` con los casos de CA-23.9, dentro de una transacción con `rollback`.

**Dominio (funciones puras)**

- **DEBE** crear `validarEspacio(cuerpo)` en `src/dominio/espacios.js`, que devuelve `{ datos }` o `{ detalles }` por campo:
  - `nombre`: «Escribe el nombre del espacio.» (de 1 a 120 caracteres, recortado). `nombreEn` es opcional, con el mismo largo;
  - `descripcion` y `descripcionEn`: opcionales, hasta 2000 caracteres. Un texto opcional vacío se guarda como `null` (S50);
  - `soloProfesoresAdmin`: booleano, falso si no viene. Otro valor da «Indica si el espacio es solo para profesores y admin.».
- **DEBE** crear `resumenEstaciones(n)`: «Sin estaciones», «1 estación», «3 estaciones».
- **DEBE** cambiar `armarCatalogo` (`src/dominio/catalogo.js`):
  - una unidad con `space_id` es una estación: no entra en la pestaña de su producto, sino en `estaciones` del espacio, como `[{ id, numero, etiqueta: "Est. 2", estado }]`, ordenadas por número y con el mismo cálculo de estado que las unidades (RN-28, RN-29). Así, un producto de estaciones queda sin unidades y no aparece (CA-2.1.4);
  - cada espacio trae `estaciones` (vacío si no tiene) y `foto` (`image_url`, o `null`). Los espacios `solo_profesores_admin` y los de `baja` siguen sin aparecer, con sus estaciones (CA-2.4.2).
- **DEBE** cambiar `etiquetaItem` (`src/dominio/reservas.js`): una unidad con `espacio` da «Laboratorio MS-204 · estación 2». En `etiquetasDeItems` (bandeja) y en la solicitud (`src/dominio/solicitud.js`), una unidad con `space_id` usa el nombre de su espacio. Los mensajes de choque de una estación no llevan «La» delante: «Laboratorio MS-204 · estación 2 ya no está libre…» y «Laboratorio MS-204 · estación 2 está en mantenimiento…».

**API** (rutas de admin bajo `/api/admin`, en `src/routes/adminCatalogo.js`, todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403)

- **DEBE** exponer `GET /api/admin/espacios`, con los espacios que no están de `baja`, en orden alfabético: `[{ id, nombre, foto, soloProfesoresAdmin, estaciones, resumen }]`. `estaciones` cuenta las que no están de baja.
- **DEBE** exponer `GET /api/admin/espacios/:id`, con `{ id, nombre, nombreEn, descripcion, descripcionEn, foto, soloProfesoresAdmin }` y además:
  - `estaciones` sin las de baja: `[{ id, numero, serie, estado }]`;
  - `bajas` (los números dados de baja);
  - `siguienteNumero` (el mayor número más uno, contando las bajas, o 1).

  Con un espacio que no existe, de `baja` o con un id que no es entero, responde 404 «No encontramos ese espacio.».
- **DEBE** exponer `POST /api/admin/espacios` (201) y `PATCH /api/admin/espacios/:id` (200), que validan con `validarEspacio` y escriben en `spaces`:
  - un nombre repetido (`23505` en `spaces_name_key`) responde 400 con `detalles.nombre` «Ya hay un espacio con ese nombre.»;
  - al cambiar el nombre, se cambia también el del producto de sus estaciones («Estación · <nombre>»);
  - `PATCH` no toca `status` ni las reservas que ya tienen el espacio.
- **DEBE** exponer `POST /api/admin/espacios/:id/estaciones` con `{ serie }` (opcional, hasta 60 caracteres). Llama a `agregar_estacion` y responde 201 con `{ id, numero, estado: "disponible" }`, o 404 con `no_existe`. Si dos admins agregan a la vez y choca el índice único `(product_id, unit_number)`, se reintenta una vez.
- **DEBE** subir la foto del espacio como la del kit (Spec 22): `POST /api/admin/espacios/:id/foto/subida`, `POST /api/admin/espacios/:id/foto` y `DELETE /api/admin/espacios/:id/foto`, con rutas `espacios/<id>/<uuid>.<ext>` en el bucket `catalogo`. Guardan `image_path`, y al cambiar o quitar la foto se borra el archivo anterior solo si su ruta empieza por `espacios/<id>/`.
- **DEBE** cambiar las rutas de la Spec 21:
  - `GET /api/admin/productos` no trae los productos con `space_id`;
  - `GET /api/admin/unidades/:id` trae `espacio: { id, nombre }` si la unidad es una estación, para que su pantalla vuelva al espacio.
- **DEBE** cambiar el catálogo del estudiante y las etiquetas:
  - en `GET /api/catalogo` y en `POST /api/reservas`, `COLUMNAS.unidades` pide también `space_id` y `COLUMNAS.espacios` pide `image_path`. La foto se convierte en URL pública con `storage.from('catalogo').getPublicUrl`;
  - `leerNombres` (`src/routes/adminReservas.js`) pide `space_id` de las unidades. Así, la bandeja, Mis reservas y los correos dicen «Laboratorio MS-204 · estación 2».
- **NO DEBE** cambiar el estado de un espacio ni borrarlo, bloquear las estaciones cuando se reserva el espacio completo, ni al revés (S2, HU-3.2), ni leer `assets` para el estudiante (S51).

**Cliente**

- **DEBE** agregar la pestaña Espacios al catálogo del panel, después de Kits, con el botón primario «Nuevo espacio» (DD-20) y la pestaña en la URL (`?pestana=espacios`). Las seis pestañas se ven como en el catálogo del estudiante, sin desplazamiento horizontal de la página desde 320 px.
- **DEBE** crear las pantallas de los wireframes:
  - la lista: en el celular, tarjetas que se tocan enteras, con foto o «Sin foto» (DD-07), nombre, resumen de estaciones y la etiqueta «Solo profesores y admin»; desde 1024 px, la tabla con Foto, Espacio, Estaciones, «Quién lo reserva» y «Ver espacio»;
  - `/admin/espacios/nuevo` y `/admin/espacios/:id/editar`: el formulario de una columna, de hasta 480 px, con la casilla «Solo para profesores y admin» y su ayuda;
  - `/admin/espacios/:id`: el espacio, con quién lo reserva, «Editar espacio», «Estaciones (N)» y «Agregar la estación N». Desde 1024 px, los datos a la izquierda (400 px) y la tabla a la derecha.
- **DEBE** adaptar la pantalla de unidad (Spec 21) a una estación: vuelve con «← Laboratorio MS-204», su título es «Laboratorio MS-204 · estación 2», y después de guardar o dar de baja vuelve al espacio.
- **DEBE** mostrar los mensajes de éxito del README de los wireframes:
  - «Creaste <espacio>. Ya se ve en la pestaña Espacios.»;
  - «Guardaste los cambios de <espacio>.», más «Ya no aparece en el catálogo del estudiante.» o «Ya aparece en el catálogo del estudiante.» si cambió la casilla;
  - «Agregaste la estación 4 del Laboratorio MS-204.», con la estación resaltada con borde de 2 px.

  Mientras envía, los botones dicen «Creando…», «Guardando…» o «Agregando…» (DD-05).
- **DEBE** cambiar la tarjeta de espacio del catálogo del estudiante (CA-2.4.4):
  - si tiene estaciones, el selector como tallas «Qué reservas», con «Completo» y «Est. 1», «Est. 2»…; una estación en mantenimiento o en uso se ve pero no se elige, y dice por qué («mant.», «en uso»);
  - el botón dice «Agregar el espacio completo a la reserva» o «Agregar estación 2 a la reserva»;
  - una estación va al carrito como `{ tipo: "unidad", id }`, con la etiqueta «Laboratorio MS-204 · estación 2» en el carrito y en «Revisar y enviar»;
  - un espacio sin estaciones sigue como en la Spec 08, y si tiene foto, la muestra.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, el selector dice «Whole space» y «St. 2», y la etiqueta «<espacio> · station 2» usa el nombre en inglés del espacio si lo tiene, S50) y agregar a DESIGN.md los espacios del panel, las estaciones y el selector «Qué reservas», citando DD-20.

### Criterios de aceptación

- **CA-23.1 (CA-2.4.1):** DADO el cuerpo `{ nombre: "Sala de edición", descripcion: "…", soloProfesoresAdmin: false }`, CUANDO el admin lo envía, ENTONCES responde 201 y `GET /api/admin/espacios` lo trae con «Sin estaciones». Con `PATCH` a «Estudio de TV» con `nombreEn: "TV Studio"` y otra descripción, responde 200 y `GET /api/admin/espacios/:id` trae los datos nuevos.
- **CA-23.2 (validación):** DADO un cuerpo sin nombre, o con el nombre «H104», que ya existe, CUANDO el admin lo envía, ENTONCES responde 400 con «Escribe el nombre del espacio.» o «Ya hay un espacio con ese nombre.» en `detalles.nombre`. Un `nombreEn` vacío se guarda como `null`.
- **CA-23.3 (CA-2.4.2):** DADO el «Estudio de TV», CUANDO el admin lo marca con `soloProfesoresAdmin: true`, ENTONCES responde 200, `GET /api/catalogo` ya no lo trae en `espacios`, y `GET /api/admin/espacios` sí, con `soloProfesoresAdmin: true`.
- **CA-23.4 (CA-2.4.4, panel):** DADO el «Laboratorio MS-204» sin estaciones, CUANDO el admin agrega tres, ENTONCES cada una responde 201 con `numero` 1, 2 y 3, y `GET /api/admin/espacios/:id` las trae con `siguienteNumero: 4`. `GET /api/admin/productos` no trae el producto «Estación · Laboratorio MS-204».
- **CA-23.5 (CA-2.4.4, estudiante):** DADO el laboratorio con tres estaciones, CUANDO el estudiante pide `GET /api/catalogo`, ENTONCES el espacio trae `estaciones` con «Est. 1» a «Est. 3» y su estado, y ninguna pestaña de equipos trae el producto de las estaciones. Con `POST /api/reservas` con `{ tipo: "unidad", id: <estación 2> }` y el espacio completo en otra solicitud, las dos responden 201.
- **CA-23.6 (etiquetas):** DADO una reserva con la estación 2, CUANDO se arman las etiquetas en la bandeja, en Mis reservas o en un correo, ENTONCES dicen «Laboratorio MS-204 · estación 2».
- **CA-23.7 (foto):** DADO un espacio sin foto, CUANDO el admin sube una, ENTONCES `image_path` queda en `espacios/<id>/<uuid>.<ext>` y `GET /api/catalogo` trae su URL pública en `foto`. Con `tipo: "image/gif"`, responde 400.
- **CA-23.8 (S54, API):** DADO un estudiante con sesión, CUANDO pide cualquier ruta de `/api/admin/espacios`, ENTONCES responde 403 «No tienes acceso al panel de la bodega.».
- **CA-23.9 (BD, CA-2.4.2, CA-2.4.4, S54):** DADO Supabase, dentro de una transacción con `rollback`:
  - `agregar_estacion` dos veces en el Laboratorio MS-204 crea un solo producto «Estación · Laboratorio MS-204» y las unidades #1 y #2 `disponible`, con `space_id`, que se ven en `v_unidades_estudiante`;
  - con la #2 de baja, la siguiente es la #3;
  - con un espacio de `baja`, responde `no_existe`;
  - con el rol `authenticated` y el correo de un estudiante en `request.jwt.claims`, actualizar `spaces` falla y no se puede ejecutar la función.
- **CA-23.10 (dominio):** DADO `validarEspacio`, `resumenEstaciones`, `armarCatalogo` y `etiquetaItem`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y textos exactos. Los tests del catálogo de la Spec 08 siguen pasando.
- **CA-23.11 (pantallas):** DADO los wireframes de `docs/specs/23-espacios/wireframes/`, CUANDO se capturan sus estados a 390 px (y la pestaña Espacios, «Editar espacio» y el laboratorio también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además, a 320 px no hay desplazamiento horizontal, y en inglés ningún texto queda en español.
- **CA-23.12 (de punta a punta):** DADO la app con Supabase, CUANDO el admin agrega dos estaciones al «Laboratorio MS-204» y marca el «Estudio de TV» como solo para profesores y admin, ENTONCES el estudiante ya no ve el Estudio de TV y envía una solicitud con la estación 2, que la bandeja muestra como «Laboratorio MS-204 · estación 2». Después del recorrido, se desmarca el Estudio de TV y se dan de baja las estaciones de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-23.1 a CA-23.8 | Tests en `test/admin-espacios.test.js`, con un doble de Supabase (tablas, `rpc` y `storage`), y en `test/catalogo.test.js` y `test/reservas.test.js` para el estudiante |
| CA-23.10 | Tests en `test/dominio/espacios.test.js` y en los del catálogo y las reservas |
| CA-23.9 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/011_espacios.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-23.11 | Capturas con `npm run captura` y `--simular`, en `docs/specs/23-espacios/capturas/`, una por wireframe, más la pestaña a 320 px |
| CA-23.12 | Recorrido manual con la cuenta de admin y una de estudiante del equipo, con capturas. Al terminar, se deja el catálogo como estaba |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El bloqueo cruzado entre el espacio completo y sus estaciones (S2, HU-3.2, CA-3.2.6).
- Cambiar el estado de un espacio (mantenimiento o baja) y borrarlo.
- La reserva del admin con espacios solo para profesores (HU-4.5).
- Avisar al admin de las solicitudes de estudiantes que ya tenían un espacio cuando se marcó como solo para profesores y admin.
- La lista de espacios y estaciones del cliente (revisión de catálogos, preguntas 9 a 11): los cinco del Excel siguen como en S52.

### Archivos

`supabase/migrations/011_espacios.sql` · `supabase/verificaciones/011_espacios.sql` · `src/dominio/espacios.js` · `src/dominio/catalogo.js` · `src/dominio/reservas.js` · `src/dominio/bandeja.js` · `src/dominio/solicitud.js` · `src/routes/adminCatalogo.js` · `src/routes/catalogo.js` · `src/routes/adminReservas.js` · `test/admin-espacios.test.js` · `test/dominio/espacios.test.js` · `test/catalogo.test.js` · `test/reservas.test.js` · `client/src/pantallas/admin/` (`CatalogoAdmin.jsx`, `FormularioEspacio.jsx`, `Espacio.jsx`, `Unidad.jsx`) · la tarjeta de espacio y el carrito del catálogo del estudiante · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`


## Resultados

**Desvíos del texto de la tarjeta:**

- La migración es la `012_espacios` (la 011 ya estaba tomada). Se aplicó con `apply_migration` y no declinó.
- La 012 también da a `service_role` los permisos de `insert`/`update` sobre `spaces` que usa la API, porque en este proyecto no los recibe solos.
- El catálogo trae `nombreEn` de cada espacio, para mostrarlo en inglés (S50).

**CA-23.1 a CA-23.8 y CA-23.10:** cubiertos por `test/admin-espacios.test.js` (17 tests), `test/dominio/espacios.test.js`, `test/dominio/estaciones.test.js`, `test/catalogo.test.js`, `test/reservas.test.js`, `test/mis-reservas.test.js` y `test/cliente/espacios.test.js`. Los tests de la API fallan si se quitan las rutas (comprobado). `npm test` pasa entero.

**CA-23.9:** `supabase/verificaciones/012_espacios.sql`, dentro de una transacción con `rollback`:

| Clave | Resultado |
| --- | --- |
| 23.9_1_dos_estaciones | `ok=true\|1\|ok=true\|2` |
| 23.9_1_producto | `1\|Estación · Laboratorio MS-204\|estacion-laboratorio-ms-204\|categoria=null` |
| 23.9_1_unidades | `#1 disponible space=t, #2 disponible space=t` |
| 23.9_1_vista | `#1, #2` |
| 23.9_2_tras_baja | `3` |
| 23.9_3_espacio_baja | `no_existe` |
| 23.9_3_no_hay | `no_existe` |
| 23.9_4_ejecutar | `42501` |
| 23.9_4_update_spaces | `filas=0\|igual` |
| 23.9_5_api_nombre | `ok` |
| 23.9_5_api_status | `42501` |
| 23.9_5_permisos | `service_role=t authenticated=f anon=f` |

`get_advisors` (security) no muestra avisos nuevos. Siguen los que ya estaban: `security_definer_view` en las vistas del estudiante, `cuenta_activa` ejecutable por `authenticated` y la protección de claves filtradas desactivada.

**CA-23.11:** las capturas usan `--simular` con los archivos de `docs/specs/23-espacios/simulaciones/`. El panel entra con `--rol admin` y el catálogo con `--rol estudiante`; solo se simulan las rutas de espacios y del catálogo. Están en `docs/specs/23-espacios/capturas/`:

- `espacios-390` y `espacios-1280`;
- `pestanas-320`;
- `editar-espacio-390` y `editar-espacio-1280`;
- `espacio-guardado-390`;
- `laboratorio-390` y `laboratorio-1280`;
- `estacion-agregada-390`;
- `catalogo-estudiante-390`.

La estructura, el orden y los textos coinciden con los wireframes. Las seis pestañas caben a 320 px sin desplazamiento horizontal. Todas las claves de texto que usan las pantallas existen en `es.js` y `en.js`, y las nuevas en inglés no tienen español. En `catalogo-estudiante-390`, la cabecera fija aparece en medio de la página: es un efecto de la captura de página entera después de los clics, igual que en la Spec 17.

**CA-23.12:** recorrido con Playwright, con la API y el cliente conectados a Supabase y las cuentas de prueba:

1. El admin agregó dos estaciones al Laboratorio MS-204 (`e2e-1-estaciones-390`). Quedaron los assets 114 y 115, #1 y #2 `disponible`, del producto «Estación · Laboratorio MS-204», sin categoría.
2. El admin marcó el Estudio de TV como solo para profesores y admin (`e2e-2-estudio-tv-390`, tomada mientras guardaba). En la base, `solo_profesores_admin = true`.
3. El estudiante, con fechas del lun 7 dic de 10:00 a 12:00, abrió la pestaña Espacios: el Estudio de TV ya no aparece y el laboratorio tiene «Completo», «Est. 1» y «Est. 2». Agregó la estación 2 (`e2e-3-estudiante-espacios-390`). En «Revisar y enviar» se ve «Laboratorio MS-204 · estación 2» (`e2e-4-revisar-390`), y la envió (`e2e-5-enviada-390`). La API creó la reserva 44, `pendiente`, con el asset 115.
4. La bandeja del admin muestra «Laboratorio MS-204 · estación 2» (`e2e-6-bandeja-390`).
5. Para dejar el catálogo como estaba:
   - el admin rechazó la reserva 44;
   - desmarcó el Estudio de TV;
   - dio de baja las estaciones #1 y #2 desde la pantalla de unidad (`e2e-7-baja-estacion-390`).

   En la base quedaron la reserva 44 `rechazada`, `solo_profesores_admin = false` y los assets 114 y 115 de `baja`.

## Pendientes

- Lo que dice «Fuera de alcance»: DT-53 (bloqueo cruzado entre el espacio completo y sus estaciones), DT-54 (estado y baja de un espacio), DT-55 (reserva del admin con espacios solo para profesores y avisos de solicitudes afectadas) y DT-56 (la lista del cliente).
- El recorrido dejó el producto «Estación · Laboratorio MS-204» con dos estaciones de baja: la siguiente que se agregue será la #3 (S53, DT-56).
- La lista de productos para armar un kit (`/api/admin/kits/productos`) todavía trae el producto de las estaciones de un espacio.
- «del {espacio}» no se contrae: con un espacio cuyo nombre empiece con artículo («El …») diría «del El …». Ninguno de los cinco lo tiene.
- Si dos admins cambian la foto de un mismo espacio a la vez, puede quedar un archivo sin usar en el bucket (comentario `shortcut:` en `cambiarFotoEspacio`).
- La pantalla de baja de una estación dice «Dar de baja la unidad #1» y no «la estación 1», porque reusa la de la Spec 21.