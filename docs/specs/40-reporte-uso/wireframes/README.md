# Wireframes · HU-5.6 · Reporte semestral

Son para la Spec 40 de [docs/tablero/tarjetas.md](../../../tablero/tarjetas.md). Agregan al catálogo del panel la pantalla «Reporte de uso», con los equipos más rentados entre dos fechas y su descarga en Excel (alcance 30, RN-41, S41, S67). Son pantallas del panel, con wireframes de celular (390 px) y, para la pantalla base, de computadora (1280 px). Estructura y textos: [DESIGN.md](../../../../DESIGN.md) («Campo», «Mensaje de carga», «Lista vacía», «Pantallas del producto · Admin») y los wireframes de las Specs [21](../../21-productos-unidades/wireframes/README.md) y [34](../../34-importar-catalogo/wireframes/README.md).

Historia y criterios: [E5-notificaciones-y-documentos.md](../../../backlog/E5-notificaciones-y-documentos.md#hu-56--reporte-semestral).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo con el enlace «Reporte de uso» | [catalogo-movil.svg](catalogo-movil.svg) | Entrada (S67) |
| Reporte con los 10 más rentados | [reporte-movil.svg](reporte-movil.svg) · [reporte-escritorio.svg](reporte-escritorio.svg) | CA-5.6.1, CA-5.6.2, CA-5.6.3, CA-5.6.4 |
| Armando el reporte | [armando-movil.svg](armando-movil.svg) | CA-5.6.1 |
| Sin reservas en esas fechas | [sin-reservas-movil.svg](sin-reservas-movil.svg) | CA-5.6.5 |
| Fechas que no valen | [error-fechas-movil.svg](error-fechas-movil.svg) | CA-5.6.6 |

CA-5.6.7 (solo el admin, 403) no se dibuja: se comprueba con tests. CA-5.6.8 (inglés) usa la misma estructura, con «Usage report», «From», «To», «See report», «Download Excel», «Top 10 most rented» y «14 reservations». CA-5.6.2 (cómo se cuenta) se ve en el subtítulo «Reservas retiradas o devueltas, por fecha de retiro.».

## Decisiones

- **Dónde se entra:** el enlace «Reporte de uso», a la derecha del título «Catálogo», en el celular y en la computadora. Abre `/admin/catalogo/reporte`, con «← Catálogo». La barra del panel no cambia.
- **Fechas:** «Desde» y «Hasta», lado a lado, con los últimos 6 meses al abrir. El reporte se arma al tocar «Ver reporte», no al cambiar cada fecha, y se arma solo una vez al abrir la pantalla con las fechas por defecto.
- **Lista:** numerada, con el nombre en negrita, la categoría en gris debajo («Kit» o «Espacio» si no es un producto) y «14 reservas» a la derecha. El título dice «Los 10 más rentados» y, debajo, «Del 10 jun al 10 dic 2026». Si hay menos de 10 ítems con reservas, la lista se acorta y el título dice «Los 4 más rentados».
- **Empates:** van por nombre, con su propio puesto (8 y 9 en el ejemplo), no el mismo número.
- **Excel:** «Descargar Excel» es secundario, debajo de la lista en el celular y debajo de «Ver reporte» en la computadora, con la nota «El Excel trae todos los ítems, también los que no se rentaron.». Mientras baja, dice «Descargando…» y queda deshabilitado. Baja con las fechas del último reporte armado.
- **Armando:** el primario dice «Armando el reporte…», gris, y los campos quedan deshabilitados (DD-05). La lista anterior se quita.
- **Sin reservas:** el recuadro gris de «Lista vacía» con «No hay reservas retiradas entre esas fechas.» y el Excel disponible, con la nota «El Excel se descarga igual, con todos en 0.».
- **Error de fechas:** el campo «Desde» con borde de 2 px y el mensaje debajo, en todo el ancho porque no cabe bajo la mitad. Con una fecha vacía, «Elige una fecha.» debajo de ese campo.
- **Computadora:** a la izquierda, en 400 px, las fechas y los botones; a la derecha, una tabla con las columnas del Excel (Puesto, Ítem, Tipo, Categoría, Reservas). Un kit o un espacio no tienen categoría: «—».
- **Textos nuevos que no están en DESIGN.md:** los de esta pantalla. Se agregan a DESIGN.md con la spec. La decisión ya está en el PRD (DD-35).
