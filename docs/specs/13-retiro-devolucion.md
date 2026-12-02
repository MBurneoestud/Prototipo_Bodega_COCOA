# Spec 13 · Marcar el retiro, la devolución y el no retiro

- **Historia:** HU-4.4 · Marcar el retiro, la devolución y el no retiro (CA-4.4.1 a CA-4.4.5) y el resto de CA-4.1.1 (contadores Hoy, Retiradas y Atrasadas). **Reglas:** RN-16, RN-23, RN-27. **Supuestos:** S27, S36. **Decisiones:** DD-05.
- **Objetivo:** que el admin marque en la bandeja qué reservas aprobadas se retiraron o no se retiraron y cuáles se devolvieron, para saber qué está fuera de la bodega.
- **Depende de:** la Spec 07 (`cambiar_estado_reserva`, `ocupacion` con las retiradas) y la Spec 10 (bandeja).
- **Pantallas:** pasa por `/wireframes` junto con la Spec 10, o se agrega a sus wireframes: secciones «Por retirar» y «Retiradas», y la marca de atrasada.

### Reglas

**API** (con `requerirSesion` y `requerirAdmin`)

- **DEBE** aceptar en `GET /api/admin/reservas` `estado=aprobada` y `estado=retirada`, con el mismo formato de la Spec 10 (sin `conflictos`), y agregar `atrasada` (`retirada` y `fin` anterior a `ahora`).
- **DEBE** agregar a `contadores`: `hoy` (aprobadas cuyo `inicio` cae hoy en Ecuador, S36), `retiradas` y `atrasadas` (CA-4.4.5).
- **DEBE** exponer `POST /api/admin/reservas/:id/retirada`, `/devuelta` y `/no-retirada`, que llaman a `cambiar_estado_reserva` con `retirada`, `devuelta` o `no retirada` y el id del admin. `transicion` → 409 con «Esta reserva no se puede marcar como retirada.» (o «devuelta», «no retirada»); `no_existe` o un id que no es entero → 404 con «No encontramos esa reserva.».
- **NO DEBE** marcar ninguna reserva como `no retirada` por su cuenta (RN-23).

**Cliente**

- **DEBE** mostrar en `/admin/solicitudes` las cuatro píldoras (Pendientes, Hoy, Retiradas, Atrasadas) y, debajo de las pendientes, las secciones «Por retirar» (aprobadas, la que empieza antes primero) y «Retiradas».
- **DEBE** ofrecer en una aprobada el botón primario «Marcar retirada» («Marcando…» mientras envía) y el enlace «No retirada»; en una retirada, el botón primario «Marcar devuelta». Una atrasada lleva la etiqueta «Atrasada» con el par de error. Con 200, la reserva cambia de sección y se actualizan los contadores.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.

### Criterios de aceptación

- **CA-13.1 (CA-4.4.1, CA-4.4.2):** DADO una reserva `aprobada`, CUANDO el admin la marca retirada y después devuelta, ENTONCES las dos responden 200 y se llamó a `cambiar_estado_reserva` con `retirada` y `devuelta`.
- **CA-13.2 (CA-4.4.3):** DADO una reserva `aprobada`, CUANDO el admin la marca no retirada, ENTONCES responde 200 y queda `no retirada`.
- **CA-13.3 (CA-4.4.4):** DADO una reserva `pendiente`, `devuelta` o `cancelada`, CUANDO se intenta marcar retirada o devuelta, ENTONCES responde 409.
- **CA-13.4 (CA-4.4.5):** DADO una retirada cuyo fin pasó, una retirada a tiempo y una aprobada que empieza hoy, CUANDO el admin pide la bandeja, ENTONCES `contadores` da `retiradas: 2`, `atrasadas: 1` y `hoy: 1`, y la primera viene con `atrasada: true`.
- **CA-13.5 (RN-27, BD):** DADO una unidad en una reserva `retirada` cuyo fin ya pasó, CUANDO un estudiante pide el catálogo para un rango que empieza ahora, ENTONCES la unidad se ve «en uso»; y al marcarla devuelta, deja de estarlo.
- **CA-13.6 (pantallas):** DADO el cliente a 390 px, CUANDO se recorren los estados, ENTONCES las secciones y las acciones tienen sus textos, sin desplazamiento horizontal.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-13.1 a CA-13.4 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-13.5 | `supabase/verificaciones/005_reservas.sql` (CA-07.9) y prueba manual con la app |
| CA-13.6 | Capturas con `npm run captura` en `docs/specs/13-retiro-devolucion/capturas/` |

**Resultados** (`npm test`: 483 tests, 0 fallos)

- `test/admin-reservas.test.js` (29 tests, con un doble de Supabase que aplica las transiciones de RN-16 y `reloj` fijo en las 10:00 del mar 1 dic):
  - **CA-13.1:** la aprobada 51 se marca retirada y después devuelta. Las dos responden 200, y `cambiar_estado_reserva` recibe `retirada` y `devuelta` con el id del admin.
  - **CA-13.2:** `/no-retirada` responde 200 y la reserva queda `no retirada`.
  - **CA-13.3:** una pendiente, una devuelta y una cancelada responden 409 al marcarlas retirada («Esta reserva no se puede marcar como retirada.») o devuelta («… como devuelta.»). Otros casos de RN-16:
    - Una aprobada no se marca devuelta.
    - Una retirada no se marca no retirada («… como no retirada.»).
    - `999` da 404. `abc`, `0` y `-3` dan 404 sin llamar a la base.
  - **CA-13.4:** las tres listas traen `contadores` `{ pendientes: 3, hoy: 1, retiradas: 2, atrasadas: 1 }`.
    - Las retiradas vienen ordenadas por fin y la atrasada primero, con `atrasada: true`.
    - Las aprobadas vienen ordenadas por inicio.
    - Ni las aprobadas ni las retiradas traen `conflictos` ni consultan choques.
    - «Hoy» usa el día de Ecuador: las 23:30 cuentan y las 00:00 del día siguiente no. Una aprobada que ya empezó hoy también cuenta, y una pendiente de hoy no.
    - Una retirada cuyo fin es justo ahora todavía no está atrasada.
  - **RN-23:** pedir las tres listas no llama nunca a `cambiar_estado_reserva`.
  - Solo el admin: un estudiante recibe 403 y quien no tiene sesión, 401, en las ocho rutas.
- `test/dominio/bandeja.test.js` (18 tests): `contarBandeja` y `atrasada`, incluidos los bordes del día en Ecuador y el fin a la hora exacta.
- `test/cliente/bandeja.test.js` (16 tests): textos de éxito y `aplicarCambio`.
  - Retirada: pasa a «Retiradas», ordenada por fin, y «Hoy» baja.
  - Devuelta: sale de la lista, y si era atrasada bajan Retiradas y Atrasadas.
  - No retirada: sale de «Por retirar».
  - Aprobar: la reserva pasa a «Por retirar».
  - Ningún caso modifica los datos de entrada.
- **CA-13.5:** `supabase/verificaciones/spec-13-en-uso.sql`, ejecutada en el proyecto `rgpfrliyodnpnurmxztu`.
  - Como `service_role`, dentro de una transacción con `rollback`, una reserva con una unidad que se retiró ayer y debía devolverse hace dos horas:
    - `13.5_aprobar = {"ok": true, "estado": "aprobada"}` y `13.5_retirar = {"ok": true, "estado": "retirada"}`.
    - `13.5_retirada_vencida_ocupa = 1`: en `ocupacion(now(), now() + 1 h)`, que es lo que lee el catálogo, la unidad sigue «en uso».
    - `13.5_devolver = {"ok": true, "estado": "devuelta"}` y `13.5_devuelta_no_ocupa = 0`: deja de estar «en uso».
    - `13.5_devolver_otra_vez = transicion`.
    - `13.5_eventos = null→pendiente|pendiente→aprobada|aprobada→retirada|retirada→devuelta`.
  - Todo coincide con lo esperado. Después del `rollback` quedaron 0 usuarios, 0 perfiles y 0 reservas de prueba. No hubo migración nueva: la base de datos ya cumplía con la Spec 07.
- **CA-13.6:** 9 capturas en `docs/specs/13-retiro-devolucion/capturas/`.
  - La API y Supabase Auth se simulan con los archivos de `docs/specs/13-retiro-devolucion/simulaciones/`. Se entra como admin con el formulario y con `--reloj 2026-12-01T10:00:00-05:00`.
  - A 390 px: `bandeja`, `marcando`, `retirada`, `devuelta`, `no-retirada`, `error-marcar` y `secciones-vacias`. A 1280 px: `bandeja` y `retirada`.
  - Todas miden 390 o 1280 px de ancho, así que no hay desplazamiento horizontal.
  - La estructura, el orden, los textos y los contadores coinciden con los wireframes.
  - `error-marcar` recarga la bandeja después del 409 y muestra a Carla en «Retiradas». No hizo falta cambiar `scripts/captura.js`.

### Pendientes

- En `marcando`, el botón deshabilitado «Marcar devuelta» de la tarjeta atrasada tiene el mismo gris que el fondo resaltado de la tarjeta, y solo se distingue por el texto. Pasa lo mismo con la pendiente vencida de la Spec 10. Conviene revisar en DESIGN.md cómo se ve un botón deshabilitado sobre `--color-superficie`.
- Los mensajes de error de la API solo existen en español (como en las Specs 10 a 12). La pantalla en inglés los muestra en español (RN-42).
- `docs/specs/10-bandeja-admin.md` todavía nombra `pedirSolicitudes`, `aprobarReserva` y `rechazarReserva`. Esta spec las reemplaza por `pedirBandeja` y `actuarReserva`.

### Archivos

`src/routes/adminReservas.js` · `test/admin-reservas.test.js` · `client/src/pantallas/` (solicitudes) · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`
