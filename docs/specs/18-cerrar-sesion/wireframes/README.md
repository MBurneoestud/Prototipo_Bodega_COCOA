# Wireframes · HU-1.5 · Cerrar sesión

Historia y criterios en [E1-cuentas-y-acceso.md](../../../backlog/E1-cuentas-y-acceso.md#hu-15--cerrar-sesión) (CA-1.5.1 a CA-1.5.4). Decisión del equipo: PRD, S61. Solo grises: los colores, las fuentes y los componentes salen de [DESIGN.md](../../../../DESIGN.md).

| Estado | Archivos | Criterios |
| --- | --- | --- |
| Catálogo del estudiante con «Salir» en la barra, con fechas y 2 ítems en el carrito | `estudiante-con-sesion-movil.svg` | CA-1.5.1, CA-1.5.3 |
| Después de salir: «Entra a la bodega», sin sesión | `salio-movil.svg` | CA-1.5.1, CA-1.5.2 |
| El estudiante vuelve a entrar: «Tus fechas» vacía, sin carrito | `vuelve-a-entrar-movil.svg` | CA-1.5.3 |
| Panel de la bodega con «Salir» en la barra | `admin-con-sesion-movil.svg`, `admin-con-sesion-escritorio.svg` | CA-1.5.2, CA-1.5.4 |

## Decisiones

- **«Salir» es un enlace de texto**, con el mismo estilo que «Mis reservas» y los enlaces del panel, y va **último en la barra**: después de «Mis reservas» en la barra del estudiante; después de «Cuentas» en el panel del celular, y después de la fecha en el panel de la computadora. No es un botón, para no competir con el único botón primario de cada pantalla. Zona táctil de 44 px, como los demás enlaces de la barra.
- **Está en todas las pantallas con sesión iniciada**, porque va en la barra: Tus fechas, catálogo, Revisar y enviar, Solicitud enviada y Mis reservas para el estudiante; Solicitudes, Cuentas, Bloquear y Confirmar baja para el admin. En el aviso de privacidad, que hoy muestra la barra sin enlaces, aparece solo «Salir», sin «Mis reservas»: el estudiante ya entró y puede irse sin aceptar el aviso. No aparece en Entrar ni en Recuperar (sin sesión), ni en Crear clave ni en Crear una clave nueva, que abren desde el enlace del correo.
- **Sale al instante**, sin pedir confirmación y sin estado «Saliendo…»: cerrar la sesión en el navegador no espera al servidor.
- **Sin mensaje de éxito**: la pantalla «Entra a la bodega», con los campos vacíos, ya muestra que la sesión se cerró. Lo mismo al salir desde el panel.
- **Al salir se borra todo lo guardado en ese navegador** (las fechas y el carrito de `cocoa.reserva`), también si quien sale es el admin, para que la siguiente persona empiece de cero (CA-1.5.3, CA-1.5.4).
- **Texto en inglés:** «Sign out», en el mismo lugar (RN-42).
