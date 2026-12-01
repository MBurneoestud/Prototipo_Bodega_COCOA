# Wireframes · HU-1.3 · Restablecer la clave

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-13--restablecer-la-clave). Estructura y textos de [DESIGN.md](../../../../DESIGN.md). Son pantallas del estudiante, solo para el celular. Siguen el patrón de la entrada (spec 03) y de crear la clave (spec 04).

| Estado | Archivo | Criterios |
| --- | --- | --- |
| Pedir el enlace | [pedir-enlace-movil.svg](pedir-enlace-movil.svg) | CA-1.3.1 |
| Enviando | [enviando-movil.svg](enviando-movil.svg) | CA-1.3.1 |
| Revisa tu correo | [revisa-correo-movil.svg](revisa-correo-movil.svg) | CA-1.3.1, CA-1.3.2 |
| Correo no válido | [error-correo-movil.svg](error-correo-movil.svg) | RN-02 |
| Nueva clave | [nueva-clave-movil.svg](nueva-clave-movil.svg) | CA-1.3.3 |
| Clave no válida | [error-clave-movil.svg](error-clave-movil.svg) | CA-1.3.3 |
| Enlace que ya no sirve | [enlace-vencido-movil.svg](enlace-vencido-movil.svg) | CA-1.3.3 |

## Decisiones

Lo que estos wireframes deciden y los criterios no:

- **Pedir el enlace (`/recuperar`):** se llega desde «¿Olvidaste tu clave?» de la spec 03. Título «Restablece tu clave», texto «Te enviamos un enlace a tu correo para crear una clave nueva.», campo «Correo institucional» con la ayuda de siempre, botón primario «Enviar enlace» (mientras se envía, «Enviando enlace…», DD-05) y el enlace «Volver a entrar».
- **Correo no válido:** se valida antes de pedir nada, con los mismos textos que en la entrada: vacío → «Escribe tu correo institucional.»; un dominio que no es de la USFQ → «Usa tu correo que termina en @estud.usfq.edu.ec.» (RN-02). El correo se normaliza igual que al entrar (CA-1.1.7).
- **Revisa tu correo:** es un mensaje de éxito, sin decir si la cuenta existe: «Si hay una cuenta con <correo>, te enviamos un enlace para crear una clave nueva. Revisa tu bandeja de entrada y la carpeta de correo no deseado.». Debajo va el botón secundario «Volver a entrar». Se muestra igual cuando el correo no tiene cuenta (CA-1.3.2) y cuando se vuelve a pedir antes de que pase un minuto (el límite de Supabase), para no revelar nada.
- **Nueva clave:** pantalla completa con el título «Crea una clave nueva», el texto «Con ella vas a entrar a la bodega desde ahora.», el correo de la cuenta en un campo fijo, «Clave nueva» (con la ayuda «Al menos 8 caracteres.»), «Repite la clave» y el botón primario «Guardar clave».
- **Después de guardar:** se entra directo, porque el enlace ya abrió la sesión. Se sigue el flujo de la spec 03: aviso de privacidad si no lo ha visto y, si no, fechas. La clave anterior y el enlace dejan de servir (S42).
- **Clave no válida:** las mismas reglas y textos que en la spec 04: «Usa al menos 8 caracteres.» y «Las claves no coinciden.». Las dos claves se vacían y el enlace sigue sirviendo.
- **Enlace que ya no sirve:** título «Este enlace ya no sirve», texto «Puede que ya lo hayas usado o que haya vencido.» y el botón secundario «Pedir otro enlace», que lleva a `/recuperar`. A diferencia de la invitación (spec 04), aquí el estudiante puede pedir otro enlace sin pasar por la bodega. No dice a qué correo pertenecía.

## Cobertura

Los tres criterios aparecen en al menos un wireframe. Hay dos partes de los criterios que no se ven en pantalla y se comprueban en la spec, con tests y una prueba con un correo real:

- **CA-1.3.2:** que no se envíe nada cuando el correo no tiene cuenta. Lo garantiza Supabase Auth.
- **CA-1.3.3:** que la clave anterior deje de servir y que el enlace sirva una sola vez.
