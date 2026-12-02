# Spec 12 · Mis reservas y cancelar

- **Historia:** HU-3.5 · Ver mis reservas (CA-3.5.1 a CA-3.5.4) y HU-3.6 · Cancelar mi reserva (CA-3.6.1 a CA-3.6.5). **Reglas:** RN-16, RN-21, RN-22. **Supuestos:** S10, S29, S36. **Decisiones:** DD-05, DD-06.
- **Objetivo:** que el estudiante vea el estado de sus reservas aunque no le llegue el correo, y cancele una hasta 1 h antes del inicio.
- **Depende de:** la Spec 07 (`cambiar_estado_reserva`, `etiquetaItem`) y la Spec 09 (reservas creadas).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/12-mis-reservas/wireframes/`): lista, sin reservas, cancelable, ya no cancelable, confirmar la cancelación y cancelada.

### Reglas

**Dominio (`src/dominio/reservas.js`)**

- **DEBE** agregar `limiteCancelacion(inicio)` (`inicio` menos 1 h) y `puedeCancelar(reserva, ahora)`: `true` si el estado es `pendiente` o `aprobada` y `ahora` es igual o anterior al límite (CA-3.6.2).

**API** (con `requerirSesion`; un admin recibe 403 con «Solo los estudiantes tienen reservas.»)

- **DEBE** exponer `GET /api/reservas`, que responde 200 con `{ reservas: [...] }`, solo las del estudiante (CA-3.5.2): primero las que no han terminado (`fin` igual o posterior a `ahora`) por `inicio` ascendente, después las pasadas por `inicio` descendente. Cada una: `{ id, estado, inicio, fin, nota, items: [{ tipo, etiqueta, cantidad }], cancelable, cancelarHasta }`.
- **DEBE** exponer `POST /api/reservas/:id/cancelar`: si la reserva no existe, no es suya o `:id` no es entero → 404 con «No encontramos esa reserva.»; si su estado no se puede cancelar → 409 con «Esta reserva ya no se puede cancelar.» (CA-3.6.5); si ya pasó el límite → 409 con «Ya no puedes cancelar esta reserva desde el sistema. Habla con la bodega.» (S10); si no, llama a `cambiar_estado_reserva` con `cancelada` y el id del estudiante y responde 200 con la reserva.

**Cliente**

- **DEBE** crear la pantalla `/mis-reservas` y poner «Mis reservas» en la barra superior del estudiante (DESIGN.md). Cada reserva en una tarjeta: rango, ítems, nota y etiqueta de estado con los textos exactos de DESIGN.md («Pendiente de aprobación», «Aprobada», …). Sin cuenta regresiva y sin motivo de rechazo (CA-3.5.3).
- **DEBE** mostrar en una reserva cancelable «Puedes cancelar hasta las 08:00, una hora antes de que empiece tu reserva.» (si el límite cae otro día: «Puedes cancelar hasta el mié 2 dic a las 16:30, una hora antes de que empiece tu reserva.») y el botón secundario «Cancelar reserva». Al tocarlo, pide confirmar en la misma tarjeta con «¿Cancelar esta reserva?», el botón «Sí, cancelar» («Cancelando…» mientras envía) y el enlace «No». Con 200: «Cancelaste tu reserva del jueves 3 de diciembre.» y la etiqueta «Cancelada».
- **DEBE** mostrar en una `pendiente` o `aprobada` que ya pasó el límite el botón deshabilitado «Cancelar · ya no disponible» (CA-3.6.3).
- **DEBE** mostrar, sin reservas, «Todavía no tienes reservas.» y la acción «Hacer una reserva» (lleva a `/fechas`) (CA-3.5.4); y «Buscando tus reservas…» mientras carga.
- **DEBE** cambiar la acción «Hacer otra reserva» de la solicitud enviada (Spec 09) por el enlace «Ver mis reservas» más esa acción.
- **DEBE** poner los textos nuevos en `es.js` y `en.js`.
- **NO DEBE** enviar correo al cancelar (alcance 25 de cancelación: después).

### Criterios de aceptación

- **CA-12.1 (CA-3.6.1, CA-3.6.2):** DADO una reserva `aprobada` que empieza a las 09:00, CUANDO el estudiante la cancela con `reloj` a las 07:59 o a las 08:00, ENTONCES responde 200 y se llama a `cambiar_estado_reserva` con `cancelada`; a las 08:01, responde 409 con el mensaje de S10.
- **CA-12.2 (CA-3.6.5):** DADO una reserva `retirada`, `devuelta`, `rechazada`, `no retirada` o `cancelada`, CUANDO se intenta cancelar, ENTONCES responde 409 con «Esta reserva ya no se puede cancelar.»
- **CA-12.3 (CA-3.5.2):** DADO la reserva de otro estudiante, CUANDO se pide cancelarla, ENTONCES responde 404; y `GET /api/reservas` solo trae las propias.
- **CA-12.4 (CA-3.5.1):** DADO una pendiente futura y dos pasadas, CUANDO el estudiante pide sus reservas, ENTONCES vienen la futura primero y después las pasadas, de la más reciente a la más antigua, cada una con `cancelable` y `cancelarHasta`.
- **CA-12.5:** DADO `puedeCancelar` con un servidor en UTC, CUANDO la reserva empieza el `jue 3 dic · 09:00` en Ecuador y `ahora` es `"2026-12-03T13:00:00Z"` (08:00 en Ecuador), ENTONCES da `true`; con `"2026-12-03T13:01:00Z"`, `false`.
- **CA-12.6 (pantallas, CA-3.5.3, CA-3.5.4, CA-3.6.3, CA-3.6.4):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal, ni cuenta regresiva ni motivo de rechazo.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-12.1 a CA-12.4 | Tests en `test/mis-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-12.5 | Tests en `test/dominio/reservas.test.js` |
| CA-12.6 | Capturas con `npm run captura` en `docs/specs/12-mis-reservas/capturas/` |

**Resultados (1 dic 2026):**

- `npm test`: 457 tests, 457 pasan, 0 fallan (también con `TZ=UTC`).
- `test/mis-reservas.test.js` (25 tests):
  - **CA-12.1:** con una `aprobada` de las 09:00, a las 07:59 y a las 08:00 responde 200. Se llama una vez a `cambiar_estado_reserva` con `{ p_reserva_id: 41, p_nuevo: "cancelada", p_por: "id-ana" }` y la respuesta trae la reserva `cancelada`, con `cancelable: false`. A las 08:01 responde 409 con el mensaje de S10, sin llamar a la RPC.
  - **CA-12.2:** las reservas `retirada`, `devuelta`, `rechazada`, `no retirada` y `cancelada` responden 409 «Esta reserva ya no se puede cancelar.» sin llamar a la RPC. Si la base de datos responde `transicion` (el estado cambió entre la lectura y la llamada), también responde 409.
  - **CA-12.3:** la reserva de otro estudiante responde 404 y queda sin cambios. `GET` solo trae las propias, porque la consulta filtra por `estudiante_id`. Los ids `999`, `abc`, `4.5`, `0` y `-3` responden 404.
  - **CA-12.4:** el orden es `[41, 35, 30]`: primero la pendiente futura y después la devuelta y la rechazada, de la más reciente a la más antigua. Cada una trae `cancelable` y `cancelarHasta`; la 41 trae `"2026-12-03T13:00:00.000Z"`.
  - Un admin recibe 403 «Solo los estudiantes tienen reservas.». Sin sesión, 401.
- **CA-12.5:** en `test/dominio/reservas.test.js`, con `TZ=UTC`, `puedeCancelar` da `true` a las `13:00Z` y `false` a las `13:01Z`. Además, `limiteCancelacion` y `ordenarMisReservas`: una reserva en curso va arriba y una que termina justo ahora todavía no es pasada.
- `test/cliente/misReservas.test.js` (12 tests) cubre:
  - los siete textos de estado de DESIGN.md;
  - el aviso del límite: solo la hora si cae hoy en Ecuador, y día y hora si cae otro día;
  - «Cancelar · ya no disponible» solo en una `pendiente` o `aprobada`;
  - «Cancelaste tu reserva del jueves 3 de diciembre.»

  `test/cliente/navegacion.test.js` comprueba `/mis-reservas` para el estudiante, el admin y sin sesión.
- **CA-12.6:** 9 capturas a 390 px en `docs/specs/12-mis-reservas/capturas/`:
  - `lista`, `vacia`, `cargando`, `no-cancelable`, `confirmar`, `cancelando`, `cancelada`, `error-cancelar` y `enviada`.
  - Supabase Auth y la API se simulan con `docs/specs/12-mis-reservas/simulaciones/`, entrando como estudiante con el formulario.
  - La hora se fija con `--reloj`: 10:00 del mar 1 dic y, para `no-cancelable` y `error-cancelar`, 13:01.
  - La estructura, el orden y los textos coinciden con los wireframes. Todas miden 390 px de ancho, así que no hay desplazamiento horizontal.
  - Ninguna captura tiene cuenta regresiva ni motivo de rechazo.
  - «Mis reservas» va en negrita en su pantalla y como enlace normal en «Solicitud enviada».

### Archivos

`src/dominio/reservas.js` · `src/routes/reservas.js` · `test/mis-reservas.test.js` · `test/dominio/reservas.test.js` · `client/src/pantallas/` (mis reservas, enviada) · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`

## Pendientes

- **Archivos extra** que no están en la lista «Archivos», pero hacen falta:
  - `client/src/App.jsx` (el `case` de la pantalla);
  - `client/src/sesion/api.js` (`pedirMisReservas` y `cancelarReserva`);
  - `client/src/pantallas/Comunes.jsx` (`BarraSuperior` con el enlace activo);
  - `client/src/reserva/misReservas.js` (lógica pura de la pantalla, con su test);
  - `src/routes/adminReservas.js` (solo exporta `leerNombres`, para que las etiquetas salgan igual que en la bandeja);
  - las simulaciones de las capturas.
- **`scripts/captura.js`** acepta `--reloj <ISO>` para fijar la hora del navegador, y `--clic "texto @n"` para tocar la n-ésima coincidencia.
- **Límite en la base de datos:** el límite de 1 h solo lo valida la API. `cambiar_estado_reserva` no lo comprueba, porque no sabe quién cancela. Si en algún momento otro cliente llama a la RPC directamente, habría que llevar la regla a la base de datos.
- **Capturas en Git Bash:** hay que exportar `MSYS_NO_PATHCONV=1`; si no, `--ir /mis-reservas` se convierte en una ruta de Windows.
