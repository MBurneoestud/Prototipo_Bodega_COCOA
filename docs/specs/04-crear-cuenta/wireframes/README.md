# Wireframes · HU-1.2 · Crear una cuenta de estudiante

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-12--crear-una-cuenta-de-estudiante). Estructura y textos de [DESIGN.md](../../../../DESIGN.md). La pantalla «Cuentas» es del panel admin: tiene versión de escritorio en sus dos estados principales. Las pantallas de la clave son del estudiante y solo existen para el celular.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Formulario de alta | [alta-movil.svg](alta-movil.svg) · [alta-escritorio.svg](alta-escritorio.svg) | CA-1.2.1, CA-1.2.6 |
| Creando | [creando-movil.svg](creando-movil.svg) | CA-1.2.1 |
| Cuenta creada | [creada-movil.svg](creada-movil.svg) · [creada-escritorio.svg](creada-escritorio.svg) | CA-1.2.1 |
| Dominio no válido | [error-dominio-movil.svg](error-dominio-movil.svg) | CA-1.2.2 |
| Cuenta repetida | [error-repetida-movil.svg](error-repetida-movil.svg) | CA-1.2.3 |
| Faltan datos | [error-faltan-datos-movil.svg](error-faltan-datos-movil.svg) | CA-1.2.4 |
| Semestre no válido | [error-semestre-movil.svg](error-semestre-movil.svg) | CA-1.2.4 |
| Crear tu clave (estudiante) | [crear-clave-movil.svg](crear-clave-movil.svg) | CA-1.2.1, CA-1.2.5 |
| Clave no válida (estudiante) | [error-clave-movil.svg](error-clave-movil.svg) | CA-1.2.5 |
| Enlace que ya no sirve (estudiante) | [enlace-vencido-movil.svg](enlace-vencido-movil.svg) | CA-1.2.5 |

## Decisiones

Lo que estos wireframes deciden y los criterios no:

- **Navegación del panel:** la barra tiene los enlaces «Solicitudes» y «Cuentas», y el activo va en negrita y subrayado. En escritorio, además, «Panel de la bodega» y la fecha (DESIGN.md). Esta decisión quedó registrada como DD-10 en el PRD (§10) y en DESIGN.md.
- **La pantalla «Cuentas»** tiene el formulario «Nueva cuenta de estudiante» y la lista «Estudiantes (n)», con nombre, correo y semestre, la cuenta más reciente primero. En escritorio: formulario a la izquierda y tabla a la derecha. En el celular: formulario arriba y tarjetas debajo. La lista es de solo lectura: bloquear y dar de baja llegan con HU-1.4.
- **Semestre:** campo numérico libre, con la ayuda «Solo el número, por ejemplo 5.». Acepta un entero de 1 en adelante, sin máximo. Si no, muestra «Escribe el semestre como un número entero, por ejemplo 5.». En la lista se muestra como «5.º semestre», como en el brand board. Falta confirmar con el cliente cuántos semestres tiene la carrera y cómo se registra a quien está en tesis.
- **Textos del formulario:** el botón primario dice «Crear cuenta» y, mientras se envía, «Creando cuenta…» (DD-05). Los errores por dato faltante son «Escribe el correo institucional.», «Escribe el nombre.» y «Escribe el semestre.», y se marcan todos a la vez.
- **Dominio no válido:** el error va en el campo de correo, «El estudiante necesita un correo que termine en @estud.usfq.edu.ec.». Es el mismo para `@gmail.com` y para `@usfq.edu.ec` (RN-02, RN-03). Se conservan los datos escritos.
- **Cuenta repetida:** el error va en el campo de correo, «Ya existe una cuenta con ana.perez@estud.usfq.edu.ec.», con el correo ya normalizado. No se crea otra cuenta ni se reenvía la invitación.
- **Cuenta creada:** un mensaje de éxito arriba del formulario, «Creamos la cuenta de Ana Pérez. Le enviamos una invitación a ana.perez@estud.usfq.edu.ec para que cree su clave.» (DD-06). El formulario queda vacío y la cuenta aparece primera en la lista.
- **Crear tu clave:** pantalla completa con el título «Crea tu clave», el correo de la cuenta en un campo fijo, «Clave» (ayuda «Al menos 8 caracteres.»), «Repite la clave» y el botón primario «Guardar clave». Al guardar, se inicia la sesión y sigue el flujo de la spec 03: aviso de privacidad y después la pantalla de fechas.
- **Clave no válida:** «Usa al menos 8 caracteres.» y «Las claves no coinciden.», en su campo. Las dos claves se vacían y el enlace sigue sirviendo.
- **Enlace que ya no sirve:** título «Este enlace ya no sirve», texto «Puede que ya lo hayas usado o que haya vencido. Pide a la bodega que te envíe otra invitación.» y el botón secundario «Ir a entrar». No dice a qué correo pertenecía el enlace.

## Cobertura

Los seis criterios aparecen en al menos un wireframe. CA-1.2.6 (un estudiante llama a la API de alta) no se ve en pantalla, así que va como anotación en «Formulario de alta». Si el estudiante abre la ruta, ve «Acceso denegado» de la spec 03. La parte del servidor se comprueba con un test en la spec. Lo mismo pasa con la parte de CA-1.2.5 que dice que el enlace sirve una sola vez y vence: depende de Supabase Auth (S42) y se comprueba en la spec. El wireframe solo muestra lo que ve el estudiante.
