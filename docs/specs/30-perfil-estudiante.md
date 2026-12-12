- **Historia:** HU-4.6 · Ver el perfil del estudiante (CA-4.6.1 a CA-4.6.3, criterios parciales). **Reglas:** RN-40, RN-42. **Supuestos:** S6, S23, S54. **Decisiones:** DD-05, DD-11, DD-18, DD-25, DD-27. Avance 3: Should.
- **Objetivo:** que el admin abra desde Cuentas el perfil de un estudiante, vea sus datos, su semestre con la fecha de su última actualización y todas sus reservas, y corrija el semestre ahí mismo. El estudiante no tiene acceso a nada de esto.
- **Depende de:**
  - la Spec 04: `perfiles.semestre`, `semestre_actualizado_en` y `leerSemestre`;
  - la Spec 06: la lista de Cuentas, `buscarEstudiante` y `estadoCuenta`;
  - la Spec 28: la carrera y el nivel (`perfiles_academicos`, `textoCarrera`). Si todavía no está en `main`, esta spec espera;
  - la Spec 10: `etiquetasDeItems` y `mapasDeNombres` para nombrar los ítems.
- **Pantallas:** wireframes aprobados en `docs/specs/30-perfil-estudiante/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración:** las columnas ya existen (migración 003) y la API escribe en `perfiles` con `service_role` (Spec 15).

### Reglas

**API (`src/routes/cuentas.js`, bajo `/api/admin/cuentas`, con `requerirSesion` y `requerirAdmin`)**

- **DEBE** exponer `GET /api/admin/cuentas/:id`, que responde 200 con `{ id, correo, nombre, semestre, semestreActualizadoEn, carrera, nivel, estado, bloqueadoHasta, reservas }`:
  - `semestreActualizadoEn` es `semestre_actualizado_en` o, si es nulo, `creado_en`;
  - `carrera` y `nivel` salen de `perfiles_academicos` (`null` si no tiene fila);
  - `estado` y `bloqueadoHasta` como en `GET /api/admin/cuentas` (`aCuenta`);
  - `reservas` son todas las del estudiante, en cualquier estado, ordenadas por `inicio` descendente: `[{ id, estado, inicio, fin, items }]`, con `items` como arreglo de etiquetas (`etiquetasDeItems`);
  - abre también las cuentas bloqueadas y las dadas de baja (sus reservas se conservan, CA-1.4.4);
  - un id que no es UUID, que no existe o que no es de un estudiante → 404 «No encontramos esa cuenta.».
- **DEBE** exponer `PATCH /api/admin/cuentas/:id/semestre` con `{ semestre }`:
  - valida con `leerSemestre` de la Spec 04: vacío → 400 «Escribe el semestre.»; algo que no es un entero de 1 en adelante → 400 «Escribe el semestre como un número entero, por ejemplo 5.», en `detalles.semestre`. No cambia nada;
  - si es válido, guarda `semestre` y `semestre_actualizado_en = reloj()` con `actualizarEstudiante`, aunque el número sea el mismo (S23: así el admin confirma que sigue al día), y responde 200 con `{ semestre, semestreActualizadoEn }`;
  - una cuenta dada de baja → 409 «Esta cuenta está dada de baja.», como las demás acciones de la Spec 06.
- **NO DEBE** dar acceso a ninguna de las dos rutas a un estudiante: 403, también para su propio id (CA-4.6.3, RN-40).
- **NO DEBE** permitir cambiar desde el perfil el nombre, el correo, la carrera ni el nivel.

**Cliente**

- **DEBE** agregar la ruta `/admin/cuentas/:id` en `client/src/rutas.js` (pantalla `perfil`) sin romper `/admin/cuentas/:id/bloquear` ni `/admin/cuentas/:id/baja`.
- **DEBE** convertir el nombre de cada cuenta de Cuentas en un enlace al perfil, en la tarjeta y en la fila de la tabla.
- **DEBE** crear `client/src/pantallas/Perfil.jsx` como en los wireframes:
  - «← Cuentas», el nombre como título, el correo, la carrera (`textoCarrera`, o «Sin carrera» en gris) y la etiqueta de la cuenta, la misma de Cuentas;
  - el recuadro «Semestre» con «3.º semestre», «Actualizado el lun 10 ago» y el secundario «Editar semestre», que abre en el mismo recuadro el campo «Semestre» (`type="text"`, `inputmode="numeric"`, con el valor actual), la ayuda «Solo el número, por ejemplo 5.», la línea «Ahora: 3.º semestre · actualizado el lun 10 ago», el primario «Guardar semestre» («Guardando…», DD-05) y el enlace «Cancelar»;
  - con error, el mensaje del servidor en el campo (DESIGN.md, «Campo»); sin conexión, «No se pudo guardar el semestre. Revisa tu conexión y vuelve a intentarlo.»;
  - al guardar, cierra el campo y muestra arriba del recuadro «Guardaste el semestre de Ana Torres: 4.º semestre.», con la fecha nueva;
  - una cuenta dada de baja no ofrece «Editar semestre»;
  - «Reservas (n)»: en el celular, una tarjeta por reserva con la etiqueta de estado (textos de RN-16), el rango (`jue 3 dic · 10:00 – 13:00`) y los ítems resumidos («Sony FS5 #2 y 1 ítem más»); desde 1024 px, la tabla Estado, Fechas, Ítems a la derecha y los datos en una columna de 400 px, centrado en 1200 px (DD-11, DD-18). Sin reservas: «Ana Torres todavía no tiene reservas.»;
  - mientras carga, «Cargando el perfil…» (DD-05); con un 404, «No encontramos esa cuenta.» y «Volver a Cuentas».
- **DEBE** poner los textos en `es.js` y `en.js` («← Accounts», «Semester», «Updated Mon Aug 10», «Edit semester», «Save semester», «Saving…», «Now: Semester 3 · updated Mon Aug 10», «You saved Ana Torres's semester: Semester 4.», «Bookings (4)», «Ana Torres has no bookings yet.»), agregar la pantalla «Perfil del estudiante» a DESIGN.md («Pantallas del producto · Admin» y la lista de 1024 px) citando DD-27, y la captura en `scripts/captura.js`.

### Criterios de aceptación

- **CA-30.1 (CA-4.6.1):** DADO Ana con cuatro reservas (pendiente, aprobada, devuelta y rechazada) y carrera Cine nivel 2, CUANDO el admin pide `GET /api/admin/cuentas/:id`, ENTONCES responde 200 con sus datos, `semestreActualizadoEn`, `carrera: "cine", nivel: 2` y las cuatro reservas de la más tardía a la más temprana, cada una con sus etiquetas de ítems.
- **CA-30.2 (CA-4.6.1, casos borde):** DADO una cuenta sin fila académica, sin reservas, bloqueada o dada de baja, CUANDO el admin pide su perfil, ENTONCES responde 200 con `carrera: null`, `reservas: []` o su `estado`. Con `semestre_actualizado_en` nulo, devuelve `creado_en`. Un id inválido, inexistente o de un admin → 404.
- **CA-30.3 (CA-4.6.2):** DADO Ana en 3.º semestre actualizado el lun 10 ago, CUANDO el admin envía `{ semestre: 4 }` (o `"4"`) el jue 10 dic, ENTONCES responde 200 con `semestre: 4` y la fecha del reloj, y `perfiles` queda así. Con `{ semestre: 3 }`, solo cambia la fecha.
- **CA-30.4 (CA-4.6.2, error):** DADO el perfil, CUANDO el admin envía `""`, `0`, `5.5` o `"cuarto"`, ENTONCES responde 400 con el mensaje exacto en `detalles.semestre` y no se escribe nada. Una cuenta dada de baja → 409.
- **CA-30.5 (CA-4.6.3):** DADO un estudiante con sesión, CUANDO pide `GET` o `PATCH` sobre su propio id o el de otro, ENTONCES responde 403 y no se lee ni se escribe nada. Sin sesión, 401.
- **CA-30.6 (pantallas):** DADO los wireframes de `docs/specs/30-perfil-estudiante/wireframes/`, CUANDO se capturan sus estados a 390 px (y el perfil y la edición también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. El campo se maneja con teclado, el foco vuelve a «Editar semestre» al guardar o cancelar, y en inglés ningún texto queda en español.
- **CA-30.7 (de punta a punta):** DADO la app con Supabase, CUANDO el admin abre desde Cuentas el perfil de una cuenta de prueba y cambia su semestre, ENTONCES el perfil y Cuentas muestran el número nuevo, y el perfil, la fecha de hoy. Después se deja el semestre como estaba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-30.1 a CA-30.5 | Tests en `test/cuentas.test.js`, con un doble de Supabase (`perfiles`, `perfiles_academicos`, `reservas`, `reserva_items` y el catálogo) y un reloj fijo |
| CA-30.6 | Capturas con `npm run captura` y `--simular`, en `docs/specs/30-perfil-estudiante/capturas/`, una por wireframe |
| CA-30.7 | Recorrido manual con la cuenta de admin del equipo, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- «Materiales retirados» y «nivel de uso» del alcance 19: la historia tiene criterios parciales.
- Las incidencias (HU-4.7) y el score (HU-4.8), que irán en este perfil.
- Entrar al perfil desde el nombre del estudiante en Solicitudes, y abrir una reserva desde el perfil.
- Editar la carrera y el nivel de una cuenta que ya existe (S56).
- Paginar las reservas: un estudiante tiene pocas en un semestre.

### Archivos

`src/routes/cuentas.js` · `test/cuentas.test.js` · `client/src/rutas.js` · `client/src/App.jsx` · `client/src/pantallas/Cuentas.jsx` · `client/src/pantallas/Perfil.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

---

## Resultado de la verificación

**CA-30.1 a CA-30.5:** 22 tests nuevos en `test/cuentas.test.js` (bloques «GET /api/admin/cuentas/:id», «PATCH /api/admin/cuentas/:id/semestre» y «Perfil: acceso»), con un doble de Supabase (`perfiles`, `perfiles_academicos`, `reservas`, `reserva_items`, `products`, `v_unidades_estudiante`, `kits`, `spaces`) y el reloj en el jue 10 dic · 09:30. Para un estudiante con sesión, el doble comprueba que la única lectura es la de su propia sesión (`requerirSesion`) y que no se escribe nada. Además:

- `test/cliente/navegacion.test.js`: `/admin/cuentas/:id` abre `perfil` sin romper `/bloquear`; un `%` mal formado vuelve a Solicitudes; el estudiante ve «sin acceso».
- `test/cliente/perfil.test.js` y `perfilIngles.test.js`: el resumen de ítems, «Actualizado el …», «Ahora: …», el mensaje de éxito, los errores de semestre de la API en inglés y que ningún texto del perfil quede en español.

`npm test`: todos en verde (ver el commit).

**CA-30.6 (pantallas):** en `30-perfil-estudiante/capturas/`, una por wireframe a 390 px y el perfil y la edición también a 1280 px, en español y en inglés (prefijo `en-`). Se tomaron con `--simular` (`simulaciones/perfil.json`, `simulaciones/error-semestre.json` y la base de la Spec 29) y el reloj en el jue 10 dic. La estructura, el orden y los textos coinciden con los wireframes. Diferencias que quedan:

- el nombre del título va en mayúsculas, como todos los títulos de pantalla (DESIGN.md, «Tipografía»);
- en el escritorio, la tabla de reservas usa el estilo de la tabla de unidades, y un nombre largo de ítem se parte en dos líneas.

Teclado: «Editar semestre» lleva el foco al campo, y al guardar o cancelar el foco vuelve a «Editar semestre» (`Perfil.jsx`, componente `Semestre`). Está implementado pero no se probó con un recorrido de teclado: las capturas solo muestran el foco en el campo.

**CA-30.7 (de punta a punta):** con la API y Supabase reales y la cuenta de admin del equipo, sáb 12 dic:

1. `e2e-cuentas-antes.png`: «Estudiante Prueba 2» en 5.º semestre.
2. Desde su nombre, el perfil. «Editar semestre», 6 y «Guardar semestre» (`e2e-perfil-guardado.png`, con «Guardando…»).
3. `e2e-cuentas-despues.png`: Cuentas muestra 6.º semestre.
4. Se volvió a 5 desde el perfil. `e2e-perfil-restaurado.png`: «5.º semestre» y «Actualizado el sáb 12 dic»; `e2e-cuentas-restaurado.png`: 5.º semestre.

El semestre quedó como estaba. La fecha de actualización de esa cuenta de prueba quedó en el 12 dic, porque guardar siempre la renueva (S23).

## Pendientes

- «Materiales retirados» y «nivel de uso» del alcance 19 (DT-86).
- Las incidencias (HU-4.7) y el score (HU-4.8) (DT-10).
- Entrar al perfil desde Solicitudes y abrir una reserva desde el perfil (DT-87).
- Editar la carrera y el nivel de una cuenta que ya existe (S56, DT-77).
- Paginar las reservas (DT-88).
- En el recorrido, una reserva vieja nombró una unidad como «Unidad»: `leerNombres` solo ve las unidades del estudiante. Pasa también en la bandeja (DT-89).
- Con esta spec se paga DT-43: el historial de reservas de cada estudiante se ve en su perfil.
