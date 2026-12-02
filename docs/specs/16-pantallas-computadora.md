# Spec 16 · Adaptar las pantallas a la computadora

- **Historia:** transversal (DESIGN.md, principio 5 «Primero el celular»; pantallas de HU-1.1, HU-1.2, HU-1.3, HU-1.4, HU-2.1, HU-3.1, HU-3.3, HU-3.4, HU-3.5, HU-4.1 y HU-4.3). **Reglas:** DD-11; DD-02 (solo variables de `tokens.css` para espacios); AGENTS.md («CSS plano, sin librerías»).
- **Objetivo:** que en una computadora ninguna pantalla, del estudiante ni del admin, quede pegada a la izquierda: los formularios se centran, el catálogo y las solicitudes usan grillas, y Cuentas pone el formulario al lado de la tabla.
- **Depende de:** las Specs 03, 04, 05, 06, 08, 09, 10, 12 y 13 (las pantallas que se adaptan).
- **Pantallas:** no tiene wireframes nuevos. La referencia en computadora es DD-11 (y DESIGN.md, «Estudiante (computadora, desde 768 px)» y «Admin (computadora, desde 768 px)»). En el celular, las pantallas siguen siendo las de los wireframes de sus specs.

### Contexto

Se vio en la URL pública el 2 dic 2026:

- Las pantallas del estudiante y de acceso usan `.contenido--angosto` (`max-width: 480px`, en `client/src/App.css`) y nada las centra. Desde unos 490 px de ancho, la columna deja de llenar la pantalla y queda pegada a la izquierda. El catálogo es una lista de tarjetas de una columna.
- En Cuentas, el formulario de alta (`.cuentas__alta`, 480 px) queda pegado a la izquierda, con la tabla debajo. Bloquear y Confirmar baja (`.pantalla-cuenta .formulario`, 480 px) también quedan a la izquierda.
- En Solicitudes, de 768 a 1023 px, las tarjetas de celular se estiran a todo el ancho, una debajo de otra. Desde 1024 px, la tabla no tiene ancho máximo.

### Reglas

**Estudiante y acceso**

- **DEBE** centrar `.contenido--angosto` (`margin-inline: auto`) a cualquier ancho, sin media query y sin cambiar su `max-width: 480px`: en cuanto la pantalla es más ancha que la columna (unos 512 px con el margen), la columna va centrada. Aplica a Entrar, Recuperar, Crear clave, Aviso de privacidad, Tus fechas, Revisar y enviar, Solicitud enviada y Mis reservas.
- **DEBE** mostrar el catálogo, desde 768 px, centrado en un ancho máximo de 1200 px: el bloque «Tus fechas», las pestañas y la lista de tarjetas comparten ese ancho y sus bordes.
- **DEBE** poner las tarjetas del catálogo, desde 768 px, en una grilla CSS (`grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))`) con separación `var(--espacio-4)`. Resultado: 2 columnas a 768 px y 4 a 1280 px. La lista vacía («No hay equipos libres…» y «Cambiar fechas») no entra en la grilla: ocupa todo el ancho.
- **DEBE** mantener la barra inferior del carrito a todo el ancho y alinear, desde 768 px, su resumen y su botón con los bordes del catálogo (mismo ancho máximo de 1200 px, centrado).

**Panel de la bodega**

- **DEBE** centrar Bloquear y Confirmar baja a cualquier ancho, igual que `.contenido--angosto`: su formulario mantiene los 480 px y va centrado.
- **DEBE** centrar Solicitudes desde 768 px en un ancho máximo de 1200 px (título, contadores, secciones y tabla o tarjetas comparten ese ancho).
- **DEBE** poner las tarjetas de solicitud, de 768 a 1023 px, en una grilla de 2 columnas con separación `var(--espacio-4)`. Desde 1024 px sigue la tabla de la Spec 10, dentro de los 1200 px.
- **DEBE** centrar Cuentas desde 768 px en un ancho máximo de 1200 px. Desde 1024 px, el formulario «Nueva cuenta de estudiante» va en una columna de 320 px a la izquierda y la tabla de estudiantes a su derecha, alineados arriba, con separación `var(--espacio-6)`. Esto reemplaza la regla de la Spec 06 «la tabla a todo el ancho, debajo del formulario de alta» (DD-11). Por debajo de 1024 px, el formulario sigue arriba y las tarjetas debajo.
- **DEBE** evitar el desplazamiento horizontal en Cuentas a 1024 px: la columna del correo puede partirse en varias líneas.

**Todas las pantallas**

- **DEBE** mantener sin cambios, por debajo de 768 px, todo lo que se ve hoy: las capturas a 390 px de las Specs 06, 08, 09, 10 y 12 tienen que seguir coincidiendo con sus wireframes.
- **NO DEBE** cambiar la estructura, el orden ni los textos de ninguna pantalla: solo el CSS de su disposición (y, si hace falta, una clase contenedora en el JSX).
- **NO DEBE** agregar librerías de CSS, colores ni espacios fuera de `tokens.css`. Los anchos (480, 1200, 320 y 260 px) van como valores en el CSS, igual que el 480 px que ya existe.

### Criterios de aceptación

- **CA-16.0 (login centrado):** DADO la pantalla Entrar sin sesión, CUANDO se abre a 600, 768, 1024 y 1280 px de ancho, ENTONCES el formulario (480 px) queda centrado en los cuatro: la distancia a los dos bordes de la ventana es la misma (con 1 px de tolerancia). A 390 px se ve igual que en las capturas de la Spec 03.
- **CA-16.1 (formularios centrados):** DADO una ventana de 1280 px, CUANDO se abren Entrar, Tus fechas, Revisar y enviar, Mis reservas, Bloquear y Confirmar baja, ENTONCES la columna de 480 px queda centrada: la distancia a los dos bordes de la ventana es la misma (con 1 px de tolerancia).
- **CA-16.2 (catálogo en grilla):** DADO el catálogo con al menos 4 equipos en la pestaña, CUANDO se abre a 1280 px, ENTONCES hay 4 tarjetas por fila y el bloque de tarjetas mide como máximo 1200 px y va centrado; y a 768 px hay 2 por fila.
- **CA-16.3 (barra del carrito):** DADO el catálogo con un ítem en el carrito a 1280 px, CUANDO se mira la barra inferior, ENTONCES ocupa todo el ancho y su resumen y su botón quedan alineados con los bordes izquierdo y derecho de la grilla.
- **CA-16.4 (Solicitudes):** DADO al menos 2 solicitudes, CUANDO se abre la bandeja a 900 px, ENTONCES las tarjetas van de a 2 por fila; y a 1920 px la tabla mide como máximo 1200 px y va centrada.
- **CA-16.5 (Cuentas):** DADO al menos una cuenta de estudiante, CUANDO se abre Cuentas a 1280 px, ENTONCES el formulario de alta (320 px) y la tabla están lado a lado, alineados arriba, dentro de 1200 px centrados; y a 1024 px no hay desplazamiento horizontal (`document.documentElement.scrollWidth` igual al ancho de la ventana).
- **CA-16.6 (celular sin cambios):** DADO una ventana de 390 px, CUANDO se capturan Tus fechas, el catálogo, Revisar y enviar, Mis reservas, Solicitudes y Cuentas, ENTONCES coinciden con las capturas de las Specs 06, 08, 09, 10 y 12 (misma estructura, orden y textos).

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-16.0 | Capturas de Entrar a 390, 600, 768, 1024 y 1280 px, y la medición con Playwright de la posición del formulario en cada ancho, con la salida copiada en la spec |
| CA-16.1 a CA-16.5 | Capturas a 1280 px (el catálogo también a 768 px, Solicitudes a 900 y 1920 px, Cuentas a 1024 px) con `npm run captura` en `docs/specs/16-pantallas-computadora/capturas/`, y una medición con Playwright de las posiciones (`getBoundingClientRect`) y de `scrollWidth`, con la salida copiada en la spec |
| CA-16.6 | Capturas a 390 px comparadas con las de `docs/specs/03-…`, `06-…`, `08-…`, `09-…`, `10-…` y `12-…/capturas/` |
| Todos | `npm test` en verde (la spec no cambia lógica) |

#### Resultados (2 dic 2026)

- **`npm test`:** 488 tests, 488 pasan, 0 fallan. Prettier sin cambios.
- **Cómo se midió:** un script de Playwright (fuera del repositorio) abre cada pantalla con las respuestas de Supabase Auth y de la API simuladas con `page.route`, igual que `npm run captura -- --simular`, y la hora fijada en el mar 1 dic 2026 a las 10:00. Usa los archivos de simulación de las Specs 03, 06, 09, 10, 12 y 13, más `docs/specs/16-pantallas-computadora/simulaciones/catalogo-grilla.json`: la respuesta del catálogo de la Spec 09 con 5 equipos en la pestaña Cámaras, para tener al menos 4. «izq» y «der» son las distancias en px a los bordes de la ventana; «dif», la diferencia entre las dos. En ningún caso falla.

```
## CA-16.0 · Entrar sin sesión
main @390px: ancho 390, izq 0, der 0, dif 0.0 → OK
main @600px: ancho 480, izq 60, der 60, dif 0.0 → OK
main @768px: ancho 480, izq 144, der 144, dif 0.0 → OK
main @1024px: ancho 480, izq 272, der 272, dif 0.0 → OK
main @1280px: ancho 480, izq 400, der 400, dif 0.0 → OK

## CA-16.1 · Formularios a 1280 px
Entrar (/entrar): main: ancho 480, izq 400, der 400, dif 0.0 → OK
Tus fechas (/fechas): main: ancho 480, izq 400, der 400, dif 0.0 → OK
Revisar y enviar (/revisar): main: ancho 480, izq 400, der 400, dif 0.0 → OK
Mis reservas (/mis-reservas): main: ancho 480, izq 400, der 400, dif 0.0 → OK
Bloquear: .pantalla-cuenta: ancho 480, izq 400, der 400, dif 0.0 → OK
  miga: .miga: ancho 480, izq 400, der 400, dif 0.0 → OK
Confirmar baja: .pantalla-cuenta: ancho 480, izq 400, der 400, dif 0.0 → OK

## CA-16.2 · Catálogo en grilla (pestaña Cámaras, 5 equipos)
@768px: 2 tarjetas en la primera fila; .panel-catalogo: ancho 672, izq 48, der 48 → OK
  .bloque-fechas y .pestanas: ancho 672, izq 48, der 48 → OK
@1280px: 4 tarjetas en la primera fila; .panel-catalogo: ancho 1104, izq 88, der 88 → OK
  .bloque-fechas y .pestanas: ancho 1104, izq 88, der 88 → OK
@1920px: 4 tarjetas en la primera fila; .panel-catalogo: ancho 1104, izq 408, der 408 → OK

## CA-16.3 · Barra del carrito
@768px: barra ancho 768 de 768; grilla izq 48 / resumen izq 48; grilla der 48 / botón der 48 → OK
@1280px: barra ancho 1280 de 1280; grilla izq 88 / resumen izq 88; grilla der 88 / botón der 88 → OK
@1920px: barra ancho 1920 de 1920; grilla izq 408 / resumen izq 408; grilla der 408 / botón der 408 → OK

## CA-16.4 · Solicitudes
@768px: 2 tarjetas en la primera fila → OK
@900px: 2 tarjetas en la primera fila → OK
@1023px: 2 tarjetas en la primera fila → OK
@1280px: .tabla-solicitudes: ancho 1104, izq 88, der 88 (≤1200) → OK; main: ancho 1200, izq 40, der 40 → OK
@1920px: .tabla-solicitudes: ancho 1104, izq 408, der 408 (≤1200) → OK; main: ancho 1200, izq 360, der 360 → OK

## CA-16.5 · Cuentas
@768px: alta 672 de ancho, lista debajo del alta; scrollWidth 768 / innerWidth 768 → OK
@1024px: alta 320, lista a su derecha, los dos con top 156.2; scrollWidth 1024 / innerWidth 1024; tabla 576 en lista 576 → OK
@1280px: alta 320, lado a lado, alineados arriba; main: ancho 1200, izq 40, der 40; scrollWidth 1280 / innerWidth 1280; tabla 752 en lista 752 → OK
@1920px: alta 320, lado a lado, alineados arriba; main: ancho 1200, izq 360, der 360; scrollWidth 1920 / innerWidth 1920; tabla 752 en lista 752 → OK
```

- **Ancho de las tarjetas del catálogo y de la tabla:** el `main` mide como máximo 1200 px con su relleno (`box-sizing: border-box`), así que la grilla y la tabla miden 1104 px (1200 − 2 × 48 px), dentro del máximo de 1200 px.
- **Capturas** con `npm run captura` en `docs/specs/16-pantallas-computadora/capturas/`: `entrar` a 390, 600, 768, 1024 y 1280 px; `fechas`, `revisar`, `mis-reservas` y `cuentas` a 390 y 1280 px; `catalogo` a 390, 768 y 1280 px; `carrito` a 390 y 1280 px (a 1280 px con la ventana de 1400 px de alto, para que la barra fija salga abajo en la captura de página completa); `solicitudes` a 390, 900 y 1920 px; `cuentas` a 1024 px; `bloquear` y `confirmar-baja` a 1280 px.
- **CA-16.6 (celular):** por debajo de 768 px, el CSS solo cambia `margin-inline: auto` en columnas que, a 390 px, ya ocupan todo el ancho (`.contenido--angosto`, `.pantalla-cuenta`; `.miga` sigue oculta), y el contenedor interno de la barra del carrito, con el mismo flex que tenía la barra. Las capturas a 390 px de Tus fechas, el catálogo, la barra del carrito, Revisar y enviar, Mis reservas, Solicitudes y Cuentas tienen la misma estructura, orden y textos que las de las Specs 06, 08, 09, 10 y 12 (`cuentas-390` coincide con `06-bloquear-cuenta/capturas/lista-390`).
- **Cuentas a 1024 px:** a ese ancho, la tabla tenía que caber en 576 px (1024 − 2 × 48 − 320 − 32), pero su ancho mínimo era de 769 px por la etiqueta de estado (`nowrap`) y por las acciones en fila (botón de 170 px más «Dar de baja»). A 1280 px, la columna mide 752 px y la tabla se salía 17 px hacia el margen. Arreglo, solo de disposición: desde 1024 px la etiqueta de estado puede partirse en dos líneas, como el correo, y de 1024 a 1279 px el botón y el enlace de cada fila van uno debajo del otro, alineados a la derecha. No cambian los textos, el orden ni las columnas.

## Pendientes

- Con el formulario a la izquierda, la columna de la tabla de Cuentas es angosta: «Bloqueada hasta el vie 18 dic» y el correo se parten en varias líneas (capturas `cuentas-1024` y `cuentas-1280`). Si molesta, se puede revisar en DESIGN.md una versión más compacta de la etiqueta de estado para la tabla.

### Fuera de alcance

- Pantallas del estudiante con dos columnas (por ejemplo, el carrito al costado del catálogo).
- Cambiar qué columnas tiene la tabla de solicitudes o de cuentas.
- Cambiar el tamaño del título de página entre celular y escritorio (DESIGN.md, «Tipografía»).

### Archivos

`client/src/App.css` · y, solo si hace falta una clase contenedora para la grilla o el ancho de 1200 px: `client/src/pantallas/Catalogo.jsx`, `Solicitudes.jsx` y `Cuentas.jsx`
