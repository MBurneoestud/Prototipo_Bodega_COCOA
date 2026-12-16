# Wireframes · HU-1.8 · Elegir el idioma de la página

Historia y criterios en [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-18--elegir-el-idioma-de-la-página) (CA-1.8.1 a CA-1.8.8). Supuesto del equipo: PRD, S68. Solo grises: los colores, las fuentes y los componentes salen de [DESIGN.md](../../../../DESIGN.md).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo del estudiante en español, con fechas y 3 ítems en el carrito, y «English» en la barra | `catalogo-espanol-movil.svg` | CA-1.8.1, CA-1.8.2 |
| El mismo catálogo en inglés, con «Español», las mismas fechas y el mismo carrito; un producto sin `description_en` | `catalogo-ingles-movil.svg` | CA-1.8.2, CA-1.8.3, CA-1.8.7, CA-1.8.8 |
| «Entra a la bodega» en español, con «English» en la barra | `entrar-espanol-movil.svg` | CA-1.8.1, CA-1.8.4 |
| «Sign in to the equipment room», también al volver después de «Sign out» | `entrar-ingles-movil.svg` | CA-1.8.4, CA-1.8.6 |
| Panel de la bodega (Solicitudes) en español, con «English» en la barra | `panel-espanol-movil.svg`, `panel-espanol-escritorio.svg` | CA-1.8.5 |
| El mismo panel en inglés, con «Español» | `panel-ingles-movil.svg`, `panel-ingles-escritorio.svg` | CA-1.8.5, CA-1.8.8 |

## Decisiones

- **El selector es un enlace de texto, no un botón ni una lista**: con dos idiomas, un enlace que nombra el otro basta y no compite con el único botón primario de la pantalla. Tiene el mismo estilo que los demás enlaces de la barra y una zona táctil de 44 px.
- **Nombra el otro idioma en ese idioma**: «English» en la página en español y «Español» en la página en inglés (S68). Es la única excepción a «una pantalla, un idioma»; el enlace lleva `lang="en"` o `lang="es"` para que el lector de pantalla lo pronuncie bien.
- **Va justo antes de «Salir»**, que sigue último (DD-15): estudiante, «Mis reservas» · «English» · «Salir»; panel en el celular, en la fila de arriba con «Salir», y los cuatro enlaces no se mueven; panel en la computadora, después de la fecha.
- **Sin sesión va solo en la barra**, a la derecha del logo: en Entrar, Recuperar, Crear tu clave y Crear una clave nueva, que hoy tienen la barra sin enlaces. En el aviso de privacidad va antes de «Salir».
- **Cambia al instante, sin mensaje y sin estado «Cambiando…»**: la pantalla misma muestra el cambio. Si para cambiar hay que recargar la página, las fechas y el carrito ya viven en el navegador (`cocoa.reserva`) y se mantienen.
- **Lo que escribió una persona no se traduce**: la nota del estudiante, los nombres de las cuentas y los textos del catálogo sin traducción salen como se escribieron (en el ejemplo, la descripción de la Sony PXW-Z90V y la nota de Bruno).
- **Fechas en el formato del idioma** («Thu Dec 17 · 09:00 – Fri Dec 18 · 17:00»), siempre en 24 h. En español, sin cambios.
- **No se dibujan** los mensajes de error en inglés, la pestaña Kits, Mis reservas ni Revisar y enviar en inglés: usan los mismos componentes y siguen las mismas reglas. Los mensajes de error que ve el estudiante salen en inglés; solo los del panel siguen en español (DT-12).
