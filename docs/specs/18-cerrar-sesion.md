# Spec 18 · Cerrar sesión

- **Historia:** HU-1.5 · Cerrar sesión (backlog de E1, CA-1.5.1 a CA-1.5.4). **Reglas:** RN-01; S61 (decisión del equipo: enlace «Salir»); DD-15 (lugar y forma del enlace); DD-10 (barra del panel); RN-42 (español e inglés). **Origen:** al preparar la demo del 2 dic, una sesión iniciada no dejaba volver a «Entra a la bodega» sin borrar los datos del navegador.
- **Objetivo:** que el estudiante y el admin puedan cerrar su sesión desde la barra superior, y que al salir no quede en ese navegador nada de la sesión anterior (ni la sesión ni las fechas ni el carrito), para que otra persona pueda entrar con su cuenta.
- **Depende de:** la Spec 03 (sesión, enrutador y «Entra a la bodega»), las Specs 08 y 09 (`client/src/reserva/almacen.js`, clave `cocoa.reserva`) y la Spec 04 (barra del panel).
- **Pantallas:** wireframes aprobados en `docs/specs/18-cerrar-sesion/wireframes/` (su README tiene los estados y las decisiones). Son la referencia de estructura, orden y textos.

### Reglas

**Cliente: salir sin React ni DOM**

- **DEBE** crear `client/src/sesion/salir.js` con `salir({ auth, almacen })`, una función sin React ni DOM que: (1) borra todo lo guardado en `cocoa.reserva` (fechas y carrito); (2) cierra la sesión en ese navegador con `auth.signOut({ scope: "local" })`; (3) devuelve `{ destino: "/entrar" }`. Si `signOut` falla, igual borra lo guardado y devuelve el mismo destino: quien la llama da la sesión por cerrada.
- **DEBE** agregar a `client/src/reserva/almacen.js` la función `borrarReserva(almacen)`, que quita la clave `cocoa.reserva` completa. Sin `localStorage`, no hace nada y no falla, como las demás funciones del archivo.

**Cliente: las barras**

- **DEBE** mostrar «Salir» en `BarraSuperior` y en `BarraPanel` (`client/src/pantallas/Comunes.jsx`) como el último elemento de la barra (DD-15): después de «Mis reservas» en la barra del estudiante; en el panel, después de «Cuentas» en el celular y después de la fecha desde 1024 px, donde se ve la fecha (DD-10).
- **DEBE** ser un `<button type="button">` con el aspecto de los enlaces de la barra (texto subrayado, sin caja), porque es una acción y no lleva a otra página (DESIGN.md, «Accesibilidad»), con zona táctil de 44 px y el foco visible de `--foco`.
- **DEBE** aparecer en todas las pantallas con sesión iniciada: Tus fechas, catálogo, Revisar y enviar, Solicitud enviada y Mis reservas; el aviso de privacidad, donde va solo «Salir» (sin «Mis reservas»); y Solicitudes, Cuentas, Bloquear y Confirmar baja. **NO DEBE** aparecer en Entrar, Recuperar, Crear clave ni Crear una clave nueva. Para eso, `BarraSuperior` recibe la prop `salir` (como hoy recibe `misReservas`), y `BarraPanel` lo muestra siempre.
- **DEBE**, al tocar «Salir», llamar a `salir`, dejar la sesión de la app en `null` y llevar a `/entrar` reemplazando la entrada del historial, para que «atrás» no vuelva a una pantalla con sesión. La acción llega a las barras desde `App.jsx` (por ejemplo, con un contexto de React), sin que cada pantalla la pase a mano.
- **NO DEBE** pedir confirmación ni mostrar un mensaje de éxito: «Entra a la bodega», con los campos vacíos, muestra que salió (DD-15).
- **DEBE** poner el texto en `client/src/textos/es.js` («Salir») y `en.js` («Sign out»), con la clave `barra.salir`.
- **DEBE** caber en la barra sin desplazamiento horizontal desde 320 px de ancho, en la barra del estudiante y en la del panel. Si hace falta, el espacio entre los enlaces se achica con las variables de `tokens.css`; no se quita ningún enlace.

**Fuera del cliente**

- **NO DEBE** cambiar la API ni la base de datos: cerrar la sesión en el navegador no necesita al servidor.

### Criterios de aceptación

- **CA-18.1 (`salir`):** DADO un doble de `auth` y un almacén con `cocoa.reserva` (rango y 2 ítems), CUANDO se llama `salir`, ENTONCES `cocoa.reserva` ya no existe, `auth.signOut` recibió `{ scope: "local" }` y devuelve `{ destino: "/entrar" }`; y si `signOut` lanza un error, `cocoa.reserva` igual se borra y devuelve el mismo destino.
- **CA-18.2 (`borrarReserva`):** DADO un almacén con `cocoa.reserva` y otra clave, CUANDO se llama `borrarReserva`, ENTONCES solo desaparece `cocoa.reserva`; y sin almacén, no falla.
- **CA-18.3 (CA-1.5.1, salir como estudiante):** DADO el estudiante con sesión en el catálogo, CUANDO toca «Salir», ENTONCES ve «Entra a la bodega» en `/entrar`; y si después abre `/fechas` o vuelve atrás, sigue en `/entrar`.
- **CA-18.4 (CA-1.5.2, salir como admin):** DADO el admin con sesión en Solicitudes, a 390 px y a 1280 px, CUANDO toca «Salir», ENTONCES ve «Entra a la bodega» en `/entrar`.
- **CA-18.5 (CA-1.5.3, lo guardado):** DADO el estudiante con fechas elegidas y 2 ítems en el carrito, CUANDO sale y vuelve a entrar en ese navegador, ENTONCES ve «Tus fechas» con los campos vacíos y sin la barra del carrito.
- **CA-18.6 (CA-1.5.4, otra cuenta):** DADO que un estudiante salió, CUANDO el admin entra en el mismo navegador, ENTONCES ve Solicitudes, y en el navegador ya no queda `cocoa.reserva` ni la sesión del estudiante.
- **CA-18.7 (dónde aparece):** DADO cada pantalla de la regla, CUANDO se abre, ENTONCES «Salir» aparece (como último elemento de la barra) en las que tienen sesión, solo «Salir» en el aviso de privacidad, y no aparece en Entrar, Recuperar, Crear clave ni Crear una clave nueva.
- **CA-18.8 (accesibilidad y ancho):** DADO la barra del estudiante y la del panel a 320 px, CUANDO se miden, ENTONCES no hay desplazamiento horizontal (`scrollWidth` igual al ancho de la ventana), «Salir» es un botón de al menos 44 px de alto que se alcanza con Tab y muestra el foco, y en inglés dice «Sign out».
- **CA-18.9 (pantallas):** DADO los wireframes de `docs/specs/18-cerrar-sesion/wireframes/`, CUANDO se capturan sus estados a 390 px (y el panel también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-18.1, CA-18.2 | `test/cliente/salir.test.js`, que importa `client/src/sesion/salir.js` y `client/src/reserva/almacen.js` con `import()` y les pasa un doble de `auth` y un almacén en memoria |
| CA-18.3 a CA-18.6 | Recorrido con Playwright y las simulaciones de las Specs 09 y 10 (`--simular`), comprobando la URL, el texto de la pantalla y `localStorage` después de salir, con la salida copiada en la spec |
| CA-18.7, CA-18.8 | Medición con Playwright: presencia y posición de «Salir» en cada pantalla, `scrollWidth` a 320 px, alto del botón y foco con Tab |
| CA-18.9 | Capturas con `npm run captura` en `docs/specs/18-cerrar-sesion/capturas/`, una por wireframe |
| Todos | `npm test` en verde |

**Resultados (2 dic 2026):**

- `npm test`: 500 tests, 500 pasan, 0 fallan.
- `test/cliente/salir.test.js` (7 tests):
  - **CA-18.1:** con `cocoa.reserva` (rango y 2 ítems), `salir` deja la clave en `null`, `signOut` recibe `[{ scope: "local" }]` y devuelve `{ destino: "/entrar" }`. Si `signOut` lanza, lo mismo. Lo guardado ya está borrado cuando se llama a `signOut`.
  - **CA-18.2:** `borrarReserva` quita `cocoa.reserva` y deja `otra.clave`. Sin almacén, o si `removeItem` lanza, no falla.
  - **CA-18.8 (idioma):** `barra.salir` es «Salir» en `es.js` y «Sign out» en `en.js`. La app todavía no tiene selector de idioma (llega con su spec), así que el inglés se comprueba en los textos y no en pantalla.
- **CA-18.3 a CA-18.8, recorrido con Playwright.** El script está fuera del repositorio. Simula Supabase Auth y la API con `page.route`, con los archivos de simulación de las Specs 06, 09, 10 y 12, y fija la hora en el mar 1 dic 2026 a las 10:00. `/api/sesion` responde según el correo con que se entró, para que el estudiante y el admin puedan entrar uno detrás del otro en el mismo navegador. Salida:

  ```
  # CA-18.3 / CA-18.5 · estudiante en el catálogo, con fechas y 2 ítems
  OK   antes de salir: 2 ítems y rango en cocoa.reserva
  OK   antes de salir: hay sesión de Supabase · sb-…-auth-token
  OK   después de salir: URL /entrar
  OK   ve «Entra a la bodega»
  OK   campos vacíos
  OK   sin mensaje de éxito ni de error
  OK   historial reemplazado (no crece)
  OK   cocoa.reserva borrado
  OK   sin sesión de Supabase
  OK   atrás → sigue en /entrar
  OK   abre /fechas → sigue en /entrar
  OK   vuelve a entrar: URL /fechas
  OK   ve «Tus fechas»
  OK   sin barra del carrito

  # CA-18.6 · el estudiante sale y entra el admin en el mismo navegador
  OK   admin: URL /admin/solicitudes
  OK   ve «Solicitudes»
  OK   sin cocoa.reserva
  OK   la única sesión guardada es la del admin · santiago@usfq.edu.ec

  # CA-18.4 · admin en Solicitudes a 390 px
  OK   «Salir» último en la barra · COCOA · USFQ | Solicitudes | Cuentas | Salir
  OK   URL /entrar y «Entra a la bodega»
  OK   sin sesión ni cocoa.reserva

  # CA-18.4 · admin en Solicitudes a 1280 px
  OK   «Salir» último en la barra · COCOA · USFQ | Panel de la bodega | Solicitudes | Cuentas | mar 1 dic | Salir
  OK   URL /entrar y «Entra a la bodega»
  OK   sin sesión ni cocoa.reserva

  # CA-18.7 · dónde aparece «Salir» (button type=button, 44 px, en todas)
  OK   Tus fechas · COCOA · USFQ | Mis reservas | Salir
  OK   Catálogo · COCOA · USFQ | Mis reservas | Salir
  OK   Revisar y enviar · COCOA · USFQ | Mis reservas | Salir
  OK   Solicitud enviada · COCOA · USFQ | Mis reservas | Salir
  OK   Mis reservas · COCOA · USFQ | Mis reservas | Salir
  OK   Sin acceso (estudiante en el panel) · COCOA · USFQ | Mis reservas | Salir
  OK   Aviso de privacidad (solo «Salir») · COCOA · USFQ | Salir
  OK   Solicitudes · COCOA · USFQ | Solicitudes | Cuentas | Salir
  OK   Cuentas · COCOA · USFQ | Solicitudes | Cuentas | Salir
  OK   Bloquear · COCOA · USFQ | Solicitudes | Cuentas | Salir
  OK   Confirmar baja · COCOA · USFQ | Solicitudes | Cuentas | Salir
  OK   /entrar: sin «Salir»
  OK   /recuperar: sin «Salir»
  OK   /crear-clave: sin «Salir»
  OK   /nueva-clave: sin «Salir»

  # CA-18.8 · 320 px, alto, Tab y foco
  OK   barra del estudiante: sin desplazamiento horizontal a 320 px · scrollWidth 320, ventana 320
  OK   barra del estudiante: botón de al menos 44 px · button type=button, 44 px
  OK   barra del estudiante: se alcanza con Tab y muestra el foco · solid 3px rgb(255, 255, 255)
  OK   barra del panel: sin desplazamiento horizontal a 320 px · scrollWidth 320, ventana 320
  OK   barra del panel: botón de al menos 44 px · button type=button, 44 px
  OK   barra del panel: se alcanza con Tab y muestra el foco · solid 3px rgb(255, 255, 255)

  Todo coincide.
  ```

  - En el recorrido, la bandeja muestra el error de conexión, porque la simulación de la Spec 10 solo responde las pendientes. No afecta a lo que se mide: la barra, la URL y el navegador.
  - El foco usa el contorno de 3 px de `--foco`, pero en blanco, como los demás enlaces de la barra negra: en negro no se vería.
  - «Tus fechas» con los campos vacíos al volver a entrar (CA-18.5) se comprueba en la captura `vuelve-a-entrar-movil`: los dos campos dicen «Elige día y hora».
- **CA-18.9:** 5 capturas en `docs/specs/18-cerrar-sesion/capturas/`, una por wireframe, con `npm run captura` y la hora fijada en el mié 2 dic a las 09:00:
  - `estudiante-con-sesion-movil` (390 px): catálogo con «Mis reservas | Salir», la #2 «Ya está en tu reserva» y la barra «2 ítems · mismas fechas». Simulaciones de la Spec 09.
  - `salio-movil` (390 px): después de tocar «Salir» con un ítem en el carrito, «Entra a la bodega» con los campos vacíos y sin mensaje.
  - `vuelve-a-entrar-movil` (390 px): sale y vuelve a entrar en el mismo navegador. Muestra «Tus fechas» con «Elige día y hora» en los dos campos y sin la barra del carrito.
  - `admin-con-sesion-movil` (390 px) y `admin-con-sesion-escritorio` (1280 px): Solicitudes con «Solicitudes | Cuentas | Salir» en el celular y «Panel de la bodega … mié 2 dic | Salir» en la computadora. Simulaciones de la Spec 13 (bandeja con las tres secciones).
  - La estructura, el orden y los textos de la barra y de cada pantalla coinciden con los wireframes. Solo cambian los datos de ejemplo de la bandeja y del catálogo: los equipos, las fechas y las reservas vienen de las simulaciones de las Specs 09 y 13, no de los wireframes.

### Fuera de alcance

- Cerrar la sesión en todos los dispositivos (`scope: "global"`) o desde el servidor.
- Cerrar la sesión sola después de un tiempo sin uso.
- Cambiar otros enlaces o el diseño de las barras, más allá de hacer lugar a «Salir».

### Archivos

`client/src/sesion/salir.js` · `client/src/reserva/almacen.js` · `client/src/pantallas/Comunes.jsx` · las pantallas que usan `BarraSuperior` (prop `salir`) · `client/src/App.jsx` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `test/cliente/salir.test.js`

## Pendientes

- **Archivos extra** que no están en la lista «Archivos», pero hacen falta:
  - `client/src/reserva/memoria.js`: `olvidarMemoria()`. Esta memoria guarda la última respuesta del catálogo y la solicitud recién enviada. Sin borrarla, otro estudiante que entra en la misma pestaña vería en `/enviada` la solicitud del anterior (CA-1.5.4, «sin rastros de la sesión anterior»). `App.jsx` la borra al salir, junto con el mensaje de «Entrar» y el aviso de «Cuentas».
  - `client/src/pantallas/Provisionales.jsx`: «Sin acceso» (un estudiante en una ruta del panel) también tiene sesión iniciada, así que muestra «Salir», como pide la regla «todas las pantallas con sesión iniciada». La spec no la nombraba.
- **Decisión que no estaba en la spec:** el foco de «Salir» usa el contorno de 3 px de `--foco` en blanco, como los demás enlaces de la barra negra (`.barra-superior__enlace:focus-visible`), porque en negro no se vería.
- Sin deuda técnica nueva.
