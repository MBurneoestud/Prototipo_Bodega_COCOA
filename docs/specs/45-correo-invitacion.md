# Spec 45 · Avisar cuando no sale la invitación

- **Historia:** HU-1.2 · Crear una cuenta de estudiante (CA-1.2.1). **Alcance:** 2. **Reglas:** RN-01 a RN-03. **Supuestos:** S12. **Deuda:** DT-29.
- **Objetivo:** que, si Supabase Auth no puede enviar la invitación, el admin lea en «Nueva cuenta de estudiante» qué pasó, en vez de «Algo salió mal. Vuelve a intentarlo en unos minutos.».
- **Origen:** en la demo del 16 dic 2026, el alta de una cuenta real `@estud.usfq.edu.ec` desde Render falló dos veces. Los logs de Auth muestran `POST /invite` con 500 y el rechazo de Resend: `550 You can only send testing emails to your own email address` (DT-29). Supabase no creó el usuario ni la API guardó el perfil, pero la pantalla mostró el mensaje genérico, porque `src/routes/cuentas.js` lanza un `Error` común para cualquier fallo de `inviteUserByEmail`.
- **Sin pantallas nuevas:** el mensaje sale en el lugar del error general del formulario, que ya muestra `cuerpo.error` (`client/src/pantallas/Cuentas.jsx`). Sin wireframes.

### Reglas

**API (`src/routes/cuentas.js`, `POST /api/cuentas`)**

- **DEBE** reconocer como «no se pudo enviar el correo» la respuesta de `inviteUserByEmail` con `status` 500 y un mensaje que contiene «sending invite email» (sin importar mayúsculas), en una función `esCorreoNoEnviado(error)` junto a `esCorreoRegistrado`.
- **DEBE** reconocer como «demasiados correos» la respuesta con `code` `over_email_send_rate_limit` o `status` 429.
- **DEBE** responder, en el primer caso, **502** con `error` = «No pudimos enviar la invitación a <correo normalizado>. La cuenta no se creó. El servicio de correo todavía no puede escribir a estudiantes: avisa a quien administra el sistema.» y `codigo` = `correo_no_enviado`.
- **DEBE** responder, en el segundo caso, **429** con `error` = «Se enviaron demasiados correos en poco tiempo. La cuenta no se creó. Vuelve a intentarlo en una hora.» y `codigo` = `demasiados_correos`.
- **DEBE** escribir en la consola del servidor el `status`, el `code` y el mensaje de Supabase antes de responder, porque `manejarErrores` no registra un `ErrorApi`. Nada de eso va en la respuesta.
- **DEBE** dejar igual el resto: el 409 del correo repetido y el 500 genérico de cualquier otro fallo.
- **NO DEBE** guardar el perfil ni la carrera si la invitación falla: el orden actual ya lo cumple (la invitación va antes de los `insert`).
- **NO DEBE** traducir estos mensajes: las rutas de `/api/cuentas` siguen en español (Spec 42, DT-12).

**Frontend (`client/src/pantallas/Cuentas.jsx`)**

- **DEBE** mostrar el `error` de la respuesta en el mensaje de error del formulario y conservar los datos escritos, como ya hace con un error sin `detalles`. Si ya lo hace, no se toca el archivo.
- **NO DEBE** marcar el campo «Correo» en rojo: el correo está bien escrito; el que falla es el envío.

### Criterios de aceptación

- **CA-45.1:** DADO `inviteUserByEmail` que responde `{ status: 500, code: "unexpected_failure", message: "Error sending invite email" }`, CUANDO el admin crea la cuenta de `ana.perez@estud.usfq.edu.ec`, ENTONCES la API responde 502 con el mensaje de la regla, `codigo` = `correo_no_enviado`, sin `detalles`, y no inserta en `perfiles` ni en `perfiles_academicos`.
- **CA-45.2:** DADO `inviteUserByEmail` que responde `{ status: 429, code: "over_email_send_rate_limit" }`, CUANDO crea la cuenta, ENTONCES responde 429 con el mensaje de demasiados correos y no inserta nada.
- **CA-45.3:** DADO cualquiera de los dos casos, CUANDO la API responde, ENTONCES el cuerpo no contiene «gomail», «550», «Resend» ni el mensaje original de Supabase, y la consola del servidor sí lo tiene.
- **CA-45.4:** DADO `inviteUserByEmail` con otro error (`{ status: 500, message: "Database error" }`), CUANDO crea la cuenta, ENTONCES sigue respondiendo 500 con el mensaje genérico.
- **CA-45.5:** DADO el formulario lleno, CUANDO la API responde 502 con `correo_no_enviado`, ENTONCES el admin ve el mensaje arriba del formulario, con su icono, sin errores en los campos, y los datos escritos siguen ahí.
- **CA-45.6:** DADO la versión desplegada y Resend sin dominio (DT-29), CUANDO el admin crea la cuenta de un estudiante real, ENTONCES ve el mensaje de CA-45.1 y en Cuentas no aparece la cuenta.

### Verificación

| Criterio | Cómo se comprueba |
| --- | --- |
| CA-45.1 a CA-45.4 | `test/cuentas.test.js`, con el doble de Supabase devolviendo cada error de `inviteUserByEmail` |
| CA-45.5 | Captura con `npm run captura` (`--simular`, respuesta 502) a 390 px, en `docs/specs/45-correo-invitacion/capturas/` |
| CA-45.6 | Prueba manual en Render después de desplegar; anotar fecha y resultado en la spec |
| Todos | `npm test` en verde |

### Fuera de alcance

- Verificar un dominio en Resend para que la invitación llegue de verdad: depende de TI de la USFQ (S12, D8, DT-29).
- El mismo aviso al recuperar la clave (`/api/sesion/recuperar`): esa ruta responde igual exista o no la cuenta, para no revelar correos.
- Reenviar la invitación a una cuenta ya creada.

### Archivos

`src/routes/cuentas.js` · `test/cuentas.test.js` · `client/src/pantallas/Cuentas.jsx` (solo si hace falta) · `docs/specs/45-correo-invitacion.md`

### Resultado de la verificación

- `npm test`: 1288 pasan, 0 fallan. Los tests de CA-45.1 a CA-45.3 se escribieron primero y fallaron (4 en rojo) antes del código.
- `test/cuentas.test.js`, con el doble de Supabase:
  - **CA-45.1:** `{ status: 500, code: "unexpected_failure", message: "Error sending invite email" }` da 502 con el mensaje de la regla y `codigo` = `correo_no_enviado`, sin `detalles`, y sin inserts en `perfiles` ni en `perfiles_academicos`. También en mayúsculas («error SENDING INVITE EMAIL…»).
  - **CA-45.2:** `{ status: 429, code: "over_email_send_rate_limit" }`, solo el `code`, o solo `status` 429: los tres dan 429 con `demasiados_correos` y no insertan nada.
  - **CA-45.3:** con el mensaje real de la demo («…gomail: 550 You can only send testing emails… (Resend)»), el cuerpo no tiene «gomail», «550», «Resend» ni el mensaje original. La consola tiene el `status`, el `code` y el mensaje.
  - **CA-45.4:** `{ status: 500, message: "Database error" }` sigue dando 500 con «Algo salió mal…». El test que antes cubría «otro motivo» usaba «Error sending invite email», que desde esta spec es el caso de CA-45.1: ahora usa «Database error». El 409 del correo repetido sigue igual.
- **CA-45.5:** captura `docs/specs/45-correo-invitacion/capturas/correo-no-enviado-movil.png`, a 390 px, con `--simular` (`simulaciones/correo-no-enviado.json`, POST con 502). El mensaje sale arriba del formulario con su icono, sin campos en rojo, y los datos escritos siguen ahí. `Cuentas.jsx` no se tocó: ya mostraba `cuerpo.error` cuando no hay `detalles`.

### Pendientes

- **CA-45.6:** prueba manual en Render después de desplegar. Crear la cuenta de un estudiante real con Resend todavía sin dominio (DT-29), comprobar que sale el mensaje de CA-45.1 y que la cuenta no aparece en Cuentas, y anotar aquí la fecha y el resultado.
