# Spec 02 · Validar el horario de una reserva en el dominio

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

#### Resultados (1 dic 2026)

| Criterio | Resultado |
| --- | --- |
| CA-02.1 a CA-02.10 | `npm test`: pasan los 28 tests de `test/dominio/horario.test.js` (37 en total con los de la spec 01). Además de los casos de cada criterio: milisegundos distintos de 0, feriado en `inicio`, un instante cuyo día UTC no es el de Ecuador, el mensaje de horario con las horas de un horario especial, una fecha imposible (`2026-02-30`), valores que no son texto y un campo con varios problemas a la vez. |
| Independencia de la zona (S36) | El `grep` no devuelve nada (código de salida 1). `TZ=Asia/Tokyo npm test` y `TZ=Pacific/Kiritimati npm test` (UTC+14): pasan los 37 tests. |
| Alcance | El diff solo tiene `src/dominio/horario.js`, su test y esta spec. |

### Archivos

`src/dominio/horario.js` · `test/dominio/horario.test.js`

### Pendientes

- **Varios errores en un mismo campo:** la spec no dice si se informa uno o todos. Se devuelve un error por cada regla que falla, en el orden de la spec (por ejemplo, sábado a las 17:15 da franja, horario y fin de semana). Si la pantalla de fechas necesita solo el primero, puede tomar el primer error de cada campo.
- **Domingo = 7:** la spec define lunes = 1; se usa la numeración ISO (domingo = 7) para los `dias` de un horario especial.
- **Lectura de la fecha:** el texto se interpreta con una expresión regular y `Date.UTC`, no con `Date.parse`, para rechazar fechas imposibles (`2026-02-30`) igual en cualquier versión de Node.
- **RN-08:** la bodega atiende hasta las 17:20, pero el último turno es a las 17:00; el mensaje usa las horas del `horario` (08:30 a 17:00), como el selector de hora de DESIGN.md.
- **`ahora` o `finSemestre` mal formados:** si `ahora` no es un `Date` o `finSemestre` no es `AAAA-MM-DD`, esa regla no se aplica (no lanza excepción). Quien llame a la función debe pasarlos bien.
