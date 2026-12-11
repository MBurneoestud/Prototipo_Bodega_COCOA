# Wireframes · Spec 30 · Ver el perfil del estudiante (HU-4.6)

Son para la Spec 30 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al panel el perfil de cada estudiante: sus datos, el semestre que el admin mantiene al día (S23) y la lista de sus reservas (alcance 19). Son pantallas del panel, con wireframes de celular (390 px) y, para el perfil y la edición del semestre, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Mensaje de error», «Mensaje de éxito», «Etiqueta de estado», «Pantallas del producto · Admin») y los wireframes de las Specs [04](../../04-crear-cuenta/wireframes/README.md), [28](../../28-carrera-nivel/wireframes/README.md) y [29](../../29-reserva-admin/wireframes/README.md).

**Datos de ejemplo:**

- Ana Torres (Cine · nivel 2) está en 3.º semestre desde que se creó su cuenta el lun 10 ago, y el admin la pasa a 4.º el jue 10 dic.
- Sus reservas usan ítems del catálogo demo: Sony FS5 #2, Grabadora portátil Tascam DR-05 #1, KIT Sony PXW-Z90V #1 y Estudio de fotografía.
- Los nombres son inventados.

## HU-4.6 · Ver el perfil del estudiante

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-46--ver-el-perfil-del-estudiante).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Perfil de Ana | [perfil-movil.svg](perfil-movil.svg) · [perfil-escritorio.svg](perfil-escritorio.svg) | CA-4.6.1 |
| Editando el semestre | [editar-semestre-movil.svg](editar-semestre-movil.svg) · [editar-semestre-escritorio.svg](editar-semestre-escritorio.svg) | CA-4.6.2 |
| Error en el semestre | [error-semestre-movil.svg](error-semestre-movil.svg) | CA-4.6.2 |
| Semestre guardado | [guardado-movil.svg](guardado-movil.svg) | CA-4.6.2 |
| Entrada desde Cuentas | [cuentas-movil.svg](cuentas-movil.svg) | CA-4.6.1 |

**Sin pantalla:** CA-4.6.3 no tiene pantalla. Un estudiante que pide su perfil de admin o el de otro por la API recibe 403, como las demás rutas `/api/admin/*`. Lo cubren los tests de la spec. El estudiante tampoco tiene ningún enlace hacia el perfil.

### Decisiones

- **Cómo se llega:**
  - en Cuentas, el nombre de cada estudiante es un enlace (subrayado) al perfil, en la tarjeta del celular y en la fila de la tabla;
  - la ruta es `/admin/cuentas/:id`, y «← Cuentas» vuelve a la lista;
  - el perfil se abre también para las cuentas bloqueadas, como el de Bruno.
- **Cabecera:**
  - el nombre como título, el correo en gris y la carrera en su línea («Cine · nivel 2», o «Sin carrera» en gris, como en Cuentas, DD-25);
  - debajo, la etiqueta de la cuenta, igual que en Cuentas («Activa» o «Bloqueada hasta el lun 14 dic»);
  - el perfil no lleva acciones de la cuenta (bloquear, generar reserva, dar de baja): siguen en Cuentas.
- **Semestre:**
  - va en un recuadro propio, con «3.º semestre» y debajo «Actualizado el lun 10 ago», en gris (S23). Una cuenta que nunca se editó muestra la fecha de su alta;
  - «Editar semestre» es secundario y abre el campo en el mismo recuadro, sin otra pantalla;
  - el campo «Semestre» viene con el valor actual, con la ayuda de la Spec 04 («Solo el número, por ejemplo 5.») y, debajo, «Ahora: 3.º semestre · actualizado el lun 10 ago»;
  - es el único primario de la pantalla: «Guardar semestre» («Guardando…» mientras guarda, DD-05). El enlace «Cancelar» cierra el campo sin guardar;
  - la validación es la de la Spec 04: vacío, «Escribe el semestre.»; algo que no es un entero de 1 en adelante, «Escribe el semestre como un número entero, por ejemplo 5.» (el que se dibuja). Con error no se guarda y la fecha no cambia;
  - al guardar, arriba del recuadro sale «Guardaste el semestre de Ana Torres: 4.º semestre.», y la fecha pasa a la de hoy. Guardar el mismo número también actualiza la fecha: así el admin confirma que el semestre sigue al día;
  - sin conexión: «No se pudo guardar el semestre. Revisa tu conexión y vuelve a intentarlo.» (no se dibuja).
- **Reservas:**
  - «Reservas (4)» con todas las reservas del estudiante, en cualquier estado, de la que empieza más tarde a la que empezó antes;
  - en el celular, una tarjeta por reserva con la etiqueta de estado, el rango y los ítems resumidos («Sony FS5 #2 y 1 ítem más»). Desde 1024 px, una tabla con Estado, Fechas e Ítems a la derecha, con los datos en una columna de 400 px a la izquierda, como la pantalla de producto (DD-18);
  - por ahora las reservas no tienen enlace ni acciones: se gestionan en Solicitudes.
  - Sin reservas: «Ana Torres todavía no tiene reservas.» (no se dibuja).
- **Fuera de estos wireframes:**
  - «materiales retirados» y «nivel de uso» del alcance 19, que los criterios parciales no piden todavía;
  - las incidencias (HU-4.7) y el score (HU-4.8), que irán en este perfil;
  - entrar al perfil desde el nombre del estudiante en Solicitudes;
  - la versión en inglés, que usa la misma estructura («← Accounts», «Semester», «Updated Mon Aug 10», «Edit semester», «Save semester», «Bookings (4)»).
- **Textos nuevos que no están en DESIGN.md:** «Editar semestre», «Actualizado el …», «Ahora: …», «Guardar semestre», el mensaje de éxito, el error de conexión y la lista vacía. Se agregan a DESIGN.md con la spec, junto con la pantalla «Perfil del estudiante» en «Pantallas del producto · Admin». La decisión ya está en el PRD (DD-27).
