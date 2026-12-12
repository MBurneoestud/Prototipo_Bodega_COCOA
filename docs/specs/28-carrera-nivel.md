- **Historia:** HU-1.6 · Registrar la carrera y el nivel del estudiante (CA-1.6.1 a CA-1.6.5). **Reglas:** RN-02, RN-42, RN-47. **Supuestos:** S54, S56. **Decisiones:** DD-05, DD-11, DD-13, DD-25. Pedido del cliente en la demo del 2 dic (D2).
- **Objetivo:** que el admin registre, al crear la cuenta de un estudiante, su carrera y, solo si es de Cine, su nivel de conocimiento (1 a 3), y que los vea en Cuentas. El estudiante nunca los ve.
- **Depende de:**
  - la Spec 04: `POST /api/cuentas`, `validarAlta` y el formulario «Nueva cuenta de estudiante»;
  - la Spec 06: la lista de Cuentas y sus acciones;
  - la Spec 15: los permisos de la API sobre `perfiles`.
- **Pantallas:** wireframes aprobados en `docs/specs/28-carrera-nivel/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

**Base de datos (`supabase/migrations/016_carrera_nivel.sql`; si el número ya está tomado, se usa el siguiente al mayor de la carpeta)**

- **DEBE** crear `perfiles_academicos`, aparte de `perfiles`, porque la política «lectura propia o admin» de `perfiles` deja que cada estudiante lea su propia fila desde la base, y la carrera no se le muestra (CA-1.6.4). Tiene:
  - `perfil_id uuid primary key references public.perfiles(id) on delete cascade`;
  - `carrera text not null check (carrera in ('cine', 'periodismo', 'comunicacion', 'otra'))`: códigos, no nombres, para mostrarlos en español y en inglés;
  - `nivel smallint check (nivel between 1 and 3)`;
  - `check ((carrera = 'cine') = (nivel is not null))`: Cine exige un nivel y las demás carreras no lo aceptan (CA-1.6.3);
  - `actualizado_en timestamptz not null default now()`.
- **DEBE** activar RLS en la misma migración, con lectura solo del admin (`public.es_admin()`, S54), sin escritura para `authenticated` y nada para `anon`. Además, `grant select, insert, update, delete` a `service_role`, como la migración 007 hizo con `perfiles`.
- **DEBE** dejar las cuentas que ya existen sin fila: son las «Sin carrera» (CA-1.6.5). La migración no inventa carreras.
- **DEBE** agregar `supabase/verificaciones/016_carrera_nivel.sql` con los casos de CA-28.7, dentro de una transacción con `rollback`.

**Dominio (`src/dominio/cuentas.js`)**

- **DEBE** agregar `CARRERAS = ["cine", "periodismo", "comunicacion", "otra"]` y ampliar `validarAlta` con `carrera` y `nivel`, sumando sus mensajes a los de hoy, todos a la vez:
  - `carrera` ausente o vacía: «Elige la carrera.»; un valor que no está en `CARRERAS`: «Elige una carrera de la lista.»;
  - con `cine`, un `nivel` ausente: «Elige el nivel: 1, 2 o 3.»; un nivel que no es el entero 1, 2 o 3 (también `"2"`, `2.5` o `0`): el mismo mensaje;
  - con otra carrera, un `nivel` presente y no nulo: «Solo Cine tiene nivel.».

  `datos` trae `carrera` y `nivel` (nulo si no es Cine).
- **DEBE** crear `textoCarrera({ carrera, nivel })` para la lista: «Cine · nivel 2», «Periodismo», «Comunicación», «Otra» o, sin carrera, `null`. Los nombres en inglés los arma el cliente.

**API (`src/routes/cuentas.js`)**

- **DEBE** cambiar `POST /api/cuentas`:
  - valida con `validarAlta` antes de invitar a nadie;
  - después de guardar el perfil, inserta la fila de `perfiles_academicos`;
  - si esa inserción falla, borra el perfil y el usuario invitado, como hoy cuando falla el perfil, para no dejar una cuenta a medias, y responde 500;
  - responde 201 con `carrera` y `nivel`.
- **DEBE** cambiar `GET /api/cuentas` para traer `carrera` y `nivel` de cada cuenta (`null` si no tiene), con un segundo `select` a `perfiles_academicos` por los ids, o un `select` con relación. La respuesta de hoy no cambia en nada más.
- **NO DEBE** devolver la carrera ni el nivel en ninguna ruta que use un estudiante (`/api/sesion`, `/api/reservas`, `/api/mis-reservas`…), ni en los correos (CA-1.6.4).
- **NO DEBE** permitir cambiar la carrera de una cuenta existente: queda fuera de alcance.

**Cliente**

- **DEBE** agregar al formulario «Nueva cuenta de estudiante» (`client/src/pantallas/Cuentas.jsx`), después de «Semestre»:
  - «Carrera», un `<select>` con la opción inicial «Elige la carrera» y Cine, Periodismo, Comunicación y Otra;
  - solo con Cine, «Nivel de conocimiento», un grupo de tres opciones (`role="radiogroup"`, cada una de 44 px o más) como tallas, sin ninguna elegida, con la ayuda «En Cine se empieza en el nivel 1 y se termina en el 3.». Al cambiar a otra carrera, el grupo desaparece y el nivel se descarta.
- **DEBE** mostrar los errores como hoy, en cada campo (DESIGN.md, «Campo»). Con el nivel faltante, también arriba: «Falta el nivel de conocimiento. La cuenta no se creó.».
- **DEBE** mostrar el éxito de la Spec 04 con la carrera entre paréntesis: «Creamos la cuenta de Ana Torres (Cine · nivel 2). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.». La cuenta nueva va arriba, con borde de 2 px hasta la siguiente acción.
- **DEBE** mostrar la carrera en la lista: en el celular, en una línea propia debajo del correo («Sin carrera» en gris de texto secundario); desde 1024 px, la columna «Carrera» después de «Sem.».
- **DEBE** poner los textos en `es.js` y `en.js` (en inglés: «Major», «Choose the major», «Film», «Journalism», «Communication», «Other», «Knowledge level», «Film · level 2», «No major», y los errores) y actualizar en DESIGN.md «Nueva cuenta de estudiante» y «Cuentas», citando DD-25.

### Criterios de aceptación

- **CA-28.1 (CA-1.6.1):** DADO el admin, CUANDO envía `{ correo: "ana.torres@estud.usfq.edu.ec", nombre: "Ana Torres", semestre: 3, carrera: "periodismo" }`, ENTONCES responde 201 con `carrera: "periodismo", nivel: null`, `perfiles_academicos` tiene la fila, y `GET /api/cuentas` la trae con su carrera.
- **CA-28.2 (CA-1.6.2):** DADO el admin, CUANDO envía `carrera: "cine"` con `nivel: 2`, ENTONCES responde 201 con el nivel. Sin `nivel`, responde 400 con «Elige el nivel: 1, 2 o 3.» en `detalles.nivel`, y no se invita a nadie ni se crea nada.
- **CA-28.3 (CA-1.6.3, API):** DADO el admin, CUANDO envía `carrera: "arquitectura"`, `carrera: "cine"` con `nivel: 4` o `"2"`, o `carrera: "periodismo"` con `nivel: 1`, ENTONCES responde 400 con «Elige una carrera de la lista.», «Elige el nivel: 1, 2 o 3.» o «Solo Cine tiene nivel.» en su campo. Sin carrera: «Elige la carrera.».
- **CA-28.4 (cuenta a medias):** DADO un doble de Supabase cuya inserción en `perfiles_academicos` falla, CUANDO el admin crea una cuenta válida, ENTONCES responde 500, y se borran el perfil y el usuario invitado.
- **CA-28.5 (CA-1.6.4):** DADO un estudiante con sesión, CUANDO pide `/api/sesion`, sus reservas o cualquier otra ruta suya, ENTONCES ninguna respuesta trae `carrera` ni `nivel`, y `/api/cuentas` sigue respondiéndole 403.
- **CA-28.6 (CA-1.6.5):** DADO una cuenta sin fila en `perfiles_academicos`, CUANDO el admin pide `GET /api/cuentas`, ENTONCES la trae con `carrera: null, nivel: null`, y bloquearla o darla de baja funciona igual.
- **CA-28.7 (BD, CA-1.6.3 y CA-1.6.4):** DADO Supabase, dentro de una transacción con `rollback`:
  - insertar `('cine', null)`, `('periodismo', 2)`, `('cine', 4)` o `('arquitectura', null)` falla por las restricciones;
  - `('cine', 2)` y `('otra', null)` se insertan;
  - con el rol `authenticated` y el `sub` y el correo de ese estudiante en `request.jwt.claims`, leer `perfiles_academicos` no devuelve filas (ni la suya) e insertar falla, y con el correo de un admin sí la lee.
- **CA-28.8 (dominio):** DADO `validarAlta` y `textoCarrera`, CUANDO se prueban con los casos de las reglas, ENTONCES dan los datos y mensajes exactos. Los tests de la Spec 04 siguen pasando.
- **CA-28.9 (pantallas):** DADO los wireframes de `docs/specs/28-carrera-nivel/wireframes/`, CUANDO se capturan sus estados a 390 px (y la carrera sin nivel y Cine también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. Además, el grupo de nivel se maneja con teclado, y en inglés ningún texto queda en español.
- **CA-28.10 (de punta a punta):** DADO la app con Supabase, CUANDO el admin crea una cuenta de prueba de Cine con nivel 2, ENTONCES Cuentas la muestra con «Cine · nivel 2», y al entrar con esa cuenta no aparece la carrera en ninguna pantalla. Después del recorrido, se da de baja la cuenta de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-28.1 a CA-28.6 | Tests en `test/cuentas.test.js`, con un doble de Supabase (`perfiles`, `perfiles_academicos` y `auth.admin`) |
| CA-28.8 | Tests en `test/dominio/cuentas.test.js` |
| CA-28.7 | La migración se aplica con la CLI de Supabase (`apply_migration` declina en VS Code); después, `supabase/verificaciones/016_carrera_nivel.sql` con `execute_sql`, y la salida copiada en la spec |
| CA-28.9 | Capturas con `npm run captura` y `--simular`, en `docs/specs/28-carrera-nivel/capturas/`, una por wireframe |
| CA-28.10 | Recorrido manual con la cuenta de admin del equipo y una cuenta de prueba, con capturas |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Registrar o cambiar la carrera de una cuenta que ya existe (S56). Hoy queda «Sin carrera».
- La lista definitiva de carreras del COCOA (S56): se cambia en el `check` y en `CARRERAS` con una migración.
- Mostrar la carrera y el nivel en el perfil del estudiante que ve el admin (alcance 19, HU-4.6) y usar el nivel para algo (S55).

### Archivos

`supabase/migrations/016_carrera_nivel.sql` · `supabase/verificaciones/016_carrera_nivel.sql` · `src/dominio/cuentas.js` · `src/routes/cuentas.js` · `test/cuentas.test.js` · `test/dominio/cuentas.test.js` · `test/bloqueo.test.js` · `test/cliente/carrera.test.js` · `test/cliente/carreraIngles.test.js` · `test/cliente/formato.test.js` · `client/src/cuentas/carrera.js` · `client/src/pantallas/Cuentas.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Resultados

**Base de datos.** `016_carrera_nivel` se aplicó con `apply_migration` en `rgpfrliyodnpnurmxztu`. Las verificaciones de `supabase/verificaciones/016_carrera_nivel.sql` corrieron con `execute_sql`, todas dentro de un `rollback` y con dos estudiantes que ya existían:

| Verificación | Esperado | Obtenido |
| --- | --- | --- |
| 28.7_1 `('cine', null)` | falla | falla |
| 28.7_2 `('periodismo', 2)` | falla | falla |
| 28.7_3 `('cine', 4)` | falla | falla |
| 28.7_4 `('arquitectura', null)` | falla | falla |
| 28.7_5 `('cine', 2)` y `('otra', null)` | se insertan | ok, 2 filas |
| 28.7_6 el estudiante lee `perfiles_academicos` | 0 filas | 0 |
| 28.7_7 el estudiante inserta | falla | falla |
| 28.7_8 el admin lee | 2 filas | 2 |
| 28.7_9 permisos | solo `service_role` escribe; `anon` no lee | `service_role` = true, `authenticated` insert = false, `anon` select = false |

`get_advisors` (security) solo trae los avisos que ya había (vistas `security_definer`, `cuenta_activa()` y la protección de claves filtradas). La 016 no agrega ninguno.

**Tests.** `npm test`: todo en verde (CA-28.1 a CA-28.6 en `test/cuentas.test.js`, CA-28.8 en `test/dominio/cuentas.test.js`, y la carrera, el éxito, los errores y el teclado del nivel en español y en inglés (CA-28.9) en `test/cliente/carrera.test.js` y `test/cliente/carreraIngles.test.js`).

**Capturas** (`capturas/`, con `--simular`, el 3 dic a las 10:00). Las hay en español y en inglés (prefijo `en-`) para cada wireframe: `alta-carrera-movil`, `alta-carrera-escritorio`, `alta-cine-movil`, `alta-cine-escritorio`, `error-nivel-movil` y `creada-movil`. Coinciden con los wireframes en estructura, orden y textos. Diferencia: a 1280 px, los correos largos de la tabla bajan a una segunda línea. Para que la columna «Carrera» cupiera, el botón «Bloquear» de la tabla dejó de pedir 170 px y la carrera va en tamaño mínimo.

**CA-28.10 (de punta a punta, con Supabase real): hecho en parte.** El 11 dic, la API corrió en local con el `.env` y el admin intentó crear `prueba.spec28@estud.usfq.edu.ec` (Cine, nivel 2) desde la pantalla:
- Supabase Auth respondió «Error sending invite email». Es DT-29: Resend no tiene dominio y solo entrega al dueño de la cuenta.
- La API respondió 500 y la pantalla mostró «Algo salió mal…» con los datos y el nivel 2 conservados (`e2e-alta-falla-movil.png`).
- Una consulta de lectura confirmó que no quedó nada: 0 filas en `perfiles`, 0 en `auth.users` y 0 en `perfiles_academicos`. Por eso no hubo cuenta de prueba que dar de baja.
- La lista real de Cuentas trae las tres cuentas de antes con «Sin carrera» en gris (`e2e-cuentas-escritorio.png`), en el celular y en la columna «Carrera».
- Que el estudiante no ve la carrera queda probado por CA-28.5 (test) y CA-28.7_6 (base de datos), no con una cuenta real.

### Pendientes

- **CA-28.10 completo:** crear una cuenta real de Cine, verla en Cuentas como «Cine · nivel 2», entrar con ella y darla de baja. Se hace cuando Resend tenga dominio (DT-29).
- Cambiar la carrera de una cuenta que ya existe (DT-77).
- La lista definitiva de carreras (DT-78).
- Usar el nivel y mostrarlo fuera de Cuentas (DT-79). DT-10 se actualizó: la carrera ya se registra.
- `scripts/captura.js`: `--clic` ahora también encuentra las opciones de un `radiogroup`.