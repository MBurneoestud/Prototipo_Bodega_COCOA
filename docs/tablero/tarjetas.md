# Tarjetas del tablero «Bodega COCOA»

Archivo de carga para la skill `/tablero`. Cada tarjeta empieza con `## ` y una línea `Lista:`. En «Por hacer», el orden es la prioridad. Las specs se numeran en orden (Spec 01, 02…); la siguiente spec usa el número siguiente al mayor de este archivo.

Las historias del Backlog tienen sus criterios en `docs/backlog/`. Para pasar una historia a «Por hacer»: si tiene pantallas, `/wireframes HU-x.y`; después se escribe su spec aquí, con el formato de las specs de abajo, y se ejecuta `/tablero`.

## Spec 01 · Base del proyecto: API, cliente y tokens
Lista: Por hacer

- **Historia:** transversal (alcance 31; base de todas las historias). **Reglas:** AGENTS.md; DD-02.
- **Objetivo:** dejar listo el esqueleto que usan todas las specs: la API Express con su formato de errores, el cliente React + Vite con los tokens de DESIGN.md, y la conexión a Supabase inyectable para probar sin red.

### Reglas

- **DEBE** crear `src/app.js` con `crearApp({ supabase })`, que devuelve la app Express 5 sin llamar a `listen`, con `express.json()` y todas las rutas bajo `/api`.
- **DEBE** exponer `GET /api/salud`, que responde 200 con `{ "estado": "ok" }` sin tocar Supabase.
- **DEBE** crear `src/errores.js` con la clase `ErrorApi(status, mensaje, detalles)` y el middleware `manejarErrores`. Formato de toda respuesta de error: `{ "error": "<mensaje para la persona>", "detalles": { "<campo>": "<mensaje>" } }`, con `detalles` solo cuando hay errores por campo.
- **DEBE** responder 404 con `{ "error": "No encontramos esa ruta." }` a cualquier ruta desconocida bajo `/api`.
- **DEBE** responder 500 con `{ "error": "Algo salió mal. Vuelve a intentarlo en unos minutos." }` ante un error inesperado, sin pila, sin mensajes internos ni datos de Supabase. El error completo se escribe en la consola del servidor.
- **DEBE** responder 400 con `{ "error": "El cuerpo de la petición no es un JSON válido." }` si el JSON del cuerpo está mal formado.
- **DEBE** crear `src/index.js`, que lee `SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `PORT` (por defecto 3000) del entorno con `dotenv`, crea el cliente con `@supabase/supabase-js`, se lo pasa a `crearApp` y arranca el servidor. Si falta `SUPABASE_URL` o `SUPABASE_SECRET_KEY`, termina con código 1 y un mensaje que nombra la variable que falta, sin mostrar valores.
- **DEBE** crear `.env.example` con `SUPABASE_URL=`, `SUPABASE_SECRET_KEY=` y `PORT=3000`, sin valores reales, y `client/.env.example` con `VITE_SUPABASE_URL=` y `VITE_SUPABASE_PUBLISHABLE_KEY=`.
- **DEBE** crear `client/` con React + Vite: un proxy de `/api` a `http://localhost:3000` en `vite.config.js`; `client/src/styles/tokens.css` con el bloque de «Tokens en CSS» de DESIGN.md copiado sin cambios; e importarlo una sola vez, en `client/src/main.jsx` (DD-02).
- **DEBE** crear `client/src/textos/es.js` con los textos de la interfaz y una función `texto(clave)` en `client/src/textos/index.js`; ningún componente escribe textos de interfaz directamente (DESIGN.md, «Datos y textos»).
- **DEBE** mostrar en `client/src/App.jsx` una página mínima con la barra superior negra y el texto «Bodega COCOA», usando solo variables de `tokens.css`, y que llame a `/api/salud`: si responde, no muestra nada más; si falla, muestra «No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.»
- **DEBE** agregar `express`, `@supabase/supabase-js` y `dotenv` como dependencias de la API.
- **NO DEBE** poner la clave secreta de Supabase en `client/` ni en variables `VITE_*`.
- **NO DEBE** agregar librerías de UI ni de CSS, ni el archivo de la fuente NEXA (pendiente en DESIGN.md).
- **NO DEBE** crear tablas, migraciones ni pantallas de login o catálogo.
- **NO DEBE** conectarse a Supabase en los tests.

### Criterios de aceptación

- **CA-01.1:** DADO la app creada con un `supabase` falso, CUANDO se pide `GET /api/salud`, ENTONCES responde 200 con `{ "estado": "ok" }` y el doble de Supabase no recibe ninguna llamada.
- **CA-01.2:** DADO la app, CUANDO se pide `GET /api/no-existe`, ENTONCES responde 404 con `{ "error": "No encontramos esa ruta." }`.
- **CA-01.3:** DADO una ruta que lanza `new ErrorApi(400, "Revisa los datos.", { correo: "Falta el correo." })`, CUANDO se pide, ENTONCES responde 400 con `{ "error": "Revisa los datos.", "detalles": { "correo": "Falta el correo." } }`.
- **CA-01.4:** DADO una ruta que lanza `new Error("relation \"reservas\" does not exist")`, CUANDO se pide, ENTONCES responde 500 con el mensaje genérico y el cuerpo no contiene «relation», «reservas» ni «stack».
- **CA-01.5:** DADO un `POST` con el cuerpo `{"a":` y `Content-Type: application/json`, CUANDO llega a la API, ENTONCES responde 400 con el mensaje del JSON no válido.
- **CA-01.6:** DADO el entorno sin `SUPABASE_SECRET_KEY`, CUANDO se ejecuta `node src/index.js`, ENTONCES termina con código 1 y un mensaje que nombra `SUPABASE_SECRET_KEY`.
- **CA-01.7:** DADO `client/`, CUANDO se buscan colores (`#`, `rgb(`) en los `.css` y `.jsx` fuera de `tokens.css`, ENTONCES no hay ninguno, y `tokens.css` se importa una sola vez.
- **CA-01.8:** DADO la API y el cliente corriendo, CUANDO se abre http://localhost:5173 a 390 px, ENTONCES se ve la barra negra con «Bodega COCOA», sin desplazamiento horizontal; y con la API apagada, se ve el mensaje de conexión.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-01.1 a CA-01.5 | Tests en `test/app.test.js` (la app escucha en un puerto libre y se le hacen peticiones con `fetch`) |
| CA-01.6 | Test en `test/index.test.js` que ejecuta `src/index.js` en un proceso hijo con un entorno sin la variable |
| CA-01.7 | `grep -rnE "#[0-9a-fA-F]{3,8}\b\|rgb\(" client/src --include=*.css --include=*.jsx` solo encuentra `tokens.css`; `grep -rn "tokens.css" client/src` da una línea |
| CA-01.8 | Capturas con `npm run captura` a 390 px, con la API encendida y apagada, en `docs/specs/01-base-del-proyecto/capturas/` |
| Alcance | Revisión del diff: sin migraciones ni pantallas de login o catálogo |

### Archivos

`src/app.js` · `src/errores.js` · `src/index.js` · `test/app.test.js` · `test/index.test.js` · `.env.example` · `package.json` · `client/` (Vite, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/styles/tokens.css`, `src/textos/`, `.env.example`)

## Spec 02 · Validar el horario de una reserva en el dominio
Lista: Por hacer

- **Historia:** HU-3.1 · Elegir las fechas primero (backlog de E3, CA-3.1.2 a CA-3.1.8). **Reglas:** RN-08, RN-09, RN-10, RN-11, RN-14, RN-15. **Supuestos:** S36, S37.
- **Objetivo:** las reglas de horario de una reserva se comprueban en una función pura de `src/dominio/`, que usarán la API y la base de datos antes de guardar cualquier reserva.

### Reglas

- **DEBE** crear `src/dominio/horario.js` con `HORARIO_GENERAL` (`{ dias: [1, 2, 3, 4, 5], desde: "08:30", hasta: "17:00", franjaMin: 30 }`, lunes = 1) y `validarRango(rango, contexto)`.
- **DEBE** recibir en `rango` `{ inicio, fin }` como texto ISO 8601 con zona (por ejemplo `"2026-12-03T09:00:00-05:00"` o `"2026-12-03T14:00:00Z"`), y en `contexto` `{ ahora, horario, feriados, finSemestre }`: `ahora` es un `Date`; `horario` es opcional (por defecto `HORARIO_GENERAL`, RN-11); `feriados` es una lista de fechas `"AAAA-MM-DD"`; `finSemestre` es una fecha `"AAAA-MM-DD"` opcional.
- **DEBE** devolver una lista de errores `{ campo: "inicio" | "fin" | "rango", mensaje }`, vacía si el rango es válido.
- **DEBE** calcular día, fecha y hora de `inicio` y `fin` en `America/Guayaquil` con `Intl.DateTimeFormat`, sin usar los métodos locales de `Date` (`getHours`, `getDay`, `getDate`…), para que el resultado no dependa de la zona del servidor (S36).
- **DEBE** aplicar estas reglas a `inicio` y a `fin` por separado, cada una con su mensaje exacto:
  - Fecha no válida o sin zona → «Elige una fecha y hora válidas.»
  - Minutos que no son 00 ni 30, o segundos distintos de 0 (RN-09) → «Elige una hora en punto o y media.»
  - Antes de `desde` o después de `hasta` (RN-08) → «La bodega atiende de 08:30 a 17:00.» (con las horas del `horario` recibido).
  - Día fuera de `dias` (RN-10) → «La bodega no atiende los fines de semana.»
  - Feriado (RN-10) → «La bodega no atiende ese día porque es feriado.»
- **DEBE** aplicar estas reglas al rango, con `campo: "rango"`:
  - `fin` igual o anterior a `inicio` → «La devolución tiene que ser después del retiro.»
  - `inicio` anterior a `ahora` (RN-15 no pide anticipación, pero no se reserva en el pasado) → «Elige un retiro que todavía no haya pasado.»
  - Fecha de `fin` en Ecuador posterior a `finSemestre` (RN-14, S37) → «Puedes reservar hasta el <día> <d> de <mes>.», con la fecha larga de DESIGN.md (p. ej., «hasta el viernes 18 de diciembre»).
- **NO DEBE** leer la base de datos, el reloj del sistema ni variables de entorno: todo llega por parámetros.
- **NO DEBE** tocar `src/routes/`, `client/` ni `supabase/`.

### Criterios de aceptación

- **CA-02.1 (CA-3.1.1):** DADO `jue 3 dic 2026 · 09:00 – vie 4 dic · 17:00` en Ecuador y `ahora` el 30 nov, CUANDO se valida, ENTONCES no hay errores.
- **CA-02.2 (CA-3.1.2):** DADO un inicio a las 09:15 o a las 09:00:30, CUANDO se valida, ENTONCES hay un error en `inicio` con «Elige una hora en punto o y media.»
- **CA-02.3 (CA-3.1.3):** DADO un inicio a las 08:00 o un fin a las 17:30, CUANDO se valida, ENTONCES hay un error en ese campo con «La bodega atiende de 08:30 a 17:00.»; y 08:30 y 17:00 son válidas.
- **CA-02.4 (CA-3.1.4):** DADO un inicio el `sáb 5 dic` o un fin el `dom 6 dic`, CUANDO se valida, ENTONCES hay un error de fin de semana en ese campo; y DADO `feriados: ["2026-12-25"]` y un fin el `vie 25 dic`, ENTONCES hay un error de feriado en `fin`.
- **CA-02.5 (CA-3.1.5):** DADO un fin igual al inicio o anterior a él, CUANDO se valida, ENTONCES hay un error en `rango`.
- **CA-02.6 (CA-3.1.6):** DADO `ahora` el miércoles 2 dic a las 22:00 en Ecuador, CUANDO se valida `jue 3 dic · 08:30 – 10:00`, ENTONCES no hay errores; y un inicio el miércoles 2 dic a las 16:00 da el error de retiro pasado.
- **CA-02.7 (CA-3.1.7):** DADO `finSemestre: "2026-12-18"`, CUANDO el fin es el `lun 21 dic`, ENTONCES hay un error en `rango` con «Puedes reservar hasta el viernes 18 de diciembre.»; y un fin el `vie 18 dic · 17:00` es válido.
- **CA-02.8 (CA-3.1.8):** DADO `"2026-12-03T22:00:00Z"` (17:00 en Ecuador) como fin, CUANDO se valida, ENTONCES es válido; y `"2026-12-03T13:00:00Z"` (08:00 en Ecuador) como inicio da el error de horario.
- **CA-02.9 (RN-11):** DADO `horario: { dias: [1,2,3,4,5,6], desde: "07:00", hasta: "22:00", franjaMin: 30 }`, CUANDO se valida un inicio el `sáb 5 dic · 07:00`, ENTONCES es válido.
- **CA-02.10:** DADO `inicio: "mañana"`, o `"2026-12-03T09:00:00"` sin zona, CUANDO se valida, ENTONCES hay un error en `inicio` con «Elige una fecha y hora válidas.», sin lanzar excepciones.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-02.1 a CA-02.10 | Tests en `test/dominio/horario.test.js` |
| Independencia de la zona (S36) | `grep -nE "get(Hours\|Minutes\|Day\|Date\|Month\|FullYear)\(" src/dominio/horario.js` no devuelve nada |
| Alcance | Revisión del diff: solo `src/dominio/horario.js` y su test |

### Archivos

`src/dominio/horario.js` · `test/dominio/horario.test.js`

## HU-1.1 · Iniciar sesión con el correo institucional
Lista: Backlog

E1 · Cuentas y acceso. Criterios CA-1.1.1 a CA-1.1.9 en `docs/backlog/E1-cuentas-y-acceso.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-1.2 · Crear una cuenta de estudiante
Lista: Backlog

E1 · Cuentas y acceso. Criterios CA-1.2.1 a CA-1.2.6 en `docs/backlog/E1-cuentas-y-acceso.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-1.3 · Restablecer la clave
Lista: Backlog

E1 · Cuentas y acceso. Criterios CA-1.3.1 a CA-1.3.3 en `docs/backlog/E1-cuentas-y-acceso.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-1.4 · Bloquear o dar de baja una cuenta
Lista: Backlog

E1 · Cuentas y acceso. Criterios CA-1.4.1 a CA-1.4.5 en `docs/backlog/E1-cuentas-y-acceso.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.1 · Ver el catálogo por pestañas
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.1.1 a CA-2.1.8 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.2 · Mantener productos y unidades
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.2.1 a CA-2.2.6 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.3 · Mantener kits
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.3.1 a CA-2.3.3 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.4 · Mantener espacios
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.4.1 a CA-2.4.4 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-2.5 · Cargar el catálogo demo
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.5.1 y CA-2.5.2 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. El catálogo completo se carga con la importación desde el Excel (HU-2.7, S46).

## HU-2.6 · Configurar horarios y feriados
Lista: Backlog

E2 · Catálogo e inventario. Criterios CA-2.6.1 a CA-2.6.5 en `docs/backlog/E2-catalogo-e-inventario.md`. 2 dic: Must. Usa el dominio de la Spec 02. Tiene pantallas: pasa por `/wireframes`.

## HU-2.7 · Importar el catálogo desde el Excel
Lista: Backlog

E2 · Catálogo e inventario. Criterios parciales CA-2.7.1 a CA-2.7.6 en `docs/backlog/E2-catalogo-e-inventario.md`. Después del 2 dic (S31, S46). Falta el formato del Excel y las respuestas del cliente a la revisión de catálogos. Tiene pantallas: pasa por `/wireframes`.

## HU-3.1 · Elegir las fechas primero
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.1.1 a CA-3.1.8 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. La validación del dominio es la Spec 02; falta la pantalla «Tus fechas»: pasa por `/wireframes`.

## HU-3.2 · Ver lo disponible en mis fechas
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.2.1 a CA-3.2.7 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Necesita antes la migración de reservas. Tiene pantallas: pasa por `/wireframes`.

## HU-3.3 · Armar el carrito
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.3.1 a CA-3.3.8 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-3.4 · Enviar la solicitud
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.4.1 a CA-3.4.6 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-3.5 · Ver mis reservas
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.5.1 a CA-3.5.4 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Must (S29). Tiene pantallas: pasa por `/wireframes`.

## HU-3.6 · Cancelar mi reserva
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.6.1 a CA-3.6.5 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Should, entra. Tiene pantallas: pasa por `/wireframes`.

## HU-3.7 · Leer las políticas de la bodega
Lista: Backlog

E3 · Reserva del estudiante. Criterios CA-3.7.1 y CA-3.7.2 en `docs/backlog/E3-reserva-del-estudiante.md`. 2 dic: Should, entra. Falta el texto de las políticas del cliente.

## HU-4.1 · Ver las solicitudes pendientes
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.1.1 a CA-4.1.5 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.2 · Modificar una reserva
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.2.1 a CA-4.2.6 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.3 · Aprobar o rechazar una reserva
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.3.1 a CA-4.3.6 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. El choque se valida de forma atómica en la base de datos (S35). Tiene pantallas: pasa por `/wireframes`.

## HU-4.4 · Marcar el retiro, la devolución y el no retiro
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.4.1 a CA-4.4.5 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Must. Tiene pantallas: pasa por `/wireframes`.

## HU-4.5 · Reservar para un profesor
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.5.1 a CA-4.5.4 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Should, entra. Tiene pantallas: pasa por `/wireframes`.

## HU-4.6 · Ver el perfil del estudiante
Lista: Backlog

E4 · Gestión de reservas. Criterios CA-4.6.1 a CA-4.6.3 en `docs/backlog/E4-gestion-de-reservas.md`. 2 dic: Should, parcial. Tiene pantallas: pasa por `/wireframes`.

## HU-4.7 · Registrar incidencias
Lista: Backlog

E4 · Gestión de reservas. Por refinar: faltan criterios. 2 dic: Should, parcial.

## HU-4.8 · Ver el score del estudiante
Lista: Backlog

E4 · Gestión de reservas. Por refinar; el cliente valida la fórmula (S4, S22). Después del 2 dic.

## HU-5.1 · Avisar al admin de una nueva solicitud
Lista: Backlog

E5 · Notificaciones. Criterios CA-5.1.1 a CA-5.1.3 en `docs/backlog/E5-notificaciones-y-documentos.md`. 2 dic: Must.

## HU-5.2 · Avisar al estudiante de la aprobación o el rechazo
Lista: Backlog

E5 · Notificaciones. Criterios CA-5.2.1 a CA-5.2.4 en `docs/backlog/E5-notificaciones-y-documentos.md`. 2 dic: Must.

## HU-5.3 · Enviar la reserva aprobada a seguridad
Lista: Backlog

E5 · Notificaciones. Por refinar: faltan criterios. 2 dic: Should, parcial.

## HU-5.4 · Recordatorio y aviso de retraso
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.

## HU-5.5 · Resumen diario al admin
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.

## HU-5.6 · Reporte semestral
Lista: Backlog

E5 · Notificaciones. Por refinar. Después del 2 dic.
