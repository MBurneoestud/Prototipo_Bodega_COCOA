- **Historia:** HU-3.3 · Armar el carrito (CA-3.3.6 y CA-3.3.7; el resto lo cubre la Spec 09). **Reglas:** RN-12, RN-13, RN-42. **Supuestos:** S1, S5, S17. **Decisiones:** DD-05, DD-09, DD-23. Paga DT-06.
- **Objetivo:**
  - que el carrito se vacíe tras 1 h sin actividad y el estudiante sepa por qué (S5);
  - que, al cambiar las fechas, el estudiante vea qué ítems de su reserva ya no están libres antes de enviar, sin que nada se borre solo.
- **Depende de:**
  - las Specs 08 y 09: `client/src/reserva/almacen.js` (`cocoa.reserva`, con `actualizadoEn`), «Tus fechas», el catálogo, la barra inferior y «Revisar y enviar»;
  - la Spec 25, solo para el motivo «Falta una pieza en tus fechas». Si todavía no está, un kit solo puede salir «en uso».
- **Pantallas:** wireframes aprobados en `docs/specs/26-carrito-vence/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.

### Reglas

No hay migración ni cambios en la API: todo pasa en el cliente. La API ya revalida al enviar (CA-3.4.3).

**Cliente, lógica (funciones puras con `ahora` y `almacen` inyectables, en `client/src/reserva/`)**

- **DEBE** usar `actualizadoEn` de `cocoa.reserva` como la hora de la última actividad, y agregar a `almacen.js`:
  - `tocarReserva(almacen)`, que solo actualiza `actualizadoEn`;
  - `vencerSiHaceFalta(ahora, almacen)`, que, si hay ítems y pasó **más de 1 h** (`ahora - actualizadoEn > 3 600 000 ms`), vacía el carrito, deja las fechas y devuelve `true`. Sin ítems, sin `actualizadoEn` o con una fecha que no se puede leer, devuelve `false` y no toca nada. A la hora exacta, todavía no vence.
- **DEBE** llamar a `tocarReserva` al agregar, quitar o cambiar un ítem, al guardar las fechas y al abrir «Tus fechas», el catálogo o «Revisar y enviar». Ver una tarjeta sin tocarla no cuenta.
- **DEBE** llamar a `vencerSiHaceFalta` al abrir la app, al volver a ella (`visibilitychange` a visible) y al abrir esas tres pantallas, **antes** de `tocarReserva`.
- **DEBE** crear `itemsNoLibres(items, pestanas)` en `client/src/reserva/carrito.js`, que compara cada ítem del carrito con el catálogo del rango y devuelve `[{ clave, motivo }]`, donde `motivo` es:
  - `"enUso"`: una unidad, un kit o un espacio «en uso», o una estación ocupada (Spec 25);
  - `"mant"`: en mantenimiento;
  - `"faltanPiezas"`: un kit con «faltan piezas» (Spec 25);
  - `"noEsta"`: el ítem ya no aparece en el catálogo de ese rango (por ejemplo, por horario, Spec 24);
  - `{ "soloQuedan": n }`: un ítem por cantidad que pide más de lo libre (`n` puede ser 0).

  Un ítem libre no aparece en la lista.

**Cliente, pantallas**

- **DEBE** mostrar en el catálogo, si `vencerSiHaceFalta` vació el carrito, el aviso gris «Tu reserva se vació porque pasó 1 h sin actividad. Vuelve a agregar lo que necesitas.» arriba de las pestañas, hasta la siguiente acción (agregar un ítem, cambiar de pestaña o de fechas). Si vence en «Revisar y enviar» o en «Tus fechas», se va al catálogo con el mismo aviso (CA-3.3.6).
- **DEBE** mostrar en «Tus fechas», si el carrito tiene ítems, la línea gris «Tienes 3 ítems en tu reserva. Si cambias las fechas, te diremos cuáles ya no están libres.» («1 ítem» en singular) debajo del subtítulo.
- **DEBE** calcular `itemsNoLibres` con cada catálogo que llega al catálogo y a «Revisar y enviar» (este último lo pide con el rango guardado, o lo toma de la memoria de la Spec 09 si es del mismo rango), y con eso:
  - en el catálogo, si hay alguno, arriba de las pestañas el mensaje de error «2 ítems de tu reserva ya no están libres en las nuevas fechas. Revísalos antes de enviar.» («1 ítem de tu reserva ya no está libre…»), con el enlace «Revisar mi reserva» a `/revisar`;
  - en la barra inferior, «3 ítems · 2 no libres»;
  - en «Revisar y enviar», arriba, «2 ítems ya no están libres en tus fechas. Quítalos o cambia las fechas.». Cada ítem que falla lleva el icono, el nombre en negrita y su motivo: «Ya no está libre en tus fechas», «Está en mantenimiento», «Falta una pieza en tus fechas», «Ya no se puede reservar en tus fechas» (`noEsta`) o «Solo quedan 2 libres en tus fechas» («Ya no quedan libres en tus fechas» con 0);
  - «Enviar solicitud» queda deshabilitado, con «Quita los 2 ítems que no están libres o cambia las fechas.» debajo, hasta que no quede ninguno.
- **DEBE** quitar las marcas y los mensajes en cuanto el catálogo del rango ya no marca ningún ítem (por ejemplo, al volver a las fechas de antes o al quitar los ítems).
- **NO DEBE** quitar ningún ítem del carrito por su cuenta al cambiar las fechas (CA-3.3.7).
- **NO DEBE** cambiar lo que ya hace la Spec 09 con un 409 al enviar: si algo deja de estar libre entre el catálogo y el envío, la API lo nombra igual.
- **DEBE** poner los textos nuevos en `es.js` y `en.js` (en inglés, por ejemplo: «Your reservation was emptied because there was no activity for 1 hour. Add what you need again.», «2 items in your reservation are no longer free on the new dates. Check them before sending.», «3 items · 2 not free», «No longer free on your dates», «Only 2 left on your dates») y agregar a DESIGN.md el vencimiento, los avisos y los motivos, citando DD-23.
- **DEBE** pasar DT-06 a «Pagada» en `docs/deuda-tecnica.md`.

### Criterios de aceptación

- **CA-26.1 (CA-3.3.6, lógica):** DADO un carrito con 3 ítems y `actualizadoEn` hace 61 min, CUANDO se llama a `vencerSiHaceFalta`, ENTONCES devuelve `true`, el carrito queda vacío y el rango sigue guardado. Hace exactamente 60 min, devuelve `false` y no toca nada. Sin ítems, o con `actualizadoEn` ausente o ilegible, devuelve `false`.
- **CA-26.2 (CA-3.3.6, pantalla):** DADO un carrito vencido, CUANDO el estudiante vuelve a la app o abre el catálogo, «Tus fechas» o «Revisar y enviar», ENTONCES está en el catálogo de sus fechas con el aviso de vencimiento y sin barra inferior. Al agregar un ítem, el aviso desaparece.
- **CA-26.3 (actividad):** DADO un carrito con ítems, CUANDO el estudiante agrega o quita un ítem, cambia las fechas o abre una de las tres pantallas, ENTONCES `actualizadoEn` pasa a ser ahora y el plazo de 1 h vuelve a empezar (CA-3.3.5 sigue cumpliéndose).
- **CA-26.4 (CA-3.3.7, lógica):** DADO el carrito con la Sony PXW-Z90V #2, el KIT GODOX foto estudio #1, el Estudio Podcast y 3 × Avenger Steel Baby Stand, y un catálogo donde la #2 está «en uso», el kit tiene «faltan piezas», el Podcast está libre y quedan 2 Avenger, CUANDO se llama a `itemsNoLibres`, ENTONCES devuelve la #2 con `"enUso"`, el kit con `"faltanPiezas"` y el Avenger con `{ soloQuedan: 2 }`, y no devuelve el Podcast. Un ítem que ya no está en el catálogo da `"noEsta"`.
- **CA-26.5 (CA-3.3.7, pantallas):** DADO ese carrito, CUANDO el estudiante cambia las fechas de `jue 3 dic · 09:00 – 13:00` a `vie 4 dic · 09:00 – 13:00`, ENTONCES:
  - «Tus fechas» mostraba el aviso de los ítems;
  - el catálogo muestra el mensaje con «Revisar mi reserva» y la barra «6 ítems · 3 no libres»: el total cuenta piezas (DD-09) y «no libres» cuenta líneas, así que las 3 Avenger son una sola línea marcada;
  - en «Revisar y enviar», cada ítem marcado lleva su motivo y «Enviar solicitud» está deshabilitado;
  - ningún ítem se quitó.

  Al quitar los marcados, el botón se habilita.
- **CA-26.6 (volver atrás):** DADO los ítems marcados, CUANDO el estudiante vuelve a `jue 3 dic · 09:00 – 13:00`, donde todo está libre, ENTONCES las marcas, los mensajes y el «· N no libres» desaparecen y puede enviar.
- **CA-26.7 (textos):** DADO la app en inglés, CUANDO se ven los estados de los wireframes, ENTONCES ningún texto queda en español, y el singular y el plural se usan bien en los dos idiomas.
- **CA-26.8 (pantallas):** DADO los wireframes de `docs/specs/26-carrito-vence/wireframes/`, CUANDO se capturan sus estados a 390 px, ENTONCES la estructura, el orden y los textos coinciden.
- **CA-26.9 (de punta a punta):** DADO la app con Supabase y un estudiante del equipo con un carrito, CUANDO se cambia `actualizadoEn` en `localStorage` a hace 2 h y se recarga, ENTONCES sale el aviso de vencimiento. Con un ítem ocupado en otras fechas (una reserva aprobada de prueba), cambiar a esas fechas lo marca. Después del recorrido, se rechaza o cancela la reserva de prueba.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-26.1, CA-26.3, CA-26.4 | Tests en `test/cliente/carrito.test.js` y en uno nuevo, `test/cliente/vencimiento.test.js`, con `ahora` y un `almacen` de prueba |
| CA-26.2, CA-26.5, CA-26.6, CA-26.7 | Tests de las funciones que arman los textos y estados de cada pantalla, si existen, y capturas |
| CA-26.8 | Capturas con `npm run captura` y `--simular`, en `docs/specs/26-carrito-vence/capturas/`, una por wireframe, en español y en inglés |
| CA-26.9 | Recorrido manual con una cuenta de estudiante del equipo, con capturas |
| Todos | `npm test` en verde |

**Resultados (11 dic 2026):**

- **`npm test`:** 858 tests, 858 pasan.
- **CA-26.1 y CA-26.3:** `test/cliente/vencimiento.test.js` (9 tests): vence a los 61 min y deja el rango; a los 60 min exactos no toca nada; sin ítems, sin `actualizadoEn`, con `"ayer"`, con un número o con JSON roto devuelve `false` sin escribir; `tocarReserva` solo cambia `actualizadoEn`; guardar el carrito, guardar el rango y tocar reinician el plazo; `abrirPantallaReserva` vence antes de tocar; la marca de vencido se lee sin borrarse y se olvida al cerrar la sesión.
- **CA-26.4:** `test/cliente/carrito.test.js` (5 tests de `itemsNoLibres`): el carrito del criterio da la #2 con `"enUso"`, el kit con `"faltanPiezas"` y el Avenger con `{ soloQuedan: 2 }`, sin el Podcast. También `"noEsta"` (ausente o `fueraDeHorario`), `"mant"`, una estación y un espacio completo en uso, `{ soloQuedan: 0 }` y pedir justo lo libre.
- **CA-26.5 a CA-26.7:** tests de `textoResumen` («6 ítems · 3 no libres», «1 ítem · 1 no libre»), `textoMotivo`, `textoNoLibres` y `textoConItems` en singular y plural, en español (`carrito.test.js`) y en inglés (`ingles.test.js`), sin palabras en español.
- **CA-26.8:** capturas a 390 px en `docs/specs/26-carrito-vence/capturas/`, hechas con `--simular` (`simulaciones/base-estudiante.json`, de la Spec 09, y `catalogo-jueves.json` o `catalogo-viernes.json`), `--local` (el carrito y su `actualizadoEn`) y `--reloj 2026-12-02T10:00:00-05:00`: `vencido-movil`, `fechas-con-reserva-movil`, `catalogo-no-libres-movil` y `revisar-no-libres-movil`, y las mismas con el prefijo `en-` (`--local "cocoa.idioma=en"`). La estructura, el orden y los textos coinciden con los wireframes. Diferencias:
  - en «Revisar», el icono va delante del motivo, debajo del nombre, como el 409 de la Spec 09; en el wireframe va delante del nombre;
  - el mensaje del catálogo va dentro de la cabecera fija, así que en el celular ocupa más alto al bajar, hasta que se resuelvan los ítems;
  - en inglés, «Estudio Podcast» sigue en español en «Revisar» (DT-71).
- **CA-26.9 (Supabase real):** la app y la API locales contra el Supabase del avance, con la cuenta de estudiante de prueba del `.env` y la de admin. Un script de Playwright:
  - pidió el catálogo del lun 14 y el mar 15 dic (`09:00 – 13:00`, 200 y 200) y eligió el «Atomos Disco duro Mastercaddy 4k #1»;
  - creó la reserva de prueba 116 con esa unidad el mar 15 dic (201) y el admin la aprobó (200, `aprobada`);
  - con el carrito del lun 14 dic y `actualizadoEn` hace 2 h, al recargar `/catalogo` salió el aviso de vencimiento, sin barra inferior (`capturas/e2e-vencido-movil.png`);
  - con la unidad en el carrito y el lun 14 dic, ningún mensaje y la barra «1 ítem · mismas fechas»; con el mar 15 dic, «1 ítem de tu reserva ya no está libre en las nuevas fechas. Revísalo antes de enviar.» y «1 ítem · 1 no libre» (`capturas/e2e-catalogo-no-libres-movil.png`);
  - «Revisar mi reserva» llevó a «Revisar y enviar» con «Ya no está libre en tus fechas», «Enviar solicitud» deshabilitado y el ítem todavía en el carrito (`capturas/e2e-revisar-no-libres-movil.png`);
  - al terminar, el estudiante canceló la reserva 116 (200, `cancelada`).

  El cambio de fechas se hizo guardando el rango en `localStorage` y abriendo el catálogo, no con los selectores de «Tus fechas». «Volver a la app» se probó recargando, no con `visibilitychange`.

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Vencer el carrito en el servidor o reservar los ítems mientras están en el carrito: el carrito sigue en el teléfono, y no aparta nada (RN-17).
- Ajustar la cantidad desde «Revisar y enviar»: un ítem por cantidad que pide de más se quita y se vuelve a agregar.
- Avisar del vencimiento antes de que ocurra.

### Archivos

`client/src/reserva/almacen.js` · `client/src/reserva/memoria.js` (la marca de carrito vencido) · `client/src/reserva/carrito.js` · `client/src/pantallas/Fechas.jsx` · `client/src/pantallas/Catalogo.jsx` · `client/src/pantallas/BarraCarrito.jsx` · `client/src/pantallas/Revisar.jsx` · `client/src/App.jsx` (volver a la app) · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `test/cliente/carrito.test.js` · `test/cliente/vencimiento.test.js` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

### Pendientes

- Vencer el carrito en el servidor o apartar los ítems mientras están en el carrito: DT-68.
- Ajustar la cantidad desde «Revisar y enviar»: DT-69.
- Avisar del vencimiento antes de que ocurra: DT-70.
- Fuera de alcance, visto en las capturas: el carrito guarda solo el nombre en español de un espacio completo, y en inglés «Revisar y enviar» muestra «Estudio Podcast» (DT-71).
- Los textos en inglés usan «booking», como el resto de la interfaz del estudiante («My bookings», «Your booking»), en lugar del «reservation» de los ejemplos de esta spec.
- Si el carrito vence en una pantalla que no es de la reserva (por ejemplo, «Mis reservas»), no se cambia de pantalla: el aviso sale al abrir el catálogo.
