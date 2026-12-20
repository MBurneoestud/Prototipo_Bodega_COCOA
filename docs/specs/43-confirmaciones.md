- **Historia:** HU-4.11 · Confirmar las acciones que no se deshacen (CA-4.11.1 a CA-4.11.11). **Alcance:** 5, 16, 17, 22, 25, 33. **Reglas:** RN-16, RN-21, RN-42, RN-50. **Decisiones:** DD-05, DD-17; DD-36 (nueva).
- **Objetivo:** que un toque equivocado en el celular no rechace una reserva, cambie su estado, quite un bloqueo o un feriado, descarte un correo ni borre lo escrito en un formulario. Antes de aplicar, la página pregunta en el mismo lugar, como ya lo hace «Cancelar reserva» (Spec 12). Pedido del cliente del 16 dic 2026 (PRD §6).
- **Pantallas:** wireframes aprobados en `docs/specs/43-confirmaciones/wireframes/`. Su README tiene los estados y las decisiones.
- **Sin cambios en la API ni en la base de datos:** las reglas de estado (RN-16) ya se validan en el servidor. La confirmación solo evita el toque equivocado.

### Reglas

**Documentos (`docs/prd/PRD.md`, `DESIGN.md`)**

- **DEBE** agregar DD-36 al PRD §10 con las decisiones del README de los wireframes: la pregunta va dentro de la tarjeta o fila, reemplaza sus acciones, hay una sola abierta a la vez, nombra lo que cambia y el primario dice «Sí, …». En un formulario, la pregunta reemplaza la fila de botones.
- **DEBE** cambiar DESIGN.md en el mismo commit: quitar «sin confirmación» de «Quitar» un feriado y de «Descartar» un correo, y agregar el componente «Confirmación» a la tabla de Componentes, con DD-36.

**Componente (`client/src/pantallas/Comunes.jsx`, `client/src/App.css`)**

- **DEBE** crear `Confirmacion({ pregunta, detalle, si, no, enviando, alConfirmar, alVolver })`: el recuadro gris con la pregunta en negrita, el detalle opcional en texto normal, el botón primario y el enlace. Al abrirse, el foco pasa a la pregunta (`tabIndex={-1}`) y el contenedor lleva `role="group"` y `aria-labelledby` apuntando a la pregunta. Con «No», el foco vuelve al botón que la abrió.
- **DEBE** mientras `enviando`, mostrar el texto de carga en el primario y deshabilitar el primario y el enlace (DD-05).
- **DEBE** generalizar la clase `.confirmar-cancelacion` de Mis reservas a `.confirmar` y usar `Confirmacion` también allí, sin cambiar cómo se ve ni sus textos (CA-4.11.8).
- **DEBE** tener botones de al menos 44 px y caber a 360 px sin desplazamiento horizontal (CA-4.11.7). Solo valores de `tokens.css` (DD-02).

**Solicitudes (`client/src/pantallas/Solicitudes.jsx`)**

- **DEBE** abrir la pregunta, en vez de llamar a la API, al tocar «Rechazar», «Marcar retirada», «Marcar devuelta» y «No retirada». La pregunta reemplaza todas las acciones de esa tarjeta, o la celda «Acciones» en la tabla (CA-4.11.1, CA-4.11.4).
- **DEBE** guardar en un solo estado de la pantalla qué pregunta está abierta (`{ id, accion }`), así abrir otra cierra la anterior sin aplicarla (CA-4.11.5).
- **DEBE** al confirmar, llamar a `actuar(reserva, accion)` como hoy, con sus mensajes de éxito y de error, incluido el de una reserva que el estudiante canceló mientras tanto (CA-4.11.2).
- **NO DEBE** pedir confirmación para «Aprobar» ni para «Editar unidades».

**Cuentas, Horario y Correos sin enviar (`client/src/pantallas/Cuentas.jsx`, `client/src/pantallas/admin/Horario.jsx`, `client/src/pantallas/admin/Correos.jsx`)**

- **DEBE** preguntar antes de «Quitar bloqueo», en la tarjeta y en la fila de la tabla (también el corto «Quitar bloq.»), y antes de «Quitar» un feriado y de «Descartar» un correo, con los textos de la tabla de abajo. La pregunta reemplaza las acciones de esa tarjeta o fila (CA-4.11.4).
- **NO DEBE** cambiar «Bloquear», «Dar de baja», «Reintentar» ni «Agregar feriado».

**Salir de un formulario con cambios (`client/src/navegacion.js` y los formularios)**

- **DEBE** agregar a `navegacion.js` un guardián de salida: `protegerSalida(alIntentarSalir)` lo registra y devuelve la función que lo quita. Con un guardián registrado, `navegar(ruta)` no navega: llama a `alIntentarSalir(ruta)`. `navegar(ruta, { forzar: true })` navega igual. Solo hay un guardián a la vez.
- **DEBE** con un guardián registrado, ante `popstate` (botón atrás), volver a poner la URL del formulario con `pushState` y llamar a `alIntentarSalir` con la ruta a la que se quería ir (CA-4.11.11).
- **DEBE** con un guardián registrado, escuchar `beforeunload` y llamar a `preventDefault()`, para que el navegador avise al cerrar o recargar (CA-4.11.11). Al quitar el guardián, deja de escucharlo.
- **DEBE** crear el hook `useSalidaProtegida(hayCambios)`: registra el guardián mientras `hayCambios` es verdadero y devuelve `{ preguntando, pedirSalida(ruta), salir, seguir }`. `pedirSalida` abre la pregunta si hay cambios, o navega si no (CA-4.11.10). `salir` navega con `forzar` a la ruta pedida. `seguir` cierra la pregunta y deja el formulario intacto.
- **DEBE** usarlo en todos los formularios del panel que se editan y se guardan: producto, kit, espacio, unidad, horario especial, bloquear, registrar incidencia, editar la reserva, el perfil del estudiante, nueva cuenta de estudiante (Cuentas), los tres bloques de Horario y la reserva del admin (`CancelarReservaAdmin`, que hoy «descarta todo sin preguntar»). «Hay cambios» es: algún campo distinto del valor con que se abrió el formulario, o del último guardado.
- **DEBE** mostrar la pregunta en el lugar de la fila «Guardar cambios / Cancelar» (o del botón principal del formulario). Si se abrió con «←», con la barra o con «atrás», la página baja hasta ella con `scrollIntoView` y el foco pasa a la pregunta (CA-4.11.9).
- **DEBE** quitar el guardián al guardar con éxito, antes de navegar a la pantalla siguiente.
- **NO DEBE** proteger Entrar, Recuperar, Tus fechas ni Revisar y enviar: lo del estudiante ya se guarda en `cocoa.reserva`.

**Textos (`client/src/textos/es.js`, `client/src/textos/en.js`)**

- **DEBE** agregar estos textos en los dos idiomas (CA-4.11.6). Los nombres de estudiantes son el nombre de pila, como en «Aprobar la de Ana». En el correo, `{tipo}` y `{nombre}` son los de `correos.enviado`:

| Acción | Pregunta | Detalle | Primario |
| --- | --- | --- | --- |
| Rechazar | «¿Rechazar la solicitud de {nombre}?» / «Decline {nombre}’s request?» | — | «Sí, rechazar» / «Yes, decline» |
| Marcar retirada | «¿Marcar como retirada la reserva de {nombre}?» / «Mark {nombre}’s booking as picked up?» | — | «Sí, marcar retirada» / «Yes, mark picked up» |
| Marcar devuelta | «¿Marcar como devuelta la reserva de {nombre}?» / «Mark {nombre}’s booking as returned?» | — | «Sí, marcar devuelta» / «Yes, mark returned» |
| No retirada | «¿Marcar como no retirada la reserva de {nombre}?» / «Mark {nombre}’s booking as not picked up?» | — | «Sí, marcar no retirada» / «Yes, mark not picked up» |
| Quitar bloqueo | «¿Quitar el bloqueo de {nombre}?» / «Remove {nombre}’s block?» | «Va a poder entrar de inmediato.» / «They’ll be able to sign in right away.» | «Sí, quitar el bloqueo» / «Yes, remove the block» |
| Quitar feriado | «¿Quitar el feriado del {fecha}?» / «Remove the holiday on {fecha}?» | — | «Sí, quitar» / «Yes, remove» |
| Descartar correo | «¿Descartar el correo de {tipo} de {nombre}?» / «Discard the {tipo} email for {nombre}?» | «Ya no se va a enviar.» / «It won’t be sent.» | «Sí, descartar» / «Yes, discard» |
| Salir sin guardar | «¿Salir sin guardar?» / «Leave without saving?» | «Se pierden los cambios.» / «Your changes will be lost.» | «Sí, salir sin guardar» / «Yes, leave without saving»; enlace «Seguir editando» / «Keep editing» |

- **DEBE** usar «No» (`misReservas.no` pasa a una clave común) como enlace de todas las preguntas salvo la de salir sin guardar, y los textos de carga que ya existen: «Rechazando…», «Marcando…», «Quitando bloqueo…».

### Criterios de aceptación

- **CA-43.1 (CA-4.11.1):** DADO una pendiente de Ana, CUANDO el admin pulsa «Rechazar», ENTONCES en la tarjeta (o en la celda «Acciones») aparece «¿Rechazar la solicitud de Ana?» con «Sí, rechazar» y «No», no se llama a la API y la reserva sigue `pendiente`, como en `rechazar-confirmar-movil.svg` y `rechazar-confirmar-escritorio.svg`.
- **CA-43.2 (CA-4.11.2):** DADO esa pregunta, CUANDO pulsa «Sí, rechazar», ENTONCES muestra «Rechazando…» con todo deshabilitado y después «Rechazaste la solicitud de Ana Torres.», y la reserva queda `rechazada`, como en `rechazando-movil.svg` y `rechazada-movil.svg`.
- **CA-43.3 (CA-4.11.3):** DADO esa pregunta, CUANDO pulsa «No», ENTONCES vuelven las acciones, el foco vuelve a «Rechazar» y no se llama a la API.
- **CA-43.4 (CA-4.11.4):** DADO «Marcar retirada», «Marcar devuelta», «No retirada», «Quitar bloqueo», «Quitar» un feriado y «Descartar» un correo, CUANDO el admin pulsa cada uno, ENTONCES pregunta con los textos de la tabla antes de llamar a la API, como en `retiro-confirmar-movil.svg`, `quitar-bloqueo-confirmar-movil.svg`, `quitar-feriado-confirmar-movil.svg` y `descartar-correo-confirmar-movil.svg`.
- **CA-43.5 (CA-4.11.5):** DADO la pregunta abierta en la reserva de Ana, CUANDO pulsa «Marcar retirada» en la de Bruno, ENTONCES la de Ana vuelve a sus acciones sin aplicarse y se abre la de Bruno.
- **CA-43.6 (CA-4.11.6):** DADO la página en inglés, CUANDO aparece cualquier pregunta, ENTONCES pregunta, detalle y botones salen en inglés, sin mezclar idiomas, como en `rechazar-confirmar-ingles-movil.svg`.
- **CA-43.7 (CA-4.11.7):** DADO una pantalla de 360 px, CUANDO aparece una pregunta, ENTONCES no hay desplazamiento horizontal (`scrollWidth` igual al ancho), los botones miden al menos 44 px y el foco está en la pregunta.
- **CA-43.8 (CA-4.11.8):** DADO «Cancelar reserva» del estudiante, «Dar de baja» una cuenta, una unidad o una estación, e «Importar el catálogo», CUANDO se usan, ENTONCES se ven y funcionan como antes, sin una segunda pregunta.
- **CA-43.9 (CA-4.11.9):** DADO «Editar Sony FS5» con el nombre cambiado, CUANDO el admin pulsa «Cancelar», «← Sony FS5» o «Solicitudes» en la barra, ENTONCES no sale: aparece «¿Salir sin guardar?» en el lugar de los botones, la página baja hasta ella, y «Seguir editando» deja el nombre cambiado; «Sí, salir sin guardar» va a donde se pidió, como en `salir-sin-guardar-movil.svg` y `salir-sin-guardar-escritorio.svg`.
- **CA-43.10 (CA-4.11.10):** DADO el mismo formulario sin cambios, con el campo cambiado y vuelto a su valor, o recién guardado, CUANDO el admin sale, ENTONCES sale sin preguntar.
- **CA-43.11 (CA-4.11.11):** DADO un formulario con cambios, CUANDO el admin usa «atrás» del navegador, ENTONCES sigue en el formulario con la URL del formulario y aparece la pregunta; CUANDO recarga la pestaña, ENTONCES el navegador muestra su aviso.
- **CA-43.12 (reserva del admin):** DADO una reserva del admin con ítems, CUANDO pulsa «Cancelar», ENTONCES pregunta «¿Salir sin guardar?» antes de descartarla.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-43.1 a CA-43.7, CA-43.9 | Capturas con `npm run captura` (`--simular`), en `docs/specs/43-confirmaciones/capturas/`: los 10 estados de los wireframes, a 390 px y, los de escritorio, también a 1280 px; la de inglés con `--local "cocoa.idioma=en"` |
| CA-43.3, CA-43.5, CA-43.7 | En el navegador, con teclado y a 360 px: el foco, una sola pregunta abierta y `scrollWidth` |
| CA-43.9 a CA-43.11 | `test/cliente/navegacion.test.js`: con guardián, `navegar` no cambia la ruta y llama al guardián; con `forzar` navega; `popstate` restaura la URL; al quitar el guardián deja de escuchar `beforeunload`. Un test de la función que decide si hay cambios: campo cambiado, cambiado y vuelto, y después de guardar |
| CA-43.6 | `test/cliente/confirmacionesIngles.test.js`, como `reporteIngles.test.js`: cada clave nueva de `es.js` existe en `en.js` y no es igual al español |
| CA-43.8, CA-43.12 | En el navegador: Mis reservas, Confirmar baja, Baja de unidad, Importar y la reserva del admin |
| Todos | `npm test` en verde |

### Fuera de alcance

- Pedir confirmación en la API: las transiciones ya se validan en el servidor (RN-16).
- Deshacer después de aplicar una acción.

### Archivos

`docs/prd/PRD.md` · `DESIGN.md` · `client/src/navegacion.js` · `client/src/pantallas/Comunes.jsx` · `client/src/App.css` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/pantallas/MisReservas.jsx` · `client/src/pantallas/Solicitudes.jsx` · `client/src/pantallas/Cuentas.jsx` · `client/src/pantallas/admin/Horario.jsx` · `client/src/pantallas/admin/Correos.jsx` · `client/src/pantallas/admin/FormularioProducto.jsx` · `client/src/pantallas/admin/FormularioKit.jsx` · `client/src/pantallas/admin/FormularioEspacio.jsx` · `client/src/pantallas/admin/Unidad.jsx` · `client/src/pantallas/admin/HorarioEspecial.jsx` · `client/src/pantallas/admin/RegistrarIncidencia.jsx` · `client/src/pantallas/Bloquear.jsx` · `client/src/pantallas/EditarReserva.jsx` · `client/src/pantallas/Perfil.jsx` · `client/src/pantallas/ParaQuien.jsx` · `test/cliente/navegacion.test.js` · `test/cliente/confirmacionesIngles.test.js` · tests de cada uno

### Resultado de la verificación

- `npm test`: 1279 pasan, 0 fallan. `npx vite build` en `client/` sin errores.
- Capturas en `docs/specs/43-confirmaciones/capturas/`, con `node docs/specs/43-confirmaciones/simulaciones/capturar.js` (simulaciones en la misma carpeta): `solicitudes`, `rechazar-confirmar` y `salir-sin-guardar` a 390 y 1280 px; `rechazando`, `rechazada`, `retiro-confirmar`, `quitar-bloqueo-confirmar`, `quitar-feriado-confirmar`, `descartar-correo-confirmar` y `en-rechazar-confirmar` a 390 px. Coinciden con los wireframes en estructura, orden y textos, salvo lo que se lista abajo.
- Al comparar, la pregunta en la celda «Acciones» de la tabla de escritorio quedaba de una letra de ancho (la celda tiene `width: 1%`). Se corrigió con `td .confirmar { min-width: 300px }`, como en `rechazar-confirmar-escritorio.svg`.
- En el navegador (`node docs/specs/43-confirmaciones/simulaciones/verificar.js`, Playwright con `--simular`), todo bien:
  - CA-43.1 y CA-43.3: «Rechazar» y «No» no llaman a la API, y el foco vuelve a «Rechazar».
  - CA-43.5: al abrir la pregunta de Bruno se cierra la de Ana.
  - CA-43.7, a 360 px: el foco está en la pregunta, `role="group"` con su nombre, sin desplazamiento horizontal y botones de 44 px o más.
  - CA-43.9 y CA-43.10: «Solicitudes» en la barra no sale y abre la pregunta, «Seguir editando» conserva «Sony FS5 II» y «Sí, salir sin guardar» va a la ficha. Si el campo se cambia y se vuelve a su valor, sale sin preguntar.
  - CA-43.11: «atrás» deja la URL del formulario y abre la pregunta, y al recargar el navegador muestra su aviso (`beforeunload`).
  - CA-43.12: la reserva del admin con ítems pregunta antes de descartarse; sin ítems, sale sin preguntar.
  - CA-43.8: Mis reservas pregunta igual que antes («¿Cancelar esta reserva?», «Sí, cancelar»). Confirmar baja, Baja de unidad e Importar no se tocaron.

### Diferencias con los wireframes

- `rechazada-movil.svg` dice «Rechazaste la solicitud de Ana Torres.», pero la app dice «Rechazaste la solicitud de Ana.». Ese mensaje existe desde la Spec 10 con el nombre de pila (`solicitudes.rechazada`), y esta spec no lo cambia.

### Pendientes

- DT-121. En Cuentas, con el formulario de cuenta nueva a medias, «Generar reserva» guarda el destinatario de la reserva del admin antes de que salga la pregunta. Es inofensivo: si el admin dice «Seguir editando», la siguiente reserva que empiece lo sobrescribe.
