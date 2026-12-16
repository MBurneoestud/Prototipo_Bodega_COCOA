- **Historia:** HU-1.7 · Acciones de Cuentas en celulares angostos (CA-1.7.1 y CA-1.7.2). **Alcance:** 5, 31. **Decisiones:** DD-13 (desde la versión 1.39 del PRD), DD-26.
- **Objetivo:** que en un celular de 320 px el admin vea todas las acciones de cada cuenta sin desplazarse de lado (pedido del cliente en la demo del 2 dic, D6).
- **Depende de:** la Spec 29, que agrega «Generar reserva» a la tarjeta y pone «Dar de baja» en la línea siguiente. Si todavía no está en `main`, esta spec espera.
- **Pantallas:** wireframes aprobados en `docs/specs/41-cuentas-angostas/wireframes/`. Su README tiene los estados y las decisiones.
- **Sin migración**, y sin cambios en la API.

### Reglas

**Cliente (`client/src/App.css`)**

- **DEBE** cambiar `.acciones-cuenta` en el celular para que los botones pasen a la línea siguiente cuando no caben: `flex-wrap: wrap`, y cada botón con `flex: 1 1 <ancho mínimo>`. Así, a 390 px van lado a lado en la mitad cada uno, y a 320 px «Generar reserva» va debajo de «Bloquear», los dos en todo el ancho.
- **DEBE** dejar «Dar de baja» como enlace en su propia línea, alineado a la izquierda, como en la Spec 29.
- **DEBE** dejar «Quitar bloqueo» con su ancho de siempre, y la tabla de escritorio (`.tabla-cuentas .acciones-cuenta`) sin cambios.
- **NO DEBE** usar un `@media` con un ancho fijo para apilar: los botones se apilan porque no caben, así también funciona con textos más largos (en inglés, «Generate reservation»).
- **NO DEBE** cambiar el orden ni los textos de las acciones, ni usar valores fuera de `tokens.css` (DD-02).

**Herramienta de capturas (`scripts/captura.js`)**

- **DEBE** agregar la opción `--sin-desplazamiento`: después de cargar, compara `document.documentElement.scrollWidth` con `--ancho`. Si es mayor, escribe los dos números y termina con código 1, sin guardar la captura.

### Criterios de aceptación

- **CA-41.1 (CA-1.7.1):** DADO Cuentas a 320 px, con una cuenta activa y una bloqueada (con `--simular`), CUANDO se captura con `--sin-desplazamiento`, ENTONCES no hay desplazamiento horizontal, y «Generar reserva» va debajo de «Bloquear», los dos en todo el ancho, con «Dar de baja» debajo, como en `cuentas-320-movil.svg`.
- **CA-41.2 (CA-1.7.2):** DADO Cuentas a 390 px, CUANDO se captura, ENTONCES las tarjetas coinciden con `cuentas-390-movil.svg` y con los wireframes de las Specs 29 y 30.
- **CA-41.3 (inglés):** DADO Cuentas en inglés a 320 px, CUANDO se captura con `--sin-desplazamiento`, ENTONCES tampoco hay desplazamiento horizontal.
- **CA-41.4 (escritorio):** DADO Cuentas a 1280 px, CUANDO se captura, ENTONCES la tabla no cambia.
- **CA-41.5 (herramienta):** DADO una página más ancha que `--ancho`, CUANDO se captura con `--sin-desplazamiento`, ENTONCES `captura.js` termina con código 1 y no guarda el archivo.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-41.1 a CA-41.4 | Capturas con `npm run captura`, `--simular` y `--sin-desplazamiento`, en `docs/specs/41-cuentas-angostas/capturas/`: 320 px (español e inglés), 390 px y 1280 px |
| CA-41.5 | Test de la opción en `test/captura.test.js`, con la función que compara los anchos separada del navegador |
| Todos | `npm test` en verde |

### Fuera de alcance

Cada uno se anota en «Pendientes» y en `docs/deuda-tecnica.md`:

- Revisar a 320 px las demás pantallas del panel: esta spec solo cubre Cuentas.

### Archivos

`client/src/App.css` · `scripts/captura.js` · `test/captura.test.js` · `docs/deuda-tecnica.md`

**Resultados (16 dic 2026).** Las capturas de `docs/specs/41-cuentas-angostas/capturas/` se sacaron con `node docs/specs/41-cuentas-angostas/simulaciones/capturar.js`, con las simulaciones de la Spec 29 (`base-admin.json` y `cuentas.json`: dos cuentas activas y una bloqueada).

- **CA-41.1:** `cuentas-320-movil.png`, con `--sin-desplazamiento`, sin error: no hay desplazamiento horizontal. «Generar reserva» va debajo de «Bloquear», los dos en todo el ancho, y «Dar de baja» debajo. En la bloqueada, «Quitar bloqueo» con su ancho de siempre y «Dar de baja» debajo, como en `cuentas-320-movil.svg`.
- **CA-41.2:** `cuentas-390-movil.png`: «Bloquear» y «Generar reserva» lado a lado, cada uno en la mitad, y «Dar de baja» debajo, como en `cuentas-390-movil.svg`.
- **CA-41.3:** `en-cuentas-320-movil.png`, con `--sin-desplazamiento`, sin error («Block», «Generate booking», «Deactivate»).
- **CA-41.4:** `cuentas-escritorio.png` es igual píxel por píxel (mismo hash SHA-256) a la captura con el CSS de `main`.
- **CA-41.5:**
  - `test/captura.test.js` prueba `revisarDesplazamiento`: con una página más ancha da el error con los dos números, y con una igual o más angosta no da error.
  - Probado también en el navegador: Cuentas a 200 px con `--sin-desplazamiento` terminó con código 1, escribió «Hay desplazamiento horizontal: la página mide 275 px y la ventana 200 px.» y no guardó la captura.
- `npm test`: 1197 de 1197.

### Pendientes

- Revisar a 320 px las demás pantallas del panel: DT-117.
- Además de lo que pide la spec:
  - antes de esta spec, el CSS de la Spec 29 ya tenía `flex-wrap` y `flex: 1 1 140px`. Lo que fallaba era «Dar de baja», que se metía en la línea de «Generar reserva» a 320 px y junto a «Quitar bloqueo» en todos los anchos, y «Quitar bloqueo», que crecía. El cambio son tres reglas dentro de `.tarjeta-cuenta`, sin `@media` y sin tocar el JSX:
    - «Dar de baja» con `flex-basis: 100%`;
    - el `flex: 1 1 140px` solo para los botones que no son el único de la tarjeta (`:not(:only-of-type)`);
    - `justify-content: flex-start`;
  - la comparación de anchos está en `scripts/desplazamiento.js`, aparte de `captura.js`, que lee los argumentos al cargarse y no se puede importar desde un test;
  - `capturar.js` acepta una carpeta de salida, para la comparación de CA-41.4 con `main`.
