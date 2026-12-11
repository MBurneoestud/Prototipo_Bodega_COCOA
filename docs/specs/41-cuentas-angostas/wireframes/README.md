# Wireframes · HU-1.7 · Acciones de Cuentas en celulares angostos

Son para la Spec 41 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Cambian solo las tarjetas de Cuentas en el celular cuando no caben los botones en una línea (DD-13, pedido del cliente en la demo del 2 dic, D6). Parten de las tarjetas de los wireframes de las Specs [29](../../29-reserva-admin/wireframes/README.md) y [30](../../30-perfil-estudiante/wireframes/README.md), que agregan «Generar reserva» y el enlace al perfil. Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Pantallas del producto · Admin», «Etiqueta de estado»).

Historia y criterios: [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-17--acciones-de-cuentas-en-celulares-angostos).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Cuentas a 320 px | [cuentas-320-movil.svg](cuentas-320-movil.svg) | CA-1.7.1 |
| Cuentas a 390 px, sin cambios | [cuentas-390-movil.svg](cuentas-390-movil.svg) | CA-1.7.2 |

Que no haya desplazamiento horizontal (`scrollWidth` igual al ancho de la ventana) se comprueba en la captura a 320 px, no en el dibujo.

## Decisiones

- **Tamaño:** el primer wireframe mide 320 de ancho, no 390, porque el criterio habla de 320 px. No hay versión de escritorio: ahí las acciones van en la fila de la tabla y siempre caben.
- **Cuenta activa a 320 px:** «Bloquear» y, debajo, «Generar reserva», los dos secundarios en todo el ancho de la tarjeta; «Dar de baja» sigue como enlace debajo, como en la Spec 29.
- **Cuándo se apila:** cuando los dos botones no caben lado a lado, no en un ancho fijo. A 390 px van lado a lado, cada uno en la mitad.
- **Cuenta bloqueada:** no cambia en ningún ancho: «Quitar bloqueo» cabe solo, con su ancho de siempre, y «Dar de baja» va debajo.
- **La barra del panel** cabe a 320 px con las cuatro secciones en una fila.

La decisión ya está en el PRD (DD-13, versión 1.39).
