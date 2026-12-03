# Wireframes · Spec 19 · Ver las reservas aprobadas que el estudiante canceló

Son para la Spec 19 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Amplían la bandeja de las Specs [10](../../10-bandeja-admin/wireframes/README.md) y [13](../../13-retiro-devolucion/wireframes/README.md): misma barra (con «Salir», Spec 18), título «Solicitudes», contadores, tarjetas y secciones, con una sección nueva, «Canceladas». Es una pantalla del panel del admin: hay wireframes de celular (390 px) y, para el estado que agrega la historia, de escritorio (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Etiqueta de estado», «Mensaje de error», «Estados de una reserva: textos exactos», «Datos y textos» y «Tono de voz»).

Datos de ejemplo: son las 17:00 del mié 2 dic. Hay una pendiente (Bruno, vie 4 dic), una aprobada por retirar (Carla, jue 3 dic · 14:00), una retirada (Elena) y la aprobada de Ana para el jue 3 dic · 10:00, que Ana canceló a las 16:40.

## HU-4.9 · Ver las reservas aprobadas que el estudiante canceló

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-49--ver-las-reservas-aprobadas-que-el-estudiante-canceló).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Aprobada cancelada | [canceladas-movil.svg](canceladas-movil.svg) · [canceladas-escritorio.svg](canceladas-escritorio.svg) | CA-4.9.1, CA-4.9.2 |
| Pasó la hora de inicio | [paso-el-inicio-movil.svg](paso-el-inicio-movil.svg) | CA-4.9.3 |
| Pendiente cancelada | [pendiente-cancelada-movil.svg](pendiente-cancelada-movil.svg) | CA-4.9.4 |
| Error al marcar una cancelada (409) | [error-cancelada-movil.svg](error-cancelada-movil.svg) | CA-4.9.2 (validación en el servidor) |

CA-4.9.3 también dice que la reserva «queda en el historial». No hay todavía una pantalla de historial para el admin (llega con el perfil del estudiante, HU-4.6), así que no se dibuja: el wireframe solo muestra que sale de la bandeja, y la spec comprueba en la base de datos que la reserva sigue ahí, `cancelada`.

### Decisiones

- **Sección propia:** las aprobadas canceladas van en una sección «Canceladas», entre «Por retirar» y «Retiradas». Así «Por retirar» solo tiene lo que de verdad se va a retirar.
  - Debajo del título, una línea gris: «Las canceló el estudiante: no prepares el equipo.» (en inglés: «The student cancelled these: don't prepare the equipment.»).
  - A diferencia de «Por retirar» y «Retiradas», la sección **solo se muestra si hay alguna** cancelada: casi siempre estará vacía y no hace falta un aviso permanente.
  - Orden: la que empieza antes primero, como «Por retirar».
- **Tarjeta (celular):** la misma estructura que una aprobada (nombre y semestre, etiqueta, ítems, fechas y nota si la tiene), con la etiqueta «Cancelada» y, debajo de las fechas, «Cancelada el mié 2 dic · 16:40» en gris (en inglés: «Cancelled Wed 2 Dec · 16:40»). **Sin botones ni enlaces** (CA-4.9.2). Sin fondo resaltado: el fondo con borde de 2 px ya significa «vencida» o «atrasada».
- **Tabla (escritorio):** las columnas de la Spec 13, salvo la última, que en esta tabla se llama «Cancelada» y muestra la fecha y hora de la cancelación en lugar de acciones.
- **Contadores:** siguen siendo los cuatro de CA-4.1.1. Ninguno cuenta las canceladas: «Hoy» solo cuenta aprobadas y «Pendientes» solo pendientes. No hay contador «Canceladas».
- **Hasta cuándo (S58):** a la hora de inicio que tenía la reserva, sale de la bandeja; si era la única, la sección desaparece. Se comprueba al cargar o recargar la bandeja, no en vivo.
- **Pendiente cancelada (CA-4.9.4):** no aparece en ninguna sección, como hoy, y deja de contar en «Pendientes».
- **Tarjeta desactualizada (409):** si el admin tenía la bandeja abierta y pulsa «Marcar retirada» o «No retirada» sobre una reserva que el estudiante ya canceló, la API responde 409 con «Ana canceló esta reserva. Ya no se puede marcar como retirada.» (o «como no retirada»). Arriba se ve el mensaje de error, con icono, y la bandeja se recarga: la reserva aparece en «Canceladas». Mismo comportamiento que el error de la Spec 13, con un texto que dice qué pasó.
- **Textos nuevos** que no están en DESIGN.md: el título «Canceladas», la línea de la sección, «Cancelada el …» y el mensaje del 409. Se agregan a DESIGN.md con la spec.
