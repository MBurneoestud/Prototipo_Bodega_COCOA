# Wireframes · HU-5.3 · Enviar la reserva aprobada a seguridad

Criterios CA-5.3.1 a CA-5.3.7 en [E5-notificaciones-y-documentos.md](../../../backlog/E5-notificaciones-y-documentos.md), con la propuesta de S64. Esta historia no tiene pantallas en la app: se dibujan el PDF y la hoja de Excel que van adjuntos al correo de seguridad y de los admins.

| Estado | Archivos | Criterios |
| --- | --- | --- |
| PDF de una reserva aprobada | `pdf-aprobada.svg` | CA-5.3.1, CA-5.3.2, CA-5.3.7 |
| PDF de una reserva para un profesor (DD-26) | `pdf-profesor.svg` | CA-5.3.2 |
| PDF que reemplaza a otro, de una reserva modificada | `pdf-modificada.svg` | CA-5.3.4, CA-5.3.7 |
| Hoja de Excel | `excel.svg` | CA-5.3.1, CA-5.3.3, CA-5.3.7 |

CA-5.3.5 (aviso de cancelación, sin adjuntos) y CA-5.3.6 (los adjuntos no frenan la aprobación) son comportamiento, no se dibujan: se comprueban con tests. Los correos son de texto y siguen el formato de la Spec 11.

## Decisiones

- **Tamaño:** el PDF se dibuja en A4, de 595 de ancho (puntos de PDF), y el Excel a 1280. No hay versión móvil: son documentos, no pantallas.
- **Orden del PDF:** «Bodega COCOA · USFQ», «Reserva aprobada n.º 128», quién (Estudiante, con su correo, o Profesor, con «Reserva hecha por el admin»), Retiro y Devolución lado a lado, «Ítems (n)» como tabla de dos columnas («Ítem», «Número o cantidad»), «Aprobó» (y «Modificó» si la reserva cambió), la línea de «Firma del guardia» y, al pie, «Generado el …» y «Página 1 de 1».
- **Ítems:** el nombre del producto en una columna y el número de la unidad (`#2`) o la cantidad (`3`) en la otra, para que el guardia compare con la etiqueta del equipo.
- **Reserva de profesor:** «Aprobó» dice «Santiago · al crearla, …», porque la reserva del admin nace aprobada (DD-26).
- **PDF que reemplaza a otro:** arriba, en un recuadro, «Reemplaza al PDF del mar 1 dic · 14:20.», para que el guardia sepa cuál vale aunque tenga los dos. El título no cambia.
- **Fechas:** el PDF usa la fecha larga con el día de la semana (`jueves 3 de diciembre · 09:00`); el recuadro de reemplazo usa la corta de DESIGN.md. En el Excel, Retiro y Devolución son fechas de Excel con formato `dd/mm/aaaa hh:mm`, para poder ordenarlas y filtrarlas.
- **Excel:** una hoja, «Reserva 128», con la fila de títulos en negrita y una fila por ítem; el número de la reserva y las fechas, alineados a la derecha como números.
- **Idioma:** el PDF y el Excel van solo en español (S64): son documentos internos de seguridad, no pantallas de la app (RN-42).

La decisión ya está en el PRD (DD-34).
