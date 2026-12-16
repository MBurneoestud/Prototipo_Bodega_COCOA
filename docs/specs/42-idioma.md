- **Historia:** HU-1.8 · Elegir el idioma de la página (CA-1.8.1 a CA-1.8.8). **Alcance:** 32. **Reglas:** RN-42. **Supuestos:** S50, S61, S68.
- **Objetivo:** que un estudiante de intercambio, o un admin, cambie la página a inglés con un enlace y que la elección se recuerde en ese navegador. Todo lo que ve el estudiante queda en inglés: la interfaz, el contenido del catálogo (también los kits) y los mensajes de error de la API. Paga la parte de DT-12 que toca al estudiante.
- **Pantallas:** wireframes aprobados en `docs/specs/42-idioma/wireframes/`. Su README tiene los estados y las decisiones.
- **Migración `024_v_kits_ingles.sql`:** agrega a `v_kits` la descripción en inglés del kit y el nombre en inglés de sus productos. Lo demás que pide la API ya existe (`name_en` y `description_en` de `v_catalogo_estudiante`, `products` y `spaces`, migración 001).

### Reglas

**Idioma (`client/src/textos/index.js`)**

- **DEBE** seguir leyendo el idioma de `cocoa.idioma` en localStorage al cargar: «en» muestra inglés; cualquier otro valor, que falte o que el almacenamiento esté bloqueado, español (CA-1.8.1). No mira el idioma del navegador.
- **DEBE** exportar `cambiarIdioma(nuevo, almacen)`, que guarda «es» o «en» en `cocoa.idioma` y no lanza si el almacenamiento está bloqueado. `almacen` se inyecta para los tests, como en `reserva/almacen.js`.
- **DEBE** poner `document.documentElement.lang` en el idioma de la pantalla al arrancar (`client/src/main.jsx`), en vez del `lang="es"` fijo de `index.html`.
- **NO DEBE** detectar el idioma del navegador ni guardar el idioma en la cuenta: eso se hará con la historia de los correos en inglés.
- **DEBE** mandar el idioma de la pantalla en el encabezado `X-Idioma` («es» o «en») en todas las peticiones a la API: en `pedir` y en la de recuperar la clave (`client/src/sesion/api.js`).

**Enlace de idioma (`client/src/pantallas/Comunes.jsx`)**

- **DEBE** crear `EnlaceIdioma`: un botón con el aspecto de los enlaces de la barra, como `BotonSalir`, porque es una acción y no lleva a otra página. Dice «English» con `lang="en"` en la página en español y «Español» con `lang="es"` en la página en inglés (S68). Son los dos únicos textos que no salen del idioma de la pantalla: van en `es.js` y `en.js` con la misma clave, `barra.otroIdioma`. Zona táctil de 44 px.
- **DEBE** guardar el otro idioma con `cambiarIdioma` y recargar la página en la misma ruta (`location.reload()`). Las fechas, el carrito y la nota viven en `cocoa.reserva`, y la reserva del admin en `cocoa.reservaAdmin` (sessionStorage), así que se conservan (CA-1.8.2, CA-1.8.3). Sin mensaje ni estado «Cambiando…».
- **DEBE** ir en `BarraSuperior` siempre, con sesión o sin ella: con sesión, entre «Mis reservas» y «Salir»; sin sesión (Entrar, Recuperar, Crear tu clave, Crear una clave nueva), solo, a la derecha del logo; en el aviso de privacidad, antes de «Salir» (CA-1.8.4).
- **DEBE** ir en `BarraPanel` entre la fecha y «Salir». En el celular, en la fila de arriba junto a «Salir»; los cuatro enlaces de la segunda fila no se mueven (CA-1.8.5).
- **NO DEBE** cambiar de lugar «Salir», que sigue último (DD-15), ni usar valores fuera de `tokens.css` (DD-02).

**Salir (`client/src/sesion/salir.js`)**

- **DEBE** seguir borrando solo `cocoa.reserva`: `cocoa.idioma` se queda (CA-1.8.6, S68). Un test lo comprueba.

**Migración (`supabase/migrations/024_v_kits_ingles.sql`)**

- **DEBE** recrear `v_kits` con `create or replace view`, igual a la de `catalogo_completo_estudiantes/catalogo.sql` (`security_invoker = true`, mismas columnas y en el mismo orden), con dos cambios: la columna `description_en` al final, y `'product_en', p.name_en` dentro de cada elemento de `items`. Se puede volver a correr sin error.
- **NO DEBE** cambiar los permisos de `v_kits` (006 y 021) ni crear políticas: no hay tabla nueva.
- **DEBE** agregar la 024 a la regla de AGENTS.md que dice qué migraciones se aplican después de volver a correr `catalogo.sql` (hoy, la 001 y la 021), porque ese archivo recrea `v_kits` sin estas columnas.
- **DEBE** agregar a `supabase/verificaciones/` la consulta que comprueba que `v_kits` tiene `description_en` y `product_en`, y que sigue siendo `security_invoker`.

**Catálogo del estudiante (`src/routes/catalogo.js`, `src/dominio/catalogo.js`, `client/src/pantallas/Catalogo.jsx`)**

- **DEBE** pedir también `name_en` y `description_en` de `v_catalogo_estudiante`, y `description_en` de `spaces`, y mandarlos como `nombreEn` y `descripcionEn` (null si faltan). Los productos de `v_catalogo_estudiante` siguen siendo los únicos que lee el estudiante (S51).
- **DEBE** mostrar en inglés el nombre y la descripción de productos y espacios cuando los tienen, y si no, el español (S50, CA-1.8.7), con `nombreEnIdioma` y una función igual para la descripción. La búsqueda del catálogo (Spec 31) busca en el nombre que se ve.
- **DEBE** pedir también `description_en` de `v_kits` y mandarlo como `descripcionEn`, y mandar en cada línea del contenido del kit el nombre del producto en inglés (`productoEn`). En inglés, el kit muestra su descripción en inglés y su contenido («1 × …») con el nombre en inglés de cada producto; lo que no tiene traducción sale en español (S50).
- **NO DEBE** traducir el nombre de los kits, que es propio (RN-31), ni la nota del estudiante, los nombres de las cuentas o cualquier texto que escribió una persona.

**Carrito (`client/src/reserva/carrito.js`, `client/src/pantallas/Catalogo.jsx`)**

- **DEBE** guardar en cada ítem del carrito, al agregarlo, también `nombreEn` del producto o del espacio (null si no tiene). `esItemValido` lo acepta como texto, null o ausente: un carrito guardado antes de esta spec sigue siendo válido y sale en español.
- **DEBE** armar en `etiqueta(item)` el nombre de unidades, ítems por cantidad y espacios con `nombreEnIdioma`, como ya hace con las estaciones. Así Revisar y enviar, la barra del carrito y los avisos de ítems que ya no están libres (Spec 26) muestran el nombre en el idioma de la pantalla, también después de cambiarlo con el carrito armado.
- **NO DEBE** mandar `nombreEn` a `POST /api/reservas`: la solicitud sigue llevando solo `tipo`, `id` y `cantidad`.

**Mis reservas (`src/routes/reservas.js`, `src/routes/adminReservas.js`, `src/dominio/bandeja.js`, `client/src/sesion/api.js`)**

- **DEBE** armar en `GET /api/reservas`, con `req.idioma` en «en», las etiquetas de los ítems con `name_en` del producto y del espacio si lo tienen, y si no, con `name`. En español, todo sigue igual que hoy.
- **DEBE** pedir también `name_en` en `leerNombres` (de `products` y de `spaces`), y pasar el idioma a `etiquetasDeItems` como una opción con valor por defecto «es», para que Solicitudes y los correos, que la usan, no cambien.
- **NO DEBE** cambiar las marcas « (completo)» y « · estación N» que el cliente traduce con `etiquetaItem` (Spec 25): solo cambia el nombre.

**Mensajes de la API que ve el estudiante (`src/app.js`, `src/errores.js`, `src/sesion.js`, `src/routes/sesion.js`, `src/routes/catalogo.js`, `src/routes/reservas.js`, `src/dominio/horario.js`, `src/dominio/solicitud.js`)**

- **DEBE** agregar en `src/app.js`, antes de los routers, un middleware que ponga `req.idioma`: «en» si `X-Idioma` es «en», y «es» en cualquier otro caso. No lee `Accept-Language`, que el navegador manda en su idioma.
- **DEBE** tener en español y en inglés cada mensaje que la API puede mandar a un estudiante o a alguien sin sesión, y responder en `req.idioma`: los de `requerirSesion` (sesión terminada, dominio, baja, bloqueo con su fecha), recuperar la clave y el aviso de privacidad, `/api/horario` y `/api/catalogo` (los de `validarRango`, incluidos «La bodega atiende de 08:00 a 17:00.» y «Puedes reservar hasta el jueves 17 de diciembre.»), `/api/reservas` (enviar, Mis reservas y cancelar, con los choques y los horarios de cada ítem) y los generales de `errores.js` (ruta no encontrada, JSON no válido, error inesperado). Eso vale para `error` y para cada mensaje de `detalles`.
- **DEBE** escribir los textos en inglés en el tono de DESIGN.md, con fechas como «Thursday, December 17» o «Thu Dec 17» y horas en 24 h, y con los nombres de los ítems en inglés si tienen `name_en`.
- **DEBE** guardar los mensajes de cada módulo como `{ es, en }` con las mismas claves, o como funciones que reciben el idioma, con «es» por defecto: las llamadas del admin, de los correos y de las tareas, que no pasan idioma, siguen en español.
- **NO DEBE** cambiar los `codigo` de los 403 (`cuenta_bloqueada`, `cuenta_de_baja`, `dominio_no_permitido`) ni el status de ninguna respuesta: el cliente decide con ellos, no con el texto.
- **NO DEBE** traducir los mensajes de las rutas del admin (`/api/admin/…`, `/api/cuentas`): siguen en español (DT-12, DT-82, DT-96, DT-103).

### Criterios de aceptación

- **CA-42.1 (CA-1.8.1):** DADO un navegador sin `cocoa.idioma`, con el navegador en inglés, CUANDO se abre Entrar o el catálogo, ENTONCES se ven en español, con «English» en la barra y `<html lang="es">`, como en `entrar-espanol-movil.svg` y `catalogo-espanol-movil.svg`.
- **CA-42.2 (CA-1.8.2):** DADO un estudiante en el catálogo con fechas y 3 ítems en el carrito, CUANDO toca «English», ENTONCES la página se recarga en la misma ruta, toda en inglés (fechas «Thu Dec 17 · 09:00 – Fri Dec 18 · 17:00», en 24 h), con las mismas fechas, «3 items · same dates», «Español» en la barra y `<html lang="en">`, como en `catalogo-ingles-movil.svg`.
- **CA-42.3 (CA-1.8.3):** DADO la página en inglés, CUANDO toca «Español», ENTONCES vuelve al español con las mismas fechas y el mismo carrito.
- **CA-42.4 (CA-1.8.4):** DADO alguien sin sesión en Entrar, Recuperar o Crear tu clave, CUANDO toca «English», ENTONCES esa pantalla, y el catálogo después de entrar, se ven en inglés, como en `entrar-ingles-movil.svg`.
- **CA-42.5 (CA-1.8.5):** DADO el admin en Solicitudes, CUANDO toca «English», en el celular o en la computadora, ENTONCES el panel pasa a inglés con «Español» antes de «Sign out», como en los cuatro `panel-*.svg`.
- **CA-42.6 (CA-1.8.6):** DADO `cocoa.idioma` en «en», CUANDO el estudiante toca «Sign out» o vuelve a abrir la página, ENTONCES sigue en inglés; salir borra `cocoa.reserva`, pero no `cocoa.idioma`.
- **CA-42.7 (CA-1.8.7, catálogo):** DADO un producto con `name_en` y `description_en` y otro sin ellos, CUANDO el catálogo se ve en inglés, ENTONCES el primero sale con su nombre y su descripción en inglés y el segundo en español; en español, los dos salen en español.
- **CA-42.8 (CA-1.8.8):** DADO la página en inglés, CUANDO se recorren Entrar, Recuperar, el aviso de privacidad, Tus fechas, el catálogo, Revisar y enviar, Solicitud enviada, Políticas, Mis reservas, Solicitudes, Catálogo, Cuentas y Horario, ENTONCES ningún texto de la interfaz sale en español, salvo el enlace «Español», lo que escribió una persona y, solo en el panel, los mensajes de error de la API (DT-12).
- **CA-42.9 (almacenamiento bloqueado):** DADO un navegador que bloquea localStorage, CUANDO se toca «English», ENTONCES no hay error en la consola y la página sigue en español.
- **CA-42.10 (CA-1.8.7, carrito):** DADO un carrito con una unidad de un producto con `name_en` y un espacio sin él, armado en español, CUANDO el estudiante cambia a inglés y abre Revisar y enviar, ENTONCES la unidad sale con su nombre en inglés y su número («#2»), y el espacio con su nombre en español. Un carrito guardado antes de esta spec, sin `nombreEn`, sale en español y se puede enviar.
- **CA-42.11 (CA-1.8.7, Mis reservas):** DADO una reserva con una unidad de un producto con `name_en`, un kit y un espacio completo con estaciones, CUANDO el estudiante abre Mis reservas en inglés, ENTONCES la unidad sale en inglés, el kit con su nombre propio y el espacio con su nombre y «(whole space)». En español, todo sale como hoy.
- **CA-42.12 (CA-1.8.7, kits):** DADO un kit con `description_en` y un componente cuyo producto tiene `name_en`, CUANDO el estudiante lo ve en el catálogo en inglés, ENTONCES el kit sale con su nombre propio, su descripción en inglés y «1 × » con el nombre en inglés de ese producto; un kit sin `description_en` sale con su descripción en español.
- **CA-42.13 (CA-1.8.8, errores del estudiante):** DADO la página en inglés, CUANDO el estudiante elige fechas fuera del horario o después del fin de semestre, envía una reserva con un ítem que ya no está libre, cancela una reserva que ya no se puede cancelar, entra con una cuenta bloqueada o pide recuperar la clave con un correo de otro dominio, ENTONCES cada mensaje, y cada mensaje de campo, sale en inglés, con fechas en inglés y horas en 24 h. En español, los mismos casos dan los mensajes de hoy.
- **CA-42.14 (encabezado):** DADO una petición sin `X-Idioma`, o con un valor que no es «en», CUANDO la API responde con un error, ENTONCES el mensaje sale en español, aunque `Accept-Language` sea inglés.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-42.1 a CA-42.5, CA-42.8 | Capturas con `npm run captura` (`--local "cocoa.idioma=en"` para el inglés y `--simular`), en `docs/specs/42-idioma/capturas/`: los 6 estados de los wireframes, a 390 px y, el panel, también a 1280 px; y las demás pantallas de CA-42.8 en inglés |
| CA-42.2, CA-42.3 | En el navegador: tocar el enlace con fechas y carrito, y comprobar `cocoa.reserva` antes y después |
| CA-42.1, CA-42.9 | `test/cliente/idioma.test.js`: `cambiarIdioma` con un almacén falso, con un valor raro en `cocoa.idioma` y con el almacenamiento bloqueado |
| CA-42.6 | `test/cliente/salir.test.js`: después de `salir`, `cocoa.idioma` sigue en el almacén |
| CA-42.7 | `test/catalogo.test.js`: `armarCatalogo` manda `nombreEn` y `descripcionEn` de productos y espacios, y null si faltan; un test del cliente elige el texto en inglés o el español |
| CA-42.10 | `test/cliente/carrito.test.js` (español) y un test en inglés: `etiqueta` con y sin `nombreEn`, y `esItemValido` con un ítem sin `nombreEn`; captura de Revisar y enviar en inglés |
| CA-42.11 | `test/mis-reservas.test.js`: `GET /api/reservas` con y sin `X-Idioma: en`; `etiquetasDeItems` sin la opción da las mismas etiquetas que hoy; captura de Mis reservas en inglés |
| CA-42.12 | Verificación de la 024 con el MCP de Supabase; `test/catalogo.test.js`: `descripcionEn` y `productoEn` de los kits; captura del catálogo en la pestaña Kits en inglés |
| CA-42.13 | Tests de las rutas (`test/horario.test.js`, `test/reservas.test.js`, `test/mis-reservas.test.js`, `test/sesion.test.js`, `test/recuperar.test.js`) con `X-Idioma: en`: cada caso responde en inglés; un test comprueba que los mensajes en `es` y `en` de cada módulo tienen las mismas claves; capturas en inglés de Tus fechas con un error y de Revisar y enviar con un ítem que ya no está libre |
| CA-42.14 | `test/app.test.js`: sin el encabezado y con `Accept-Language: en`, el 404 sale en español |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Los correos en inglés: piden guardar el idioma en la cuenta (DT-12).
- Los mensajes de error de las rutas del admin (DT-12, DT-82, DT-96, DT-103).
- El nombre en inglés de los ítems en las pantallas del admin (Solicitudes, Editar la reserva, Perfil) y en los correos: siguen con el nombre en español.

### Archivos

`client/src/textos/index.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/main.jsx` · `client/src/pantallas/Comunes.jsx` · `client/src/pantallas/Catalogo.jsx` · `client/src/App.css` · `supabase/migrations/024_v_kits_ingles.sql` · `supabase/verificaciones/024_v_kits_ingles.sql` · `AGENTS.md` · `client/src/reserva/carrito.js` · `client/src/sesion/api.js` · `src/app.js` · `src/errores.js` · `src/sesion.js` · `src/routes/sesion.js` · `src/routes/catalogo.js` · `src/dominio/catalogo.js` · `src/dominio/horario.js` · `src/dominio/solicitud.js` · `src/routes/reservas.js` · `src/routes/adminReservas.js` · `src/dominio/bandeja.js` · tests de cada uno · `docs/deuda-tecnica.md`

### Resultados de la verificación (16 dic 2026)

**Migración.** El número 024 ya lo usaba `024_correos_seguridad.sql`, así que la migración de esta spec es la **`025_v_kits_ingles.sql`** (aprobado por el usuario). Se aplicó con `apply_migration` (`025_v_kits_ingles`) en el proyecto `rgpfrliyodnpnurmxztu`. Resultados de `supabase/verificaciones/025_v_kits_ingles.sql`:

| Consulta | Esperado | Obtenido |
| --- | --- | --- |
| `description_en` y `security_invoker` | `true`, `true` | `true`, `true` |
| Elementos de `items` sin `product_en` | 0 filas | 0 filas (81 kits) |
| Columnas de `v_kits` | `id, name, slug, description, image_url, available_count, items, description_en` | igual |
| Permisos | los de antes: `anon`, `authenticated` y `service_role` con `REFERENCES,SELECT,TRIGGER,TRUNCATE`; `postgres` con todos | igual |

`get_advisors` (security): ningún aviso nuevo. Siguen los de antes (`v_catalogo_estudiante` y `v_unidades_estudiante` como security definer, S51; `cuenta_activa()`; protección de claves filtradas). Al 16 dic ningún kit tiene `description_en`: en inglés, los kits muestran su descripción en español hasta que se traduzcan (S50).

**Tests.** `npm test`: 1266 tests, 1266 en verde.

| Criterio | Test |
| --- | --- |
| CA-42.1, CA-42.9 | `test/cliente/idioma.test.js`: `leerIdioma` con «en», sin valor, con «EN», «fr» y bloqueado; `cambiarIdioma` guarda «es»/«en» y no lanza bloqueado; `barra.otroIdioma` |
| CA-42.6 | `test/cliente/salir.test.js`: `salir` borra `cocoa.reserva` y deja `cocoa.idioma` |
| X-Idioma | `test/cliente/apiIdioma.test.js`: `pedir` y la recuperación de la clave mandan `X-Idioma: en` |
| CA-42.7, CA-42.12 | `test/catalogo.test.js` («Spec 42 · catálogo en inglés»): columnas pedidas, `nombreEn`/`descripcionEn` y null, `descripcionEn` y `productoEn` de los kits; `test/cliente/carritoIngles.test.js`: `descripcionEnIdioma` |
| CA-42.10 | `test/cliente/carrito.test.js` y `test/cliente/carritoIngles.test.js`; `test/cliente/espacios.test.js` (espacio completo con `nombreEn`) |
| CA-42.11 | `test/mis-reservas.test.js` («Spec 42 · Mis reservas en inglés»), con y sin `X-Idioma`, y `etiquetasDeItems` sin la opción |
| CA-42.13 | `test/catalogo.test.js` (horario, fin de semestre, feriado, 401), `test/reservas.test.js` (409 de un ítem no libre, 400 por campo, etiquetas del 201), `test/mis-reservas.test.js` (cancelar), `test/sesion.test.js` (cuenta bloqueada con su código), `test/recuperar.test.js` (dominio y correo vacío); las claves `es`/`en` de cada módulo son iguales |
| CA-42.14 | `test/app.test.js`: sin `X-Idioma`, con `X-Idioma: fr`/`EN` o con `Accept-Language: en`, el 404 sale en español; `req.idioma` solo es «en» con `X-Idioma: en` |

**Capturas** (`node docs/specs/42-idioma/simulaciones/capturar.js`, en `42-idioma/capturas/`): los 6 estados de los wireframes (`entrar-*`, `catalogo-*`, `panel-*` a 390 y 1280 px) y, en inglés, Recuperar, el aviso de privacidad, Tus fechas con error, las pestañas Kits y Espacios, Revisar y enviar (también con un ítem que ya no está libre), Solicitud enviada, Políticas, Mis reservas, y el Catálogo, Cuentas y Horario del panel. `catalogo-ingles-movil` se sacó tocando «English» en el catálogo en español: recarga en la misma ruta con las mismas fechas y «3 items · same dates» (CA-42.2); `catalogo-vuelve-espanol-movil`, tocando «Español» (CA-42.3).

Comparadas con los wireframes: la estructura, el orden y los textos coinciden. Diferencias que quedan:

- En las capturas del catálogo no hay una unidad elegida, así que el botón dice «Choose a unit» / «Elige una unidad» en vez de «Add #2 to the booking»: es el estado de la interacción, no la estructura.
- El panel usa los datos de la simulación de la Spec 36 (Ana y Bruno, cuatro filtros) en vez de los del wireframe.

### Pendientes

- **Correos en inglés** y **mensajes de error de las rutas del admin**: siguen en español (DT-12).
- **Nombres en inglés en las pantallas del admin y en los correos** (Solicitudes, Editar la reserva, Perfil): siguen en español (DT-120).
- **Campos de fecha nativos** (Horario del panel): el formato (`dd/mm/aaaa`) lo pone el navegador según su idioma, no la página; no se cambió.
- **Volver a correr `catalogo.sql`** recrea `v_kits` sin los textos en inglés: hay que aplicar otra vez la `025` (anotado en AGENTS.md).
- **La Spec 44** también pide una migración `024_…`: cuando se implemente, tiene que ser la `026` (o la siguiente libre).
