# Wireframes · Spec 33 · Leer las políticas de la bodega (HU-3.7)

Son para la Spec 33 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan la página «Políticas de la bodega» y el enlace que lleva a ella desde «Revisar y enviar» (alcance 13). Son pantallas del estudiante, así que solo hay wireframes de celular (390 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Enlace», «Tono de voz», «Datos y textos») y los wireframes de las Specs [09](../../09-carrito-y-envio/wireframes/README.md) y [26](../../26-carrito-vence/wireframes/README.md).

**Datos de ejemplo:**

- Las fechas son `jue 3 dic · 09:00 – 13:00`, y el carrito tiene la Sony PXW-Z90V #2, la Tascam DR-40 #3 y el Estudio Podcast, con la nota «Para un corto de la clase de Ficción.».
- El horario es el general («lun a vie · 08:30 – 17:00», como lo escribe `textoHorario` de la Spec 24; RN-08), y los feriados son los que carga la migración de la Spec 24 (vie 25 dic y vie 1 ene).
- **Los textos son provisionales.** El cliente todavía no entregó el texto de sus políticas, así que se escriben con las reglas del PRD (RN-07, RN-08, RN-10, RN-22, RN-23). Se cambian cuando llegue el suyo.

## HU-3.7 · Leer las políticas de la bodega

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-37--leer-las-políticas-de-la-bodega).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Revisar y enviar con el enlace | [revisar-movil.svg](revisar-movil.svg) | CA-3.7.1 |
| Políticas de la bodega | [politicas-movil.svg](politicas-movil.svg) | CA-3.7.1, CA-3.7.2 |
| De vuelta en Revisar y enviar | [de-vuelta-movil.svg](de-vuelta-movil.svg) | CA-3.7.1 |

**Sin pantalla aparte:** «De vuelta en Revisar y enviar» es a propósito igual a la primera pantalla. Eso es lo que pide CA-3.7.1: los mismos ítems, las mismas fechas y la misma nota.

### Decisiones

- **El enlace:**
  - «Ver políticas de la bodega», con el estilo de enlace de DESIGN.md, va justo arriba de «Enviar solicitud», donde el estudiante lo ve antes de enviar;
  - no es una casilla de «acepto»: los criterios piden poder leerlas, no aceptarlas. La línea «Lo que aceptas al enviar una solicitud.», en la página, deja claro el compromiso.
- **La página:**
  - es una pantalla propia, `/politicas`, no una ventana encima. Así se lee cómoda en el celular y se puede enlazar desde otros lugares;
  - empieza con «← Volver a tu reserva» y termina con el secundario «Volver a tu reserva». Los dos vuelven a la pantalla anterior; si no hay una (se abrió el enlace directo), van al catálogo;
  - tiene cinco apartados, en este orden, con un título de 20 px cada uno:
    - «Horario de retiro y devolución»;
    - «Fines de semana y feriados»;
    - «Cancelar tu reserva»;
    - «Si no retiras»;
    - «Retrasos en la devolución»;
  - los textos se dirigen al estudiante («Retiras y devuelves…», «Puedes cancelarla…»), como pide «Tono de voz».
- **Datos que salen de la configuración (Spec 24):** el horario general y los próximos feriados, como máximo tres, en formato corto («vie 25 dic»). Si el admin cambia el horario, la página cambia sola. La hora de cierre de la bodega (17:20, RN-08) no se configura y va escrita.
- **El carrito no se pierde:** ya vive en el almacenamiento local (Spec 09), así que ir y volver no lo toca. La nota a medio escribir también se guarda al salir de «Revisar y enviar» y vuelve al regresar.
- **Quién la ve:** cualquier estudiante con sesión, tenga o no un carrito. No hace falta un enlace en la barra superior, porque la barra solo tiene «Mis reservas» y «Salir» (DD-15).
- **Fuera de estos wireframes:**
  - la computadora, que usa una columna de 480 px centrada, como «Revisar y enviar» (DD-11);
  - la versión en inglés, que usa la misma estructura: «See the equipment room policies», «Equipment room policies», «What you agree to when you send a request.», «← Back to your booking», «Pick-up and return hours», «Weekends and holidays», «Cancelling your booking», «If you don't pick up», «Late returns» y «Back to your booking»;
  - el texto definitivo de la bodega, que entrega el cliente.
- **Textos nuevos que no están en DESIGN.md:** el título, la línea de entrada, los cinco apartados y los enlaces para volver. Se agregan a DESIGN.md con la spec. La decisión ya está en el PRD (DD-30).
