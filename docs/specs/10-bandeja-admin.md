# Spec 10 · Bandeja del admin: aprobar o rechazar

- **Historia:** HU-4.1 · Ver las solicitudes pendientes (CA-4.1.1 solo con el contador Pendientes; CA-4.1.2 a CA-4.1.5) y HU-4.3 · Aprobar o rechazar una reserva (CA-4.3.1 a CA-4.3.6). **Reglas:** RN-16, RN-17, RN-18, RN-20, RN-21. **Supuestos:** S18, S27, S35. **Decisiones:** DD-05, DD-06, DD-10.
- **Objetivo:** que el admin vea desde el celular las solicitudes pendientes con sus choques marcados y apruebe o rechace la reserva completa, sin poder aprobar dos que chocan.
- **Depende de:** la Spec 04 (barra del panel, «Cuentas»), la Spec 07 (`conflictos_reserva`, `cambiar_estado_reserva`, `etiquetaItem`) y la Spec 09 (reservas creadas).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/10-bandeja-admin/wireframes/`): bandeja en celular y escritorio, con choque, vencida, vacía, aprobada y rechazada.

### Reglas

**API** (todas con `requerirSesion` y `requerirAdmin`)

- **DEBE** exponer `GET /api/admin/reservas?estado=pendiente`, que responde 200 con `{ contadores: { pendientes }, reservas: [...] }`, ordenadas por `inicio` (la que empieza antes primero). Cada reserva: `{ id, estado, inicio, fin, nota, vencida, estudiante: { nombre, correo, semestre }, items: [{ tipo, etiqueta, cantidad }], conflictos: [{ etiqueta, reservaId, estudiante }] }`. `vencida` es `true` si `inicio` ya pasó según `reloj` (S18). Un `estado` distinto de `pendiente` responde 400 (la Spec 13 agrega más).
- **DEBE** exponer `POST /api/admin/reservas/:id/aprobar` y `POST /api/admin/reservas/:id/rechazar`, que llaman a `cambiar_estado_reserva` con el id del admin (S27):
  - `ok` → 200 con la reserva;
  - `conflicto` → 409 con «No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.» y `detalles` por ítem;
  - `transicion` → 409 con «Esta solicitud ya no está pendiente.»;
  - `no_existe`, o un `:id` que no es entero → 404 con «No encontramos esa reserva.».
- **NO DEBE** pedir ni guardar un motivo de rechazo (RN-21), ni aprobar o rechazar ítems sueltos (RN-20).

**Cliente**

- **DEBE** crear la pantalla `/admin/solicitudes` y hacer que `/admin` redirija a ella. La barra del panel tiene los enlaces «Solicitudes» y «Cuentas», con el activo en negrita y subrayado (DD-10).
- **DEBE** mostrar la píldora «Pendientes · 3» y, en el celular, una tarjeta por solicitud: nombre y semestre, etiqueta «Pendiente», ítems, rango y nota. En escritorio, la tabla de DESIGN.md (Estudiante, Ítems, Fechas, Estado, Acciones).
- **DEBE** marcar cada choque con icono y texto («Oculus quest #2 choca con la reserva de Ana», S35). Una solicitud con choque no muestra «Aprobar», solo «Rechazar».
- **DEBE** resaltar una solicitud vencida con el texto «Ya pasó la hora de retiro» (S18).
- **DEBE** ofrecer el botón primario «Aprobar la de <nombre>» (primer nombre), que mientras envía dice «Aprobando…» (DD-05), y el enlace «Rechazar» («Rechazando…»). Con 200, la solicitud sale de la lista y se muestra «Aprobaste la reserva de Ana.» o «Rechazaste la solicitud de Ana.». Con 409, el mensaje de la API y se recarga la bandeja.
- **DEBE** mostrar «Buscando solicitudes…» mientras carga, y «No hay solicitudes pendientes.» si no hay ninguna.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** mostrar «Editar unidades» (HU-4.2 sale del 2 dic) ni los contadores Hoy, Retiradas y Atrasadas (Spec 13).

### Criterios de aceptación

- **CA-10.1 (CA-4.1.1):** DADO tres pendientes, CUANDO el admin pide la bandeja, ENTONCES responde 200 con `contadores.pendientes: 3` y las tres por `inicio`, con estudiante, semestre, ítems etiquetados y fechas.
- **CA-10.2 (CA-4.1.2):** DADO una pendiente con «Oculus quest #2» y una aprobada de Ana que la usa a menos de 30 min, CUANDO el admin pide la bandeja, ENTONCES esa pendiente trae el conflicto con la etiqueta y «Ana».
- **CA-10.3 (CA-4.1.4):** DADO una pendiente cuyo inicio ya pasó, CUANDO el admin pide la bandeja, ENTONCES viene con `vencida: true` y sigue `pendiente`.
- **CA-10.4 (CA-4.3.1, CA-4.3.2):** DADO una pendiente sin choques, CUANDO el admin la aprueba o la rechaza, ENTONCES responde 200 y se llamó a `cambiar_estado_reserva` con `aprobada` o `rechazada` y el id del admin.
- **CA-10.5 (CA-4.3.3, CA-4.3.4):** DADO que `cambiar_estado_reserva` devuelve `conflicto`, CUANDO el admin aprueba, ENTONCES responde 409 con el mensaje del choque.
- **CA-10.6 (CA-4.3.6):** DADO una reserva que ya no está pendiente, CUANDO se aprueba o se rechaza, ENTONCES responde 409 con «Esta solicitud ya no está pendiente.»; y con un id inexistente o `abc`, 404.
- **CA-10.7 (CA-4.1.5):** DADO un estudiante con sesión, CUANDO pide la bandeja, aprueba o rechaza, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.»
- **CA-10.8 (pantallas):** DADO el cliente a 390 px y a 1280 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, y la tarjeta con choque no tiene «Aprobar».

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-10.1 a CA-10.7 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-10.8 | Capturas con `npm run captura` en `docs/specs/10-bandeja-admin/capturas/` |
| Choque real (criterio de éxito 7) | Con Supabase: dos pendientes de la misma unidad, la primera se aprueba y la segunda responde 409 |

**Resultados (implementación):**

- `npm test`: 382 tests, todos pasan.
- **CA-10.1 a CA-10.7:** `test/admin-reservas.test.js` tiene 16 tests con un doble de Supabase y `reloj` fijo en el mar 1 dic, 10:00 de Ecuador:
  - **CA-10.1:** con tres pendientes guardadas desordenadas y una aprobada de Ana, responde `contadores.pendientes: 3` y las tres por `inicio`, con estudiante, semestre, ítems etiquetados («Oculus quest #2», «3 × Avenger Steel Baby Stand», «KIT Sony PXW-Z90V #1», «Estudio Podcast») y fechas ISO. Del perfil solo pide `id, nombre, correo, semestre`.
  - **CA-10.2:** el choque viene como `{ etiqueta: "Oculus quest #2", reservaId: 7, estudiante: "Ana" }`, y se pide `conflictos_reserva` una vez por pendiente.
  - **CA-10.3:** una pendiente del mar 1 dic a las 09:00 viene primera, con `vencida: true` y `estado: "pendiente"`.
  - Sin pendientes, la respuesta es `{ contadores: { pendientes: 0 }, reservas: [] }` y no se llama a ninguna RPC. Un `estado` distinto de `pendiente`, ausente o repetido da 400. Si falla `reservas`, `conflictos_reserva` o `products`, da 500 con el mensaje genérico.
  - **CA-10.4:** aprobar y rechazar responden 200 con la reserva releída, y llaman a `cambiar_estado_reserva` con `{ p_reserva_id: 41, p_nuevo: "aprobada" | "rechazada", p_por: "id-admin" }`. Un `motivo` en el cuerpo se ignora (RN-21).
  - **CA-10.5:** con `conflicto`, responde 409 con «No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.» y `detalles: { "unidad-182": "Oculus quest #2 choca con la reserva de Ana." }`.
  - **CA-10.6:** una reserva `aprobada` responde 409 con «Esta solicitud ya no está pendiente.», tanto al aprobar como al rechazar. `999` da 404, y `abc`, `0` y `1.5` dan 404 sin llamar a la base.
  - **CA-10.7:** un estudiante recibe 403 con «No tienes acceso al panel de la bodega.» en las tres rutas, sin llamar a ninguna RPC. Sin sesión, 401.
- `test/dominio/bandeja.test.js` tiene 13 tests de las funciones puras. Entre ellos, la vencida a la hora exacta todavía no lo está, los kits, los espacios y los ítems por cantidad van sin artículo, y lo pedido por cantidad que supera el total da «no hay 30 × … en la bodega».
- `test/cliente/bandeja.test.js` tiene 8 tests y `test/cliente/navegacion.test.js` comprueba que `/admin` lleva a `/admin/solicitudes` y que un estudiante ve «sin acceso».
- **CA-10.8:** 12 capturas en `docs/specs/10-bandeja-admin/capturas/`. Supabase Auth y la API se simulan con los archivos de `docs/specs/10-bandeja-admin/simulaciones/`, entrando como admin con el formulario.
  - A 390 px: `bandeja`, `choque`, `vencida`, `vacia`, `cargando`, `aprobando`, `aprobada`, `rechazada` y `error-aprobar`.
  - A 1280 px: `bandeja`, `choque` y `aprobada`.
  - Todas miden 390 o 1280 px de ancho, así que no hay desplazamiento horizontal.
  - La estructura, el orden y los textos coinciden con los wireframes, y la tarjeta y la fila con choque no tienen «Aprobar».
  - `error-aprobar` recarga la bandeja después del 409 y muestra a Bruno con el choque. Para eso, `scripts/captura.js` acepta `veces` en una respuesta simulada.
- **Choque real:** `supabase/verificaciones/spec-10-choque-real.sql`, en el proyecto `rgpfrliyodnpnurmxztu`.
  - V1: `service_role` lee `reservas`, `reserva_items`, `perfiles`, `products`, `v_unidades_estudiante`, `kits` y `spaces`, y ejecuta `conflictos_reserva` y `cambiar_estado_reserva`. Son 9 filas, todas `true`.
  - V2: como `service_role`, en una transacción con `rollback`, Ana y Bruno pidieron la misma unidad, 09:00 – 13:00 y 13:00 – 15:00 del jue 10 dic.
    - `bandeja_antes = 2` y `choques_antes = 0`: las dos se podían aprobar (RN-17).
    - `aprobar_ana = {"ok": true, "estado": "aprobada"}`.
    - `aprobar_bruno = conflicto|16|Verif Ana` y `bruno_sigue = pendiente`. La ruta lo traduce a 409.
    - `choque_en_bandeja = 16|Verif Ana`.
    - `rechazar_bruno = {"ok": true, "estado": "rechazada"}` y `rechazar_otra_vez = transicion`.
    - `evento_admin = 2`: quedan la aprobación y el rechazo con el id del admin (S27).

    Coincide con lo esperado. Después del `rollback` no quedaron perfiles ni eventos de prueba.
  - `get_advisors` (security): sin avisos nuevos. Siguen los de antes: las dos vistas del estudiante (migración 001) y `cuenta_activa` (migración 004). La Spec 10 no tiene migración.

### Archivos

`src/routes/adminReservas.js` · `src/app.js` · `test/admin-reservas.test.js` · `client/src/pantallas/` (solicitudes) · `client/src/rutas.js` · `client/src/navegacion.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

Archivos agregados o cambiados durante la implementación:

- `src/dominio/bandeja.js`: funciones puras de la bandeja (`primerNombre`, `idValido`, `etiquetasDeItems`, `armarReserva`, `mensajeConflicto`, `detallesConflicto`), con sus tests en `test/dominio/bandeja.test.js`.
- `client/src/reserva/bandeja.js`: textos y lista de la pantalla, sin React, con sus tests en `test/cliente/bandeja.test.js`.
- `client/src/sesion/api.js`: `pedirSolicitudes`, `aprobarReserva` y `rechazarReserva`.
- `client/src/pantallas/Comunes.jsx`: el enlace «Solicitudes» de la barra del panel lleva a `/admin/solicitudes`.
- `client/src/pantallas/Provisionales.jsx`: se quita el `Panel` provisional, y la clave `panel.titulo` sale de `es.js` y `en.js`.
- `supabase/verificaciones/spec-10-choque-real.sql`: la verificación del choque real.
- **Decisiones que no estaban en la spec ni en los wireframes:**
  - Un `estado` distinto de `pendiente` responde 400 con «Ese estado no está en la bandeja.».
  - `vencida` es `true` solo si el inicio ya pasó: a la hora exacta de retiro todavía no lo está.
  - El choque nombra al estudiante de la reserva aprobada por su primer nombre (`estudiante: "Ana"`).
  - Si lo pedido por cantidad supera el total del producto sin que ninguna reserva lo ocupe, `conflictos_reserva` devuelve la fila sin reserva. El texto es «No hay 30 × Avenger Steel Baby Stand en la bodega», y el 409, «No se puede aprobar: no hay … en la bodega.».
  - Si una reserva choca con varias, `detalles` nombra la primera.
  - Las rutas del panel que no existen, como `/admin/otra`, también llevan a `/admin/solicitudes`.

## Pendientes

- **Etiqueta de una unidad dada de baja:** las etiquetas de las unidades salen de `v_unidades_estudiante`, que no muestra las unidades dañadas o extraviadas. Si una unidad de una reserva pendiente pasa a uno de esos estados, la bandeja la muestra como «Unidad». Para nombrarla habría que leer `assets` con `service_role`, y eso pide una migración que esta spec no incluye.
- **Choques de varias pendientes:** la bandeja pide `conflictos_reserva` una vez por pendiente. Con pocas pendientes no importa, pero si la bandeja crece convendría una función que devuelva los choques de todas en una sola llamada.
