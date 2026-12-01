# Spec 08 · Elegir las fechas y ver el catálogo disponible

- **Historia:** HU-3.1 · Elegir las fechas primero (CA-3.1.1 a CA-3.1.8), HU-2.1 · Ver el catálogo por pestañas (CA-2.1.1 a CA-2.1.8) y HU-3.2 · Ver lo disponible en mis fechas (CA-3.2.1 a CA-3.2.4 y CA-3.2.7; sin CA-3.2.5 ni CA-3.2.6, recorte del 2 dic). **Reglas:** RN-08 a RN-10, RN-12, RN-14, RN-15, RN-17, RN-18, RN-28, RN-29, RN-34, RN-45. **Supuestos:** S3, S13, S17, S36, S37, S51, S53. **Decisiones:** DD-05, DD-07, DD-08, DD-09.
- **Objetivo:** que el estudiante elija el retiro y la devolución en franjas válidas y vea, por pestañas, qué unidades, ítems por cantidad, kits y espacios están libres en ese rango.
- **Depende de:** la Spec 02 (`validarRango`), la Spec 03 (`requerirSesion`, la ruta `/fechas` del cliente) y la Spec 07 (`ocupacion`, feriados y fin de semestre).
- **Pantallas:** pasa por `/wireframes` antes de implementar (`docs/specs/08-catalogo-disponible/wireframes/`): «Tus fechas» y el catálogo con sus pestañas, la carga, la lista vacía y el error de fechas. Hasta que estén, la estructura es la de DESIGN.md, «Pantallas del producto · Estudiante».

### Reglas

**API**

- **DEBE** exponer `GET /api/horario` (con `requerirSesion`), que responde 200 con `{ horario, feriados, finSemestre }`: `horario` es `HORARIO_GENERAL`, y `feriados` y `finSemestre` salen de `feriados` y `configuracion_bodega`.
- **DEBE** exponer `GET /api/catalogo?inicio=…&fin=…` (con `requerirSesion`), que valida el rango con `validarRango` (con `ahora` de `reloj`, y los feriados y el fin de semestre de la base de datos). Con errores, responde 400 con «Revisa tus fechas.» y `detalles` por campo (`inicio`, `fin`, `rango`).
- **DEBE** leer el catálogo solo de `v_catalogo_estudiante`, `v_unidades_estudiante`, `v_kits` y `spaces` (S51), y la ocupación de `ocupacion(inicio, fin)`.
- **DEBE** responder 200 con `{ rango: { inicio, fin }, pestanas: { camaras, audio, luces, otros, kits, espacios } }`, cada pestaña ordenada por nombre:
  - producto de tipo `unidad`: `{ id, nombre, descripcion, fotos, tipo: "unidad", unidades: [{ id, etiqueta, estado }] }`, con las unidades por `unit_number` y `estado` `disponible`, `mantenimiento` o `en uso` (ocupada en el rango, S17);
  - producto de tipo `cantidad`: `{ id, nombre, descripcion, fotos, tipo: "cantidad", libres }`, con `libres` = total menos lo ocupado en el rango, nunca negativo (CA-3.2.4);
  - kit: `{ id, nombre, descripcion, foto, contenido: [{ producto, cantidad }], estado }`, con `estado` `en uso` si ese mismo kit está ocupado (recorte del 2 dic);
  - espacio: `{ id, nombre, descripcion, foto: null, estado }`, sin los marcados `solo_profesores_admin` ni los de `baja` (CA-2.1.7).
- `fotos` tiene como máximo dos URL y nunca `null` dentro (RN-34): `[]` si no hay foto.
- **NO DEBE** devolver costo, serie, AIN, notas internas ni unidades `dañado`, `extraviado` o `baja` (RN-28, S51).

**Cliente**

- **DEBE** reemplazar la pantalla provisional de `/fechas` por «Tus fechas»: dos campos, «Retiro» y «Devolución», cada uno con un selector de día (los próximos 14 días, con fines de semana y feriados como «cerrado» y sin poder elegirse) y una cuadrícula de franjas de 08:30 a 17:00 cada 30 min, en 24 h (DESIGN.md, «Selector de hora»). El botón primario «Ver equipos libres» queda deshabilitado hasta tener los dos. Los errores 400 de la API se muestran debajo de su campo.
- **DEBE** guardar el rango en `client/src/reserva/almacen.js` (`localStorage`, clave `cocoa.reserva`), que la Spec 09 amplía con el carrito.
- **DEBE** crear la pantalla `/catalogo`: arriba el bloque «Tus fechas» con el rango (`jue 3 dic · 09:00 – vie 4 dic · 17:00`, o `jue 3 dic · 10:00 – 13:00` si es el mismo día) y el enlace «Cambiar» (vuelve a `/fechas`); las pestañas Cámaras, Audio, Luces, Otros, Kits y Espacios, en ese orden, con la activa en negro (DD-08); y las tarjetas de DESIGN.md: foto o recuadro «Sin foto» (DD-07), nombre, descripción y selector de unidades como tallas, con las no elegibles visibles y con su motivo («en uso», «mant.»), o selector numérico de 1 a `libres` (DD-09). El kit muestra su contenido. Si se entra a `/catalogo` sin rango guardado, redirige a `/fechas`.
- **DEBE** mostrar «Buscando equipos libres en tus fechas…» mientras carga (DD-05), y en una pestaña vacía «No hay equipos libres de esta categoría en tus fechas.» con la acción secundaria «Cambiar fechas» (CA-3.2.7).
- **DEBE** poner los textos nuevos en `client/src/textos/es.js` y `en.js` (RN-42). El contenido del catálogo va en español (recorte del 2 dic).
- **NO DEBE** incluir el botón de agregar, la barra inferior ni el carrito (Spec 09).

### Criterios de aceptación

- **CA-08.1 (CA-3.1.2, CA-3.1.3, CA-3.1.8):** DADO `GET /api/catalogo` con un inicio a las 09:15, a las 08:00 o `"2026-12-03T13:00:00Z"`, CUANDO llega a la API, ENTONCES responde 400 con su `detalles.inicio`; y con `jue 3 dic · 09:00 – vie 4 dic · 17:00` responde 200.
- **CA-08.2 (CA-3.1.4, CA-3.1.7):** DADO el feriado `2026-12-25` y el fin de semestre `2026-12-18` en la base de datos, CUANDO se pide un fin el `vie 25 dic` o el `lun 21 dic`, ENTONCES responde 400 con el mensaje de feriado o «Puedes reservar hasta el viernes 18 de diciembre.»
- **CA-08.3 (CA-3.2.1, CA-3.2.3):** DADO «Oculus quest #2» en una reserva `aprobada` del `jue 3 dic · 10:00 – 13:00` y la #1 solo en una `pendiente`, CUANDO se pide `jue 3 dic · 11:00 – 12:00`, ENTONCES la #2 viene `en uso` y la #1 `disponible`.
- **CA-08.4 (CA-2.1.3, CA-2.1.4):** DADO una unidad en `mantenimiento` y otra `dañado` del mismo producto, CUANDO se pide el catálogo, ENTONCES la primera viene con `estado: "mantenimiento"` y la segunda no viene; y un producto sin unidades visibles no aparece.
- **CA-08.5 (CA-3.2.4):** DADO 18 «Avenger Steel Baby Stand» y 5 en una aprobada que choca con el rango, CUANDO se pide el catálogo, ENTONCES viene con `libres: 13`.
- **CA-08.6 (CA-2.1.7, CA-2.4.2):** DADO el «Estudio de TV» marcado `solo_profesores_admin`, CUANDO se pide el catálogo, ENTONCES no está en `espacios`; y un kit ocupado en el rango viene `en uso`.
- **CA-08.7 (CA-2.1.8, S51):** DADO la respuesta del catálogo, CUANDO se busca `cost_price`, `serial_number`, `ain` o `notes`, ENTONCES no aparece ninguno.
- **CA-08.8:** DADO una petición sin sesión, CUANDO llega a `/api/catalogo` o `/api/horario`, ENTONCES responde 401.
- **CA-08.9 (pantallas, CA-2.1.1, CA-2.1.2, CA-2.1.5, CA-2.1.6, CA-3.1.4):** DADO el cliente a 390 px, CUANDO se recorren los estados de los wireframes, ENTONCES cada pantalla tiene su estructura y sus textos, sin desplazamiento horizontal: el sábado y el feriado se ven «cerrado», las pestañas van en el orden de DD-08, la unidad en mantenimiento dice «mant.», el ítem por cantidad tiene selector numérico y el producto sin foto muestra «Sin foto».

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-08.1 a CA-08.8 | Tests en `test/catalogo.test.js`, con un doble de Supabase (vistas, `spaces`, `feriados`, `configuracion_bodega` y la RPC `ocupacion`) y `reloj` fijo |
| CA-08.9 | Capturas con `npm run captura` de cada estado en `docs/specs/08-catalogo-disponible/capturas/`, interceptando la API con `page.route` |
| Datos reales | Con la API y el cliente corriendo contra Supabase, el catálogo demo se ve en las seis pestañas |

### Archivos

`src/routes/catalogo.js` · `src/app.js` · `test/catalogo.test.js` · `client/src/pantallas/` (fechas, catálogo) · `client/src/reserva/almacen.js` · `client/src/rutas.js` · `client/src/textos/es.js` · `client/src/textos/en.js` · `client/src/App.css` · `scripts/captura.js`


**Resultados (1 dic 2026):**

- **CA-08.1 a CA-08.8:** `npm test` da 289 tests y 0 fallos.
  - `test/catalogo.test.js` tiene 20 tests de `GET /api/horario` y `GET /api/catalogo`, con un doble de Supabase (vistas, `spaces`, `feriados`, `configuracion_bodega`, `perfiles` y la RPC `ocupacion`) y `reloj` fijo el mar 1 dic a las 10:00 en Ecuador:
    - inicio a las 09:15, a las 08:00 y `2026-12-03T13:00:00Z` → 400 con `detalles.inicio`; el rango de jueves a viernes → 200;
    - fin el vie 25 dic → mensaje de feriado; fin el lun 21 dic → «Puedes reservar hasta el viernes 18 de diciembre.»;
    - la #2 `en uso` y la #1 `disponible`; la unidad en mantenimiento con su estado; `libres: 13`; sin «Estudio de TV»; el kit ocupado `en uso`;
    - la respuesta no trae `cost_price`, `serial_number`, `ain` ni `notes`; solo se leen las vistas del estudiante, `spaces`, `feriados`, `configuracion_bodega` y `perfiles`, siempre con columnas explícitas;
    - sin sesión → 401 en las dos rutas.
  - `test/dominio/catalogo.test.js` tiene 11 tests de `armarCatalogo`: las pestañas, la forma de cada tarjeta, `libres` que nunca baja de 0, como máximo dos fotos, el contenido del kit sumado por producto y los espacios ocultos.
  - `test/cliente/fechas.test.js` tiene 14 tests de `client/src/reserva/fechas.js` y `almacen.js`: los 14 días con fines de semana y feriados cerrados, las 18 franjas, las franjas que ya pasaron, la hora de Ecuador con un servidor en UTC, el formato del rango y la clave `cocoa.reserva`.
  - `test/cliente/navegacion.test.js` tiene 4 tests nuevos de `/catalogo`.
- **CA-08.9:** 10 capturas a 390 px en `docs/specs/08-catalogo-disponible/capturas/`, una por wireframe:
  - `fechas-vacia`, `fechas-retiro`, `fechas-lista` y `fechas-error`;
  - `catalogo-fechas` (cargando), `catalogo-unidades`, `catalogo-cantidad`, `catalogo-kits`, `catalogo-espacios` y `catalogo-vacia`.

  Supabase Auth y la API se simulan con `--simular` y los archivos de `docs/specs/08-catalogo-disponible/simulaciones/`. El rango guardado se pone con la nueva opción `--local`. En la simulación de `/api/horario`, el mar 8 dic es un feriado simulado, para que se vea «cerrado» dentro de los 14 días: los feriados reales (25 dic y 1 ene) quedan fuera de esa ventana.
  - La estructura, el orden y los textos coinciden con los wireframes.
  - El sábado, el domingo y el feriado se ven «cerrado». Las pestañas van en el orden de DD-08. La unidad en mantenimiento dice «mant.» y la ocupada, «en uso». El ítem por cantidad tiene «− 1 +» con «Hasta 13 libres en tus fechas.». Los espacios muestran «Sin foto».
  - No hay desplazamiento horizontal a 390 px.
- **Datos reales:** no se comprobó. Ver «Pendientes».

Archivos agregados o cambiados durante la implementación:

- `src/dominio/catalogo.js`: `armarCatalogo`, una función pura que arma las pestañas a partir de las filas de la base.
- `client/src/reserva/fechas.js`: días, franjas y formato del rango en hora de Ecuador, sin los métodos locales de `Date`.
- `client/src/reserva/memoria.js`: guarda en memoria la respuesta del catálogo que pidió «Tus fechas», para que el catálogo no la vuelva a pedir.
- `client/src/pantallas/Fechas.jsx` reemplaza a la `Fechas` provisional de `Provisionales.jsx`.
- `scripts/captura.js`:
  - opción `--local` para guardar valores en `localStorage` antes de abrir la página;
  - `--clic` busca primero el nombre exacto, también en pestañas (`role="tab"`).
- **Decisiones de pantalla que no estaban en los wireframes:**
  - Con un error de fechas, el recuadro «Tu reserva» se oculta.
  - Si el rango guardado ya no sirve al abrir el catálogo (por ejemplo, porque el retiro pasó), se muestra el mensaje de la API y «Cambiar fechas».
  - Mientras carga el horario, «Tus fechas» dice «Cargando el horario de la bodega…».

## Pendientes

- **Permisos de `service_role` en Supabase.** En el proyecto `rgpfrliyodnpnurmxztu`, `service_role` no tiene `SELECT` en `perfiles`, `products`, `assets`, `reservas`, `v_catalogo_estudiante`, `v_unidades_estudiante`, `v_kits`, `spaces`, `feriados` ni `configuracion_bodega`. Solo tiene `EXECUTE` en las funciones de la 005, que se le dio a mano. Como el proyecto no da permisos automáticos a las tablas nuevas, la API recibiría «permission denied» contra la base real, también en `requerirSesion`. Hace falta una migración propia que dé a `service_role` los permisos que usa la API. Hasta entonces, la fila «Datos reales» de la verificación queda sin comprobar.
