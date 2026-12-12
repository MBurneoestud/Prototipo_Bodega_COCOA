- **Historia:** HU-4.5 · Reservar para un profesor o un estudiante (CA-4.5.1 a CA-4.5.7). **Reglas:** RN-08 a RN-10, RN-16, RN-18, RN-22, RN-32, RN-49. **Supuestos:** S20, S35, S54. **Decisiones:** DD-05, DD-13, DD-14, DD-17, DD-26. Pedido del cliente en la demo del 2 dic (D7). Paga la parte de DT-55 sobre la reserva del admin.
- **Objetivo:** que el admin cree desde el panel una reserva ya `aprobada`, a nombre de un profesor (sin cuenta, con una nota con el profesor y la clase) o de un estudiante con cuenta activa. Rigen el horario y los choques de siempre, pero el admin puede incluir los espacios «Solo profesores y admin». El estudiante ve la suya en «Mis reservas» como cualquier otra.
- **Depende de:** las Specs 07 y 09 (`crear_reserva`, `ocupacion`, `conflictos_reserva`, `validarSolicitud`, `revisarItems` y el flujo Fechas → Catálogo → Revisar); las Specs 10, 13 y 20 (la bandeja y «Editar la reserva»); la Spec 11 (el correo de aprobación y `avisar`); la Spec 06 (Cuentas); la Spec 23 (`solo_profesores_admin`); la Spec 24 (horarios especiales en `validarSolicitud`); y la Spec 25 (`ocupacion` y `conflictos_reserva` con kits y estaciones, y `asignar_piezas_kit`). Se implementa después de la 25.
- **Pantallas:** wireframes aprobados en `docs/specs/29-reserva-admin/wireframes/`. Su README tiene los estados, las decisiones y los textos exactos, y es la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/017_reserva_admin.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** cambiar `reservas`:
  - `alter column estudiante_id drop not null`;
  - `creada_por uuid references auth.users(id)`, nulo en las que envía un estudiante;
  - `check (estudiante_id is not null or (creada_por is not null and char_length(btrim(coalesce(nota, ''))) > 0))`: sin estudiante, la crea un admin y lleva nota (CA-4.5.4);
  - un índice único `(creada_por, clave_envio) where creada_por is not null`, para el envío doble del admin (DD-05).
- **DEBE** crear `public.crear_reserva_admin(p_admin uuid, p_estudiante uuid, p_inicio timestamptz, p_fin timestamptz, p_nota text, p_items jsonb, p_clave uuid) returns jsonb`, `security definer` con `search_path = ''`. En una transacción:
  1. con una `p_clave` que `p_admin` ya usó, devuelve `{ ok: true, id, repetida: true }` sin crear nada;
  2. con `p_estudiante`, toma su perfil `for update`: si no existe, `{ ok: false, motivo: "cuenta" }`; si está dado de baja o bloqueado hoy (hora de Ecuador, S36), lo mismo con `estado: "baja" | "bloqueada"` (S20). Sin `p_estudiante` y con la nota vacía o en blanco, `{ ok: false, motivo: "nota" }`;
  3. toma `pg_advisory_xact_lock(hashtext('reservas_aprobar'))`, el candado de `cambiar_estado_reserva` (S35);
  4. inserta la reserva `aprobada` con `creada_por`, sus ítems y el evento `null → aprobada` hecho por `p_admin` (S27), y asigna las piezas de los kits como al aprobar (Spec 25);
  5. si `conflictos_reserva` de la reserva nueva trae choques o piezas que faltan, deshace lo insertado (un bloque `begin … exception` que lanza y atrapa su propio error) y devuelve `{ ok: false, motivo: "conflicto", conflictos }`, con la forma de `cambiar_estado_reserva`;
  6. devuelve `{ ok: true, id }`.
- **DEBE** cambiar `ocupacion` y `conflictos_reserva` (las versiones de la Spec 25) solo en el nombre, `coalesce(p.nombre, r.nota)`, para que un choque diga «choca con la reserva de Prof. López · Cine II».
- **DEBE** dar `execute` de `crear_reserva_admin` solo a `service_role`. Las políticas de lectura no cambian: una reserva sin estudiante solo la lee el admin.
- **DEBE** agregar `supabase/verificaciones/017_reserva_admin.sql` con los casos de CA-29.9, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/solicitud.js` y `src/dominio/catalogo.js`)**

- **DEBE** crear `validarReservaAdmin(body, contexto)`: valida fechas, ítems, nota y clave con `validarSolicitud` (mismo horario, feriados y fin de semestre, CA-4.5.2) y agrega `para` (`"estudiante"` o `"profesor"`; ausente u otro valor, o `"estudiante"` sin `estudianteId`: «Elige para quién es la reserva.»). Con `"profesor"`, la nota sin espacios a los lados no puede quedar vacía: «Escribe el profesor y la clase.» en `detalles.nota` (CA-4.5.4).
- **DEBE** agregar la opción `permitirSoloProfesores` (falsa por defecto) a `revisarItems`, para revisar un espacio o una estación «Solo profesores y admin» como cualquier otro en lugar de rechazarlo (CA-4.5.3), y a `armarCatalogo`, para incluir esos espacios con `soloProfesores: true`. Sin la opción, nada cambia.
- **DEBE** crear `revisarDestinatario(perfil, correo, hoy)` → `{ ok: true }` o `{ ok: false, motivo, mensaje }`, con los cuatro mensajes del README: correo que no es de estudiante (`rolPorCorreo`), sin cuenta, dada de baja y bloqueada hasta una fecha que no pasó («La cuenta de Bruno Andrade está bloqueada hasta el lun 14 dic. No se le puede hacer una reserva.»).

**API (`src/routes/adminReservas.js`, bajo `/api/admin/reservas`, solo admin; las rutas fijas van antes de `/:id`)**

- **DEBE** exponer `GET /nueva/destinatario?correo=…`: normaliza el correo (minúsculas, sin espacios), busca el perfil y responde 200 `{ id, nombre, correo, semestre }` o 422 con el mensaje y el `motivo` de `revisarDestinatario` (CA-4.5.6).
- **DEBE** exponer `GET /nueva/catalogo?inicio=…&fin=…`: valida el rango como `validarSolicitud` y responde como `GET /api/catalogo`, con `permitirSoloProfesores` y la ocupación anotada como en `GET /:id/catalogo`.
- **DEBE** exponer `POST /` con `{ para, estudianteId, inicio, fin, nota, clave, items }`:
  - valida con `validarReservaAdmin` (400) y, con un estudiante, revisa su perfil con `revisarDestinatario` (422);
  - revisa los ítems con `revisarItems` y `permitirSoloProfesores`: inválidos, 400; choques, 409; con el mensaje del primero, como `POST /api/reservas`;
  - llama a `crear_reserva_admin`: `conflicto` da 409 con «{etiqueta} ya no está libre {cuando}. Elige otra unidad o cambia las fechas.» y `detalles` por ítem; `cuenta` da 422 y `nota` da 400;
  - responde 201 con la reserva `aprobada`, o 200 si la clave se repitió.
- **DEBE** enviar, solo en la de un estudiante, «Tu reserva está aprobada» con `avisar`, en segundo plano, como al aprobar (Spec 11). Si falla, la reserva queda creada. La de un profesor no envía correo.
- **DEBE** traer en `GET /api/admin/reservas` y `GET /:id` `profesor: true`, `estudiante: null` y `nombre` = la nota en una reserva sin estudiante (`profesor: false` en las demás). En «Cambios», el evento `null → aprobada` dice «Creó la reserva ya aprobada.».
- **NO DEBE** cambiar `POST /api/reservas`: un admin sigue recibiendo 403, y un estudiante sigue sin poder incluir espacios «Solo profesores y admin» (CA-2.4.3).

**Cliente**

- **DEBE** crear el flujo en `/admin/reservas/nueva` (¿Para quién es?), `/nueva/fechas`, `/nueva/catalogo` y `/nueva/revisar`, reusando `Fechas.jsx`, `Catalogo.jsx`, `BarraCarrito.jsx` y `Revisar.jsx` con un modo admin, sin copiarlos. La reserva en curso va en `sessionStorage` con su propia clave (`cocoa.reservaAdmin`: destinatario, fechas, ítems, nota y clave), aparte del carrito del estudiante. En la barra, «Solicitudes» activo, o «Cuentas» si se empezó ahí.
- **DEBE** seguir los wireframes y los textos de su README:
  - «Nueva reserva» (secundario) a la derecha del título «Solicitudes», en el celular y en la computadora;
  - «¿Para quién es?»: dos opciones de radio de 72 px, el campo de la elegida y «Elegir las fechas», deshabilitado hasta elegir. Con un estudiante, el correo se comprueba con `/nueva/destinatario` y el error va debajo del campo; con un profesor, la nota vacía no deja seguir;
  - el recuadro «Reserva para» arriba de las fechas, del catálogo y de «Revisar y crear», con «Cambiar», que vuelve sin perder fechas ni ítems;
  - los textos del modo admin («Ver lo libre en estas fechas», «Libre en estas fechas», «Revisar y crear», «Crear reserva aprobada» y «Creando reserva…», DD-05), la etiqueta de los espacios «Solo profesores y admin» y la nota obligatoria en la de un profesor («Nota para la bodega (opcional)» en la de un estudiante);
  - el choque: arriba, el mensaje de la API y «La reserva no se creó.»; el ítem con borde de 3 px y su línea; los demás, en pantalla. Sin conexión: «No se pudo crear la reserva. Revisa tu conexión y vuelve a intentarlo.»;
  - al crear, Solicitudes con «Creaste la reserva de …» y la reserva en «Por retirar» con borde de 2 px hasta la siguiente acción. Al crear o con «Cancelar» (que vuelve a Solicitudes o a Cuentas), se borra `cocoa.reservaAdmin`;
  - en la bandeja, la de un profesor con la nota como título y «Reserva de profesor» en lugar del semestre, y la primera columna de la tabla, «Para». En «Editar la reserva», «Editar la reserva de Prof. López · Cine II».
- **DEBE** agregar «Generar reserva» (secundario) a la tarjeta y a la fila de cada cuenta **activa**, entre «Bloquear» y «Dar de baja» (DD-13). Abre `/admin/reservas/nueva/fechas` con ese estudiante elegido, con los datos de `GET /api/cuentas`. Las bloqueadas o dadas de baja no lo tienen.
- **DEBE** poner los textos en `es.js` y `en.js` (en inglés: «New booking», «Who is it for?», «A student», «A professor», «Booking for», «Professor booking», «Review and create», «Create approved booking», «Generate booking», «For»…), y actualizar en DESIGN.md «Reserva hecha por el admin», «Cuentas, en el celular» y «Tabla de solicitudes», citando DD-26, quitando de «Pendientes» la línea de «Nueva reserva».

### Criterios de aceptación

- **CA-29.1 (CA-4.5.1):** DADO el admin, CUANDO crea con `para: "profesor"`, la nota «Prof. López · Cine II», fechas válidas e ítems libres, ENTONCES responde 201 con `estado: "aprobada"`; la reserva queda sin estudiante, con `creada_por` y el evento `null → aprobada`; la bandeja la trae aprobada con `profesor: true` y `nombre: "Prof. López · Cine II"`; y no sale ningún correo.
- **CA-29.2 (CA-4.5.2):** DADO el admin, CUANDO crea una reserva un domingo, un feriado, fuera del horario o en el pasado, ENTONCES responde 400 con los mensajes de `validarSolicitud`. Con la Sony PXW-Z90V #2 aprobada para otra reserva en esas horas, responde 409 con «La Sony PXW-Z90V #2 ya no está libre de 10:00 a 13:00. Elige otra unidad o cambia las fechas.». No se crea nada.
- **CA-29.3 (choque al mismo tiempo, S35):** DADO un doble de Supabase cuya `crear_reserva_admin` responde `conflicto` aunque `revisarItems` no vio choques, CUANDO el admin crea la reserva, ENTONCES responde 409 con el mensaje del primer choque.
- **CA-29.4 (CA-4.5.3):** DADO el Estudio de TV «Solo profesores y admin», CUANDO el admin lo incluye en una reserva para un profesor o para un estudiante, ENTONCES se crea, y `/nueva/catalogo` lo trae con `soloProfesores: true`. `POST /api/reservas` de un estudiante con él sigue dando 400 «Ese espacio no se puede reservar desde tu cuenta.».
- **CA-29.5 (CA-4.5.4):** DADO el admin, CUANDO envía `para: "profesor"` con la nota vacía o en blanco, ENTONCES responde 400 con «Escribe el profesor y la clase.» en `detalles.nota` y no crea nada. Sin `para`: «Elige para quién es la reserva.».
- **CA-29.6 (CA-4.5.6):** DADO el admin, CUANDO pide `/nueva/destinatario` con un correo `@usfq.edu.ec`, uno sin cuenta, el de Bruno (bloqueado hasta el lun 14 dic) o el de una cuenta dada de baja, ENTONCES responde 422 con el mensaje exacto de cada caso. Con `ana.torres@estud.usfq.edu.ec` (también en mayúsculas o con espacios), 200 con su id, nombre, correo y semestre. `POST /` con el id de una cuenta bloqueada o dada de baja da 422 con el mismo mensaje.
- **CA-29.7 (CA-4.5.5 y CA-4.5.7):** DADO el admin, CUANDO crea una reserva para Ana, ENTONCES queda `aprobada` a su nombre, Ana la ve en `GET /api/reservas` y la puede cancelar hasta 1 h antes (RN-22), y le llega «Tu reserva está aprobada». Con la misma `clave` dos veces, la segunda responde 200 con la misma reserva y sin otro correo (DD-05).
- **CA-29.8 (dominio):** DADO `validarReservaAdmin`, `revisarDestinatario`, y `revisarItems` y `armarCatalogo` con `permitirSoloProfesores`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y mensajes exactos. Los tests de las Specs 07, 09, 23 y 25 siguen pasando.
- **CA-29.9 (BD):** DADO Supabase, dentro de una transacción con `rollback`:
  - `crear_reserva_admin` sin estudiante y con nota crea una `aprobada` con su evento; sin nota, `motivo: "nota"`; con un estudiante bloqueado, `motivo: "cuenta"`;
  - con una unidad ya aprobada en esas horas, `motivo: "conflicto"`, sin dejar filas nuevas en `reservas`, `reserva_items` ni `reserva_eventos`;
  - la misma clave dos veces deja una sola reserva, e insertar a mano una sin estudiante ni nota falla por el `check`;
  - `ocupacion` nombra la reserva del profesor con su nota;
  - con el rol `authenticated` y el `sub` de un estudiante en `request.jwt.claims`, no se lee la reserva del profesor ni se ejecuta `crear_reserva_admin`.
- **CA-29.10 (pantallas):** DADO los wireframes, CUANDO se capturan sus estados a 390 px (Solicitudes, Cuentas y la reserva creada también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Las opciones de «¿Para quién es?» se manejan con teclado, y en inglés ningún texto queda en español.
- **CA-29.11 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea con «Nueva reserva» una de profesor con el Estudio de TV y con «Generar reserva» una para una cuenta de prueba, ENTONCES las dos salen en «Por retirar», y la cuenta de prueba ve la suya en «Mis reservas» y recibe el correo. Al terminar, se cancelan las dos y se da de baja la cuenta de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-29.1 a CA-29.7 | Tests en `test/admin-reservas.test.js` y `test/mis-reservas.test.js`, con dobles de Supabase y de correo |
| CA-29.8 | Tests en `test/dominio/solicitud.test.js` y `test/dominio/catalogo.test.js` |
| CA-29.9 | Migración con la CLI de Supabase (`apply_migration` declina en VS Code) y `supabase/verificaciones/017_reserva_admin.sql` con `execute_sql`; la salida, en la spec |
| CA-29.10 | `npm run captura -- --simular`, en `docs/specs/29-reserva-admin/capturas/`, una por wireframe |
| CA-29.11 | Recorrido manual con la cuenta de admin del equipo y una de prueba, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Que el admin se salga del horario en sus reservas: rigen las mismas reglas (CA-4.5.2, S20).
- Contar la reserva de un profesor en el reporte semestral y dejarla fuera del score (S20): todavía no existen.
- Avisar de las solicitudes que ya tenían un espacio que pasa a «Solo profesores y admin» (resto de DT-55).
- Buscar al estudiante por nombre: se escribe su correo (DD-14).
- Guardar a los profesores como contactos: cada reserva lleva su nota.

### Archivos

`supabase/migrations/017_reserva_admin.sql` · `supabase/verificaciones/017_reserva_admin.sql` · `src/dominio/solicitud.js` · `src/dominio/catalogo.js` · `src/routes/adminReservas.js` · `test/` · `client/src/App.jsx` · `client/src/rutas.js` · `client/src/pantallas/` (`Fechas`, `Catalogo`, `BarraCarrito`, `Revisar`, `ParaQuien`, `Solicitudes`, `EditarReserva`, `Cuentas`) · `client/src/reserva/` · `client/src/textos/` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Resultados

**Tests:** `npm test` da 959 de 959 en verde. Los nuevos: 8 de la API en `test/admin-reservas.test.js` (CA-29.1 a CA-29.7 y solo admin), 2 en `test/mis-reservas.test.js` (Ana ve y cancela la suya, hasta 1 h antes), los de dominio en `test/dominio/solicitud.test.js`, `catalogo.test.js` y `bandeja.test.js` (CA-29.8 y los nombres de la reserva de un profesor), y los del cliente en `test/cliente/reservaAdmin.test.js` y `reservaAdminIngles.test.js`.

**Base de datos (CA-29.9):** la migración `017_reserva_admin` se aplicó con `apply_migration`. `supabase/verificaciones/017_reserva_admin.sql`, con `rollback`:

| Verificación | Esperado | Obtenido |
| --- | --- | --- |
| 29.9_1 | `ok`, `aprobada`, 1 evento, con `creada_por`, sin estudiante | ok · aprobada · eventos=1 · creada_por=sí · estudiante=nulo |
| 29.9_2 | sin nota, `motivo: "nota"` | nota |
| 29.9_3 | estudiante bloqueado, `motivo: "cuenta"` | cuenta |
| 29.9_4 | choque, `motivo: "conflicto"` y 0 filas nuevas | conflicto · filas_nuevas=0 |
| 29.9_5 | la misma clave dos veces, 1 reserva | reservas_con_la_clave=1 |
| 29.9_6 | insertar sin estudiante ni nota falla | falla por el `check` |
| 29.9_7 | `ocupacion` nombra la nota | Prof. López · Cine II |
| 29.9_8 | el estudiante lee 0 reservas de profesor | 0 |
| 29.9_9 | el estudiante no ejecuta `crear_reserva_admin` | falla (permiso) |

`get_advisors` (security): solo los avisos que ya había (DT-13, DT-14); ninguno nuevo.

**Pantallas (CA-29.10):** en `capturas/`, una por wireframe a 390 px, y Solicitudes, Cuentas y la reserva creada también a 1280 px, en español y en inglés (prefijo `en-`), con `--simular` (`simulaciones/`) y el reloj en el jue 3 dic · 10:00. La estructura, el orden y los textos coinciden, salvo:

- En `nota-vacia`, el error reemplaza a la ayuda debajo del campo, como en todo campo de la app (componente `Campo`).
- En `choque`, el ítem que choca usa el estilo de error que ya tiene «Revisar» (nombre en negrita y la línea de error), no un borde de 3 px.
- En inglés, el mensaje de la API de un choque o de un correo que no sirve queda en español (DT-12, DT-82).
- En `cuentas-escritorio`, para que «Generar reserva» quepa, el correo se corta con «…» y las acciones de la tabla dicen «Quitar bloq.» y «Baja» («Unblock», «Deactivate»). En la tarjeta del celular siguen enteros.
- En `fechas`, los días se marcan con el horario general (DT-83).

Las opciones de «¿Para quién es?» son radios nativos: se eligen con las flechas y el espacio.

**De punta a punta (CA-29.11):** con la API y el cliente locales contra Supabase, el 11 dic:

- `e2e-profesor-creada`: «Nueva reserva» → «Un profesor» → «Prueba Spec 29 · Prof. López · Cine II» → mar 15 dic · 09:00 – 10:00 → Estudio de TV → «Crear reserva aprobada». Reserva 121: `aprobada`, sin estudiante, con `creada_por`, evento `null → aprobada`.
- `e2e-estudiante-creada`: lo mismo para la cuenta de prueba de estudiante del equipo, el mié 16 dic. Reserva 122: `aprobada` a su nombre.
- `e2e-por-retirar`: las dos en «Por retirar»; la del profesor con su nota y «Reserva de profesor».
- `e2e-mis-reservas` y `e2e-cancelada`: la cuenta de prueba ve la suya como una aprobada más, con «Cancelar reserva», y la cancela (`aprobada → cancelada`).

Diferencias con el criterio, aprobadas en el plan:

- No se creó una cuenta nueva ni se dio de baja ninguna: se usó la cuenta de prueba que ya existía, porque las invitaciones no llegan (DT-29).
- El correo «Tu reserva está aprobada» no se comprobó: la API local corre sin `CORREOS_ADMIN` ni `CORREO_SEGURIDAD` (correos apagados), y con Resend sin dominio no llegaría a un estudiante (DT-29, DT-76). Lo cubre el test de CA-29.7.
- La reserva 121 del profesor quedó `aprobada`: el panel no tiene cómo cancelar una aprobada (DT-85), y `execute_sql` no se usa para escribir datos.

### Pendientes

- DT-55 (pagada en parte): falta avisar de las solicitudes que ya tenían un espacio que pasa a «Solo profesores y admin».
- DT-80: el reporte semestral y el score, cuando existan, deben tratar aparte la reserva de un profesor (S20).
- DT-81: buscar al estudiante por nombre y guardar profesores como contactos.
- DT-82: la línea del choque en «Revisar y crear» lee el mensaje en español de la API.
- DT-83: los tramos especiales de un espacio solo para profesores no abren días en «Fechas».
- DT-84: el aviso de «en uso» al dar de baja una unidad no nombra la reserva de un profesor.
- DT-85: el admin no cancela una reserva aprobada; la 121 del recorrido sigue aprobada.