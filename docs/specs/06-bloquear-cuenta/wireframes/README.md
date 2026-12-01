# Wireframes · HU-1.4 · Bloquear o dar de baja una cuenta

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-14--bloquear-o-dar-de-baja-una-cuenta). Estructura y textos de [DESIGN.md](../../../../DESIGN.md). Estos wireframes parten de la pantalla «Cuentas» de la [spec 04](../../04-crear-cuenta/wireframes/README.md). El formulario de alta no cambia y aquí aparece plegado, como referencia.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Lista con estados | [lista-movil.svg](lista-movil.svg) · [lista-escritorio.svg](lista-escritorio.svg) | CA-1.4.1, CA-1.4.3, CA-1.4.4 |
| Bloquear cuenta | [bloquear-movil.svg](bloquear-movil.svg) · [bloquear-escritorio.svg](bloquear-escritorio.svg) | CA-1.4.1 |
| Fecha no válida | [error-fecha-movil.svg](error-fecha-movil.svg) | CA-1.4.2 |
| Cuenta bloqueada | [bloqueada-movil.svg](bloqueada-movil.svg) · [bloqueada-escritorio.svg](bloqueada-escritorio.svg) | CA-1.4.1, CA-1.4.5 |
| Bloqueo quitado | [desbloqueada-movil.svg](desbloqueada-movil.svg) | CA-1.4.3 |
| Confirmar la baja | [confirmar-baja-movil.svg](confirmar-baja-movil.svg) | CA-1.4.4 |
| Cuenta dada de baja | [dada-de-baja-movil.svg](dada-de-baja-movil.svg) | CA-1.4.4, CA-1.4.5 |
| El estudiante pierde la sesión | [sesion-cerrada-movil.svg](sesion-cerrada-movil.svg) | CA-1.4.5 |

## Decisiones

Lo que estos wireframes deciden y los criterios no:

- **Estado de cada cuenta:** cada fila o tarjeta lleva una etiqueta de estado con texto: «Activa», «Bloqueada hasta el vie 18 dic» o «Dada de baja». Una cuenta con un bloqueo cuya fecha ya pasó se muestra como «Activa», sin que el admin haga nada (CA-1.4.1).
- **Acciones según el estado:**
  - **Activa:** botón secundario «Bloquear» y enlace «Dar de baja».
  - **Bloqueada:** botón secundario «Quitar bloqueo» y enlace «Dar de baja».
  - **Dada de baja:** sin acciones.

  En la pantalla no hay ningún botón primario nuevo: el único sigue siendo «Crear cuenta».
- **Escritorio:** la tabla va a todo el ancho, debajo del formulario de alta, con las columnas Nombre, Correo, Sem., Estado y Acciones. Así cambia la disposición de la spec 04, que ponía la tabla al lado del formulario: con el estado y las acciones, la tabla ya no cabe en esa columna.
- **Bloquear** abre una pantalla propia, no un panel dentro de la lista, para que quede un solo botón primario a la vista:
  - Título «Bloquear la cuenta de <nombre>» y, debajo, el correo y el semestre.
  - Campo de fecha «Bloqueada hasta», con la ayuda «Desde el día siguiente puede volver a entrar. Regla de la bodega: 1 día de retraso = 2 semanas sin sistema.» (RN-07).
  - Botón primario «Bloquear» y secundario «Cancelar». En escritorio, además, una miga de pan «Cuentas › Bloquear».
- **Fecha no válida (CA-1.4.2):**
  - Sin fecha → «Elige hasta qué fecha queda bloqueada.»
  - Fecha pasada → «Elige una fecha que todavía no haya pasado.»

  Hoy es una fecha válida. Se valida también en el servidor.
- **Cuenta bloqueada:** se vuelve a la lista con el mensaje de éxito «Bloqueamos la cuenta de <nombre> hasta el viernes 18 de diciembre. Desde el sábado 19 puede volver a entrar.» (DD-06).
- **Quitar el bloqueo** no pide confirmación, porque no hace daño y se puede volver a bloquear. Mensaje: «Quitamos el bloqueo de <nombre>. Ya puede entrar.»
- **La baja es definitiva en el MVP:** no hay «Reactivar». Para cuidarla, hay una pantalla de confirmación:
  - Título «¿Dar de baja esta cuenta?».
  - **El correo va resaltado** en un recuadro de borde grueso, con la etiqueta «Correo de la cuenta» y el correo en 20 px y negrita. Debajo van el nombre y el semestre.
  - El texto «Ya no va a poder entrar. Sus reservas pasadas se conservan para la bodega.» y, en negrita, «La baja no se puede deshacer.».
  - Botón primario «Dar de baja esta cuenta» y secundario «Cancelar».
- **Cuenta dada de baja:** el mensaje nombra el correo, «Dimos de baja la cuenta de <correo>. Sus reservas pasadas se conservan.». La fila queda gris, con la etiqueta «Dada de baja» y sin acciones.
- **El estudiante pierde la sesión (CA-1.4.5):** su siguiente llamada a la API responde 403. Entonces el cliente cierra la sesión y lo lleva a `/entrar` con el mensaje de la API. Hay dos mensajes, según el caso:
  - **Bloqueada:** el mensaje de la spec 03.
  - **Dada de baja:** «Tu cuenta ya no está activa. Si crees que es un error, habla con la bodega.». Es el mismo mensaje que ve al intentar entrar después de la baja. No revela nada nuevo, porque la persona ya sabe que su cuenta existe.

## Cobertura

Los cinco criterios aparecen en al menos un wireframe. Hay tres partes que no se ven en pantalla, así que van como anotaciones y se comprueban con tests en la spec:

- Que un estudiante bloqueado no pueda **enviar solicitudes** (CA-1.4.1).
- Que sus **reservas pasadas** se conserven después de la baja (CA-1.4.4).
- Que la **siguiente acción en la API** se rechace (CA-1.4.5).
