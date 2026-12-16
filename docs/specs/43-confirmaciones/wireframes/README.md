# Spec 43 · Confirmar las acciones que no se deshacen: wireframes

Historia: [HU-4.11](../../../backlog/E4-gestion-de-reservas.md#hu-411--confirmar-las-acciones-que-no-se-deshacen). Regla: RN-50. Solo grises: los colores, la tipografía y los componentes salen de [DESIGN.md](../../../../DESIGN.md).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Solicitudes, pantalla base | `solicitudes-movil.svg`, `solicitudes-escritorio.svg` | Contexto de CA-4.11.1 |
| Confirmar el rechazo | `rechazar-confirmar-movil.svg`, `rechazar-confirmar-escritorio.svg` | CA-4.11.1, CA-4.11.3, CA-4.11.7 |
| Rechazando | `rechazando-movil.svg` | CA-4.11.2 |
| Rechazada | `rechazada-movil.svg` | CA-4.11.2 |
| Retiro, devolución y no retiro | `retiro-confirmar-movil.svg` | CA-4.11.4, CA-4.11.5 |
| Quitar un bloqueo | `quitar-bloqueo-confirmar-movil.svg` | CA-4.11.4 |
| Quitar un feriado | `quitar-feriado-confirmar-movil.svg` | CA-4.11.4 |
| Descartar un correo | `descartar-correo-confirmar-movil.svg` | CA-4.11.4 |
| Salir de un formulario sin guardar | `salir-sin-guardar-movil.svg`, `salir-sin-guardar-escritorio.svg` | CA-4.11.9 (y CA-4.11.10 y CA-4.11.11 en la nota) |
| Confirmar el rechazo, en inglés | `rechazar-confirmar-ingles-movil.svg` | CA-4.11.6 |

**Sin dibujo propio:**

- **CA-4.11.10:** un formulario sin cambios sale sin preguntar, así que no hay pantalla nueva.
- **CA-4.11.11:** el botón atrás del navegador abre la misma pregunta de `salir-sin-guardar-*.svg`; al cerrar o recargar la pestaña, el aviso es el del navegador y su texto no se puede cambiar.
- **CA-4.11.8:** cancelar una reserva, dar de baja una cuenta, una unidad o una estación, e importar el catálogo siguen como están.

## Decisiones

- **La pregunta va en su lugar, nunca en una ventana encima.** Es el patrón de la Spec 12: un recuadro gris con la pregunta en negrita, el botón primario «Sí, …» y el enlace «No», con un contorno de foco a su alrededor.
- **El recuadro reemplaza todas las acciones de esa tarjeta o fila.** Mientras está abierto, «Sí, …» es el único primario de la tarjeta, y «Aprobar la de Ana» y «Editar unidades» no se ven. En la tabla de escritorio, el recuadro ocupa la columna «Acciones» y la fila crece.
- **Una pregunta abierta a la vez.** Si se toca otra acción con una pregunta abierta, esa pregunta se cierra sin aplicarse, en cualquier tarjeta de la pantalla.
- **La pregunta nombra lo que cambia:** el estudiante por su nombre de pila, el feriado por su fecha y el correo por su título. Una segunda línea, en texto normal, dice la consecuencia cuando no es obvia: «Va a poder entrar de inmediato.», «Ya no se va a enviar.» o «Se pierden los cambios.».
- **El texto de los botones de confirmación:**
  - «Sí, rechazar», «Sí, marcar retirada», «Sí, marcar devuelta» y «Sí, marcar no retirada»;
  - «Sí, descartar», «Sí, quitar» y «Sí, quitar el bloqueo»;
  - «Sí, salir sin guardar», que en vez de «No» lleva el enlace «Seguir editando».
- **Mientras envía (DD-05),** el primario muestra el texto de carga que ya existe: «Rechazando…», «Marcando…», «Quitando bloqueo…». El primario y «No» quedan deshabilitados.
- **El foco y el lector de pantalla:** al abrirse la pregunta, el foco pasa a ella y el lector la anuncia. Con «No», el foco vuelve al botón que la abrió.
- **En un formulario, la pregunta va abajo.** Reemplaza la fila «Guardar cambios / Cancelar». Si se sale con «←» o con un enlace de la barra, la página baja hasta el recuadro y no navega. Esto aplica a todo formulario del panel que se edita y se guarda.
- **En inglés,** «Rechazar» ya se llama «Decline». Por eso la pregunta es «Decline Ana’s request?», con «Yes, decline» y «No».
- **Cambia DESIGN.md:** donde hoy dice «sin confirmación» para «Quitar» un feriado y «Descartar» un correo. El patrón se registra como una DD nueva en el PRD, en el mismo commit que la spec.
