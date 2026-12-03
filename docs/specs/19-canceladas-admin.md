# Spec 19 · Ver en la bandeja las reservas aprobadas que el estudiante canceló

- **Historia:** HU-4.9 · Ver las reservas aprobadas que el estudiante canceló (CA-4.9.1 a CA-4.9.4). **Reglas:** RN-16, RN-22, RN-48. **Supuestos:** S19 (solo el estudiante cancela), S27, S36, S58. **Decisiones:** DD-05, DD-11, DD-16. **Origen:** pedido del cliente en la demo del 2 dic (D1).
- **Objetivo:** que el admin no prepare equipo que ya no se va a retirar. Si el estudiante cancela una reserva que ya estaba aprobada, el admin la sigue viendo en Solicitudes, marcada «Cancelada» y sin acciones, hasta la hora de inicio que tenía.
- **Depende de:** la Spec 07 (`reserva_eventos`, `cambiar_estado_reserva`), la Spec 10 (bandeja), la Spec 12 (cancelar, que deja el evento `aprobada` → `cancelada` con `hecho_en`) y la Spec 13 (secciones y contadores).
- **Pantallas:** wireframes aprobados en `docs/specs/19-canceladas-admin/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Dominio (`src/dominio/bandeja.js`)**

- **DEBE** agregar `canceladasVisibles(filas, eventos, ahora)`, una función pura. Recibe filas de `reservas` en estado `cancelada` y los eventos de esas reservas. Devuelve solo las que cumplen dos condiciones: (1) su `inicio` es posterior a `ahora` (S58, CA-4.9.3); (2) su evento con `estado_nuevo = 'cancelada'` tiene `estado_anterior = 'aprobada'` (CA-4.9.4). Cada una sale con `canceladaEn` (el `hecho_en` de ese evento) y van ordenadas por `inicio`, la que empieza antes primero. Una cancelada sin ese evento no se devuelve.
- **NO DEBE** cambiar `contarBandeja`: los cuatro contadores siguen sin contar las canceladas (CA-4.9.2), y no se agrega un contador «Canceladas».

**API** (con `requerirSesion` y `requerirAdmin`)

- **DEBE** aceptar `estado=cancelada` en `GET /api/admin/reservas`:
  - lee las `cancelada` con `inicio` posterior a `ahora` y sus eventos de `reserva_eventos`, y las filtra con `canceladasVisibles`;
  - responde con el formato de la Spec 13 (sin `conflictos`), más `canceladaEn` en ISO, y con los mismos `contadores` que las demás listas.
- **DEBE** cambiar el 409 de `POST /api/admin/reservas/:id/retirada` y `/no-retirada` cuando `cambiar_estado_reserva` responde `transicion` con `estado: 'cancelada'`. En ese caso el mensaje es «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «… como no retirada.»), con el primer nombre del estudiante. Si no se puede leer la reserva, se usa el mensaje de la Spec 13. Los demás 409 no cambian.
- **NO DEBE** cambiar la cancelación del estudiante (Spec 12) ni dejar que el admin cancele (S19).

**Base de datos (`supabase/migrations/008_permiso_eventos_api.sql`)**

- **DEBE** agregar la migración 008, que solo da `select` sobre `public.reserva_eventos` a `service_role`, como las migraciones 006 y 007. La API entra a la base con la clave secreta como `service_role`, y la 006 no incluyó `reserva_eventos`: sin este permiso, `estado=cancelada` responde 500.
- **NO DEBE** cambiar el esquema, las políticas de RLS ni los permisos de `anon` y `authenticated`: la hora de la cancelación ya está en `reserva_eventos` (S27).

**Cliente** (`/admin/solicitudes`)

- **DEBE** pedir también `estado=cancelada` y mostrar la sección «Canceladas» entre «Por retirar» y «Retiradas» (DD-16):
  - debajo del título va la línea gris «Las canceló el estudiante: no prepares el equipo.»;
  - **solo se muestra si hay alguna** cancelada, a diferencia de «Por retirar» y «Retiradas», que siempre se ven.
- **DEBE** mostrar en el celular cada cancelada en una tarjeta con la estructura de una aprobada:
  - nombre y semestre, etiqueta «Cancelada» (par de `--estado-cerrada`), ítems, rango y nota;
  - debajo del rango, «Cancelada el mié 2 dic · 16:40» en texto secundario, en hora de Ecuador (S36);
  - **sin botones ni enlaces** (CA-4.9.2) y sin el fondo resaltado de vencida o atrasada.
- **DEBE** mostrar en escritorio (desde 1024 px, DD-11) una tabla con las columnas de la Spec 13. La última se llama «Cancelada» y muestra `mié 2 dic · 16:40` en lugar de acciones.
- **DEBE**, con el 409 de una cancelada, mostrar arriba el mensaje de la API y recargar la bandeja, como en la Spec 13: la reserva pasa a «Canceladas».
- **DEBE** poner los textos nuevos en `es.js` y `en.js`. En inglés: «Cancelled», «The student cancelled these: don't prepare the equipment.» y «Cancelled Wed 2 Dec · 16:40», con el formato de fecha que ya usa la bandeja en inglés.
- **DEBE** agregar a DESIGN.md («Pantallas del producto · Admin») la sección «Canceladas» y sus textos, citando DD-16.

### Criterios de aceptación

- **CA-19.1 (CA-4.9.1, CA-4.9.3, CA-4.9.4, dominio):** DADO estas cuatro reservas con `ahora` en el mié 2 dic a las 17:00 en Ecuador:
  - una `cancelada` del jue 3 dic · 10:00 con el evento `aprobada` → `cancelada` a las 16:40;
  - una `cancelada` del jue 3 dic · 08:30 con el mismo tipo de evento;
  - una `cancelada` del vie 4 dic con el evento `pendiente` → `cancelada`;
  - una `cancelada` del mar 1 dic con el evento `aprobada` → `cancelada`;

  CUANDO se llama a `canceladasVisibles`, ENTONCES devuelve las dos primeras (la de las 08:30 primero), cada una con `canceladaEn`. Con `ahora` en el jue 3 dic a las 10:00, no devuelve ninguna: la de las 10:00 deja de salir justo a su hora de inicio, porque su `inicio` ya no es posterior a `ahora`.
- **CA-19.2 (CA-4.9.1, API):** DADO una aprobada de Ana que Ana canceló a las 16:40, CUANDO el admin pide `GET /api/admin/reservas?estado=cancelada`, ENTONCES responde 200 con la reserva, su estudiante (nombre y semestre), sus ítems etiquetados, `inicio`, `fin`, `estado: "cancelada"` y `canceladaEn`.
- **CA-19.3 (CA-4.9.2, contadores):** DADO una aprobada del día que se cancela, CUANDO el admin pide la bandeja, ENTONCES `contadores` da `hoy` y `pendientes` sin contarla, igual en las cuatro listas.
- **CA-19.4 (CA-4.9.2, servidor):** DADO que `cambiar_estado_reserva` responde `transicion` con `estado: 'cancelada'` para la reserva de Ana, CUANDO el admin la marca retirada o no retirada, ENTONCES responde 409 con «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «… como no retirada.»). Con otro estado, el 409 de la Spec 13 sigue igual.
- **CA-19.5 (acceso):** DADO un estudiante con sesión, CUANDO pide `estado=cancelada`, ENTONCES responde 403, como el resto de la bandeja.
- **CA-19.6 (BD, CA-4.9.3 «queda en el historial»):** DADO una reserva aprobada en Supabase que el estudiante cancela con `cambiar_estado_reserva`, CUANDO se consulta, ENTONCES sigue en `reservas` como `cancelada`, y `reserva_eventos` tiene el evento `aprobada` → `cancelada` con `hecho_por` (el estudiante) y `hecho_en`. La consulta se hace dentro de una transacción que termina en `rollback`.
- **CA-19.7 (pantallas, CA-4.9.1 a CA-4.9.4):** DADO los wireframes de `docs/specs/19-canceladas-admin/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Aprobada cancelada» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además: la tarjeta cancelada no tiene botones ni enlaces, «Canceladas» no aparece cuando no hay ninguna, no hay desplazamiento horizontal y, en inglés, ningún texto queda en español.
- **CA-19.8 (BD, permiso de la API):** DADO la migración 008 aplicada, CUANDO se consultan los permisos de `reserva_eventos`, ENTONCES `service_role` puede leerla, `anon` no, y `authenticated` conserva solo `select` (filtrado por RLS, como en la 005). `get_advisors` (`security`) no muestra avisos nuevos.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-19.1, CA-19.3 | Tests en `test/dominio/bandeja.test.js`, con `ahora` fijo y un servidor en UTC |
| CA-19.2 a CA-19.5 | Tests en `test/admin-reservas.test.js`, con un doble de Supabase y `reloj` fijo |
| CA-19.6 | `supabase/verificaciones/spec-19-canceladas.sql`, ejecutada con `execute_sql` dentro de una transacción con `rollback` |
| CA-19.7 | Capturas con `npm run captura` y `--simular`, en `docs/specs/19-canceladas-admin/capturas/`, una por wireframe |
| CA-19.8 | `supabase/verificaciones/008_permiso_eventos_api.sql`, ejecutada con `execute_sql`, y `get_advisors` (`security`) |
| Todos | `npm test` en verde |

### Fuera de alcance

- El correo de cancelación al admin (alcance 25, S58): va con los correos de cancelación.
- Una pantalla de historial para el admin. La reserva queda en la base de datos y se verá en el perfil del estudiante (HU-4.6). Se anota en «Pendientes» y en `docs/deuda-tecnica.md`.
- Que la bandeja se actualice sola cuando el estudiante cancela: se ve al cargar o recargar.
- Que el admin cancele una reserva aprobada (S19).

### Pendientes

- No hay pantalla de historial para el admin: la cancelada sale de la bandeja a su hora de inicio y solo queda en la base de datos (DT-43, se paga con HU-4.6).
- El 409 «Ana canceló esta reserva…» solo existe en español, como los demás mensajes de la API (DT-12).
- La spec pone de ejemplo en inglés «Cancelled Wed 2 Dec · 16:40», pero también pide «el formato de fecha que ya usa la bandeja en inglés», que es «Wed Dec 2» (`fecha.corta`). Se siguió la segunda regla: el cliente y DESIGN.md dicen «Cancelled Wed Dec 2 · 16:40». Falta corregir el ejemplo de la spec. Como el idioma está fijo en español (DT-12), el texto en inglés no se comprobó en pantalla. (Revisión adversarial, baja.)

### Archivos

`src/dominio/bandeja.js` · `src/routes/adminReservas.js` · `test/dominio/bandeja.test.js` · `test/admin-reservas.test.js` · `supabase/verificaciones/spec-19-canceladas.sql` · `supabase/migrations/008_permiso_eventos_api.sql` · `supabase/verificaciones/008_permiso_eventos_api.sql` · `client/src/pantallas/Solicitudes.jsx` · `client/src/reserva/fechas.js` · `test/cliente/fechas.test.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `DESIGN.md` · `docs/deuda-tecnica.md`
