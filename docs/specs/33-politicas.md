- **Historia:** HU-3.7 · Leer las políticas de la bodega (CA-3.7.1 y CA-3.7.2). **Reglas:** RN-07, RN-08, RN-10, RN-11, RN-22, RN-23, RN-42. **Supuestos:** S36. **Decisiones:** DD-05, DD-11, DD-15, DD-21, DD-30. Avance 3: Should.
- **Objetivo:** que el estudiante lea, desde «Revisar y enviar», las políticas básicas de la bodega y vuelva a su reserva tal como la dejó.
- **Depende de:**
  - la Spec 09: «Revisar y enviar» y el carrito en `client/src/reserva/almacen.js`;
  - la Spec 24: `GET /api/horario` y `textoHorario`. Si todavía no está en `main`, esta spec espera.
- **Pantallas:** wireframes aprobados en `docs/specs/33-politicas/wireframes/`. Su README tiene los estados y las decisiones, y son la referencia de estructura, orden y textos.
- **Sin migración ni rutas nuevas.**
- **Textos provisionales:** el cliente todavía no entregó el texto de sus políticas. Se escriben con las reglas del PRD y se cambian solo en `es.js` y `en.js` cuando llegue.

### Reglas

**Cliente**

- **DEBE** agregar la ruta `/politicas` en `client/src/rutas.js`, solo para estudiantes con sesión, como «Revisar y enviar». Un admin que la abre va a su panel, como en las demás rutas del estudiante.
- **DEBE** crear `client/src/pantallas/Politicas.jsx` como en el wireframe:
  - la barra superior del estudiante, «← Volver a tu reserva», el título «Políticas de la bodega» y la línea gris «Lo que aceptas al enviar una solicitud.»;
  - cinco apartados con su título (`h2`) y su texto, en este orden:
    - «Horario de retiro y devolución»: «Retiras y devuelves en este horario: {horario}. La bodega cierra a las 17:20: el último turno es a las 17:00.», con `{horario}` armado con `textoHorario` del horario general («lun a vie · 08:30 – 17:00»);
    - «Fines de semana y feriados»: «No se retira ni se devuelve en sábado, domingo ni feriados. Próximos feriados: vie 25 dic y vie 1 ene. Algunos espacios abren con horario especial: lo ves al elegir tus fechas.», con hasta tres feriados de hoy en adelante, en formato corto. Sin feriados próximos, sin esa frase;
    - «Cancelar tu reserva»: «Puedes cancelarla en «Mis reservas» hasta 1 hora antes de que empiece. Después, ya no se puede desde el sistema.» (RN-22);
    - «Si no retiras»: «La bodega te espera 30 minutos desde el inicio de tu reserva. Después, la bodega la libera y la marca como «No retirada».» (RN-23);
    - «Retrasos en la devolución»: «Cada día de retraso equivale a 2 semanas sin poder reservar: tu cuenta queda bloqueada ese tiempo.» (RN-07);
  - al final, el secundario «Volver a tu reserva».
- **DEBE** pedir `GET /api/horario` al abrir la página, con «Cargando el horario…» (DD-05) solo en el primer apartado. Si falla, ese apartado dice «Retiras y devuelves en el horario de la bodega. La bodega cierra a las 17:20: el último turno es a las 17:00.», la frase de los feriados no aparece y el resto de la página se ve igual.
- **DEBE** hacer que «← Volver a tu reserva» y «Volver a tu reserva» vuelvan a la pantalla anterior (`history.back()`) o, si se entró directo a `/politicas`, vayan a `/catalogo`.
- **DEBE** agregar a «Revisar y enviar» (`Revisar.jsx`) el enlace «Ver políticas de la bodega» justo arriba de «Enviar solicitud», como enlace interno a `/politicas`, sin recargar la página.
- **DEBE** guardar la nota de «Revisar y enviar» en el almacén de la reserva (`almacen.js`, junto al carrito) mientras se escribe, y leerla al volver. Se borra junto con el carrito al enviar, al vencer (Spec 26) o al salir.
- **NO DEBE** cambiar el carrito ni las fechas al ir y volver.
- **DEBE** funcionar igual en la computadora: una columna de 480 px centrada (DD-11).
- **DEBE** poner los textos en `es.js` y `en.js` («See the equipment room policies», «Equipment room policies», «What you agree to when you send a request.», «← Back to your booking», «Pick-up and return hours», «Weekends and holidays», «Cancelling your booking», «If you don't pick up», «Late returns», «Back to your booking», y los párrafos), agregar la pantalla a DESIGN.md («Pantallas del producto · Estudiante») citando DD-30, y la captura en `scripts/captura.js`.

### Criterios de aceptación

- **CA-33.1 (CA-3.7.1):** DADO el estudiante en «Revisar y enviar» con 3 ítems, `jue 3 dic · 09:00 – 13:00` y la nota «Para un corto de la clase de Ficción.», CUANDO toca «Ver políticas de la bodega» y después «Volver a tu reserva», ENTONCES vuelve a «Revisar y enviar» con los mismos ítems, las mismas fechas y la misma nota.
- **CA-33.2 (nota guardada):** DADO el almacén de la reserva, CUANDO se guarda una nota y se lee de nuevo, ENTONCES vuelve igual, y al vaciar el carrito o enviar la solicitud, la nota también se borra. Una nota guardada antes de esta spec (sin la clave) se lee como vacía.
- **CA-33.3 (CA-3.7.2):** DADO `GET /api/horario` con el horario general de lun a vie, de 08:30 a 17:00, y los feriados 25 dic 2026 y 1 ene 2027, CUANDO el estudiante abre `/politicas` el jue 10 dic, ENTONCES ve los cinco apartados con los textos exactos, el horario armado con `textoHorario` y «Próximos feriados: vie 25 dic y vie 1 ene.».
- **CA-33.4 (sin horario):** DADO que `GET /api/horario` falla, CUANDO se abre la página, ENTONCES se ven los cinco apartados con el texto de respaldo del horario y sin la frase de los feriados.
- **CA-33.5 (entrada directa):** DADO un estudiante que abre `/politicas` desde un enlace, CUANDO toca «Volver a tu reserva», ENTONCES va al catálogo. Un admin que abre `/politicas` va a su panel, y sin sesión, a «Entrar».
- **CA-33.6 (pantallas):** DADO los wireframes de `docs/specs/33-politicas/wireframes/`, CUANDO se capturan sus estados a 390 px (y la página también a 1280 px), ENTONCES la estructura, el orden y los textos coinciden. En inglés ningún texto queda en español.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-33.2 | Tests en `test/cliente/carrito.test.js` |
| CA-33.3 y CA-33.4 | Tests de una función pura `textosPoliticas({ horario, feriados, hoy })` en `test/cliente/politicas.test.js` |
| CA-33.5 | Tests de `resolverRuta` en `test/cliente/navegacion.test.js` |
| CA-33.1 y CA-33.6 | Capturas con `npm run captura` y `--simular`, en `docs/specs/33-politicas/capturas/`, una por wireframe, y recorrido manual con una cuenta de estudiante del equipo |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- El texto definitivo de las políticas, que entrega el cliente.
- Una casilla de «acepto las políticas» antes de enviar: los criterios no la piden.
- Un enlace a las políticas en la barra superior o en el aviso de privacidad.

### Archivos

`client/src/rutas.js` · `client/src/App.jsx` · `client/src/pantallas/Politicas.jsx` · `client/src/pantallas/Revisar.jsx` · `client/src/reserva/almacen.js` · `client/src/reserva/politicas.js` · `test/cliente/carrito.test.js` · `test/cliente/politicas.test.js` · `test/cliente/navegacion.test.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js` · `DESIGN.md` · `docs/deuda-tecnica.md`

## Verificación (resultados)

- **`npm test`:** 1044 tests, 1044 en verde, 0 fallan.
- **CA-33.2:** `test/cliente/carrito.test.js`, 4 en verde: la nota se guarda y se lee igual sin tocar el carrito ni el rango; `vaciarCarrito` (enviar y vencer) la deja en `""`; una reserva sin la clave `nota`, o con una nota que no es texto, la lee como `""`; `borrarReserva` (salir) la quita.
- **CA-33.3 y CA-33.4:** `test/cliente/politicas.test.js`, 5 en verde.
  - Con lun a vie, de 08:30 a 17:00, los feriados 25 dic y 1 ene y hoy = 10 dic: los cinco apartados con los textos exactos, «lun a vie · 08:30 – 17:00» y «Próximos feriados: vie 25 dic y vie 1 ene.».
  - Solo los feriados de hoy en adelante, como máximo tres. Con uno solo, sin «y». Sin feriados próximos, sin la frase.
  - Sin horario: el texto de respaldo, sin la frase de los feriados y los otros tres apartados iguales.
- **CA-33.5:** `test/cliente/navegacion.test.js`: el estudiante abre `politicas`, el admin va a `/admin`, sin sesión va a `/entrar` y, con el aviso de privacidad pendiente, primero va a `/privacidad`.
- **CA-33.6 (RN-42):** `test/cliente/politicasIngles.test.js`, 3 en verde: en inglés, ni el enlace ni la página tienen texto en español, con horario y sin él.
- **CA-33.1 y CA-33.6 (capturas):** en `capturas/`, con `--simular simulaciones/estudiante.json` (sesión, horario con los feriados 25 dic y 1 ene y catálogo del jue 3 dic con la Sony #2, la Tascam #3 y el Podcast), el carrito en `--local`, `--reloj 2026-12-02T10:00:00-05:00` y la nota escrita con `--rellenar`:
  - `revisar-movil`: «Ver políticas de la bodega» justo arriba de «Enviar solicitud», como en `revisar-movil.svg`.
  - `politicas-movil` y `politicas-escritorio` (1280 px, columna de 480 px centrada): la estructura, el orden y los textos de `politicas-movil.svg`.
  - `de-vuelta-movil`: después de «Ver políticas de la bodega» y «Volver a tu reserva», los mismos 3 ítems, `jue 3 dic · 09:00 – 13:00` y la nota «Para un corto de la clase de Ficción.», igual a `de-vuelta-movil.svg`.
  - `politicas-sin-horario-movil` (con `simulaciones/sin-horario.json`, `GET /api/horario` responde 500): el texto de respaldo y sin la frase de los feriados.
  - `entrada-directa-volver-movil`: abrir `/politicas` directo y tocar «Volver a tu reserva» lleva al catálogo. Sin fechas guardadas, el catálogo manda a «Tus fechas», como ya hacía.
  - Las mismas con el prefijo `en-` (`--local "cocoa.idioma=en"`): ningún texto en español.
  - Diferencias con los wireframes: ninguna de estructura, orden ni textos. El título va en mayúsculas, como el resto de los títulos de pantalla (DESIGN.md).
- **Con la API real y la cuenta de estudiante del equipo:** `real-politicas-movil` abre `/politicas` sin simulaciones; el horario general y los feriados vienen de Supabase y salen «lun a vie · 08:30 – 17:00» y «Próximos feriados: vie 25 dic y vie 1 ene.». El ida y vuelta desde «Revisar y enviar» con un carrito real no se recorrió: está cubierto con la simulación (`de-vuelta-movil`).

## Pendientes

- El texto definitivo de las políticas, que entrega el cliente (DT-98).
- Una casilla de «acepto las políticas» antes de enviar (DT-99).
- Un enlace a las políticas en la barra superior o en el aviso de privacidad (DT-100).
