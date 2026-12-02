# Wireframes · Spec 10 · Bandeja del admin: aprobar o rechazar

Son para la Spec 10 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). La barra del panel es la de los wireframes de la [Spec 06](../../06-bloquear-cuenta/wireframes/README.md), con «Solicitudes» activo. Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Etiqueta de estado», «Mensaje de carga», «Mensaje de éxito», «Mensaje de error», «Lista vacía» y «Datos y textos»).

Datos de ejemplo: hoy es el mar 1 dic. Bruno, Carla y Diego tienen solicitudes pendientes; Ana tiene una reserva aprobada con la Oculus quest #2 el jue 3 dic.

## HU-4.1 · Ver las solicitudes pendientes

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-41--ver-las-solicitudes-pendientes). De CA-4.1.1 solo se dibuja el contador Pendientes: Hoy, Retiradas y Atrasadas llegan con la Spec 13.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Bandeja | [bandeja-movil.svg](bandeja-movil.svg) · [bandeja-escritorio.svg](bandeja-escritorio.svg) | CA-4.1.1, CA-4.1.3 |
| Con choque | [choque-movil.svg](choque-movil.svg) · [choque-escritorio.svg](choque-escritorio.svg) | CA-4.1.2, CA-4.1.3 |
| Vencida | [vencida-movil.svg](vencida-movil.svg) | CA-4.1.4 |
| Vacía | [vacia-movil.svg](vacia-movil.svg) | CA-4.1.1 |
| Cargando | [cargando-movil.svg](cargando-movil.svg) | DD-05 |

CA-4.1.5 (un estudiante pide la bandeja) no tiene pantalla: lo rechaza la API con 403, y el cliente no deja entrar a `/admin` a quien no es admin.

### Decisiones

- **Título y contador:** la pantalla se titula «Solicitudes». Debajo va la píldora «Pendientes · 3», que cuenta solo las pendientes.
- **Tarjeta en el celular, de arriba abajo:**
  - el nombre en negrita, con el semestre a la derecha («4.º semestre»);
  - la etiqueta «Pendiente»;
  - si está vencida, «Ya pasó la hora de retiro» con icono;
  - una línea por ítem con su etiqueta de DESIGN.md («Oculus quest #2», «3 × Avenger Steel Baby Stand»);
  - el rango en negrita;
  - la nota como «Nota: …», solo si la hay;
  - si choca, un recuadro por ítem que choca, con icono y texto;
  - las acciones: el botón primario «Aprobar la de Bruno» y, a su derecha, el enlace «Rechazar».
- **Tabla en escritorio:** columnas Estudiante (nombre y semestre debajo), Ítems (con la nota y el choque debajo), Fechas, Estado y Acciones, alineadas a la derecha. Cada fila tiene su propio botón primario: es la excepción de la tabla a «uno por pantalla», como en el panel de la Spec 06.
- **Orden:** por `inicio`, la que empieza antes primero. Por eso una vencida queda arriba.
- **Choque:** la solicitud que choca no ofrece «Aprobar», solo el enlace «Rechazar» (RN-18, S35). El texto nombra la unidad y el primer nombre del estudiante de la reserva aprobada: «Oculus quest #2 choca con la reserva de Ana». Dos pendientes que piden la misma unidad no se marcan entre sí: solo choca una pendiente con una reserva aprobada (CA-4.1.3, RN-17).
- **Vencida (S18):** la tarjeta se resalta con fondo gris y borde de 2 px, y lleva «Ya pasó la hora de retiro» con icono, nunca solo color. Sigue «Pendiente» y se puede aprobar o rechazar.
- **Vacía:** «No hay solicitudes pendientes.» y el botón secundario «Actualizar», que vuelve a pedir la bandeja (una lista vacía siempre ofrece el siguiente paso).
- **Cargando:** solo el texto «Buscando solicitudes…», sin spinner. El contador aparece cuando llega la respuesta.
- No hay «Editar unidades»: HU-4.2 sale con el recorte del 2 dic.

## HU-4.3 · Aprobar o rechazar una reserva

Historia y criterios: [E4-gestion-de-reservas.md](../../../backlog/E4-gestion-de-reservas.md#hu-43--aprobar-o-rechazar-una-reserva). La pantalla base es [bandeja-movil.svg](bandeja-movil.svg), de HU-4.1.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Aprobando | [aprobando-movil.svg](aprobando-movil.svg) | CA-4.3.1 |
| Aprobada | [aprobada-movil.svg](aprobada-movil.svg) · [aprobada-escritorio.svg](aprobada-escritorio.svg) | CA-4.3.1, CA-4.3.5 |
| Rechazada | [rechazada-movil.svg](rechazada-movil.svg) | CA-4.3.2, CA-4.3.5 |
| Error al aprobar (409) | [error-aprobar-movil.svg](error-aprobar-movil.svg) | CA-4.3.3, CA-4.3.4, CA-4.3.6 |

CA-4.3.5 (la reserva completa) se ve en que las acciones están en la tarjeta o en la fila, no en cada ítem: no hay aprobación por ítem (RN-20).

### Decisiones

- **Enviando (DD-05):** el botón dice «Aprobando…» y está deshabilitado. Mientras tanto, «Rechazar» tampoco se puede usar. Al rechazar pasa lo mismo, con el enlace en «Rechazando…».
- **Rechazar sin confirmación:** no pide motivo ni confirmación (RN-21). El rechazo no se puede deshacer, pero es la acción secundaria y está separada del botón.
- **Éxito:** arriba, el mensaje de éxito con icono de visto: «Aprobaste la reserva de Bruno.» o «Rechazaste la solicitud de Bruno.». La reserva sale de la lista y el contador baja. El mensaje queda hasta la siguiente acción.
- **Error (409):** arriba, el mensaje de error de DESIGN.md con el texto de la API, y la bandeja se recarga:
  - con un choque, «No se puede aprobar: la Oculus quest #2 choca con la reserva de Ana.», y la solicitud aparece con su conflicto y sin «Aprobar» (CA-4.3.3, y CA-4.3.4 si otro admin aprobó antes);
  - si ya no estaba pendiente, «Esta solicitud ya no está pendiente.», y sale de la lista (CA-4.3.6).
- **Otros errores:** un 404 («No encontramos esa reserva.») o un fallo de conexión se muestran con el mismo mensaje de error, y la bandeja se recarga.
