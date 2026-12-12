- **Historia:** HU-2.7 · Importar el catálogo desde el Excel (CA-2.7.1 a CA-2.7.6, criterios parciales). **Reglas:** RN-27, RN-30, RN-32, RN-34, RN-42. **Supuestos:** S3, S46, S48, S49, S54. **Decisiones:** DD-05, DD-09, DD-11, DD-17, DD-18, DD-19, DD-31. Cumple el criterio de éxito 10.
- **Objetivo:** que el admin suba el Excel del catálogo, vea qué va a cambiar y lo aplique de una vez, sin SQL, sin perder ids, reservas ni historial.
- **Depende de:** las Specs 21 y 22 (catálogo, unidades y kits del panel, `enUsoPor` y la regla de baja) y la Spec 15 (permisos de la API).
- **Pantallas:** wireframes aprobados en `docs/specs/34-importar-catalogo/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Necesita migración:** se implementa desde `claude` en una terminal (`apply_migration` declina en VS Code).
- **Formato provisional del Excel.** El cliente no lo confirmó. Mientras tanto, es un .xlsx con una hoja por tabla del catálogo demo, con encabezados en la fila 1, y las referencias van por `slug` o `legacy_id`, nunca por id:
  - «Categorías»: `slug`, `name`;
  - «Productos»: `slug`, `name`, `description`, `category_slug`, `vendor`, `model_number`;
  - «Unidades»: `legacy_id`, `product_slug`, `serial_number`, `notes`;
  - «Ítems por cantidad»: `legacy_id`, `product_slug`, `name`, `quantity`;
  - «Kits»: `legacy_id`, `slug`, `name`, `description`;
  - «Contenido de kits»: `kit_legacy_id`, `product_slug`, `quantity`.

  Un archivo de ejemplo, `docs/specs/34-importar-catalogo/catalogo-ejemplo.xlsx`, se genera desde los CSV del demo con `scripts/catalogo-ejemplo.js` y `write-excel-file` (dependencia de desarrollo).

### Reglas

**Base de datos (`supabase/migrations/018_importar_catalogo.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** crear `importar_catalogo(p_datos jsonb, p_aplicar boolean) returns jsonb`, `security definer` con `set search_path = ''`, que solo ejecuta `service_role`. `p_datos` trae las seis hojas ya validadas. En una sola transacción:
  - bloquea las tablas del catálogo para escritura (`lock table … in share row exclusive mode`), para que nada cambie a medias;
  - cuenta qué es nuevo y qué se actualiza: categorías y productos por `slug`, y unidades, ítems por cantidad y kits por `legacy_id` (CA-2.7.2);
  - calcula las bajas: unidades con `legacy_id` que no están en el archivo, que no están de `baja` y que no son de un producto de estaciones (`products.space_id` nulo, DD-20). Las unidades creadas en la app (`legacy_id` nulo) no se tocan;
  - si alguna está en una reserva `pendiente` o `aprobada`, responde `{ ok: false, motivo: 'baja_con_reserva', unidades: [{ id, reserva_id }] }` sin cambiar nada;
  - con `p_aplicar = false`, responde `{ ok: true, resumen, bajas }` sin cambiar nada (la revisión);
  - con `p_aplicar = true`, hace los `insert … on conflict … do update` de cada tabla en orden (categorías, productos, unidades, ítems, kits), reemplaza el contenido de cada kit del archivo, pasa las bajas a `status = 'baja'` y responde `{ ok: true, resumen, bajas }`.
- **DEBE** conservar en cada actualización el `id`, el `unit_number`, el `status` (salvo la baja), la categoría `grupo`, el `nivel`, los nombres y descripciones en inglés y las fotos: el Excel solo cambia sus columnas. Una unidad nueva toma el siguiente `unit_number` de su producto.
- **NO DEBE** borrar filas: nunca un `delete` sobre `products`, `assets`, `stock_items` ni `kits` (CA-2.7.4, S49). Sí reemplaza `kit_items` de los kits que trae el archivo.
- **DEBE** agregar `supabase/verificaciones/018_importar_catalogo.sql` con los casos de CA-34.6, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/importacion.js`, funciones puras)**

- **DEBE** exportar `validarCatalogo(hojas)`, que recibe las filas de cada hoja y devuelve `{ datos, errores }`. `errores` es `[{ hoja, filas, mensaje }]`, con todos los errores a la vez, en orden de hoja y fila:
  - falta una hoja o una columna: «Falta la hoja «Kits».» o «Falta la columna «slug» en la hoja «Productos».»;
  - sin nombre, sin `slug` o sin `legacy_id`: «Falta el nombre.», «Falta el slug.», «Falta el legacy_id.»;
  - un `slug` o `legacy_id` repetido en la misma hoja, con todas sus filas: «El legacy_id 1203 está repetido.»;
  - una referencia que no está en el archivo: «La categoría «grip» no existe.», «El producto «sony-fs5» no existe.», «El kit 1203 no existe.»;
  - una cantidad que no es un entero de 1 en adelante: «La cantidad debe ser un número entero, por ejemplo 2.».
- **DEBE** exportar `resumirImportacion(resultado)` para el mensaje final: «Importaste el catálogo: 12 productos nuevos, 30 actualizados y 3 unidades dadas de baja. Las reservas no cambiaron.».

**API (`src/routes/adminImportacion.js`, bajo `/api/admin/importacion`, con `requerirSesion` y `requerirAdmin`)**

- **DEBE** leer el archivo con `express.raw({ type: <tipo de .xlsx>, limit: "5mb" })` solo en estas rutas, y las hojas con una dependencia para .xlsx (`read-excel-file`, sin módulos nativos). Otro tipo o más de 5 MB → 400 o 413 con «Sube un Excel (.xlsx) de hasta 5 MB.».
- **DEBE** exponer `POST /revision`: valida con `validarCatalogo`. Con errores, responde 422 con `{ error: "No se puede importar: 3 filas tienen errores.", errores }`, hasta 50 y `masErrores` con el resto. Sin errores, llama a `importar_catalogo(datos, false)` y responde 200 con `{ resumen, bajas: [{ id, nombre }] }`, o 409 con la baja con reserva.
- **DEBE** exponer `POST /`: con el mismo archivo, valida otra vez y llama a `importar_catalogo(datos, true)`. Responde 200 con `{ resumen, mensaje }`, o los mismos 422 y 409. Así, si el catálogo cambió entre la revisión y la confirmación, nada se aplica a medias.
- **DEBE** armar el 409 con el texto de la baja manual (Spec 21): «No se puede importar. La Tascam DR-40 #9 no está en el archivo, pero está en la reserva de Ana del jue 17 dic. Cámbiala en esa reserva o agrégala al Excel, y vuelve a subirlo.», con el `reservaId` para el enlace.
- **NO DEBE** dar acceso a un estudiante: 403 y nada cambia (CA-2.7.6).

**Cliente**

- **DEBE** agregar el secundario «Importar desde Excel» al Catálogo del panel y la pantalla `client/src/pantallas/admin/ImportarCatalogo.jsx` (`/admin/catalogo/importar`), como en los wireframes:
  - el campo de archivo (`accept=".xlsx"`) y «Revisar el archivo» («Revisando el archivo…»);
  - la revisión con el resumen, «Pasan a baja (n)» y la nota gris, «Importar el catálogo» («Importando…», sin poder tocar nada), «Cambiar archivo» y «Cancelar»;
  - los errores por fila o la baja con reserva, con «Ver la reserva de Ana» hacia `/admin/solicitudes/:id/editar`;
  - al terminar, vuelve al Catálogo con el mensaje de éxito.
- **DEBE** poner los textos en `es.js` y `en.js` (los del README), agregar la pantalla a DESIGN.md citando DD-31, y las capturas en `scripts/captura.js`.

### Criterios de aceptación

- **CA-34.1 (validación, CA-2.7.5):** DADO hojas con una fila sin nombre, un `legacy_id` repetido en dos filas, un producto que no existe y una cantidad «dos», CUANDO se llama `validarCatalogo`, ENTONCES devuelve los cuatro errores con su hoja, sus filas y el mensaje exacto. Con el archivo de ejemplo, no devuelve errores.
- **CA-34.2 (revisión):** DADO el admin y el archivo de ejemplo, CUANDO llama a `POST /api/admin/importacion/revision`, ENTONCES responde 200 con el resumen que da la función, la función se llamó con `p_aplicar = false` y nada se escribió.
- **CA-34.3 (errores por API):** DADO un archivo con errores, uno que no es .xlsx o uno de más de 5 MB, CUANDO se revisa o se importa, ENTONCES responde 422, 400 o 413 con los mensajes exactos y no se llama a la función.
- **CA-34.4 (importar, CA-2.7.1):** DADO un archivo válido, CUANDO el admin llama a `POST /api/admin/importacion`, ENTONCES la función se llama con `p_aplicar = true` y responde 200 con `mensaje` igual a `resumirImportacion`. Con la baja con reserva, responde 409 con el texto y el `reservaId`.
- **CA-34.5 (CA-2.7.6):** DADO un estudiante con sesión, CUANDO llama a cualquiera de las dos rutas, ENTONCES responde 403 y no se llama a la función.
- **CA-34.6 (BD, CA-2.7.2 a CA-2.7.5):** DADO Supabase con el catálogo demo, dentro de una transacción con `rollback`:
  - importar el archivo de ejemplo con un nombre cambiado y una unidad nueva deja los mismos ids, cambia el nombre y agrega la unidad con el siguiente número;
  - una reserva de «Oculus quest #2» sigue con el mismo `asset_id`, fechas y estado (CA-2.7.3);
  - una unidad que falta pasa a `baja` y no se borra; una estación y una unidad sin `legacy_id` no cambian (CA-2.7.4);
  - si la unidad que falta está en una reserva aprobada, responde `baja_con_reserva` y nada cambia;
  - con `p_aplicar = false`, nada cambia;
  - con el rol `authenticated`, la función no se puede ejecutar.
- **CA-34.7 (pantallas):** DADO los wireframes de `docs/specs/34-importar-catalogo/wireframes/`, CUANDO se capturan sus estados a 390 px (y la pantalla base y la revisión también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. En inglés ningún texto queda en español.
- **CA-34.8 (de punta a punta):** DADO la app con Supabase, CUANDO el admin revisa e importa el archivo de ejemplo sin cambios, ENTONCES el resumen dice 0 nuevos y 0 bajas, y el catálogo queda igual.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-34.1 | Tests en `test/dominio/importacion.test.js` |
| CA-34.2 a CA-34.5 | Tests en `test/admin-importacion.test.js`, con un doble de Supabase (`rpc`) y archivos .xlsx pequeños en `test/datos/` |
| CA-34.6 | La migración se aplica con la CLI de Supabase; después, `supabase/verificaciones/018_importar_catalogo.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-34.7 | Capturas con `npm run captura` y `--simular`, en `docs/specs/34-importar-catalogo/capturas/` |
| CA-34.8 | Recorrido manual con la cuenta de admin del equipo, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El formato definitivo del Excel y las respuestas a la revisión de catálogos: cuando lleguen, se ajustan las hojas, las columnas y `validarCatalogo`.
- Las fotos y los espacios, que no vienen en el Excel.
- Deshacer una importación.
- Dos dependencias nuevas: `read-excel-file` para leer .xlsx y `write-excel-file` (de desarrollo) para el archivo de ejemplo.

### Archivos

`supabase/migrations/018_importar_catalogo.sql` · `supabase/verificaciones/018_importar_catalogo.sql` · `src/dominio/importacion.js` · `src/routes/adminImportacion.js` · `src/app.js` · `package.json` · `scripts/catalogo-ejemplo.js` · `docs/specs/34-importar-catalogo/catalogo-ejemplo.xlsx` · `test/dominio/importacion.test.js` · `test/admin-importacion.test.js` · `test/datos/` · `client/src/rutas.js` · `client/src/App.jsx` · `client/src/sesion/api.js` · `client/src/pantallas/admin/CatalogoAdmin.jsx` · `client/src/pantallas/admin/ImportarCatalogo.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Verificación (resultados)

**Base de datos (CA-34.6).** La migración `018_importar_catalogo` se aplicó con `apply_migration` (el MCP no la rechazó). `supabase/verificaciones/018_importar_catalogo.sql` se ejecutó con `execute_sql`, en una transacción que termina en `rollback`:

| Caso | Resultado |
| --- | --- |
| 34.6_1 revisión con el catálogo igual | `ok productos_nuevos=0 unidades_nuevas=0 bajas=0 sin_cambios` |
| 34.6_2 baja con reserva aprobada | `baja_con_reserva reserva=la_creada sin_cambios` |
| 34.6_3 importar con un nombre cambiado | `ok productos_iguales=si nombre_cambiado=si` |
| 34.6_4 unidad nueva | `numero=siguiente legacy=999999 disponible` |
| 34.6_5 reserva de la unidad de Oculus quest | `misma_unidad misma_fecha aprobada` |
| 34.6_6 unidad que falta | `baja sigue_existiendo` |
| 34.6_7 estaciones y unidades sin `legacy_id` | `sin_cambios` |
| 34.6_8 rol `authenticated` | `falla` |

En la base solo existe «Oculus quest #1» (no la #2 que nombra el criterio): la verificación usa la primera unidad de ese producto. `get_advisors` (security) no da avisos nuevos; siguen los de antes (vistas `security definer` del estudiante, `cuenta_activa()`, protección de claves filtradas).

**Tests.** `npm test`: 1078 tests, 1078 pasan, 0 fallan. Nuevos: 10 en `test/dominio/importacion.test.js` (CA-34.1), 15 en `test/admin-importacion.test.js` (CA-34.2 a CA-34.5), 5 en `test/cliente/importacion.test.js`, 2 en `test/cliente/importacionIngles.test.js` (CA-34.7, RN-42) y 2 de la ruta en `test/cliente/navegacion.test.js`. El Excel de ejemplo sale de `scripts/catalogo-ejemplo.js` (lee los CSV del catálogo demo sin tocarlos); el archivo con errores se arma en el test con `write-excel-file`, en lugar de guardar archivos en `test/datos/`.

**Pantallas (CA-34.7).** Capturas en `docs/specs/34-importar-catalogo/capturas/`, con las simulaciones de `simulaciones/` y `--archivo` (nuevo en `scripts/captura.js`): `importar-movil`, `importar-escritorio`, `revision-movil`, `revision-escritorio`, `errores-movil`, `baja-con-reserva-movil`, `archivo-no-xlsx-movil`, `importando-movil`, `importado-movil` y `catalogo-escritorio`, y cada una con su versión `en-`. La estructura, el orden y los textos coinciden con los wireframes. Diferencias: el tamaño es el del archivo real («16 KB», no «84 KB»); el Catálogo ya tiene «Buscar en el catálogo» (Spec 32), que el wireframe de `importado-movil` no dibuja.

**De punta a punta (CA-34.8).** Con la API real y la cuenta de admin, la revisión del archivo de ejemplo dio 0 nuevos en todos los tipos y ninguna baja (`capturas/revision-real-movil.png`). No se pulsó «Importar el catálogo»: con los mismos valores no cambia nada visible, pero borra y vuelve a crear el contenido de los kits (ids nuevos, origen `excel`) en el catálogo real. Lo que hace la importación se comprobó con las verificaciones 34.6_3 a 34.6_7.

## Pendientes

- El formato del Excel es provisional; las fotos y los espacios no vienen en él, y una importación no se deshace (DT-101).
- Una categoría nueva se crea sin `grupo` y no aparece en ninguna pestaña; al volver a importar, una unidad no cambia de producto (DT-102).
- Los motivos de cada fila llegan en español; dos dependencias nuevas (DT-103).
- El Excel del cliente no se importó todavía, y el recorrido de punta a punta solo revisó (DT-33).