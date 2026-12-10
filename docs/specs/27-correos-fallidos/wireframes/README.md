# Wireframes · Spec 27 · Reintentar los correos y mostrar los que no salieron

Son para la Spec 27 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Cierran HU-5.1 con lo que quedó fuera del recorte del 2 dic (CA-5.1.3, S30): los correos que fallan se reintentan y, si siguen fallando, el admin los ve en el panel. Agregan un aviso arriba de Solicitudes (Specs 10, 19 y 20) y la pantalla «Correos sin enviar». Son pantallas del panel, con wireframes de celular (390 px) y, para el aviso y la lista, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Mensaje de error», «Mensaje de éxito», «Mensaje de carga», «Pantallas del producto · Admin» y «Tono de voz»).

**Datos de ejemplo:** dos correos sin enviar, la nueva solicitud de Bruno Andrade (para los admins) y la aprobación de Carla Mena (para ella), con las reservas de los wireframes de las Specs 20 y 25. Los nombres son inventados. La barra del panel tiene los cuatro enlaces de DD-21 (Spec 24).

## HU-5.1 · Avisar al admin de una nueva solicitud

Historia y criterios: [E5-notificaciones-y-documentos.md](../../../backlog/E5-notificaciones-y-documentos.md#hu-51--avisar-al-admin-de-una-nueva-solicitud). CA-5.1.1 y CA-5.1.2 ya los cubre la Spec 11.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Solicitudes con correos sin enviar | [bandeja-aviso-movil.svg](bandeja-aviso-movil.svg) · [bandeja-aviso-escritorio.svg](bandeja-aviso-escritorio.svg) | CA-5.1.3 |
| Correos sin enviar | [correos-movil.svg](correos-movil.svg) · [correos-escritorio.svg](correos-escritorio.svg) | CA-5.1.3 |
| Reintentando | [reintentando-movil.svg](reintentando-movil.svg) | CA-5.1.3 |
| Reintento con éxito | [reintento-ok-movil.svg](reintento-ok-movil.svg) | CA-5.1.3 |
| Reintento fallido | [reintento-fallido-movil.svg](reintento-fallido-movil.svg) | CA-5.1.3 |

El reintento automático («pasa el tiempo de reintento, se vuelve a intentar») no tiene pantalla: pasa en el servidor. Se ve en el contador «4 intentos» de cada correo.

### Decisiones

- **Por qué se guarda en la base de datos:** la API está en el plan gratis de Render, que la duerme cuando no hay tráfico, así que un reintento guardado en memoria se perdería. Cada correo que falla se guarda con su mensaje, sus intentos y la hora del siguiente.
- **Reintentos automáticos:**
  - hasta tres, a 1, 5 y 30 min del fallo anterior;
  - se lanzan al arrancar la API y en cualquier petición que atiende, cuando ya llegó la hora, sin frenar la respuesta (CA-5.1.2). Si la API está dormida, se reintenta al despertar;
  - después del cuarto intento fallido, el correo aparece en el panel.
- **Qué correos entran:** todos los que envía la API, es decir, nueva solicitud, aprobación, rechazo y el de seguridad (S30). Los de Supabase Auth (invitación y recuperación de clave) no pasan por la API y quedan fuera.
- **Aviso en Solicitudes:**
  - va arriba de los contadores, como mensaje de error: «2 correos no salieron después de 4 intentos.» (con 1: «1 correo no salió…») y el enlace «Ver correos sin enviar»;
  - sin correos sin enviar, no aparece;
  - lo ven todos los admins.
- **Pantalla «Correos sin enviar»** (`/admin/correos`):
  - arriba, «← Solicitudes», el título con el número, y la ayuda «Se reintentaron solos tres veces. Reintenta cuando el correo vuelva a funcionar. El texto del correo no se muestra aquí.»;
  - cada correo dice qué es («Nueva solicitud de Bruno Andrade», «Aprobación para Carla Mena», «Rechazo para…», «Reserva aprobada de Carla Mena»), para quién («los admins», «Carla Mena (estudiante)», «seguridad»), la reserva (rango) y «4 intentos · último jue 3 dic · 10:40»;
  - acciones: el secundario «Reintentar» y el enlace «Descartar», que lo saca de la lista sin enviarlo y sin confirmación;
  - van del más antiguo al más nuevo;
  - en el celular son tarjetas, y desde 1024 px una tabla con Correo, Para, Reserva, Intentos y Acciones, centrada en 1200 px;
  - sin correos: «Todos los correos salieron.» y el enlace «← Solicitudes».
- **Reintentar:**
  - mientras envía, el botón dice «Reintentando…», está deshabilitado y «Descartar» no se puede usar (DD-05);
  - si sale: «Se envió el correo de nueva solicitud de Bruno Andrade.» arriba, y la fila desaparece;
  - si falla: dentro de la fila, «El correo sigue sin salir. Vuelve a intentarlo más tarde o revisa la configuración del correo.», y el contador sube.
- **Datos personales:**
  - el mensaje guardado tiene correos y nombres, así que la tabla tiene RLS solo para el admin y la API la lee con la clave secreta;
  - el panel muestra qué es y para quién, nunca el texto ni la dirección de correo;
  - al enviarse o descartarse, el mensaje se borra;
  - la consola sigue sin escribir datos personales (Spec 11).
- **Fuera de estos wireframes:** la versión en inglés, que usa la misma estructura, y avisar por otro medio (por ejemplo, otro correo) que el correo no funciona.
- **Textos nuevos que no están en DESIGN.md:** el aviso, la pantalla «Correos sin enviar», sus acciones y mensajes, y cómo se nombra cada tipo de correo. Se agregan a DESIGN.md con la spec.
