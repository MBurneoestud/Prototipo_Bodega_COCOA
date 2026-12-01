# Wireframes · Spec 08 · Elegir las fechas y ver el catálogo disponible

Son para la Spec 08 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md) y se dividen en dos partes: HU-3.1 (fechas) y HU-3.2 (catálogo disponible, con lo que se ve de HU-2.1). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Selector de hora», «Campo», «Tarjeta de equipo», «Tarjeta de ítem por cantidad», «Mensaje de carga», «Lista vacía» y «Pantallas del producto · Estudiante»).

## HU-3.1 · Elegir las fechas primero

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-31--elegir-las-fechas-primero).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Tus fechas, vacía | [fechas-vacia-movil.svg](fechas-vacia-movil.svg) | CA-3.1.4 |
| Eligiendo la hora del retiro | [fechas-retiro-movil.svg](fechas-retiro-movil.svg) | CA-3.1.2, CA-3.1.6 |
| Rango completo | [fechas-lista-movil.svg](fechas-lista-movil.svg) | CA-3.1.1 |
| Error de fechas | [fechas-error-movil.svg](fechas-error-movil.svg) | CA-3.1.3, CA-3.1.5, CA-3.1.6, CA-3.1.7, CA-3.1.8 |
| Rango guardado sobre el catálogo | [catalogo-fechas-movil.svg](catalogo-fechas-movil.svg) | CA-3.1.1 |

### Decisiones

Lo que estos wireframes deciden y los criterios no:

- **Un selector abierto a la vez.** Cada campo («Retiro», «Devolución») es una caja que muestra lo elegido (`jue 3 dic · 09:00`) o «Elige día y hora». Al tocar un campo se abre debajo su selector: primero «Día» y después «Hora». El otro campo queda cerrado. Así la pantalla cabe en el celular sin dos cuadrículas a la vez.
- **Día:** una cuadrícula de 4 columnas con los próximos 14 días, empezando hoy, en la forma corta `jue 3 dic`. Los sábados, los domingos y los feriados se ven en gris claro con «cerrado» y no se pueden tocar (CA-3.1.4). El día elegido va en negro.
- **Hora:** una cuadrícula de 4 columnas con las 18 franjas de 08:30 a 17:00, cada 30 min y en 24 h (CA-3.1.2). La franja elegida va en negro con su rótulo («Retiro» o «Devolución»), como pide DESIGN.md. Hoy, las franjas que ya pasaron se ven deshabilitadas; mañana a primera hora se puede elegir, porque no hay anticipación mínima (CA-3.1.6).
- **Botón primario «Ver equipos libres»:** es el único de la pantalla. Está deshabilitado y con la ayuda «Elige el retiro y la devolución.» hasta tener los dos. El cliente no revisa el orden ni el horario: envía el rango a la API y muestra lo que esta responda.
- **Errores (CA-3.1.3, 3.1.5, 3.1.6, 3.1.7, 3.1.8):** el 400 de la API se muestra debajo del campo al que corresponde, con borde más grueso, icono «!» y texto negro (DESIGN.md, «Campo»). `detalles.inicio` va bajo «Retiro», `detalles.fin` bajo «Devolución» y `detalles.rango` bajo «Devolución». Los textos son los de `validarRango` (Spec 02). La hora se valida en hora de Ecuador en el servidor (CA-3.1.8), así que en pantalla no hay nada propio de la zona horaria.
- **Fin de semestre (CA-3.1.7):** con una ventana de 14 días, el selector no llega al vie 18 dic hasta el 4 dic. Mientras tanto, el mensaje «Puedes reservar hasta el viernes 18 de diciembre.» solo sale si se llama a la API directo. Se dibuja igual, en la lista de mensajes del estado de error.
- **Rango completo:** debajo de los campos, un recuadro gris «Tu reserva» repite el rango en el formato de DESIGN.md antes de enviar.
- **Sobre el catálogo (CA-3.1.1):** arriba, el bloque «Tus fechas» con el rango y el enlace «Cambiar», que vuelve a «Tus fechas» con lo ya elegido. Debajo van las pestañas, con la activa en negro (DD-08), y mientras carga, «Buscando equipos libres en tus fechas…» (DD-05). Si es el mismo día, la fecha va una sola vez: `jue 3 dic · 10:00 – 13:00`. Sin rango guardado, `/catalogo` lleva a «Tus fechas».

## HU-3.2 · Ver lo disponible en mis fechas

Historia y criterios: [E3-reserva-del-estudiante.md](../../../backlog/E3-reserva-del-estudiante.md#hu-32--ver-lo-disponible-en-mis-fechas) y, para la tarjeta, [E2-catalogo-e-inventario.md](../../../backlog/E2-catalogo-e-inventario.md#hu-21--ver-el-catálogo-por-pestañas). No se dibujan CA-3.2.5 ni CA-3.2.6, porque salen con el recorte del 2 dic (PRD §7). La carga es [catalogo-fechas-movil.svg](catalogo-fechas-movil.svg), de la parte de HU-3.1.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Unidades con disponibilidad | [catalogo-unidades-movil.svg](catalogo-unidades-movil.svg) | CA-3.2.1, CA-3.2.2, CA-3.2.3 · CA-2.1.1, CA-2.1.2, CA-2.1.3, CA-2.1.6 (dos fotos) |
| Ítem por cantidad | [catalogo-cantidad-movil.svg](catalogo-cantidad-movil.svg) | CA-3.2.4 · CA-2.1.5 |
| Kits | [catalogo-kits-movil.svg](catalogo-kits-movil.svg) | CA-2.1.7 |
| Espacios | [catalogo-espacios-movil.svg](catalogo-espacios-movil.svg) | CA-2.1.7 · CA-2.1.6 («Sin foto») |
| Pestaña vacía | [catalogo-vacia-movil.svg](catalogo-vacia-movil.svg) | CA-3.2.7 |

### Decisiones

- **Sin botón para agregar:** según la Spec 08, las tarjetas todavía no tienen «Agregar… a la reserva» ni barra inferior. Los dos llegan con la Spec 09, debajo del selector.
- **Tarjeta de equipo, de arriba abajo:**
  - Fotos: dos recuadros lado a lado si hay dos, uno a todo el ancho si hay una, o «Sin foto».
  - Nombre en mayúsculas.
  - Descripción.
  - Rótulo «Unidad» y las unidades como tallas, cinco por fila.
- **Unidades:** la elegida va en negro. «en uso» (ocupada en tus fechas, S17) y «mant.» se ven en gris claro con el motivo debajo del número, y no se eligen. Al principio no hay ninguna elegida; en el wireframe, la #1 aparece elegida como ejemplo. Las unidades dañadas, extraviadas o de baja no aparecen (CA-2.1.4), y un producto sin unidades visibles tampoco.
- **Ítem por cantidad:** rótulo «Cantidad», botones «−» y «+» de 44 px y el número entre ellos. Debajo, «Hasta 13 libres en tus fechas.». Empieza en 1. «−» se deshabilita en 1 y «+» en lo libre.
- **Kits y espacios:** no se eligen unidades. Si están ocupados en tus fechas, llevan una píldora «en uso» al lado del nombre. El kit muestra «Incluye» con una línea por producto, en la forma `1 × Sony PXW-Z90V`. Si el catálogo trae varias líneas del mismo producto (como en «KIT ikan Onyx-Periodismo»), se suman en una: `3 × Onyx Half x 1 Bi-Color LED 3-Point Light`.
- **Espacios:** no tienen foto en el catálogo, así que todos muestran «Sin foto». «Estudio de TV» (`solo_profesores_admin`) y los espacios de baja no aparecen.
- **Pestaña vacía:** el texto de DESIGN.md y el botón secundario «Cambiar fechas», que hace lo mismo que el enlace «Cambiar».
- **Pestañas:** van en una sola fila que cabe en 390 px, con la activa en un recuadro negro (DD-08).
