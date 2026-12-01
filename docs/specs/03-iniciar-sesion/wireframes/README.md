# Wireframes · HU-1.1 · Iniciar sesión con el correo institucional

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-11--iniciar-sesión-con-el-correo-institucional). Estructura y textos de [DESIGN.md](../../../../DESIGN.md). Solo para celular: ninguna de estas pantallas es del panel admin.

| Estado | Archivo | Criterios |
| --- | --- | --- |
| Entrada | [entrada-movil.svg](entrada-movil.svg) | CA-1.1.3, CA-1.1.7 |
| Entrando | [entrando-movil.svg](entrando-movil.svg) | CA-1.1.1, CA-1.1.2 |
| Dominio no permitido | [error-dominio-movil.svg](error-dominio-movil.svg) | CA-1.1.4 |
| Datos incorrectos o cuenta inexistente | [error-datos-movil.svg](error-datos-movil.svg) | CA-1.1.5 |
| Cuenta bloqueada | [bloqueada-movil.svg](bloqueada-movil.svg) | CA-1.1.6 |
| Aviso de privacidad | [aviso-privacidad-movil.svg](aviso-privacidad-movil.svg) | CA-1.1.9 |
| Acceso denegado al panel | [sin-acceso-movil.svg](sin-acceso-movil.svg) | CA-1.1.8 |

**Destinos que no se dibujan:** CA-1.1.1 lleva a la pantalla de fechas del catálogo (HU-3.1) y CA-1.1.2 al «Panel de la bodega» (HU-4.1). Se dibujan en sus propias historias.

## Decisiones

Lo que estos wireframes deciden y los criterios no:

- **Textos de la pantalla:** título «Entra a la bodega», subtítulo «Usa tu correo institucional y tu clave.», campos «Correo institucional» y «Clave», botón primario «Entrar» y, mientras se envía, «Entrando…» (DD-05).
- **Ayuda del correo:** la de DESIGN.md, «Solo correos que terminan en @estud.usfq.edu.ec.», aunque los admins entran con `@usfq.edu.ec`. Así lo pide CA-1.1.4 para el mensaje de error.
- **Enlace «¿Olvidaste tu clave?»** debajo del botón. Lleva a HU-1.3 y no cuenta como registro público (CA-1.1.3).
- **Dominio no permitido:** el error va en el campo de correo, con borde marcado e icono, y se valida al enviar. El servidor también lo rechaza (RN-02).
- **Datos incorrectos:** un mensaje de error arriba del formulario, «El correo o la clave no son correctos. Revísalos y vuelve a intentarlo.». Es el mismo para una clave incorrecta y para un correo no dado de alta (CA-1.1.5). Se conserva el correo y se vacía la clave.
- **Cuenta bloqueada:** un mensaje de error arriba del formulario, «Tu cuenta está bloqueada hasta el viernes 18 de diciembre. Si crees que es un error, habla con la bodega.», con la fecha larga de DESIGN.md.
- **Aviso de privacidad:** es una pantalla completa, no un modal, con el título «Cómo usamos tus datos» y el botón primario «Entendido, continuar». La barra no tiene «Mis reservas», para que no se use el catálogo antes de ver el aviso. El texto del aviso queda pendiente (barras grises).
- **Acceso denegado:** título «No tienes acceso al panel de la bodega», texto «Esta sección es solo para los administradores.» y botón secundario «Ir al catálogo». Es la única acción, así que no hay botón primario.
- **Normalización del correo (CA-1.1.7):** no tiene estado propio. Va como anotación en «Entrada»: el correo se recorta y se pasa a minúsculas antes de enviarlo.

## Cobertura

Los nueve criterios aparecen en al menos un wireframe. CA-1.1.7 y la parte de CA-1.1.8 que toca la API no se ven en pantalla, así que van como anotaciones (punteadas) y se comprueban con tests en la spec.
