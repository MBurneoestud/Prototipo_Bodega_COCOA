# Spec 09 · Armar el carrito y enviar la solicitud

- **Historia:** HU-3.3 · Armar el carrito (CA-3.3.1 a CA-3.3.5 y CA-3.3.8; sin CA-3.3.6 ni CA-3.3.7, recorte del 2 dic) y HU-3.4 · Enviar la solicitud (CA-3.4.1 a CA-3.4.6). Cubre CA-2.4.3. **Reglas:** RN-12, RN-13, RN-16, RN-17, RN-25, RN-35. **Supuestos:** S3, S5. **Decisiones:** DD-05, DD-09.
- **Objetivo:** que el estudiante junte varias unidades, kits y espacios en una sola reserva que no se borra, y la envíe como solicitud `pendiente`, con la disponibilidad revisada otra vez en el servidor.
- **Depende de:** la Spec 07 (`crear_reserva`, `ocupacion`, `etiquetaItem`, `contarItems`) y la Spec 08 (catálogo, `almacen.js`).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/09-carrito-y-envio/wireframes/`): botón de la tarjeta, barra inferior, «Revisar y enviar», enviando, error de disponibilidad y solicitud enviada.

### Reglas

**API**

- **DEBE** exponer `POST /api/reservas` (con `requerirSesion`) con `{ inicio, fin, nota, clave, items: [{ tipo, id, cantidad }] }`. Un admin recibe 403 con «Solo los estudiantes envían solicitudes.» (HU-4.5 sale del 2 dic). Un estudiante bloqueado o dado de baja ya recibe el 403 de `requerirSesion` (CA-3.4.6).
- **DEBE** responder 400 con «Revisa tu reserva.» y `detalles` por campo si: el rango no pasa `validarRango` (`inicio`, `fin`, `rango`); `items` no es una lista de 1 a 50 ítems (`items`: «Agrega al menos un ítem a tu reserva.»); un ítem no tiene un `tipo` válido o un `id` entero, o repite una unidad, producto, kit o espacio (RN-13); `cantidad` no es un entero de 1 o más en el tipo `cantidad`; `nota` no es texto o pasa de 500 caracteres; `clave` no es un uuid.
- **DEBE** comprobar cada ítem con las mismas fuentes que la Spec 08: la unidad existe en `v_unidades_estudiante` y está `disponible`; el producto es de tipo `cantidad`; el kit existe; el espacio existe, no está de `baja` y no es `solo_profesores_admin` (si lo es: 400 con «Ese espacio no se puede reservar desde tu cuenta.», CA-2.4.3). Un ítem que no existe da 400.
- **DEBE** revisar la ocupación del rango con `ocupacion` (S5). Si un ítem está en mantenimiento, ocupado o pide más cantidad de la libre, responde 409 sin crear nada, con `error` para el primer ítem y `detalles` con una entrada `"<tipo>-<id>"` por cada ítem que falla. Mensaje (CA-3.4.3): «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.», con el rango de la reserva que la ocupa (si son días distintos: «del jue 3 dic · 10:00 al vie 4 dic · 13:00»); en mantenimiento: «La Oculus quest #2 está en mantenimiento. Elige otra unidad.»; por cantidad: «Solo quedan 13 Avenger Steel Baby Stand libres en tus fechas.»
- **DEBE** crear la reserva con `crear_reserva` y responder 201 con `{ reserva: { id, estado: "pendiente", inicio, fin, nota, items: [{ tipo, etiqueta, cantidad }] } }`. Con una `clave` ya usada por ese estudiante, responde 200 con la misma reserva y no crea otra (CA-3.4.4).

**Cliente**

- **DEBE** ampliar `almacen.js` con el carrito (`{ rango, items, actualizadoEn }` en `localStorage`), con funciones puras `agregarItem`, `quitarItem` y `resumenCarrito` en `client/src/reserva/carrito.js`, sin React ni DOM. El carrito sobrevive al cambio de pestaña y a la recarga (CA-3.3.5).
- **DEBE** agregar a cada tarjeta del catálogo el botón que nombra lo que agrega (CA-3.3.2): «Agregar #2 a la reserva», «Agregar 3 a la reserva» o, en kits y espacios, «Agregar a la reserva». Sin unidad elegida, o con el ítem no disponible, el botón se deshabilita. Una unidad que ya está en el carrito no se vuelve a agregar: su botón dice «Ya está en tu reserva» y está deshabilitado (RN-13).
- **DEBE** mostrar la barra inferior fija con «3 ítems · mismas fechas» (cuenta cada pieza, «1 ítem») y el botón primario «Revisar y enviar», solo cuando el carrito tiene ítems.
- **DEBE** crear la pantalla `/revisar`: «Tus fechas» con «Cambiar», una línea por ítem con su etiqueta y el enlace «Quitar» (CA-3.3.8), el campo «Nota para la bodega (opcional)» y el botón primario «Enviar solicitud», que mientras envía dice «Enviando solicitud…» y está deshabilitado (DD-05). La `clave` se genera con `crypto.randomUUID()` al abrir la pantalla y se reutiliza si se reintenta.
- **DEBE** mostrar el 409 en un mensaje de error arriba y marcar los ítems que fallan, sin borrarlos del carrito.
- **DEBE** mostrar, con 201 o 200, la pantalla de solicitud enviada: «Tu solicitud está siendo procesada. Espera el correo de aprobación.», la etiqueta «Pendiente de aprobación», el rango y los ítems, y la acción secundaria «Hacer otra reserva». El carrito se vacía. En ningún lugar dice «confirmada» (CA-3.4.5).
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** vaciar el carrito por tiempo ni avisar al cambiar las fechas (recorte del 2 dic), ni enlazar a las políticas si HU-3.7 no está hecha.

### Criterios de aceptación

- **CA-09.1 (CA-3.4.1, CA-3.4.2):** DADO un estudiante y tres ítems libres (una unidad, un kit y un espacio), CUANDO hace `POST /api/reservas` con la nota «Para el corto de Cine II», o sin nota, ENTONCES responde 201, se llama a `crear_reserva` con esos ítems y la reserva viene `pendiente`.
- **CA-09.2 (CA-3.4.3):** DADO «Oculus quest #2» ocupada por una aprobada del `jue 3 dic · 10:00 – 13:00`, CUANDO se envía en un rango que choca, ENTONCES responde 409 con «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.» y no se llama a `crear_reserva`.
- **CA-09.3 (CA-3.4.4):** DADO dos `POST` con la misma `clave`, CUANDO llegan, ENTONCES el primero responde 201 y el segundo 200 con el mismo `id`.
- **CA-09.4 (CA-3.4.6, RN-13):** DADO `items: []`, la misma unidad dos veces, `cantidad: 0` o una nota de 501 caracteres, CUANDO se envía, ENTONCES responde 400 con su campo en `detalles` y no se crea nada.
- **CA-09.5 (CA-2.4.3):** DADO un espacio `solo_profesores_admin`, CUANDO un estudiante lo envía, ENTONCES responde 400 con «Ese espacio no se puede reservar desde tu cuenta.»
- **CA-09.6:** DADO una unidad en `mantenimiento` o 14 «Avenger Steel Baby Stand» con 13 libres, CUANDO se envían, ENTONCES responde 409 con su mensaje.
- **CA-09.7:** DADO un admin, CUANDO hace `POST /api/reservas`, ENTONCES responde 403 con «Solo los estudiantes envían solicitudes.»
- **CA-09.8 (CA-3.3.1, CA-3.3.3, CA-3.3.4, CA-3.3.8):** DADO `carrito.js`, CUANDO se agregan «Oculus quest #1», «Oculus quest #2», 3 «Avenger Steel Baby Stand» y otra vez la #2, ENTONCES hay tres líneas, la #2 una sola vez y `resumenCarrito` dice 5 ítems; al quitar la #1, quedan 4.
- **CA-09.9 (pantallas, CA-3.3.2, CA-3.3.5):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, y el carrito sigue igual después de recargar.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-09.1 a CA-09.7 | Tests en `test/reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-09.8 | Tests en `test/cliente/carrito.test.js`, que importan `client/src/reserva/carrito.js` con `import()` |
| CA-09.9 | Capturas con `npm run captura` en `docs/specs/09-carrito-y-envio/capturas/` |
| Recorrido real | Con Supabase, una unidad, un kit y un espacio en una sola solicitud, que queda `pendiente` en `reservas` (criterio de éxito 3) |

### Archivos

`src/routes/reservas.js` · `src/app.js` · `test/reservas.test.js` · `test/cliente/carrito.test.js` · `client/src/reserva/carrito.js` · `client/src/reserva/almacen.js` · `client/src/pantallas/` (catálogo, revisar, enviada) · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`


**Resultados (1 dic 2026):**

- **CA-09.1 a CA-09.7:** `npm test` da 343 tests y 0 fallos.
  - `test/reservas.test.js` tiene 19 tests de `POST /api/reservas`, con un doble de Supabase (vistas, `spaces`, `reservas`, `reserva_items` y las RPC `ocupacion` y `crear_reserva`) y `reloj` fijo:
    - una unidad, un kit y un espacio, con nota o sin ella → 201 `pendiente`, y `crear_reserva` recibe esos ítems; antes se consulta `ocupacion` del mismo rango;
    - la #2 ocupada → 409 con «La Oculus quest #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.» y sin llamar a `crear_reserva`;
    - la misma clave dos veces → 201 y después 200 con el mismo `id`;
    - `items: []`, la misma unidad dos veces, `cantidad: 0`, una nota de 501 caracteres, una clave que no es uuid o un inicio a las 09:15 → 400 con su campo en `detalles`;
    - el espacio `solo_profesores_admin` → 400 «Ese espacio no se puede reservar desde tu cuenta.»;
    - una unidad en mantenimiento o 14 Avenger con 13 libres → 409 con su mensaje;
    - un admin → 403 «Solo los estudiantes envían solicitudes.»; sin sesión → 401.
  - `test/dominio/solicitud.test.js` tiene 19 tests de `validarSolicitud` y `revisarItems`, entre ellos:
    - el mensaje para días distintos («del jue 3 dic · 10:00 al vie 4 dic · 13:00»);
    - la nota medida en caracteres y no en unidades de UTF-16;
    - kit y espacio ocupados, y espacio en mantenimiento.
- **CA-09.8:** `test/cliente/carrito.test.js` tiene 10 tests. Con #1, #2, 3 Avenger y otra vez la #2 quedan 3 líneas y 5 ítems; al quitar la #1 quedan 4. El carrito se guarda en `cocoa.reserva` junto al rango, sigue ahí al volver a leerlo y no se borra al cambiar las fechas.
- **CA-09.9:** 8 capturas a 390 px en `docs/specs/09-carrito-y-envio/capturas/`, una por wireframe:
  - `tarjeta-unidad`, `tarjeta-cantidad` y `carrito-barra`;
  - `revisar`, `revisar-quitado`, `revisar-enviando`, `revisar-error` y `enviada`.

  Supabase Auth y la API se simulan con los archivos de `docs/specs/09-carrito-y-envio/simulaciones/`.
  - `carrito-barra` arma el carrito con clics («Agregar #2 a la reserva», el kit y el espacio), recarga la página (`--recargar`) y sigue mostrando «3 ítems · mismas fechas» y «Ya está en tu reserva»: el carrito sobrevive a la recarga (CA-3.3.5).
  - Se capturó con una ventana de 1400 px de alto para que la barra fija quede al pie de la imagen.
  - La estructura, el orden y los textos coinciden con los wireframes.
  - El catálogo con la barra y «Revisar y enviar» con el error miden 390 px de ancho: no hay desplazamiento horizontal.
- **Recorrido real (revisión):** `service_role` no tenía permisos de lectura en el esquema `public`, así que la ruta fallaba contra la base. La migración `006_permisos_api` le da `SELECT` sobre `perfiles`, `feriados`, `configuracion_bodega`, las tres vistas del estudiante, `kits`, `kit_items` y `products` (porque `v_kits` es `security_invoker`), `spaces`, `reservas` y `reserva_items`. Se aplicó dos veces con `apply_migration` en `rgpfrliyodnpnurmxztu`, sin error. Resultados de `supabase/verificaciones/006_permisos_api.sql`:
  - V1: las 12 tablas y vistas con `lee = true`; `anon_lee_reservas = false` y `authenticated_escribe_reservas = false` (sin cambios).
  - V2: como `service_role`, dentro de una transacción con `rollback`, se hicieron las mismas lecturas que la ruta y se creó una solicitud con una unidad, un kit y un espacio:
    - `lee_perfil = 1`, `lee_catalogo = true` y `lee_calendario = 2|2026-12-18`;
    - `reserva_estado = pendiente` y `reserva_items = espacio,kit,unidad`;
    - `lee_por_clave = true`.

    Coincide con lo esperado.
  - `get_advisors` (security): sin avisos nuevos.
  - El recorrido por HTTP con la sesión de un estudiante real (iniciar sesión → `POST /api/reservas`) no se hizo, porque necesita entrar con una cuenta del equipo. Lo que la ruta lee y escribe sí quedó comprobado con el mismo rol, `service_role`.

Archivos agregados o cambiados durante la implementación:

- `src/dominio/solicitud.js`: `validarSolicitud` y `revisarItems`, funciones puras con los mensajes de la spec.
- `src/routes/catalogo.js` exporta `leerCalendario`, `datosDe` y `COLUMNAS` para que la ruta de reservas use las mismas fuentes que el catálogo.
- `client/src/pantallas/BarraCarrito.jsx`, `Revisar.jsx` y `Enviada.jsx` son pantallas nuevas.
- `client/src/reserva/memoria.js` guarda la reserva recién enviada para la pantalla «Solicitud enviada».
- `scripts/captura.js`:
  - paso `--recargar`;
  - `--local` solo escribe en la primera carga, para que al recargar no pise lo que guardó la página.
- **Decisiones que no estaban en la spec ni en los wireframes:**
  - En los mensajes 409, la unidad lleva «La» como en la spec («La Oculus quest #2 …»). Kits y espacios van sin artículo («Estudio Podcast ya no está libre …»), igual que en DD-06.
  - Si no queda ninguno libre de un ítem por cantidad, el mensaje es «Ya no quedan … libres en tus fechas.».
  - La clave se guarda en minúsculas.
  - Con una clave ya usada, la API devuelve la reserva tal como está ahora, con su estado actual.
- **Diferencia con el wireframe `revisar-error`:** cada ítem que falla muestra en su línea el mensaje completo de la API, no un motivo corto. La API devuelve un mensaje por ítem en `detalles`, y así cada línea dice exactamente qué pasó.

## Pendientes

Hallazgos de la revisión adversarial (intento 1) de severidad media o baja, que quedan para después:

- **[media] Reintento con la clave cuando el inicio ya pasó.** `POST /api/reservas` valida el rango antes de buscar la clave ya usada. Un reintento legítimo después de que pasó la hora de inicio, o tras una caída de red justo antes del inicio, responde 400 en lugar de 200. Arreglo propuesto: buscar primero por `clave` (validada como uuid) y validar el resto solo si la solicitud es nueva.
- **[media] «Solicitud enviada» con otro estado.** Con un 200 por clave repetida, la API devuelve la reserva con su estado actual (por ejemplo, `aprobada`), pero la pantalla siempre muestra «Pendiente de aprobación». Arreglo propuesto: mostrar la etiqueta según `reserva.estado`, con su test.
- **[media] Carrera de dos envíos simultáneos con la misma clave.** `crear_reserva` devuelve el mismo `id` a los dos, pero la ruta responde 201 en ambos (no se crean dos reservas). Arreglo propuesto: que la RPC indique si la reserva ya existía, o volver a buscar por clave, y responder 200 en ese caso.
- **[baja] Diferencias con el wireframe y la spec.**
  - En `revisar-error`, cada ítem muestra el mensaje completo de la API en vez de un motivo corto (ver «Archivos agregados o cambiados»).
  - Los textos 409 de kits y espacios («Elige otro kit o cambia las fechas.», sin artículo) no están en la spec.

  Falta aceptarlos explícitamente o actualizar el wireframe y la spec.
- **Permisos de escritura de `service_role` en `perfiles`.** La 006 da solo lectura. El alta de cuentas (Spec 04), el aviso de privacidad (Spec 03) y el bloqueo y la baja (Spec 06) escriben en `perfiles` con la clave secreta, y `service_role` no tiene `INSERT` ni `UPDATE` ahí. Está fuera del alcance de esta spec: hace falta otra migración.
