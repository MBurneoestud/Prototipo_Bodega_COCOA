# Spec 17 · Fijar las fechas y las categorías arriba del catálogo

- **Historia:** HU-2.8 · Fechas y categorías fijas al bajar por el catálogo (backlog de E2, CA-2.8.1 a CA-2.8.4). **Reglas:** DD-12; DD-11 (grilla y ancho del catálogo); DD-02 (solo variables de `tokens.css`); AGENTS.md («CSS plano, sin librerías»). **Fuente:** demo del 2 dic, pedido D5.
- **Objetivo:** que el estudiante pueda bajar por el catálogo y cambiar de categoría sin volver a subir: el bloque «Tus fechas» y la fila de pestañas se quedan pegados arriba de la pantalla, en el celular y en la computadora.
- **Depende de:** la Spec 08 (catálogo y pestañas), la Spec 09 (barra del carrito) y la Spec 16 (grilla y ancho de 1200 px).
- **Pantallas:** no tiene wireframes nuevos. La estructura, el orden y los textos del catálogo no cambian: siguen los wireframes de las Specs 08 y 09 y DD-11. Lo nuevo es solo el comportamiento al bajar (DD-12 y DESIGN.md, «Estudiante (celular)», «Fechas y categorías fijas»).

### Reglas

- **DEBE** envolver, en `client/src/pantallas/Catalogo.jsx`, el bloque «Tus fechas» (`.bloque-fechas`) y la fila de pestañas (`.pestanas`) en un solo contenedor, `.catalogo__cabecera`, sin cambiar su orden, sus textos ni sus roles de accesibilidad (`tablist`, `tab`, `aria-selected`, `aria-controls`).
- **DEBE** fijar `.catalogo__cabecera` con `position: sticky` y `top: 0`, con fondo `var(--color-fondo)` y por encima de las tarjetas (`z-index` propio), para que al bajar quede pegada al borde superior de la ventana y las tarjetas pasen por debajo sin verse a través.
- **DEBE** mantener sin cambios el espacio que hoy se ve arriba y abajo de la cabecera en la posición inicial, pero ese espacio va dentro del contenedor (relleno), no como margen de sus hijos: así, cuando está fija, no queda un hueco entre la cabecera y las tarjetas por el que se vean.
- **DEBE** funcionar igual en el celular y desde 768 px. En la computadora, la cabecera fija mide lo mismo que la grilla (ancho máximo de 1200 px, centrada, con los mismos bordes, DD-11).
- **NO DEBE** fijar la barra superior negra (logo y «Mis reservas»): se va con el scroll y vuelve al subir (DD-12).
- **DEBE**, al tocar otra pestaña con la página bajada (el comienzo de la lista ya pasó por debajo de la cabecera), llevar la vista al comienzo de la nueva lista, justo debajo de la cabecera. Si la lista todavía no pasó por debajo de la cabecera, la página no se mueve. El cálculo va en una función pura sin React ni DOM, `desplazamientoAlCambiarPestana({ scrollY, inicioLista, altoCabecera })`, en `client/src/catalogo/desplazamiento.js`, donde `inicioLista` es la posición del comienzo de la lista en la página (no en la ventana). Devuelve `inicioLista - altoCabecera` si `scrollY` es mayor que ese valor, y `null` si no (la lista todavía no pasó por debajo de la cabecera).
- **DEBE** evitar que un elemento que recibe el foco con el teclado (una unidad, un botón «Agregar…») quede tapado por la cabecera: el alto de la cabecera se guarda en la variable CSS `--alto-cabecera-catalogo` (medida con `ResizeObserver`), y las tarjetas usan `scroll-margin-top` con ese alto más `var(--espacio-2)`.
- **DEBE** seguir dejando ver completa la última tarjeta entre la cabecera fija y la barra del carrito (`.contenido--con-barra`, Spec 09).
- **NO DEBE** cambiar nada más: ni la grilla de la Spec 16, ni la barra del carrito, ni otras pantallas.
- **NO DEBE** agregar librerías, colores ni espacios fuera de `tokens.css`. El valor de `z-index` va en el CSS.

### Criterios de aceptación

- **CA-17.1 (CA-2.8.1, fija al bajar):** DADO el catálogo con 5 tarjetas en la pestaña Cámaras, a 390 px y a 1280 px, CUANDO el estudiante baja 1000 px, ENTONCES `.catalogo__cabecera` tiene `top` 0 (con 1 px de tolerancia), y en un punto dentro de la cabecera `document.elementFromPoint` devuelve un elemento de la cabecera, no una tarjeta.
- **CA-17.2 (CA-2.8.3, la barra superior se va):** DADO el mismo catálogo bajado 1000 px, CUANDO se mide la barra superior, ENTONCES su borde inferior está por encima del borde superior de la ventana; y al volver arriba, la página se ve igual que antes de bajar.
- **CA-17.3 (CA-2.8.2, cambiar de categoría desde abajo):** DADO `desplazamientoAlCambiarPestana`, CUANDO recibe `{ scrollY: 1200, inicioLista: 300, altoCabecera: 160 }`, ENTONCES devuelve `140` (inicio de la lista menos el alto de la cabecera); y con `{ scrollY: 0, inicioLista: 300, altoCabecera: 160 }`, devuelve `null`. En el navegador, con la página bajada, tocar «Audio» deja la primera tarjeta de Audio justo debajo de la cabecera.
- **CA-17.4 (CA-2.8.4, sin tapar nada):** DADO un ítem en el carrito a 390 px, CUANDO el estudiante baja hasta el final, ENTONCES la última tarjeta se ve entera entre la cabecera y la barra del carrito; y al recorrer las unidades con Tab desde arriba, cada elemento con foco queda visible debajo de la cabecera.
- **CA-17.5 (sin cambios arriba):** DADO el catálogo sin bajar, a 390, 768 y 1280 px, CUANDO se compara con las capturas de las Specs 08, 09 y 16, ENTONCES la estructura, el orden, los textos y los espacios son los mismos.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-17.3 (función) | `test/cliente/desplazamiento.test.js`: los dos casos del criterio, la lista justo en el borde (`scrollY` igual a `inicioLista - altoCabecera`: devuelve `null`) y un `scrollY` negativo (rebote en iOS: devuelve `null`) |
| CA-17.1 a CA-17.4 | Medición con Playwright (`getBoundingClientRect`, `elementFromPoint`, foco con Tab) a 390 y 1280 px, con el catálogo simulado de `docs/specs/16-pantallas-computadora/simulaciones/`, y la salida copiada en la spec |
| CA-17.1, CA-17.5 | Capturas con `npm run captura` en `docs/specs/17-cabecera-fija-catalogo/capturas/`: el catálogo arriba y bajado, a 390 y 1280 px, y con el carrito a 390 px |
| Todos | `npm test` en verde |

### Fuera de alcance

- Fijar la barra superior negra o la barra del panel del admin.
- Buscar en el catálogo (HU-3.8) y cualquier cambio de las tarjetas.
- Un comportamiento distinto en celulares en horizontal de poca altura: si la cabecera fija ocupa demasiado, se anota en «Pendientes» para decidirlo con el cliente.

### Archivos

`client/src/pantallas/Catalogo.jsx` · `client/src/App.css` · `client/src/catalogo/desplazamiento.js` · `test/cliente/desplazamiento.test.js`

#### Resultados (2 dic 2026)

- **`npm test`:** 493 tests, 493 pasan, 0 fallan (los 5 nuevos son de `test/cliente/desplazamiento.test.js`: los dos casos de CA-17.3, el borde exacto, un `scrollY` negativo y un píxel más allá del borde). Prettier sin cambios.
- **CA-17.5 (sin cambios arriba):** las capturas del catálogo sin bajar a 390, 768 y 1280 px, sacadas con `npm run captura` con las mismas simulaciones y la misma hora que la Spec 16, son **idénticas byte a byte** a `docs/specs/16-pantallas-computadora/capturas/catalogo-{390,768,1280}.png` (mismo md5). Se guardan como `arriba-390.png`, `arriba-768.png` y `arriba-1280.png`.
- **Medición con Playwright** (script fuera del repositorio), con las simulaciones de `docs/specs/09-carrito-y-envio/simulaciones/base-estudiante.json` y `docs/specs/16-pantallas-computadora/simulaciones/catalogo-grilla.json`, y la hora fijada en el mar 1 dic 2026 a las 10:00. A 1280 px la ventana mide 600 px de alto para que la página tenga desplazamiento (con 5 tarjetas, el máximo es 686 px).

```
## CA-17.1 y CA-17.2 · Fija al bajar 1000 px; la barra superior se va
@390px: scrollY 1000; cabecera top 0 (OK), alto 185; elementFromPoint arriba/medio/abajo en la cabecera: true/true/true (OK); fondo rgb(255, 255, 255); bordes cabecera 16–374 / grilla 16–374 (OK); barra superior: borde inferior -932 (OK)
  al volver arriba: barra superior top 0, cabecera top 84 (OK)
@1280px: scrollY 686; cabecera top 0 (OK), alto 185; elementFromPoint arriba/medio/abajo en la cabecera: true/true/true (OK); fondo rgb(255, 255, 255); bordes cabecera 88–1192 / grilla 88–1192 (OK); barra superior: borde inferior -618 (OK)
  al volver arriba: barra superior top 0, cabecera top 100 (OK)

## CA-17.3 · Cambiar de categoría desde abajo (Cámaras → Audio → Cámaras)
@390px: scrollY 1884 → 0; primera tarjeta de Audio («Tascam DR-40») top 269 / borde inferior de la cabecera 269 (OK)
  sin bajar, cambiar a Cámaras deja scrollY en 0 (OK)
@1280px: scrollY 686 → 100; primera tarjeta de Audio («Tascam DR-40») top 185 / borde inferior de la cabecera 185 (OK)
  sin bajar, cambiar a Cámaras deja scrollY en 0 (OK)

## CA-17.4 · Última tarjeta con el carrito y foco con Tab
última tarjeta 186.7–744.2; cabecera termina en 185; barra del carrito empieza en 772.1 (OK)
Tab @390px: 36 elementos del catálogo con foco; tapados por la cabecera o fuera de la ventana: 0 (OK)
Tab @1280px: 36 elementos del catálogo con foco; tapados por la cabecera o fuera de la ventana: 0 (OK)
```

- **CA-17.3 a 390 px:** la pestaña Audio tiene una sola tarjeta, así que la página se acorta y el destino queda en `scrollY` 0; la primera tarjeta igual queda justo debajo de la cabecera.
- **Capturas** en `docs/specs/17-cabecera-fija-catalogo/capturas/`: `arriba-390`, `arriba-768` y `arriba-1280` con `npm run captura` (página completa, sin bajar). `bajado-390` (bajado 1000 px), `bajado-1280` (bajado hasta el final) y `carrito-bajado-390` (con 1 ítem, bajado hasta el final) se sacaron con el mismo Playwright capturando la ventana después de bajar, porque `npm run captura` siempre captura la página completa desde arriba y no tiene una opción para bajar.
- **Foco:** el `scroll-margin-top` va en las tarjetas y también en sus controles (`button`, `a`, `input`), porque el navegador usa el margen del elemento que recibe el foco, no el de la tarjeta que lo contiene.

## Pendientes

- En el celular, la cabecera fija mide 185 px: un 22 % de una pantalla de 844 px de alto. En un celular en horizontal (unos 390 px de alto) ocuparía casi la mitad. Decidir con el cliente si en ese caso se fija solo la fila de pestañas (fuera de alcance de esta spec).
- `scripts/captura.js` no puede bajar la página antes de capturar. Una opción `--bajar <px>` serviría para las specs que prueban el comportamiento al hacer scroll.
