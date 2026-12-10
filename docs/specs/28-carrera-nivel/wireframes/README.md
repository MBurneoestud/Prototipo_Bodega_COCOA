# Wireframes · Spec 28 · Registrar la carrera y el nivel del estudiante

Son para la Spec 28 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Amplían el formulario «Nueva cuenta de estudiante» (Spec 04) y la lista de Cuentas (Spec 06) con la carrera y, solo para Cine, el nivel de conocimiento (RN-47, pedido del cliente en la demo del 2 dic, D2). Son pantallas del panel, con wireframes de celular (390 px) y, para la pantalla base y el campo de nivel, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Mensaje de error», «Mensaje de éxito», «Pantallas del producto · Admin», en especial «Nueva cuenta de estudiante» y «Cuentas») y los wireframes de las Specs [04](../../04-crear-cuenta/wireframes/README.md) y [06](../../06-bloquear-cuenta/wireframes/README.md).

**Datos de ejemplo:**

- La lista de carreras es la provisional de S56: Cine, Periodismo, Comunicación y Otra.
- Ana Torres es la cuenta que se crea. Bruno Andrade ya tenía carrera, y Carla Mena es una cuenta creada antes de esta historia, «Sin carrera» (CA-1.6.5).
- Los nombres son inventados.
- La barra del panel tiene los cuatro enlaces de DD-21 (Spec 24).

## HU-1.6 · Registrar la carrera y el nivel del estudiante

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-16--registrar-la-carrera-y-el-nivel-del-estudiante).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Carrera sin nivel | [alta-carrera-movil.svg](alta-carrera-movil.svg) · [alta-carrera-escritorio.svg](alta-carrera-escritorio.svg) | CA-1.6.1, CA-1.6.5 |
| Carrera Cine con nivel | [alta-cine-movil.svg](alta-cine-movil.svg) · [alta-cine-escritorio.svg](alta-cine-escritorio.svg) | CA-1.6.2 |
| Cine sin nivel | [error-nivel-movil.svg](error-nivel-movil.svg) | CA-1.6.2, CA-1.6.3 |
| Cuenta creada | [creada-movil.svg](creada-movil.svg) | CA-1.6.1 |

**Sin pantalla:**

- El resto de CA-1.6.3 (una carrera que no está en la lista, un nivel fuera de 1 a 3 o un nivel con una carrera que no es Cine) no se puede provocar desde el formulario. Lo rechazan la API, con el mensaje en el campo («Elige una carrera de la lista.», «Elige el nivel: 1, 2 o 3.», «Solo Cine tiene nivel.»), y la base de datos.
- CA-1.6.4 tampoco tiene pantalla: el estudiante no ve su carrera ni su nivel en ninguna parte, y sus rutas de la API no los devuelven.

### Decisiones

- **Carrera:**
  - es una lista desplegable, después de «Semestre», que empieza en «Elige la carrera» y tiene Cine, Periodismo, Comunicación y Otra (S56);
  - es obligatoria: sin carrera, en el campo «Elige la carrera.».
- **Nivel de conocimiento:**
  - solo aparece con Cine, justo debajo de la carrera;
  - son tres opciones como tallas (1, 2 y 3), sin ninguna elegida al principio, con la elegida en negro y la ayuda «En Cine se empieza en el nivel 1 y se termina en el 3.» (RN-47);
  - si se cambia de Cine a otra carrera, el campo desaparece y el nivel elegido se descarta.
- **Error de nivel (CA-1.6.2):** arriba del formulario, «Falta el nivel de conocimiento. La cuenta no se creó.», y debajo de las opciones, con icono, «Elige el nivel: 1, 2 o 3.». Lo demás queda como estaba.
- **Cuenta creada:** el mensaje de éxito de la Spec 04 con la carrera entre paréntesis: «Creamos la cuenta de Ana Torres (Cine · nivel 2). Le enviamos una invitación a ana.torres@estud.usfq.edu.ec para que cree su clave.». Con otra carrera, solo su nombre: «(Periodismo)». El formulario se vacía y la cuenta nueva va arriba de la lista, con borde de 2 px hasta la siguiente acción.
- **Lista de Cuentas:**
  - en el celular, la carrera va en una línea propia debajo del correo: «Periodismo», «Cine · nivel 2», o «Sin carrera» en gris (CA-1.6.5);
  - desde 1024 px, la tabla agrega la columna «Carrera» después de «Sem.»;
  - las acciones siguen como en la Spec 06 y DD-13.
- **Cuentas creadas antes:** quedan «Sin carrera» y siguen funcionando igual. Por ahora no se pueden editar: registrar la carrera de una cuenta que ya existe (S56) queda para otra historia.
- **Fuera de estos wireframes:** la versión en inglés, que usa la misma estructura («Major», «Knowledge level», «Choose the major», «No major»), y el perfil del estudiante (alcance 19, HU-4.6), que mostrará la carrera y el nivel.
- **Textos nuevos que no están en DESIGN.md:** el campo «Carrera», su opción inicial y su error, la ayuda y los errores del nivel, «Sin carrera» y el mensaje de éxito con la carrera. Se agregan a DESIGN.md con la spec, que ya describe los campos en «Nueva cuenta de estudiante».
