# Spec 20 · Modificar los ítems de una reserva

- **Historia:** HU-4.2 · Modificar una reserva (CA-4.2.1 a CA-4.2.6). **Reglas:** RN-13, RN-17, RN-18, RN-19, RN-20. **Supuestos:** S1 (solo lo que ya cubre la Spec 07), S27, S35, S36, S38. **Decisiones:** DD-05, DD-08, DD-11, DD-17.
- **Objetivo:** que el admin pueda resolver un choque sin rechazar la reserva: cambiar una unidad por otra libre, agregar o quitar ítems y cambiar cantidades, en una reserva pendiente o aprobada. Cada cambio queda registrado con quién lo hizo y cuándo.
- **Depende de:** la Spec 07 (`ocupacion`, `conflictos_reserva`, `reserva_eventos`, `etiquetaItem`), las Specs 08 y 09 (catálogo, `revisarItems`), la Spec 10 (bandeja y choques) y la Spec 13 (secciones). Si la Spec 19 ya está hecha, sus canceladas tampoco llevan «Editar unidades».
- **Pantallas:** wireframes aprobados en `docs/specs/20-modificar-reserva/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/008_modificar_reserva.sql`)**

- **DEBE** agregar a `reserva_eventos` la columna `cambios jsonb` (con `add column if not exists`), nula en los eventos de estado. Un evento de modificación guarda el mismo estado en `estado_anterior` y `estado_nuevo`, y en `cambios` lo que se quitó y lo que se agregó: `{ "quitados": [{ "tipo", "id", "cantidad" }], "agregados": [...] }`. Un cambio de cantidad cuenta como quitado más agregado del mismo producto.
- **DEBE** crear `modificar_reserva(p_reserva_id bigint, p_items jsonb, p_por uuid)`, `security definer`, con `set search_path = ''`, que devuelve `jsonb`. Recibe `p_items` con el formato de `crear_reserva` (la lista completa de ítems después del cambio). En una sola transacción:
  1. bloquea la reserva (`for update`) y responde `{ ok: false, motivo: 'no_existe' }` si no existe;
  2. si su estado no es `pendiente` ni `aprobada`, responde `{ ok: false, motivo: 'estado', estado }` (S38, CA-4.2.4);
  3. si `p_items` está vacío, responde `{ ok: false, motivo: 'sin_items' }` (CA-4.2.3);
  4. si los ítems son los mismos que ya tiene, responde `{ ok: true, sin_cambios: true }` sin registrar nada;
  5. toma el candado común de las aprobaciones (`pg_advisory_xact_lock(hashtext('reservas_aprobar'))`), reemplaza los ítems y revisa `conflictos_reserva`. Si hay algún choque, deshace el reemplazo (dentro de un bloque con `exception`) y responde `{ ok: false, motivo: 'conflicto', conflictos }`, con el formato de `cambiar_estado_reserva` (CA-4.2.2). La revisión vale igual para pendientes y aprobadas: una unidad ocupada por otra aprobada nunca entra en la reserva;
  6. si no hay choque, inserta el evento con `cambios` y `hecho_por = p_por`, y responde `{ ok: true }`.
- **DEBE** quitar el permiso de ejecutar `modificar_reserva` a `public`, `anon` y `authenticated`, y dárselo solo a `service_role`, como las funciones de la Spec 07. La migración se puede volver a ejecutar sin error.
- **DEBE** agregar `supabase/verificaciones/008_modificar_reserva.sql` con los casos de CA-20.8, dentro de una transacción con `rollback`.

**Dominio**

- **DEBE** agregar a `src/dominio/bandeja.js` dos funciones puras:
  - `describirEvento(evento, etiquetas)` arma el texto de una línea de «Cambios»: «Envió la solicitud.», «La aprobó.», «La rechazó.», «La marcó como retirada.» (o «devuelta», «no retirada»), «La canceló.», y para una modificación, una frase por cambio: «Cambió Grabadora portátil Tascam DR-05 #1 por la #2.» (mismo producto, otra unidad), «Agregó Tascam DR-40 #4.», «Quitó KIT Sony PXW-Z90V #1.», «Cambió Avenger Steel Baby Stand de 3 a 2.».
  - `ultimaModificacion(eventos)` devuelve `{ por, en }` del último evento con `cambios`, o `null`.
- **DEBE** reutilizar `validarItems` y `revisarItems` de `src/dominio/solicitud.js` para validar la lista de ítems (forma, que existan en el catálogo del estudiante, sin repetidos, hasta 50). El admin edita una reserva de estudiante, así que se aplican las mismas reglas que al estudiante, incluidos los espacios solo para profesores.

**API** (todas con `requerirSesion` y `requerirAdmin`; un estudiante recibe 403, CA-4.2.6)

- **DEBE** agregar a cada reserva de `GET /api/admin/reservas` (todas las listas) el campo `modificada: { por, en } | null`, con el nombre del perfil del admin y la hora en ISO (CA-4.2.5).
- **DEBE** exponer `GET /api/admin/reservas/:id`, que responde 200 con la reserva en el formato de la bandeja, más:
  - `editable` (`true` si está `pendiente` o `aprobada`);
  - `items` con su `tipo`, `id`, `cantidad` y `etiqueta`, y para unidades y kits, el producto o el nombre base para agruparlos en el selector;
  - `cambios`: los eventos del más nuevo al más viejo, cada uno `{ en, por, texto }`, con el texto de `describirEvento`.

  Con una reserva que no existe o un `:id` que no es entero, responde 404 «No encontramos esa reserva.».
- **DEBE** exponer `GET /api/admin/reservas/:id/catalogo`, que responde con el formato de `GET /api/catalogo` para el rango de esa reserva, calculado con `ocupacion(inicio, fin, :id)` para que la reserva no se choque consigo misma. Cada unidad, kit o espacio ocupado trae además `quien` (primer nombre del estudiante de la otra reserva) y el rango de esa reserva. No valida que el rango sea futuro: la reserva ya existe.
- **DEBE** exponer `PUT /api/admin/reservas/:id/items` con `{ items: [{ tipo, id, cantidad }] }`:
  - forma inválida o ítem que no está en el catálogo → 400 con el mensaje de `revisarItems`;
  - lista vacía o `sin_items` → 400 «La reserva necesita al menos un ítem.»;
  - `estado` → 409 «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».», con el texto exacto del estado (DESIGN.md);
  - `conflicto` → 409 «No se guardaron los cambios: la Grabadora portátil Tascam DR-05 #2 choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.», con `detalles` por ítem y el rango de la otra reserva en hora de Ecuador (S36);
  - `no_existe` o un `:id` que no es entero → 404;
  - `ok` (con o sin cambios) → 200 con la reserva como la de `GET /api/admin/reservas/:id`.
- **NO DEBE** cambiar el estado, las fechas ni la nota de la reserva, ni enviar correos.

**Cliente**

- **DEBE** mostrar en Solicitudes el botón secundario «Editar unidades» en las pendientes (con o sin choque) y en las aprobadas, y no en las retiradas. En el celular, el primario va en su propia fila a todo el ancho. Debajo van «Editar unidades» y el enlace («Rechazar» o «No retirada»). Una pendiente con choque no tiene primario. En escritorio, la fila tiene primario, secundario y enlace, alineados a la derecha (DD-17).
- **DEBE** mostrar, si `modificada` no es nulo, la línea gris «Modificada por Santiago · mié 2 dic · 15:20» debajo del rango y de la nota.
- **DEBE** crear la pantalla `/admin/solicitudes/:id/editar` («Editar la reserva de Bruno») con la estructura de los wireframes:
  - «← Solicitudes», la etiqueta de estado, el rango y el estudiante con su semestre;
  - un recuadro por ítem con «Quitar». Las unidades y los kits tienen un selector como tallas: la elegida en negro, el `quien` debajo de cada ocupada, las ocupadas no elegidas deshabilitadas, y el recuadro del choque si la elegida choca. Los ítems por cantidad tienen «−», el número y «+», hasta lo que haya libre. Los espacios solo tienen el nombre;
  - «Agregar un ítem», «Guardar cambios» y «Cancelar»;
  - «Cambios», que va a la derecha en una columna de 400 px desde 1024 px.
- **DEBE** deshabilitar «Quitar» cuando queda un solo ítem, con «No puedes quitar el único ítem. Si la reserva ya no sirve, recházala.» (en una aprobada, solo la primera frase).
- **DEBE** crear la pantalla `/admin/solicitudes/:id/agregar` («Agregar un ítem», «Libre el jue 3 dic · 09:00 – 13:00»), con las pestañas del catálogo (DD-08), tarjetas sin foto con el selector y el botón «Agregar #4 a la reserva». Debajo de cada unidad ocupada va `quien`, y la que ya está en la reserva dice «esta». Al agregar, vuelve a Editar con el ítem marcado «Nuevo».
- **DEBE** guardar los cambios solo con «Guardar cambios», que envía la lista completa con `PUT`. Los cambios sin guardar se conservan en memoria al ir a «Agregar un ítem» y volver, sin `localStorage`, y «Cancelar» los descarta sin preguntar. Mientras guarda, el botón dice «Guardando…» y nada se puede tocar (DD-05).
  - Con 200, vuelve a Solicitudes con «Guardaste los cambios de la reserva de Bruno.».
  - Con 409 o 400, muestra el mensaje de la API arriba, conserva los cambios y recarga el catálogo de la reserva.
  - Sin conexión, muestra «No se pudieron guardar los cambios. Revisa tu conexión y vuelve a intentarlo.».
- **DEBE** mostrar una reserva no editable como «Reserva de Elena»: el aviso de estado, los ítems sin controles, «Volver a Solicitudes» y «Cambios».
- **DEBE** poner los textos nuevos en `es.js` y `en.js` y agregar a DESIGN.md («Pantallas del producto · Admin») las dos pantallas y sus textos, citando DD-17.

### Criterios de aceptación

- **CA-20.1 (CA-4.2.1):** DADO una pendiente con la unidad #1 que choca con una aprobada y la #2 libre, CUANDO el admin guarda los ítems con la #2, ENTONCES responde 200, se llamó a `modificar_reserva` con la lista nueva y el id del admin, y la bandeja ya no trae el conflicto.
- **CA-20.2 (CA-4.2.2):** DADO que `modificar_reserva` responde `conflicto` con la reserva de Diego, CUANDO el admin guarda, ENTONCES responde 409 con «No se guardaron los cambios: la … choca con la reserva de Diego (jue 3 dic · 11:00 – 15:00). Elige otra unidad.», con la hora en Ecuador aunque el servidor esté en UTC.
- **CA-20.3 (CA-4.2.3):** DADO una reserva con 3 ítems, CUANDO el admin guarda una lista con uno quitado y otro libre agregado, ENTONCES responde 200. Con una lista vacía, responde 400 «La reserva necesita al menos un ítem.» sin llamar a `modificar_reserva`. Con un ítem que no está en el catálogo o repetido, responde 400.
- **CA-20.4 (CA-4.2.4):** DADO que `modificar_reserva` responde `estado` con `retirada`, CUANDO el admin guarda, ENTONCES responde 409 con «Solo se modifican las reservas pendientes o aprobadas. Esta está «Retirada».». `GET /api/admin/reservas/:id` de una `devuelta` trae `editable: false`.
- **CA-20.5 (CA-4.2.5):** DADO una reserva con un evento de creación, uno de aprobación y uno de modificación de Santiago, CUANDO cualquier admin pide la reserva o la bandeja, ENTONCES `cambios` trae las tres líneas, de la más nueva a la más vieja, con quién, cuándo y su texto, y la bandeja trae `modificada: { por: "Santiago", en }`.
- **CA-20.6 (CA-4.2.6):** DADO un estudiante con sesión, CUANDO pide `PUT /api/admin/reservas/:id/items`, `GET /api/admin/reservas/:id` o su catálogo, ENTONCES responde 403 con «No tienes acceso al panel de la bodega.».
- **CA-20.7 (dominio):** DADO eventos de cada tipo, CUANDO se llama a `describirEvento`, ENTONCES da los textos de la regla, incluidos «Cambió … #1 por la #2.» y «Cambió Avenger Steel Baby Stand de 3 a 2.». `ultimaModificacion` devuelve la última modificación o `null`.
- **CA-20.8 (BD, verificación):** DADO, en Supabase y dentro de una transacción con `rollback`, una pendiente con la unidad A y una aprobada de otra persona con la unidad B a menos de 30 min:
  - cambiar A por una unidad libre deja los ítems nuevos y un evento con `cambios` y `hecho_por`;
  - poner B responde `conflicto` y los ítems siguen iguales, sin evento nuevo;
  - una lista vacía responde `sin_items`;
  - una reserva `retirada` responde `estado`;
  - la misma lista responde `sin_cambios`, sin evento;
  - `anon` y `authenticated` no pueden ejecutar la función.
- **CA-20.9 (pantallas):** DADO los wireframes de `docs/specs/20-modificar-reserva/wireframes/`, CUANDO se capturan sus estados a 390 px (y «Bandeja» y «Editar la reserva» también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden, sin desplazamiento horizontal desde 320 px, y en inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-20.1 a CA-20.6 | Tests en `test/admin-reservas.test.js` (o `test/admin-modificar.test.js`), con un doble de Supabase y `reloj` fijo |
| CA-20.7 | Tests en `test/dominio/bandeja.test.js` |
| CA-20.8 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/008_modificar_reserva.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-20.9 | Capturas con `npm run captura` y `--simular`, en `docs/specs/20-modificar-reserva/capturas/`, una por wireframe |
| Todos | `npm test` en verde |

### Fuera de alcance

- Cambiar las fechas o la nota de la reserva.
- Los correos al estudiante y a seguridad cuando se modifica una aprobada (S39). Se anota en «Pendientes» y en `docs/deuda-tecnica.md`.
- El bloqueo cruzado entre kits y sus componentes, y entre espacios y estaciones (CA-3.2.5 y CA-3.2.6, S1 y S2): la revisión de choques es la de la Spec 07.
- Que el estudiante modifique su reserva (S38): solo cancela.

### Resultados de la verificación

**Número de migración.** La 008 ya la usó la Spec 19 (`008_permiso_eventos_api.sql`), así que la migración de esta spec es `supabase/migrations/009_modificar_reserva.sql` y su verificación `supabase/verificaciones/009_modificar_reserva.sql` (aprobado al planear). Se aplicó con `apply_migration` del MCP de Supabase, que esta vez no declinó.

**CA-20.8 · V1** (transacción con `rollback`):

| Consulta | Resultado |
| --- | --- |
| 20.8_1_cambiar_libre | `{"ok": true}` |
| 20.8_1_items | `unidad:C` |
| 20.8_1_evento | `pendiente→pendiente\|por_admin=true\|quitados=unidad:A\|agregados=unidad:C` |
| 20.8_2_poner_ocupada | `conflicto\|reserva_fer=true\|tipo=unidad\|id=B\|con_rango=true` |
| 20.8_2_items | `unidad:C` (sin cambios) |
| 20.8_2_eventos | `2` (sin evento nuevo) |
| 20.8_3_lista_vacia | `{"ok": false, "motivo": "sin_items"}` |
| 20.8_4_retirada | `estado\|retirada` |
| 20.8_5_misma_lista | `{"ok": true, "sin_cambios": true}` |
| 20.8_5_eventos | `2` (sin evento nuevo) |
| 20.8_9_no_existe | `{"ok": false, "motivo": "no_existe"}` |

**CA-20.8 · V2** (permisos): `anon` false, `authenticated` false, `public` false, `service_role` true. Columna `reserva_eventos.cambios`: `jsonb`, nula.

**`get_advisors` (security):** ningún aviso nuevo. Siguen los de antes: `security_definer_view` en `v_catalogo_estudiante` y `v_unidades_estudiante`, la función `cuenta_activa()` y la protección de claves filtradas.

**CA-20.1 a CA-20.7:** tests en `test/admin-reservas.test.js`, `test/dominio/bandeja.test.js`, `test/cliente/edicion.test.js` y `test/cliente/navegacion.test.js`. `npm test`: 573 pruebas, 0 fallos.

**CA-20.9:** capturas con `--simular` (`docs/specs/20-modificar-reserva/simulaciones/`) en `docs/specs/20-modificar-reserva/capturas/`: `bandeja-390`, `bandeja-1280`, `editar-390`, `editar-1280`, `agregar-item-390`, `agregado-390`, `ultimo-item-390`, `guardando-390`, `guardada-390`, `error-guardar-390` y `no-modificable-390`. La estructura, el orden y los textos coinciden con los wireframes, salvo lo que dice «Pendientes». Ninguna pantalla tiene desplazamiento horizontal a 320, 390, 768 ni 1024 px.

**Decisiones al implementar:**

- La revisión de `revisarItems` (400 si el ítem no está en el catálogo, 409 si está en mantenimiento) se aplica solo a los ítems que se agregan. Un ítem que ya estaba en la reserva y después pasó a mantenimiento no impide cambiar los demás.
- Agregar una unidad o un espacio en mantenimiento responde 409 con el mensaje de `revisarItems` (aprobado al planear).
- Los conflictos de `modificar_reserva` traen `tipo`, `id` y el rango de la otra reserva, porque los ids de `reserva_items` del reemplazo se pierden con el `rollback` interno. La API los cruza con los ítems pedidos.
- En «Cambios», `por` es el nombre completo del perfil, como en los wireframes.

### Pendientes

- No sale ningún correo al modificar una reserva, ni al estudiante ni a seguridad (S39): DT-44.
- En la vista no editable, el ítem no muestra la línea «Retirada el mié 2 dic · 09:10» del wireframe; no se implementó. El estado y su hora se ven en el aviso y en «Cambios».
- En «Agregar un ítem» los productos van en orden alfabético, como en el catálogo («Grabadora portátil Tascam DR-05» antes que «Tascam DR-40»), no en el orden del wireframe.
- Los mensajes de la API (409, 400) solo existen en español, y el idioma está fijo en español (DT-12): los textos en inglés de las pantallas nuevas están en `en.js`, pero no se comprobaron en pantalla.
- La tabla «Verificación» y «Archivos» de arriba (texto de la tarjeta) todavía dicen 008 y que la migración se aplica con la CLI.

### Archivos

`supabase/migrations/008_modificar_reserva.sql` · `supabase/verificaciones/008_modificar_reserva.sql` · `src/dominio/bandeja.js` · `src/routes/adminReservas.js` · `test/admin-reservas.test.js` · `test/dominio/bandeja.test.js` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/EditarReserva.jsx` · `client/src/pantallas/AgregarItem.jsx` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`
