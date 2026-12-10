# PRD: plataforma de reservas de la bodega COCOA (USFQ)

**Versión:** 1.12
**Fecha:** 17 de noviembre de 2026 (1.1: 18 nov 2026, se agrega la sección 10, decisiones de diseño. 1.2: 18 nov 2026, revisión crítica: se corrigen contradicciones con lo que dijo el cliente, se agregan prioridades al alcance, reglas RN-43 a RN-46 y preguntas S17 a S30. 1.3: 23 nov 2026, verificación contra `docs/fuentes/`: todo lo que no sale de las fuentes pasa a la sección 7 (S31 a S46); se corrigen datos que contradecían la reunión del 11 nov. 1.4: 23 nov 2026, aclaraciones del equipo: dominios, permisos de los admins, traducción completa al inglés, planes gratis, cuentas de prueba y ciclo de estados dejan de ser supuestos. 1.5: 30 nov 2026, se incorpora el catálogo demo que entregó el profesor: S1, S3, S13 y S46 se actualizan, se agregan S48 a S54 y DD-07 a DD-09. 1.6: 30 nov 2026, decisiones del equipo sobre el correo y el catálogo: S12, S16, S25, S31, S46 y S48 se actualizan. 1.7: 1 dic 2026, recorte del primer avance: S31 se actualiza y se agrega a la sección 7 el apartado «Recorte del primer avance (2 dic)». 1.8: 2 dic 2026, se agrega DD-11, las pantallas en computadora. 1.9: 2 dic 2026, comentarios del cliente en la demo del primer avance: se actualizan los usuarios, los alcances 2, 7, 14, 18, 22, 24 y 33, RN-10, RN-11, S12, S20 y S46; se agregan a la sección 6 las decisiones del 2 dic, RN-47 a RN-49, S55 a S61 y DD-12 a DD-14, y la demo pasa a ser una fuente. 1.10: 2 dic 2026, termina el recorte del primer avance: S31 y el apartado «Recorte del primer avance (2 dic)» se actualizan, y las historias recortadas vuelven a su prioridad. 1.11: 2 dic 2026, se agrega DD-15, el enlace «Salir» de los wireframes de HU-1.5. 1.12: 2 dic 2026, la sección 10 cita el brand board v1.3 y lista lo que todavía no incluye. 1.13: 2 dic 2026, se agrega DD-16, la sección «Canceladas» de los wireframes de HU-4.9. 1.14: 2 dic 2026, se agrega DD-17, la edición de una reserva de los wireframes de HU-4.2. 1.15: 2 dic 2026, se agrega DD-18, el catálogo del panel y la barra del panel en dos filas de los wireframes de HU-2.2, y DD-10 y DD-15 la citan. 1.16: 2 dic 2026, se agrega DD-19, los kits en el catálogo del panel de los wireframes de HU-2.3. 1.17: 2 dic 2026, se agrega DD-20, los espacios y las estaciones de los wireframes de HU-2.4. 1.18: 10 dic 2026, se agrega DD-21, el horario, los feriados y los horarios especiales de los wireframes de HU-2.6. 1.19: 10 dic 2026, se agrega DD-22, el bloqueo cruzado de los wireframes de HU-3.2. 1.20: 10 dic 2026, se agrega DD-23, el vencimiento del carrito y el aviso al cambiar las fechas de los wireframes de HU-3.3. 1.21: 10 dic 2026, se agrega DD-24, los correos que no salieron, de los wireframes de HU-5.1. 1.22: 10 dic 2026, se agrega DD-25, la carrera y el nivel en Cuentas, de los wireframes de HU-1.6. 1.23: 10 dic 2026, se agrega DD-26, la reserva hecha por el admin, de los wireframes de HU-4.5)
**Fuentes:** los archivos de [docs/fuentes/](../fuentes/): [Resumen Preguntas PF WEB3](../fuentes/Resumen%20Preguntas%20PF%20WEB3.md) (reunión de requisitos del 11 nov 2026, y su audio `Preguntas_PF_WEB3.m4a`), [resúmenes de la primera reunión](../fuentes/Resumenes_reunion_combinados.md) (Resumen 1 a 5, Zoom), [Avance 1](../fuentes/Avance_1_-_Preguntas_para_el_cliente.md) y los [comentarios del cliente en la demo del 2 dic](../fuentes/Demo_2_dic_comentarios.md) (con el video `Demo-2-12.mp4` y su transcripción, `Demo-2-12_transcripcion.md`). Si se contradicen, manda lo más reciente: la demo del 2 dic en lo que trata, y la reunión del 11 nov sobre todo lo demás. Lo que dijo el cliente manda sobre cualquier decisión del equipo, supuesto o regla de este PRD: si una parte del PRD lo contradice, se corrige el PRD.
**Datos:** el [catálogo demo](../../catalogo_demo_estudiantes/LEEME.md) que entregó el profesor del curso el 30 nov 2026 (30 productos, 100 unidades, 10 ítems por cantidad, 5 kits y 34 fotos, en SQL para Supabase), generado a partir de los exportes de EZRentOut y de la tienda web pública. No es una fuente de requisitos: cómo se usa está en la sección 7 (S48 a S54) y lo que resuelve de la [revisión de catálogos](../revision-catalogos.md), en su sección 4.
**Regla de este documento:** las secciones 1 a 6, 8 y 9 solo contienen lo que dicen las fuentes y los hechos confirmados por el equipo: el proyecto es interno de la USFQ, y "correo institucional" en las fuentes significa `@estud.usfq.edu.ec` (estudiantes) y `@usfq.edu.ec` (admin); los dos admins tienen los mismos permisos; la versión en inglés cubre todo el contenido; el prototipo funciona con planes gratis; el equipo tiene cuentas `@estud.usfq.edu.ec` para probar; y el ciclo de estados de la reserva (RN-16) está confirmado. Todo lo demás (decisiones del equipo, hallazgos del [diagnóstico](../diagnostico.md), costos calculados, límites técnicos) está en la sección 7, con su supuesto provisional.
**Próximo hito:** avance 3 (fecha en S14). El primer avance del prototipo se presentó el 2 de diciembre de 2026.

---

## 1. Problema y objetivo

### Problema

La bodega de equipos del COCOA presta equipos de cine, periodismo y comunicación, kits, computadoras y espacios (como el estudio de TV) a estudiantes con EZRentOut, un sistema de un proveedor externo que cuesta unos 3.000 USD al año. El cliente lo describe como "horrible" y no quiere conservar nada de él. Hoy:

- El carrito se borra constantemente, así que un estudiante no puede reservar más de un artículo a la vez.
- Ver la disponibilidad por fechas es un lío, sobre todo en los kits, y los estudiantes confunden AM y PM al elegir horas.
- Al terminar el checkout, los estudiantes creen que la reserva ya quedó aprobada.
- Al admin le llegan los correos, pero a muchos estudiantes no les llega el de aprobación.
- Los usuarios tienen problemas para iniciar sesión, "se reinician" y no pueden restablecer su contraseña con facilidad.
- Los estudiantes usan correos personales (como Gmail), lo que impide saber si pertenecen a la institución.
- El sistema no es amigable para el estudiante ni para el admin, y entrar como admin es complicado.
- Hasta 10 estudiantes por hora le piden al admin ayuda para completar sus reservas a mano.
- El admin revisa el sistema unas diez veces al día, y la hoja que usa seguridad para revisar lo que sale se imprime en papel.

### Objetivo

Reemplazar EZRentOut por un sistema nuevo, hecho desde cero, que:

1. Permita a los estudiantes completar sus reservas de forma autónoma y sin errores, sin que el admin tenga que intervenir (criterio de éxito del cliente).
2. Permita pedir varios equipos en una sola reserva, como un carrito de Amazon, eligiendo primero las fechas.
3. Deje claro que toda reserva queda pendiente hasta que el admin la apruebe, y avise por correo de forma confiable.
4. Le dé al admin control por unidad: qué unidad exacta se presta y en qué estado está.
5. Le ahorre al admin revisar el sistema varias veces al día (resumen diario) y deje de usar papel para seguridad.

---

## 2. Usuarios

| Perfil | Quién | Qué necesita hacer |
| --- | --- | --- |
| **Estudiante** | Estudiantes del COCOA con correo `@estud.usfq.edu.ec`. Son las únicas cuentas del lado de usuarios. | Entrar con su correo institucional (con la clave del correo o, si no se puede, con la clave que crea desde el correo de confirmación). Ver toda la página en inglés, descripciones incluidas, si es estudiante de intercambio. Elegir fechas y horas, ver el catálogo disponible en ese rango, armar un carrito con varias unidades, kits o espacios, enviar la solicitud con una nota opcional, leer las políticas, ver su historial de reservas y cancelar hasta 1 h antes. Usar todo desde el celular. |
| **Administrador** | Dos cuentas `@usfq.edu.ec`: Santiago y su jefe, Luis Daniel, con los mismos permisos. Son los únicos de la bodega con acceso al lado administrativo. | Crear, dar de baja y bloquear cuentas de estudiantes, con su carrera y, en Cine, su nivel de conocimiento. Mantener el catálogo (productos, unidades, kits y espacios, con sus textos en español e inglés), sus horarios y el estado de cada unidad. Revisar, modificar, aprobar o rechazar reservas completas. Marcar retiro, devolución y no retiro. Hacer reservas en nombre de profesores y de cualquier estudiante. Ver el perfil, el historial de incidencias y el score del estudiante antes de aprobar. Sacar el reporte semestral de los equipos más rentados. Aprobar también desde el celular. |
| **Profesor** (sin cuenta) | Profesores de la USFQ. | No entran al sistema. El admin hace la reserva desde su cuenta, con una nota que indica el profesor y la clase. |
| **Seguridad** (sin cuenta) | Personal de seguridad. | Recibir por correo la reserva aprobada (PDF y Excel) para revisar lo que sale, sin papel. |

---

## 3. Alcance del MVP

Esto es lo que el cliente podrá probar en la presentación final. El orden en que se construye y qué entra al 2 dic es un supuesto del equipo (S31).

1. El estudiante entra con su correo institucional y la clave de ese correo (opción preferida del cliente); si no es viable, entra con una clave propia. No existe botón de "Crea tu cuenta".
2. El admin crea las cuentas de estudiante, con su carrera y, si la carrera es Cine, su nivel de conocimiento (RN-47); si se usa clave propia, al estudiante le llega un correo para confirmar la cuenta y crear su clave.
3. El sistema solo acepta `@estud.usfq.edu.ec` para estudiantes y `@usfq.edu.ec` para admin, y rechaza cualquier otro dominio, como Gmail.
4. Si se usa clave propia, el usuario puede restablecerla desde su correo.
5. El admin puede dar de baja una cuenta o bloquearla por un tiempo.
6. El estudiante elige primero la fecha y hora de inicio y de fin, y el catálogo muestra lo disponible en ese rango.
7. El catálogo muestra productos con selector de unidad (como tallas), kits con nombre propio y espacios, cada uno con foto, descripción y estado visible. Al bajar por el catálogo, la franja de las fechas elegidas y la de las categorías quedan fijas arriba (DD-12).
8. El estudiante agrega varias unidades, kits o espacios a un mismo carrito, con las fechas que eligió al inicio.
9. El estudiante envía la solicitud con una nota opcional y ve el mensaje "Tu solicitud está siendo procesada. Espera el correo de aprobación".
10. El sistema valida el horario de la bodega, las franjas de 30 min en formato 24 h, la separación entre reservas, los fines de semana y los feriados.
11. El estudiante consulta la página "Mis reservas" con el estado y el historial de sus reservas.
12. El estudiante cancela su reserva desde el sistema hasta 1 h antes del inicio.
13. El estudiante puede leer las políticas básicas de la bodega antes de enviar una solicitud.
14. El admin ve las reservas pendientes para revisarlas y decidir, y ve como canceladas las reservas aprobadas que el estudiante canceló (RN-48).
15. El admin modifica cualquier parte de una reserva, por ejemplo cambiar Oculus 1 por Oculus 2 si hay choque o quitar un ítem que no cuadra.
16. El admin aprueba o rechaza la reserva completa.
17. El admin marca una reserva como retirada, devuelta o no retirada.
18. El admin crea reservas en nombre de un profesor, con una nota que indica el profesor y la clase, o en nombre de cualquier estudiante, por ejemplo uno que no tiene computadora o se quedó sin celular (RN-49).
19. El admin ve el perfil del estudiante con su semestre, los materiales que ha retirado y su nivel de uso.
20. El admin registra y ve el historial de incidencias de un estudiante (bloqueos, daños, multas y entregas tardías).
21. El admin ve un score rápido de cada estudiante para no tener que revisar todo el historial.
22. El admin crea, edita y da de baja productos, unidades, kits (incluido separarlos) y espacios, y cambia el estado de cada unidad, con un formulario como el de las cuentas: campos, categoría, fotos, nivel (S55) y número de unidades.
23. El admin marca los espacios que son solo para profesores y admin, para que el estudiante no los pueda reservar.
24. El sistema importa el catálogo inicial desde el Excel del cliente. Los cambios posteriores se hacen con el formulario del alcance 22 (S46).
25. El admin recibe un correo por cada nueva solicitud, cada aprobación y cada solicitud de cancelación.
26. El estudiante recibe un correo cuando su reserva se aprueba y otro cuando se rechaza.
27. Al aprobar, el sistema genera el PDF y el Excel de la reserva y envía un correo a seguridad.
28. El estudiante recibe un recordatorio unos 10 min antes del inicio y un aviso a partir de 30 min después del vencimiento.
29. El admin recibe cada día un resumen por correo que incluye el recordatorio de las unidades en mantenimiento.
30. El admin descarga en Excel el reporte semestral de los equipos más rentados.
31. Todo el sistema, incluido el panel admin, funciona en celular, con el diseño COCOA en negro, rojo y blanco y su logo.
32. La página está en español por defecto y se puede ver completamente en inglés, incluidas las descripciones del catálogo.
33. El admin configura el horario general de la bodega y horarios especiales por equipo o espacio, por ejemplo los espacios que abren los sábados. Un día en que solo hay espacios abiertos, el estudiante lo ve al elegir las fechas (RN-10).

---

## 4. Reglas de negocio

Los números que faltan en la secuencia (o que remiten a la sección 7) eran decisiones del equipo; se conservan para no romper las referencias de DESIGN.md.

### Cuentas y acceso

- **RN-01.** No hay registro público. Solo un admin puede crear cuentas.
- **RN-02.** Una cuenta de estudiante solo se crea con un correo que termine en `@estud.usfq.edu.ec`. Una cuenta admin solo con `@usfq.edu.ec`. Cualquier otro dominio (Gmail u otro) se rechaza al crear la cuenta, al establecer la clave y al iniciar sesión.
- **RN-03.** No se puede crear una cuenta de estudiante con `@usfq.edu.ec`.
- **RN-04.** Solo pueden entrar los correos que el admin dio de alta, también con la clave del correo institucional. Las reglas de los enlaces de invitación y recuperación están en S42.
- **RN-05.** Hay exactamente dos roles: estudiante y admin. Los dos admins tienen los mismos permisos.
- **RN-06.** Una cuenta bloqueada no puede usar el sistema mientras dure el bloqueo.
- **RN-07.** La regla vigente de la bodega es: 1 día de retraso en la devolución equivale a 2 semanas sin sistema. Quién aplica el bloqueo está en S4.
- **RN-47.** Al crear la cuenta de un estudiante, el admin registra su carrera. Si la carrera es Cine, registra también su nivel de conocimiento, de 1 a 3: en Cine los estudiantes empiezan en el nivel 1 y terminan en el 3. Las demás carreras no tienen nivel. La carrera y el nivel se piden solo en el formulario del admin (demo del 2 dic; lista de carreras: S56).

### Horario

- **RN-08.** La bodega atiende de 8:30 a 17:20. Los retiros y devoluciones solo se hacen en ese horario y el último turno es a las 17:00.
- **RN-09.** El inicio y el fin de una reserva se eligen en franjas de 30 min, en formato de 24 h (08:30, 09:00 … 17:00).
- **RN-10.** No se puede retirar ni devolver en sábado, domingo ni feriados, salvo en los espacios que tienen horario especial ese día (RN-11). Un día en que solo abren espacios, por ejemplo un sábado, el estudiante ve al elegir las fechas que ese día solo hay espacios disponibles (demo del 2 dic, que precisa lo dicho el 11 nov).
- **RN-11.** Hay un horario global de la bodega y horarios especiales por equipo o espacio. Los casos conocidos son las computadoras fijas de la sala de edición, que se pueden usar de madrugada (detalle en S21), y algunos espacios que abren los sábados (detalle en S57).

### Reservas

- **RN-12.** Una reserva tiene uno o más ítems y se elige un solo rango de fechas para toda la reserva.
- **RN-13.** Cada ítem es una unidad concreta, un kit o un espacio. Para pedir varias unidades iguales (por ejemplo, tres micrófonos), se agrega cada una al carrito. Los ítems sin número que el catálogo maneja por cantidad están en S3.
- **RN-14.** No hay tiempo máximo por equipo; una reserva dura como máximo un semestre (cómo se calcula: S37). Si es mucho tiempo, el admin lo conversa en persona.
- **RN-15.** No hay anticipación mínima (se puede reservar de la noche a la mañana y a cualquier hora) ni límite de reservas por estudiante.
- **RN-16.** Estados de una reserva: `pendiente` → `aprobada` o `rechazada`; `aprobada` → `retirada` → `devuelta`; `aprobada` → `no retirada`; `pendiente` o `aprobada` → `cancelada`. No se permite ninguna otra transición. Toda reserva queda `pendiente` hasta que el admin la aprueba o la rechaza. El estudiante puede cancelarla (RN-22). El admin marca a mano el retiro, la devolución y el no retiro (RN-23).
- **RN-17.** Una reserva pendiente no bloquea los equipos: el equipo sigue disponible hasta que se aprueba. Dos solicitudes pendientes pueden pedir la misma unidad en el mismo horario.
- **RN-18.** Dos reservas aprobadas no pueden usar la misma unidad a la vez, y entre ellas debe haber unos 30 min de separación. Cómo lo valida el sistema está en S35.
- **RN-19.** El admin puede modificar cualquier parte de una reserva (agregar, quitar o cambiar ítems). Si dos solicitudes piden la misma unidad, aprueba la primera y le escribe al segundo estudiante para ofrecerle otra unidad. Quién más puede modificar y hasta cuándo está en S38.
- **RN-20.** La aprobación y el rechazo son de la reserva completa, no por ítem. Si un ítem no cuadra, el admin habla con el estudiante fuera del sistema o lo quita del carrito.
- **RN-21.** El rechazo no incluye explicación en el sistema.
- **RN-22.** El estudiante puede cancelar una reserva como máximo 1 h antes del inicio. Después no puede cancelar desde el sistema.
- **RN-23.** Si el estudiante no retira, el admin espera entre 15 y 30 min; a los 30 min se libera. El admin la marca como `no retirada` a mano: el sistema no cancela reservas por su cuenta.
- **RN-24.** No hay renovación de reservas.
- **RN-25.** La razón de la reserva no es obligatoria. El estudiante y el admin pueden dejar una nota o comentario opcional.
- **RN-26.** Reservar equipos o espacios de la bodega no tiene costo para el estudiante. Los costos del Excel solo informan el valor del equipo. El sistema no maneja precios, cobros ni pagos.
- **RN-48.** Si el estudiante cancela una reserva que ya estaba aprobada, el admin la sigue viendo en el panel con el estado `cancelada`, porque el equipo ya se puede estar preparando para salir. No desaparece de su vista (demo del 2 dic; hasta cuándo se ve: S58).
- **RN-49.** El admin puede crear una reserva en nombre de cualquier estudiante, por ejemplo uno que no tiene computadora o se quedó sin celular, además de las de profesores (alcance 18). Cómo queda esa reserva: S20.
- **RN-43.** *Decisión del equipo: ver S35.*
- **RN-44.** *Decisión del equipo: ver S36.*

### Catálogo y estados

- **RN-27.** Cada unidad tiene uno de cinco estados: `disponible`, `en uso`, `mantenimiento`, `dañado` o `extraviado`. El admin pone a mano `mantenimiento`, `dañado` y `extraviado`, y la devuelve a `disponible`. `En uso` no se pone a mano: el sistema lo calcula mientras la unidad está en una reserva `retirada` que todavía no se marca como `devuelta`.
- **RN-28.** El estudiante solo ve tres estados: disponible, en uso y mantenimiento. Las unidades dañadas o extraviadas salen del catálogo del estudiante.
- **RN-29.** Una unidad en mantenimiento sigue visible con la nota "en mantenimiento", sin fecha estimada, y no se puede reservar. El admin la vuelve a dar de alta a mano.
- **RN-30.** Los equipos de más de 500 USD van numerados, y el admin ve qué unidad exacta se reservó.
- **RN-31.** Un kit tiene un nombre específico (por ejemplo, el modelo de cámara), no un nombre genérico como "kit foto estudio". El admin puede crearlo, editarlo y separarlo (por ejemplo, sacar los lentes de cine de un kit de cámara).
- **RN-32.** Hay unos 7 espacios reservables. Los que son solo para profesores y admin no se pueden reservar desde una cuenta de estudiante.
- **RN-33.** En los laboratorios, cada computadora es una unidad (estación 1, 2, 3…) y el espacio completo se reserva aparte.
- **RN-34.** Cada equipo tiene una o dos fotos, como máximo dos.
- **RN-45.** Una unidad en mantenimiento aparece en el catálogo del estudiante con su nota, pero no se puede agregar al carrito. Las dañadas y extraviadas no aparecen. Cómo se muestran las unidades ocupadas por otra reserva aprobada queda en S17.

### Notificaciones

- **RN-35.** Al enviar una solicitud, el admin recibe un correo y el estudiante ve que su orden está siendo procesada y que debe esperar el correo de aprobación.
- **RN-36.** Al aprobar, el estudiante y el admin reciben un correo, y seguridad recibe un correo con la reserva (PDF y Excel).
- **RN-37.** El recordatorio al estudiante se envía unos 10 min antes del inicio de la reserva (tolerancia: S40).
- **RN-38.** El aviso de retraso se envía a partir de 30 min después del vencimiento de la reserva.
- **RN-39.** El resumen diario al admin incluye el recordatorio de las unidades en mantenimiento (resto del contenido: S40).
- **RN-46.** *Decisión del equipo: ver S39.*

### Perfil, reportes e idioma

- **RN-40.** El historial de incidencias y el score del estudiante solo los ve el admin (fórmula del score: S4).
- **RN-41.** El reporte semestral lista los equipos más rentados del semestre (cómo se cuenta: S41).
- **RN-42.** La página se muestra en español por defecto y el usuario puede verla completamente en inglés: interfaz, políticas, correos y contenido del catálogo (nombres y descripciones). Todo texto que el admin carga en el catálogo tiene su versión en inglés.

---

## 5. Fuera de alcance

| Elemento | Por qué no entra |
| --- | --- |
| Chatbot, centro de ayuda o bot de WhatsApp | El cliente lo dio como opcional ("si lo logras, hermoso") y no prioritario para el prototipo de diciembre (11 nov). El Resumen 5 ya lo dejaba fuera de esta versión. |
| Integración con el sistema de seguridad | El cliente la dejó para más adelante; al inicio basta un correo a seguridad al aprobar (11 nov). |
| Gestión de daños, piezas faltantes, multas y repuestos | El cliente la maneja fuera del sistema, revisando en persona al entregar y recibir. Solo se registran el bloqueo y el historial de incidencias (11 nov). |
| Mensajes personales a estudiantes | El cliente los maneja fuera del sistema, por ejemplo por WhatsApp (11 nov). |
| Explicación del rechazo | El cliente no da explicación en el sistema (11 nov). |
| Renovación de reservas | El cliente dijo que no hay opción de renovación (11 nov). |
| Fecha estimada de fin de mantenimiento | El cliente dijo que suele ser indefinida (11 nov). |
| Cuenta regresiva en "Mis reservas" | El cliente dijo que no la quiere (11 nov). |
| Precios, cobros y pagos | El préstamo no tiene costo para el estudiante (Avance 1, confirmado). |
| Migrar datos o funciones de EZRentOut | El cliente no quiere conservar nada del sistema actual (11 nov). El catálogo se carga desde su Excel. |

Otras funciones que el equipo deja fuera sin que el cliente lo haya dicho están en S43.

---

## 6. Decisiones del cliente

| Fecha | Tema | Decisión | Efecto |
| --- | --- | --- | --- |
| Primera reunión (Zoom), antes del 11 nov 2026 | Solución | Hacer una plataforma nueva desde cero. | Sección 1. |
| Primera reunión | Horarios | Horario global más horarios específicos por equipo. | Concretado el 11 nov; RN-11, alcance 33. |
| Primera reunión | Fotos | Una o dos fotos por equipo, máximo dos. | RN-34. |
| Primera reunión | Reportes | Reportes de uso en Excel dentro del alcance (Resumen 5). | Alcance 30. |
| Primera reunión | Aprobación del proyecto | Santiago y Luis Daniel revisan y aprueban el desarrollo, actúan como testers y eligen al final, entre las propuestas, la que se publica. | Sección 9. |
| Primera reunión | Éxito | El éxito es que los estudiantes completen sus reservas de forma autónoma, con varios artículos en el carrito y sin errores. | Objetivo 1; sección 9. |
| Sin fecha registrada (Avance 1, marcado como confirmado) | Pagos | Reservar no tiene costo; los costos del Excel solo informan el valor del equipo. | RN-26. |
| 11 nov 2026 | Sistema actual | Reemplazar EZRentOut sin conservar nada de él. | Sección 1; fuera de alcance. |
| 11 nov 2026 | Roles | Solo dos tipos de usuario, admin y estudiante. Dos admins: el entrevistado y su jefe. | RN-05. |
| 11 nov 2026 | Profesores | No tienen cuenta; el admin hace sus reservas con una nota (profesor y clase). | Alcance 18. |
| 11 nov 2026 | Cuentas | Solo el admin crea cuentas; nada de botón "Crea tu cuenta", porque el sistema es solo para estudiantes del COCOA. Solo correo institucional, no personal. | RN-01, RN-02. |
| 11 nov 2026 | Contraseña | Lo ideal es usar la clave del correo institucional. Si no se puede, el admin crea la cuenta y llega un correo para confirmar y crear la clave. El equipo quedó en confirmar si el conector de Microsoft en Supabase es viable. **Confirmó** como preferencia el supuesto del Avance 1. | Alcance 1, 2 y 4; RN-04; S16. |
| 11 nov 2026 | Perfil | El admin evalúa con semestre, materiales retirados y nivel de uso. Quiere combinar un historial de incidencias con un score rápido. | Alcance 19 a 21; RN-40. |
| 11 nov 2026 | Bloqueo | El admin puede bloquear cuentas; hoy 1 día tarde = 2 semanas sin sistema. | RN-06, RN-07. |
| 11 nov 2026 | Carrito | Una reserva con varios ítems, como un carrito de Amazon. **Confirmó** el supuesto del Avance 1. | RN-12. |
| 11 nov 2026 | Flujo | Calendario → catálogo filtrado por disponibilidad → reserva → correo al admin → correo de aprobación. | Alcance 6 a 9. |
| 11 nov 2026 | Aprobación | Se aprueba la reserva completa. El admin debe poder modificar todo (por ejemplo, cambiar Oculus 1 por Oculus 2). Ante dos solicitudes iguales, aprueba la primera y ofrece otra unidad a la segunda. | Alcance 15 y 16; RN-19, RN-20. |
| 11 nov 2026 | Bloqueo de horario | El equipo sigue disponible hasta que se aprueba. **Confirmó** el supuesto del Avance 1. | RN-17, RN-18. |
| 11 nov 2026 | Duración | Sin tiempo máximo por equipo; como máximo un semestre. Sin anticipación mínima ni límite de reservas. Razón no obligatoria, con campo de nota. | RN-14, RN-15, RN-25. |
| 11 nov 2026 | Mensaje de checkout | Debe decir que la orden está siendo procesada y que espere el correo de aprobación. | Alcance 9. |
| 11 nov 2026 | Cancelación | Como máximo 1 h antes, con las políticas básicas visibles. | RN-22, alcance 13. |
| 11 nov 2026 | No retiro | Se espera entre 15 y 30 min; a los 30 se libera. Prefiere cancelar a mano. | RN-23, alcance 17. |
| 11 nov 2026 | Rechazo | Sin explicación en el sistema. | RN-21. |
| 11 nov 2026 | Horario | Bodega de 8:30 a 17:20, último turno a las 17:00, franjas de 30 min, formato 24 h, unos 30 min entre reservas del mismo equipo, sin fines de semana ni feriados. Excepción: computadoras fijas de la sala de edición. | RN-08 a RN-11, RN-18. |
| 11 nov 2026 | Unidades | Un producto con selector de unidad, como tallas. El admin ve la unidad exacta. Equipos de más de 500 USD numerados. **Invalidó** el supuesto del Avance 1 (mostrar cantidad). | RN-13, RN-30. |
| 11 nov 2026 | Kits | Con nombre específico; el admin los crea, edita y separa. | RN-31. |
| 11 nov 2026 | Espacios | Unos 7 espacios; cada computadora del laboratorio es una unidad y el espacio completo va aparte; algunos espacios solo para profesores y admin. | RN-32, RN-33. |
| 11 nov 2026 | Estados | 5 estados para el admin, 3 para el estudiante. Mantenimiento visible con nota, sin fecha, alta manual con recordatorios al admin. | RN-27 a RN-29. |
| 11 nov 2026 | Daños | Daños, piezas faltantes, repuestos, multas y mensajes personales fuera del sistema, salvo el bloqueo de cuentas y el historial de incidencias. | Fuera de alcance. |
| 11 nov 2026 | Notificaciones | Al admin: nueva reserva, aprobación y solicitud de cancelación. Al estudiante: aprobación o rechazo, recordatorio unos 10 min antes y aviso desde 30 min después del vencimiento. Sin renovación. Resumen diario al admin con los equipos en mantenimiento. | RN-35 a RN-39, RN-24. |
| 11 nov 2026 | Seguridad | Excel y PDF por reserva, que seguridad usa para revisar lo que sale. Al inicio basta un correo a seguridad al aprobar; la integración, más adelante. El objetivo es dejar de imprimir papel. | Alcance 27; RN-36. |
| 11 nov 2026 | Reporte | Reporte semestral de los equipos más rentados. | Alcance 30; RN-41. |
| 11 nov 2026 | Historial | El estudiante ve su historial en su perfil, sin cuenta regresiva. | Alcance 11. |
| 11 nov 2026 | Diseño | Desde cero, en negro, rojo y blanco (colores de COCOA y de la universidad), con el logo COCOA. Responsive con prioridad alta en celular, también para que el admin apruebe; tablet con menos prioridad. | Alcance 31. |
| 11 nov 2026 | Idioma | Español por defecto con opción en inglés para estudiantes de intercambio, que también deben poder leer las descripciones: la página completa se puede ver en inglés. **Invalidó** el supuesto del Avance 1 (solo español). | Alcance 32; RN-42. |
| 11 nov 2026 | Chatbot | Opcional, no prioritario para el prototipo de diciembre, igual que el bot de WhatsApp. | Fuera de alcance. |
| 11 nov 2026 | Hosting | Libertad total, sin lineamientos de TI. El equipo recomendó Render y Supabase. El presupuesto para servicios externos se conversa según cuánto cueste. | Sección 9. |
| 11 nov 2026 | Catálogo inicial | Enviará el Excel del catálogo a más tardar el lunes siguiente (16 nov), marcando los espacios solo para profesores y admin y los equipos numerados. Revisará si puede exportar las imágenes y compartirá el logo. | Alcance 24; RN-30, RN-32; S46. |
| 2 dic 2026 (demo) | Cancelación | Una reserva aprobada que el estudiante cancela debe verse para el admin con un estado «cancelada», no desaparecer, porque el equipo ya se está preparando (D1). | Alcance 14; RN-48; S58. |
| 2 dic 2026 (demo) | Cuentas | Al crear una cuenta, agregar la carrera y, solo si es Cine, el nivel de conocimiento (Cine va del nivel 1 al 3) (D2). | Alcance 2; RN-47; S56. |
| 2 dic 2026 (demo) | Catálogo | Editar el catálogo desde la app con un formulario como el de cuentas: campos, categoría, foto, nivel y número de unidades. Ante la opción de actualizarlo desde un Excel externo, eligió el formulario (D3). | Alcance 22 y 24; S46, S55. |
| 2 dic 2026 (demo) | Horario | Algunos espacios abren los sábados: ese día el estudiante debe ver que solo hay espacios disponibles (D4). | Alcance 33; RN-10, RN-11; S57. |
| 2 dic 2026 (demo) | Catálogo | La franja de las fechas y la de las categorías quedan fijas arriba al hacer scroll, para no volver a subir a cambiar de categoría (D5). | Alcance 7; DD-12. |
| 2 dic 2026 (demo) | Cuentas en el celular | «Dar de baja» va debajo de «Bloquear», no en la misma línea (D6). | DD-13. |
| 2 dic 2026 (demo) | Reservas del admin | Además de las de profesores, el admin crea reservas para cualquier estudiante, por ejemplo uno sin computadora o sin celular (D7). | Alcance 18; RN-49; S20. |

---

## 7. Supuestos y preguntas abiertas

Aquí va todo lo que no sale de las fuentes: preguntas sin responder, decisiones del equipo pendientes de validar con el cliente y datos del [diagnóstico](../diagnostico.md). Si el cliente contradice un supuesto, manda el cliente. En la versión 1.4 se cerraron S9, S11, S15, S24, S26, S32, S33, S34 y S44, porque el equipo confirmó esos puntos (ver la regla del encabezado); sus números no se reutilizan.

| N.º | Pregunta abierta | Supuesto mientras tanto |
| --- | --- | --- |
| S1 (P1) | Si se reserva un kit, ¿se bloquean sus componentes para quien los quiera sueltos, y al revés? ¿Los componentes se pueden rentar por separado? | Sí en ambos casos: reservar un kit bloquea sus unidades, y reservar una unidad bloquea los kits que la contienen. Los componentes se pueden pedir sueltos. En el catálogo demo, un kit dice qué productos y cuántos de cada uno lleva, pero no qué unidades (`kit_items.asset_id` está vacío). Mientras sea así, un kit está disponible si en ese rango quedan libres suficientes unidades o cantidad de cada componente, y el admin asigna las unidades concretas al aprobar. Si una unidad ya está asignada a un kit (`asset_id`), se usa esa. |
| S2 (P2) | Si se reserva un espacio completo, ¿se bloquean sus estaciones, y al revés? ¿Cuáles son los 7 espacios y cuáles son solo para profesores y admin? | Sí, el bloqueo va en ambos sentidos. La lista de espacios sale del Excel. |
| S3 (P3) | ¿Los equipos de menos de 500 USD se manejan por cantidad o por unidad? El cliente marcará en el Excel cuáles van numerados. | Se sigue la división del catálogo demo. Las unidades con serie (`assets`) se manejan por unidad y las que no tienen número reciben uno correlativo (S53). Los ítems sin serie que el catálogo maneja por cantidad (`stock_items`: soportes, sombrillas, baterías, triggers…) se piden por cantidad, sin elegir unidad (DD-09). El cliente lo valida, porque el 11 nov pidió elegir la unidad como una talla y no mostrar cantidades; para los ítems de menos de 500 USD no lo decidió. |
| S4 (P6) | ¿El bloqueo por devolución tardía lo aplica el sistema o el admin? ¿Qué pesa en el score? | El bloqueo lo aplica el admin a mano, con una fecha de fin. El score va de 0 a 100: parte de 100 y resta 10 por cada entrega tardía o no retiro, y 25 por cada daño, multa, extravío o bloqueo. El cliente valida la fórmula. |
| S5 (P5) | ¿Cuánto tiempo queda abierto el carrito y qué pasa al vencer? (La respuesta "una hora" se oyó poco clara.) | El carrito dura 1 h sin actividad; al vencer se vacía y el estudiante vuelve a empezar. Al enviar, se revalida la disponibilidad. |
| S6 (P4) | ¿Cuántos estudiantes usan el servicio por semestre? ¿De dónde sale el semestre del estudiante? | El admin escribe el semestre al crear la cuenta. Se dimensiona para picos de unos 10 estudiantes por hora. |
| S7 (P7) | ¿A qué correo de seguridad se envía la aprobación y qué campos llevan el PDF y el Excel? | Una dirección configurable por el admin. El PDF lleva estudiante, fechas, unidades con su número y aprobador. |
| S8 (P8) | ¿Quién mantiene los feriados y las fechas del semestre? | El admin, desde una pantalla de configuración. |
| S10 (P10) | Pasada la hora límite, ¿el estudiante debe avisar en persona? | Sí. El sistema no deja cancelar y el estudiante habla con la bodega. |
| S12 | ¿Puede TI dar un subdominio o remitente de la USFQ para los correos? | Mientras no responda, se usa el remitente que permita el plan gratis del proveedor de correo. El equipo configura en Supabase Auth un SMTP propio con un proveedor de plan gratis, porque el correo por defecto de Supabase solo envía a los miembros del equipo del proyecto y con un límite por hora. Es requisito de las invitaciones y de la recuperación de clave (alcance 2 y 4), no solo de las notificaciones (alcance 25 a 29). Desde el 1 dic, el SMTP es Resend con el remitente de prueba `onboarding@resend.dev`: sin un dominio verificado, solo entrega al dueño de la cuenta de Resend. En la demo del 2 dic se acordó pedir a TI de la USFQ que apruebe un dominio de correo de la USFQ (D8); hasta entonces, las invitaciones, la recuperación de clave y los avisos no llegan a los estudiantes. |
| S13 | ¿Se pueden exportar las fotos del sistema actual? Según la reunión del 11 nov, hoy no hay fotos propias: se buscan en Google (los resúmenes de la primera reunión decían que estaban en el Excel; manda el 11 nov). | Resuelto en parte con el catálogo demo: trae 34 fotos de la tienda web pública, ya subidas al bucket público `catalogo` de Supabase y asociadas a cada producto y kit. Los 6 productos sin foto usan la imagen por defecto (DD-07). Tres productos traen 3 fotos (Sony UWP-V1, Tascam DR-40 y Manfrotto MVH502A); por RN-34 se muestran solo las dos primeras. Para el catálogo completo se aplica lo mismo. |
| S14 | ¿Cuáles son las fechas del avance 3 y de la presentación final? | Se toman del calendario del curso cuando se publiquen. |
| S16 | ¿Es viable el login con la clave del correo institucional (conector de Microsoft en Supabase, restringido a la USFQ)? Es la opción preferida del cliente y el equipo quedó en confirmarlo. Puede requerir el tenant ID y el consentimiento de TI. | Se prueba primero. Mientras no se confirme, se construye la alternativa que aceptó el cliente: correo de invitación y clave propia, que no depende de TI. Aunque se use Microsoft, el admin sigue dando de alta las cuentas (RN-04): como el primer ingreso con Microsoft crearía el usuario, un hook de Supabase Auth rechaza los correos que el admin no dio de alta. |
| S17 | Con el rango de fechas elegido, ¿las unidades que ya tienen una reserva aprobada se ocultan ("catálogo filtrado por disponibilidad") o se ven como "en uso" sin poder reservarse? El cliente dijo las dos cosas: que el catálogo se filtra y que el estudiante ve el estado "en uso". | Se ven como "en uso" y no se pueden agregar al carrito, igual que las de mantenimiento. Así se cumplen las dos frases del cliente. |
| S18 | Si una reserva sigue pendiente cuando llega su hora de inicio, ¿qué pasa? | Sigue pendiente; el sistema no la cancela, porque el cliente prefiere liberar a mano. Se resalta en la bandeja del admin y en el resumen diario. |
| S19 | ¿Puede el admin cancelar una reserva ya aprobada (por ejemplo, si un equipo se daña antes del retiro)? | No; el admin modifica o quita ítems (RN-19). Si el cliente lo pide, se agrega la transición `aprobada` → `cancelada` por el admin. |
| S20 | Las reservas hechas por el admin para un profesor o para un estudiante (RN-49), ¿se aprueban directo? ¿Aplican las reglas de horario y cancelación? ¿Cuentan en el reporte semestral? | Se crean ya aprobadas, cumplen las reglas de horario y choques y cuentan en el reporte. La de un profesor no afecta ningún score. La de un estudiante queda en su historial y en su «Mis reservas» como cualquier otra, se le aplica la cancelación de RN-22 y solo se puede crear para una cuenta activa (no bloqueada ni dada de baja). Cómo se llega al formulario: DD-14. |
| S21 | Horario especial de las computadoras de la sala de edición (RN-11): ¿qué horas exactas? ¿Incluye fines de semana? ¿Quién entrega y recibe fuera del horario de la bodega? | El horario se configura por ítem o categoría. Si los datos no llegan antes del 2 dic, esas computadoras usan el horario general. |
| S22 | En la fórmula del score (S4), un día de retraso resta 10 y el bloqueo que provoca resta otros 25, así que el mismo hecho se castiga dos veces. ¿Debe ser así? Además, el cliente decide sobre todo por semestre y experiencia ("primer semestre vs. tesis"), y el score solo mide conducta. ¿Debe incluir eso? | El bloqueo causado por una entrega tardía ya registrada no resta otra vez. El score mide solo conducta, y el semestre se muestra al lado. El cliente valida las dos cosas. |
| S23 | El semestre que el admin escribe al crear la cuenta (S6) queda desactualizado al semestre siguiente. ¿Cómo se mantiene al día? | El admin lo edita en el perfil, y el perfil muestra cuándo se actualizó por última vez. |
| S25 | ¿Hasta qué fecha se espera la confirmación del login con Microsoft (S16) antes de quedarse con la invitación? ¿Qué vía se muestra en el criterio de éxito 1? | Corte fijado el 30 nov 2026: el login con Microsoft no se probó antes del avance, así que el 2 dic usa la invitación y clave propia. Microsoft se prueba después del avance con las cuentas `@estud.usfq.edu.ec` del equipo, para la presentación final. |
| S27 | Con dos admins con los mismos permisos, ¿hace falta registrar quién aprobó, rechazó o modificó cada reserva y cuándo? | Sí: cada reserva guarda quién y cuándo hizo cada cambio de estado o modificación, visible para el admin. |
| S28 | ¿Qué exige la Ley Orgánica de Protección de Datos Personales del Ecuador? El sistema guarda datos de estudiantes y un score que funciona como perfilamiento. ¿Hace falta un aviso de privacidad o un consentimiento? ¿Cuánto tiempo se guardan los datos? | Se muestra un aviso de privacidad al primer ingreso, el score solo lo ve el admin y la retención se define con el cliente. |
| S29 | ¿Qué prioridad tiene "Mis reservas" (alcance 11)? El diagnóstico no la clasifica. | Must: si el correo de aprobación no llega, es la única forma de que el estudiante sepa el estado de su reserva. |
| S30 | ¿Qué pasa si se cae el proveedor de correo o se pierden datos? ¿Qué respaldos hay? | Los correos que fallan se reintentan y, si siguen fallando, se le muestran al admin. Como el plan gratis de Supabase no incluye respaldos descargables, el equipo exporta la base de datos a mano antes de cada avance y de la demo. |
| S31 | ¿En qué orden se construye y qué entra al 2 dic? El cliente no lo definió (solo dijo que el chatbot y la integración con seguridad no son prioritarios y que el celular sí). | Se sigue la propuesta MoSCoW del [diagnóstico](../diagnostico.md) (sección 3); si el plazo no alcanza, se recorta desde abajo. **Must (2 dic):** alcance 1 a 10, 14 a 17, 22, 23, 24 (con el catálogo demo cargado como SQL), 25 (nueva solicitud), 26, 31 y 33. **Should, entra al 2 dic:** 12, 13, 18; 19, 20 y 27 en forma parcial. **Should, después** (avance 3 o presentación final, S14): 21, 24 (importación desde el Excel, S46), 25 (aprobación y cancelación), 28 a 30, 32. **Sin clasificar:** 11 (ver S29). **Recorte del 1 dic 2026:** con la épica E1 terminada y menos de un día para el avance, no alcanza todo lo anterior. El 2 dic se recorta según los criterios de éxito 1 a 9 (sección 9), no desde abajo: entran el recorrido completo de una reserva (fechas, catálogo disponible, carrito, solicitud, aprobación sin choques, correos, «Mis reservas», cancelación y retiro y devolución) y las pantallas del admin que no son de ese recorrido pasan a después. Las historias y los criterios que salen, y cómo se cubre mientras tanto lo que se recortó, están en el apartado «Recorte del primer avance (2 dic)», al final de esta sección. El orden de construcción son las Specs 07 a 13 de `docs/tablero/tarjetas.md`; si aun así no alcanza, se cortan en este orden: Spec 13, Spec 12 y las políticas (HU-3.7). **Después del 2 dic:** el recorte termina con la demo. Las historias que salieron vuelven con la prioridad que tenían en S31 (columna «Era» del apartado del recorte) para el avance 3 y la presentación final, y cada historia lo dice en su línea «Avance 3» de `docs/backlog/`. Lo que era «Después» pasa a Should. Las historias nuevas de la demo del 2 dic (sección 6) y de S59 a S61 se suman al backlog con su propia prioridad. El orden de construcción del avance 3 está en `docs/backlog/epicas.md`, «Orden para el avance 3». |
| S35 | ¿Cómo impide el sistema aprobar dos reservas que chocan (RN-18)? | Al aprobar, el sistema verifica que ninguna unidad choque con otra reserva aprobada, contando 30 min antes y después. Si hay choque, no deja aprobar y muestra el conflicto; la bandeja de pendientes marca los conflictos. La verificación es atómica en la base de datos: si los dos admins aprueban a la vez reservas que chocan, solo una se aprueba. |
| S36 | ¿En qué zona horaria se calculan fechas y horas? | En la hora de Ecuador continental (America/Guayaquil, UTC−5) para franjas, feriados, recordatorios, resumen diario y tareas programadas, aunque el servidor y `pg_cron` trabajen en UTC. |
| S37 | "Como máximo un semestre" (RN-14): ¿es una duración (unos 4 meses desde el inicio) o el fin del semestre en curso? | Una reserva no puede terminar después de la fecha de fin del semestre en curso, que configura el admin (S8). |
| S38 | ¿El estudiante puede modificar su reserva? ¿Hasta cuándo puede modificarla el admin? | Solo el admin modifica (el estudiante solo cancela). Puede hacerlo mientras la reserva está pendiente o aprobada, antes del retiro, y cada cambio se valida contra la disponibilidad. |
| S39 | ¿Qué pasa con los correos cuando el admin modifica o se cancela una reserva aprobada? ¿A quién va el Excel? | Si el admin modifica una reserva aprobada, el estudiante recibe un correo con la reserva actualizada y seguridad recibe el PDF nuevo, que reemplaza al anterior. Si una reserva aprobada se cancela, seguridad recibe un aviso de cancelación. El PDF y el Excel también llegan al correo del admin. |
| S40 | ¿Qué incluye el resumen diario además de las unidades en mantenimiento? ¿Con qué precisión se envía el recordatorio? | El resumen incluye las reservas del día y todas las unidades en mantenimiento. El recordatorio sale 10 min antes del inicio, con un margen de 5 min (el cron corre cada 5 min). |
| S41 | ¿Cómo se cuentan los "equipos más rentados"? | Por número de reservas retiradas dentro de las fechas del semestre. |
| S42 | Si se usa clave propia, ¿qué reglas tienen los enlaces de invitación y de recuperación? | Sirven una sola vez, solo para el correo al que se enviaron, y vencen. |
| S43 | ¿Entran funciones que el cliente no pidió? | No entran al MVP: carga masiva de cuentas desde Excel o CSV (el admin las crea una a una; falta P4), vista previa del lado usuario para el admin y bloqueo automático por devolución tardía (S4). |
| S45 | ¿Cómo están hoy los datos y el sitio de EZRentOut? Lo que sigue viene de la revisión de las páginas públicas en el diagnóstico, no de las fuentes. | El catálogo actual tiene 270 ítems y 75 kits, con descripciones duplicadas, kits inconsistentes y categorías desordenadas; la interfaz mezcla español e inglés, muestra los equipos repetidos por cantidad, solo tiene "disponible" o "agotado" y no tiene páginas de políticas. Los datos se limpian al importar el Excel del cliente y se validan con él. |
| S46 | ¿Cuándo llega el Excel del catálogo? El cliente entregó el 24 nov 2026 cuatro Excel exportados de EZRentOut (revisados en [revision-catalogos.md](../revision-catalogos.md)), y el 30 nov el profesor entregó un catálogo demo en SQL generado a partir de ellos. | El desarrollo y el avance del 2 dic usan el catálogo demo (30 productos), cargado como SQL. El catálogo completo usa el mismo esquema, así que la app funciona igual con él. El cliente no maneja SQL, así que la importación (alcance 24) es una función de la app: el admin sube el Excel y el sistema carga el catálogo. Va después del 2 dic (S31), una vez resueltas con el cliente las preguntas de la revisión de catálogos, y cumple el criterio de éxito 10. En la demo del 2 dic, el cliente eligió editar el catálogo con un formulario y no actualizarlo desde un Excel externo (D3): la importación sirve para la carga inicial, y todo cambio posterior se hace con el formulario (alcance 22). Si aun así se vuelve a importar, la importación actualiza el catálogo existente en lugar de borrarlo y volver a crearlo: reconoce cada unidad, ítem por cantidad y kit por su `legacy_id` (el número de EZRentOut) y cada producto por su `slug`, así que las reservas que ya existen siguen apuntando a las mismas unidades. Una unidad que ya no está en el Excel no se borra: pasa a `baja` (S49) y conserva su historial. |
| S47 | ¿En cuánto tiempo debe llegar el correo de nueva solicitud al admin? | En menos de 5 min. |
| S48 | ¿Qué modelo de datos usa el catálogo? | El esquema del catálogo demo, sin modificarlo: `categories`, `products` (el modelo que ve el estudiante), `assets` (unidades con serie), `stock_items` (ítems por cantidad), `product_images`, `kits` y `kit_items`. Lo propio va en migraciones aparte (`supabase/migrations/`) que se vuelven a ejecutar después de cada restauración del catálogo, porque restaurar borra las tablas con `cascade` y se pierden las columnas, políticas y llaves foráneas que se les agregaron. Restaurar es solo para desarrollo: con reservas guardadas, sus llaves foráneas hacia el catálogo se pierden hasta volver a correr las migraciones, y nunca se usa para cargar el catálogo real (S46). Los campos sin uso (`daily_rate`, `legacy_carts_count`, `discount_pct`) no se muestran (RN-26). `cost_price` solo sirve para el umbral de 500 USD (RN-30). |
| S49 | El catálogo demo tiene tres estados de unidad (`disponible`, `mantenimiento`, `baja`) y RN-27 pide cinco. | La migración 001 deja `disponible`, `mantenimiento`, `dañado`, `extraviado` y `baja`. `baja` es la unidad dada de baja por el admin (alcance 22): no aparece en ningún catálogo, pero conserva su historial. `En uso` no se guarda: se calcula con las reservas `retirada`. |
| S50 | El catálogo demo no tiene textos en inglés (RN-42). | La migración 001 agrega `name_en` y `description_en` a productos y kits, y `name_en` a categorías (las 13 categorías ya van traducidas). Antes de la demo, el equipo traduce los 30 productos y los 5 kits y el admin las revisa. Si falta una traducción, se muestra el texto en español. |
| S51 | ¿Qué datos de las unidades puede ver el estudiante? En el catálogo demo, cualquiera puede leer costo, serie, AIN y notas internas (por ejemplo, «Se sugiere dar de baja»). | Solo el admin lee las unidades completas. El estudiante ve el catálogo y las unidades a través de vistas que solo exponen nombre, número de unidad y estado (`v_catalogo_estudiante`, `v_unidades_estudiante`), y que ocultan las unidades dañadas, extraviadas y de baja (RN-28). |
| S52 | El catálogo demo no trae espacios. | La migración 001 crea la tabla `spaces` con los 5 espacios del Excel del cliente (Estudio de TV, Estudio Podcast, H104, Laboratorio MS-204 y Sala de sonido) y la marca «solo profesores y admin» en falso hasta que el cliente diga cuáles son (preguntas 9 a 11 de la revisión de catálogos). Las computadoras de un laboratorio son unidades con `space_id` (RN-33). |
| S53 | ¿De dónde sale el número de unidad (#1, #2…) del selector? En el catálogo demo, algunas unidades lo llevan dentro del nombre («Samsung Galaxy S21 5G #3») y otras no. | Cada unidad recibe un número correlativo dentro de su producto (`unit_number`), en el orden del catálogo. El número que trae el nombre no se usa. Las unidades nuevas que crea el admin reciben el siguiente número. |
| S54 | ¿Cómo sabe la base de datos que un usuario es admin? | Una cuenta es admin si su correo termina en `@usfq.edu.ec`: solo el admin crea cuentas (RN-01) y ese dominio solo puede ser admin (RN-02, RN-03). Las políticas de seguridad del catálogo usan esa regla. |
| S55 | En el formulario del catálogo (D3), el cliente pidió un campo «nivel». ¿Qué significa? ¿Es el nivel de conocimiento mínimo que debe tener un estudiante de Cine para reservar ese equipo (RN-47)? | El nivel de un producto o kit va de 1 a 3 y es el nivel mínimo para reservarlo; sin nivel, cualquier estudiante lo puede reservar. Mientras el cliente no lo confirme, el sistema guarda y muestra el nivel al admin, pero no impide ninguna reserva. |
| S56 | ¿Qué carreras se pueden elegir al crear una cuenta (RN-47)? | Una lista cerrada con las carreras del COCOA que entregue el cliente. Mientras tanto: Cine, Periodismo y Comunicación (sección 1), más «Otra». Solo Cine pide el nivel. Las cuentas creadas antes quedan sin carrera hasta que el admin la registre. |
| S57 | ¿Qué espacios abren los sábados, en qué horario y quién entrega y recibe ese día (RN-10, RN-11)? | El admin lo configura como horario especial del espacio (alcance 33). Hasta tenerlo, ningún espacio abre los sábados y el estudiante sigue viendo el sábado «cerrado». |
| S58 | ¿Cuánto tiempo sigue a la vista del admin una reserva aprobada que el estudiante canceló (RN-48)? | Se ve en el panel, con la etiqueta «Cancelada» y la hora de la cancelación, hasta la hora de inicio que tenía; después sigue en el historial. El admin también recibe el correo de cancelación (alcance 25). |
| S59 | ¿Hace falta buscar en el catálogo del estudiante? El cliente no lo pidió: lo propuso otro equipo en su demo del 2 dic, y el equipo lo adopta para que el estudiante encuentre un equipo sin recorrer todas las pestañas. | Un campo de búsqueda en el catálogo, que filtra por nombre del producto, kit o espacio dentro de las fechas elegidas, en todas las pestañas. El cliente lo valida. |
| S60 | ¿Hace falta buscar en el panel del admin? Es una idea del equipo, que sale de S59. | Un campo de búsqueda en Solicitudes (por estudiante o ítem), en el catálogo del admin (por nombre o número de unidad) y en Cuentas (por nombre o correo). El cliente lo valida. |
| S61 | ¿Cómo se cierra una sesión? El cliente no lo dijo; al preparar la demo del 2 dic se vio que, sin una forma de salir, una sesión iniciada no deja volver a «Entra a la bodega» en ese navegador. | El estudiante y el admin tienen un enlace «Salir» en su barra superior. Al salir, se borran también las fechas y el carrito guardados en ese navegador, porque las computadoras del COCOA se comparten. |

### Recorte del primer avance (2 dic)

Decisión del equipo del 1 dic 2026 (S31). Lo que sale **no se elimina del alcance**: vuelve para el avance 3 o la presentación final, con los criterios que ya tiene en `docs/backlog/`. Las Specs 07 a 13 de `docs/tablero/tarjetas.md` implementan lo que sí entra.

**Terminado el 2 dic 2026.** Después de la demo, todo lo recortado vuelve al backlog con su prioridad de S31 («Era»). Las tablas de abajo quedan como registro de lo que se mostró el 2 dic y de cómo se cubrió.

**Historias que salen completas del 2 dic**

| Historia | Alcance | Era (S31) | Cómo se cubre en la demo |
| --- | --- | --- | --- |
| HU-2.2 · Mantener productos y unidades | 22 | Must | El catálogo demo ya está cargado (HU-2.5). La unidad en mantenimiento y la dañada del criterio de éxito 4 se dejan preparadas en los datos antes de la demo. |
| HU-2.3 · Mantener kits | 22 | Must | Se usan los 5 kits del catálogo demo. |
| HU-2.4 · Mantener espacios | 22, 23 | Must | Se usan los 5 espacios de la migración 001 (S52). La marca «solo profesores y admin» ya existe en la base de datos: el catálogo del estudiante oculta esos espacios y la API rechaza una solicitud que los incluya (CA-2.4.3), pero el admin todavía no la cambia desde la app. Las estaciones del laboratorio (CA-2.4.4) salen. |
| HU-2.7 · Importar el catálogo desde el Excel | 24 | Después | Sin cambio (S46). El criterio de éxito 10 no se muestra el 2 dic. |
| HU-4.2 · Modificar una reserva | 15 | Must | Una solicitud con conflicto se rechaza y el admin habla con el estudiante (RN-19, RN-20). La bandeja no ofrece «Editar unidades». |
| HU-4.5 · Reservar para un profesor | 18 | Should, entra | Sale. |
| HU-4.6 · Perfil del estudiante | 19 | Should, parcial | El semestre del estudiante se ve en la bandeja y en «Cuentas». |
| HU-4.7 · Incidencias | 20 | Should, parcial | Sale. El bloqueo manual ya existe (HU-1.4). |
| HU-4.8 · Score | 21 | Después | Sin cambio. |
| HU-5.4 a HU-5.6 · Recordatorio, resumen diario y reporte semestral | 28 a 30 | Después | Sin cambio. |

**Historias que entran en parte**

| Historia | Lo que sale | Cómo se cubre en la demo |
| --- | --- | --- |
| HU-2.6 · Horarios y feriados | La pantalla de configuración (CA-2.6.2, CA-2.6.3 y CA-2.6.5 desde la app) y los horarios especiales (CA-2.6.4, RN-11, S21). | Rige el horario general de la Spec 02 (CA-2.6.1). Los feriados (25 dic 2026 y 1 ene 2027) y el fin de semestre se cargan por migración. El fin de semestre es provisional (`2026-12-18`) hasta que el admin lo confirme; se cambia con una migración. |
| HU-3.2 · Ver lo disponible | El bloqueo cruzado entre kits y sus componentes (CA-3.2.5, S1) y entre un espacio y sus estaciones (CA-3.2.6, S2). | Un kit se reserva como un ítem entero: choca solo con otra reserva del mismo kit, y no bloquea las unidades sueltas de sus componentes ni al revés. Es aceptable para la demo porque en el catálogo demo ningún kit tiene unidades asignadas (`kit_items.asset_id` vacío, S1). Un espacio choca solo con otra reserva del mismo espacio. |
| HU-3.3 · Carrito | El vencimiento a la hora sin actividad (CA-3.3.6, S5) y el aviso al cambiar las fechas (CA-3.3.7). | Al enviar, la API vuelve a revisar la disponibilidad (CA-3.4.3) y nombra el ítem que ya no está libre, así que ningún ítem ocupado se envía sin aviso. |
| HU-3.7 · Políticas | Entra solo si sobra tiempo. | Sin el texto del cliente todavía. |
| HU-5.1 · Correo de nueva solicitud | El reintento y el aviso de los correos que fallan (CA-5.1.3, S30). | Un correo que falla queda en el registro del servidor y no frena la solicitud (CA-5.1.2). |
| HU-5.3 · Reserva a seguridad | El PDF y el Excel (RN-36, S39). | Seguridad recibe al aprobar un correo de texto con el estudiante, las fechas y los ítems (criterio de éxito 8). |

**Otros ajustes del 2 dic**

- **Idioma:** la interfaz sigue teniendo sus textos en español y en inglés (RN-42), como en E1. El contenido del catálogo (`name_en`, `description_en`, S50) y los correos van solo en español hasta el alcance 32.
- **Correo de aprobación (DD-06):** el texto va sin artículo antes del ítem («Tu reserva de Oculus quest #2 y 2 ítems más está aprobada…»), porque el sistema no sabe si el nombre del ítem es masculino o femenino.

---

## 8. Épicas del MVP

| Épica | Descripción | Alcance que cubre |
| --- | --- | --- |
| **E1. Cuentas y acceso** | Login con correo institucional (clave del correo o, como alternativa, clave propia), solo cuentas creadas por el admin, roles, bloqueo y baja. | 1 a 5 |
| **E2. Catálogo e inventario** | Productos, unidades, kits y espacios con sus estados y horarios, mantenimiento del admin e importación desde el Excel. | 7, 22 a 24, 33 |
| **E3. Reserva del estudiante** | Fechas primero, catálogo disponible, carrito multi-ítem, validación de horario, políticas, "Mis reservas" y cancelación. | 6, 8 a 13 |
| **E4. Gestión de reservas del admin** | Bandeja de pendientes, modificación, aprobación o rechazo, no retiro, reservas para profesores, perfil, incidencias y score. | 14 a 21 |
| **E5. Notificaciones, documentos y reportes** | Correos, recordatorios, resumen diario, PDF y Excel por reserva, correo a seguridad y reporte semestral. | 25 a 30 |

El diseño responsive con la identidad COCOA (alcance 31) y el cambio de idioma (alcance 32) se aplican a todas las épicas.

---

## 9. Criterios de éxito y restricciones

### Criterios de éxito

El criterio del cliente (Resumen 4 y 5) es que **los estudiantes completen sus reservas de forma autónoma, agregando varios artículos al carrito sin errores, sin que el admin tenga que intervenir**. En la demo se comprueba así:

1. Un estudiante dado de alta por el admin entra con su correo institucional (con la clave del correo o, si se usa la alternativa, con la clave que creó desde el correo de confirmación).
2. No hay botón de "Crea tu cuenta", y un intento de crear una cuenta o de entrar con Gmail se rechaza.
3. Un estudiante reserva una unidad, un kit y un espacio en una sola solicitud, sin que el carrito se borre.
4. Para un rango de fechas, el catálogo no deja agregar al carrito unidades ocupadas por una reserva aprobada (se muestran según S17) ni unidades en mantenimiento, que siguen visibles con su nota. Las unidades dañadas o extraviadas no aparecen.
5. El sistema no permite elegir horas fuera de 8:30–17:00, horas que no caen en franjas de 30 min, ni fines de semana o feriados.
6. Al enviar, el estudiante ve que su solicitud está siendo procesada y que debe esperar el correo de aprobación, y el admin recibe el correo de la nueva solicitud (plazo: S47).
7. El admin no puede aprobar dos reservas de la misma unidad que se solapen o queden a menos de 30 min.
8. El admin aprueba una reserva desde el celular, y el estudiante y seguridad reciben su correo. El correo de aprobación llega a la bandeja de entrada (no a spam ni a cuarentena) de una cuenta `@estud.usfq.edu.ec` real del equipo, porque hoy a muchos estudiantes no les llega.
9. El estudiante no puede cancelar a menos de 1 h del inicio.
10. El catálogo real del cliente está cargado desde su Excel.

### Restricciones

- **Fechas:** primer avance del prototipo el **2 de diciembre de 2026** (11 nov). El proyecto es el proyecto final del semestre y se entrega como prototipo funcional en diciembre (Resumen 2, 4 y 5). Qué entra en cada entrega: S31.
- **Equipo:** una sola persona (Avance 1), por lo que el alcance se limita a lo listado en la sección 3.
- **Aprobación:** Santiago y Luis Daniel revisan los avances, prueban la experiencia de usuario y asisten a la presentación final, donde eligen entre las propuestas de los equipos la que se publica (Resumen 4 y 5).
- **Stack y TI:** libertad total, sin lineamientos de TI. El equipo recomendó Supabase y Render (11 nov).
- **Planes gratis (decisión del equipo):** el prototipo que se presenta al final del proyecto funciona con los planes gratis de Supabase, Render y cualquier otro servicio que haga falta. La infraestructura se arma para poder escalar a los planes pagados si el sistema pasa a producción; ese costo se conversa con el cliente según cuánto cueste (11 nov).
- **Cuentas de prueba:** el equipo tiene cuentas `@estud.usfq.edu.ec` propias para probar el login y la llegada de los correos.
- **Datos existentes:** el catálogo se carga desde el Excel del cliente, que marcará los espacios solo para profesores y admin y los equipos numerados. No se migra nada de EZRentOut (11 nov). El profesor del curso entregó un catálogo demo de 30 productos, generado desde esos exportes, que ya está cargado en el proyecto de Supabase del equipo. Estado de los datos y del Excel: S45, S46 y S48.
- **Imágenes:** dependen de que el cliente pueda exportarlas del sistema actual (11 nov). El catálogo demo trae 34 fotos, ya publicadas en Supabase (S13).
- **Identidad visual:** falta que el cliente entregue el logo COCOA (11 nov).

---

## 10. Decisiones de diseño

La identidad visual y casi todas las reglas de diseño se definen en el [brand board v1.3](../diseno/brand-board-cocoa.pdf) (fuente editable: [brand-board-cocoa.html](../diseno/brand-board-cocoa.html)) y se aplican en [DESIGN.md](../../DESIGN.md). Esta sección registra solo las decisiones de diseño del equipo que **no están en el brand board** ni en las secciones anteriores. DESIGN.md no puede contener ninguna decisión que no esté en el brand board o en este PRD: si se agrega una nueva, se registra aquí en el mismo commit, o se lleva al brand board. Si el brand board contradice a este PRD, manda el PRD (y, sobre los dos, lo que dijo el cliente) hasta que se publique una versión nueva del brand board. Los cambios al brand board se hacen en su HTML y luego se vuelve a exportar el PDF.

La versión 1.3 del brand board (30 nov 2026) se alinea con la versión 1.5 de este PRD: seguridad recibe la reserva aprobada en PDF y Excel (RN-36; modificación y cancelación en S39), la página se puede ver completamente en inglés (alcance 32, RN-42), y se agregan la pestaña «Otros» (DD-08) y los ítems por cantidad (DD-09). No contradice a este PRD, pero no incluye lo que se agregó después de la versión 1.5, que vale desde este PRD:

- Las barras superiores: «Solicitudes» y «Cuentas» en el panel (DD-10) y «Salir» en el estudiante y en el panel (DD-15).
- Las pantallas en computadora (DD-11).
- Las fechas y las categorías fijas al bajar por el catálogo (DD-12).
- Las acciones de Cuentas en el celular y la reserva hecha por el admin (DD-13, DD-14).
- La sección «Canceladas» de la bandeja (DD-16).
- La edición de los ítems de una reserva (DD-17).
- El catálogo del panel y la barra del panel en dos filas (DD-18).
- Los kits en el catálogo del panel (DD-19).
- Los espacios y las estaciones en el panel y en el catálogo del estudiante (DD-20).
- El bloqueo cruzado entre kits, unidades, espacios y estaciones (DD-22).
- El vencimiento del carrito y el aviso al cambiar las fechas (DD-23).
- El aviso y la pantalla de los correos que no salieron (DD-24).
- La sección «Horario» del panel, el horario especial y el día con solo espacios abiertos en el selector de hora (DD-21; RN-10, S57). Mientras ningún espacio tenga horario especial, el sábado sigue «cerrado», como muestra el brand board.
- La carrera y el nivel del estudiante en Cuentas (DD-25, RN-47), y en su perfil (alcance 19).
- «Nueva reserva» en Solicitudes, «Generar reserva» en Cuentas y el flujo de la reserva hecha por el admin (DD-26).

Su pie todavía cita el PRD v1.5. Estas diferencias pasan al brand board en su próxima versión.

- **DD-01.** El sistema de diseño se aplica a la interfaz del estudiante, al panel admin, a los correos y al PDF de la reserva.
- **DD-02.** El archivo de tokens `styles/tokens.css` se importa una sola vez, en la entrada de la app.
- **DD-03.** Nombres de las variables que el brand board no nombra: `--estado-pendiente-fondo`, `--estado-aprobada-fondo`, `--estado-retirada-fondo`, `--estado-cerrada-fondo`, `--fuente-titulos`, `--fuente-texto`, `--texto-pagina-celular`, `--interlineado-titulos` e `--interlineado-texto`.
- **DD-04.** NEXA se declara con `@font-face` apuntando a `fonts/Nexa-Bold.woff2`, con `font-display: swap`.
- **DD-05.** El mensaje de carga va en gris de texto secundario y dice qué se está cargando. El botón que envía se deshabilita para evitar envíos dobles.
- **DD-06.** El mensaje de éxito nombra lo que se logró y el siguiente paso, con fecha y hora.
- **DD-07.** Si un equipo o kit no tiene foto (S13), la tarjeta muestra en su lugar un recuadro del mismo tamaño en `--color-superficie` con el texto «Sin foto» en `--color-texto-secundario`. No se usan iconos, ilustraciones ni fotos de reemplazo.
- **DD-08.** Las pestañas del catálogo son Cámaras, Audio, Luces, Otros, Kits y Espacios. Cada categoría del catálogo pertenece a una pestaña (columna `grupo`, que el admin puede cambiar): **Cámaras** agrupa Cámaras, Óptica, Accesorios de Cámara, Accesorios de Video y Trípodes; **Audio**, Microfonía y Accesorios y Grabadoras y Mezcladoras; **Luces**, Luces y Accesorios, Foto y Grip; **Otros**, MOJO, Interactividad, Medios interactivos y toda categoría nueva sin grupo.
- **DD-09.** Un ítem por cantidad (S3) no tiene selector de unidades: su tarjeta muestra un selector numérico (botones «−» y «+» de 44 px con el número entre ellos), de 1 hasta lo libre en las fechas elegidas, y el botón nombra lo que agrega: «Agregar 3 a la reserva». En el carrito y en los documentos va en una sola línea con la cantidad delante del nombre: «3 × Avenger Steel Baby Stand». Cada pieza cuenta como un ítem en el total.
- **DD-10.** En el panel de la bodega, la barra superior tiene los enlaces «Solicitudes» y «Cuentas». El enlace activo va en negrita y subrayado. En el celular, la barra muestra el logo reducido y los dos enlaces; en escritorio, además, «Panel de la bodega» y la fecha. Con el catálogo del panel se agrega «Catálogo» y la barra del celular pasa a dos filas (DD-18).
- **DD-11.** Todas las pantallas (estudiante, acceso y panel de la bodega) se diseñan primero para el celular y, desde 768 px de ancho, se adaptan a la computadora. Ninguna queda pegada a la izquierda:
  - **Formularios y listas de una columna** (Entrar, Recuperar, Crear clave, Aviso de privacidad, Tus fechas, Revisar y enviar, Solicitud enviada, Mis reservas, Bloquear y Confirmar baja): mantienen su ancho máximo de 480 px y van centrados a cualquier ancho mayor que esa columna, no solo desde 768 px, para que el login y los formularios tampoco queden a la izquierda en un celular grande en horizontal o en una tablet.
  - **Catálogo:** centrado en un ancho máximo de 1200 px, con el bloque «Tus fechas» y las pestañas arriba y las tarjetas en una grilla de columnas de al menos 260 px (2 columnas a 768 px, 4 a 1280 px). La barra inferior del carrito sigue ocupando todo el ancho, con el resumen y el botón alineados a los bordes del catálogo.
  - **Solicitudes:** centrada en un ancho máximo de 1200 px. De 768 a 1023 px, las tarjetas van en una grilla de 2 columnas; desde 1024 px sigue la tabla, dentro de ese ancho.
  - **Cuentas:** centrada en un ancho máximo de 1200 px. Desde 1024 px, el formulario «Nueva cuenta de estudiante» va en una columna de 320 px a la izquierda y la tabla de estudiantes a su derecha, en lugar de debajo (reemplaza esa regla de la Spec 06).
- **DD-12.** En el catálogo del estudiante, el bloque «Tus fechas» y la fila de pestañas de categoría quedan fijos arriba de la pantalla al bajar (`position: sticky`, sobre fondo `--color-fondo`, para que las tarjetas no se vean por detrás), en el celular y en la computadora. La barra superior se va con el scroll. Lo pidió el cliente en la demo del 2 dic (D5).
- **DD-13.** En Cuentas, en el celular, si «Bloquear» (o «Quitar bloqueo») y «Dar de baja» no caben en una línea, «Dar de baja» va debajo de «Bloquear», alineado a la izquierda, sin desplazamiento horizontal. Lo pidió el cliente en la demo del 2 dic (D6). Se observó solo por debajo de unos 325 px de ancho, así que tiene prioridad baja.
- **DD-14.** Hay dos maneras de llegar al formulario de reserva del admin (RN-49): el botón «Generar reserva» en la tarjeta o la fila de cada cuenta de estudiante, junto a «Bloquear» y «Dar de baja», que abre el formulario con ese estudiante ya elegido; o «Nueva reserva» en el panel, donde el admin elige primero si es para un estudiante o para un profesor. Si es para un estudiante, el formulario pide su correo institucional antes de las fechas; si es para un profesor, pide la nota con el profesor y la clase (alcance 18). Después siguen las fechas, los ítems y el envío, como en el flujo del estudiante.
- **DD-15.** «Salir» (S61) es un enlace de texto, con el estilo de los demás enlaces de la barra y una zona táctil de 44 px, y va último en la barra: después de «Mis reservas» en la del estudiante; en el panel, después de «Cuentas» en el celular y después de la fecha en la computadora (con DD-18, en el celular va en la fila de arriba, a la derecha del logo). Está en todas las pantallas con sesión iniciada; en el aviso de privacidad, cuya barra no tiene otros enlaces, aparece solo «Salir». No aparece en Entrar, Recuperar, Crear clave ni Crear una clave nueva. Sale sin pedir confirmación y sin mensaje de éxito: la pantalla «Entra a la bodega» muestra que la sesión se cerró. En inglés: «Sign out». Wireframes en `docs/specs/18-cerrar-sesion/wireframes/`.
- **DD-16.** En Solicitudes, las reservas aprobadas que el estudiante canceló (RN-48) van en una sección propia, «Canceladas», entre «Por retirar» y «Retiradas», con la línea «Las canceló el estudiante: no prepares el equipo.». A diferencia de las otras secciones, solo se muestra si hay alguna. Cada reserva lleva la etiqueta «Cancelada» y la fecha y hora de la cancelación («Cancelada el mié 2 dic · 16:40»; en la tabla, en una última columna «Cancelada»), sin acciones ni fondo resaltado, y no cuenta en ningún contador. Sale de la bandeja a la hora de inicio que tenía (S58). En inglés: «Cancelled». Wireframes en `docs/specs/19-canceladas-admin/wireframes/`.
- **DD-17.** «Editar unidades» (alcance 15, RN-19) es un botón secundario en las reservas pendientes y aprobadas de Solicitudes; en el celular, el botón primario va en su propia fila a todo el ancho y debajo van «Editar unidades» y el enlace. Abre una pantalla propia, «Editar la reserva de <nombre>», con un recuadro por ítem: las unidades y los kits con un selector como tallas, que muestra debajo de cada unidad ocupada el primer nombre de quien la tiene aprobada; los ítems por cantidad con «−» y «+»; «Quitar» en cada uno, deshabilitado si queda uno solo. «Agregar un ítem» abre las pestañas del catálogo con lo libre en el rango de la reserva. Nada se guarda hasta «Guardar cambios», que valida todo a la vez, y «Cancelar» descarta sin preguntar. Debajo (a la derecha desde 1024 px), «Cambios» lista quién hizo cada cambio y cuándo (S27), y la bandeja muestra el último: «Modificada por Santiago · mié 2 dic · 15:20». Wireframes en `docs/specs/20-modificar-reserva/wireframes/`.
- **DD-18.** El panel tiene una sección «Catálogo» (alcance 22), entre «Solicitudes» y «Cuentas». En el celular, la barra del panel pasa a dos filas: arriba, el logo reducido y «Salir»; abajo, «Solicitudes», «Catálogo» y «Cuentas», con el activo en negrita y subrayado, para que quepa desde 320 px. En la computadora sigue en una fila. El catálogo del panel tiene una lista por pestaña (Cámaras, Audio, Luces y Otros, DD-08) con «Nuevo producto»; una pantalla por producto, con sus datos, su nivel (S55) y sus unidades, cada una con su número, su serie, su estado y «Editar», y «Agregar la unidad #N», que anuncia el número que recibirá; un formulario de producto de una columna, como el de Cuentas (D3), con los textos en español e inglés (S50), la categoría, el nivel, hasta dos fotos (RN-34) y, al crear, el número de unidades; y una pantalla por unidad para cambiar la serie y el estado (nunca «En uso», RN-27), con «Dar de baja la unidad» al final, que se confirma en otra pantalla como la baja de una cuenta. Los productos por cantidad (DD-09) se ven con «Por cantidad · 18». Wireframes en `docs/specs/21-productos-unidades/wireframes/`.
- **DD-19.** El catálogo del panel (DD-18) tiene además la pestaña Kits, después de Otros. Con ella activa, el botón primario dice «Nuevo kit». Cada kit se muestra con su foto (o «Sin foto», DD-07), su nombre propio (RN-31) y cuántos productos y piezas trae («2 productos · 2 piezas»); desde 1024 px, en una tabla con su contenido. La pantalla de un kit muestra su contenido con la cantidad delante («1 × Sony PXW-Z90V», DD-09) y «Editar kit». El formulario de kit, de una columna como el de producto, tiene el nombre, la descripción en español e inglés (S50), una foto y los componentes: cada uno es un producto con su cantidad («−» y «+», de 1 a 50), no una unidad concreta (S1), y se agrega desde una lista de productos. Separar un kit (RN-31) es quitarle un componente con «Quitar» y guardar, sin confirmación: antes de guardar se puede deshacer. Un kit no se guarda sin nombre ni sin componentes. Wireframes en `docs/specs/22-kits/wireframes/`.
- **DD-20.** El catálogo del panel (DD-18) tiene además la pestaña Espacios, después de Kits, con «Nuevo espacio». Cada espacio se muestra con su foto (o «Sin foto», DD-07), su nombre, sus estaciones («3 estaciones» o «Sin estaciones») y, si corresponde, la etiqueta «Solo profesores y admin» (RN-32). El formulario de espacio, de una columna, tiene el nombre y la descripción en español e inglés (S50), una foto y la casilla «Solo para profesores y admin». La pantalla de un espacio dice quién lo reserva y lista sus estaciones, con «Agregar la estación N». Todo espacio puede tener estaciones (RN-33): cada una es una unidad de un producto propio del espacio, que no aparece en las pestañas de equipos y se edita en la pantalla de unidad. En el catálogo del estudiante, la tarjeta de un espacio con estaciones tiene un selector como tallas, «Qué reservas», con «Completo» y «Est. 1», «Est. 2»…, y el botón nombra lo elegido («Agregar estación 2 a la reserva»). En la reserva, la bandeja y los correos, una estación va como «Laboratorio MS-204 · estación 2». Al implementar (Spec 23): «Completo» ocupa dos columnas del selector; la casilla mide 24 px dentro de una zona táctil de 44 px; y, con seis pestañas, por debajo de 390 px las pestañas pierden su relleno para caber en una fila desde 320 px, en el panel y en el catálogo del estudiante. Wireframes en `docs/specs/23-espacios/wireframes/`.
- **DD-21.** El panel tiene una cuarta sección, «Horario» (`/admin/horario`), después de «Cuentas» en la barra (DD-10, DD-18). Tiene el horario general (días y horas de inicio y fin), el fin de semestre y los feriados, cada bloque con su propio botón secundario. El horario especial (RN-11) va en la pantalla de cada producto y de cada espacio. Lo forman tramos (días, inicio y fin, de 00:00 a 23:30 cada 30 min, S21) que reemplazan al horario general para ese ítem, y un día va en un solo tramo. Un feriado cierra también los horarios especiales. En «Tus fechas», un día que el horario general cierra y que solo abren espacios se puede elegir, dice «solo esp.» (abreviado como «mant.») y muestra solo sus franjas (RN-10, S57). En el catálogo de ese día solo se ofrecen los espacios abiertos, con un aviso. Un ítem con horario especial dice su horario en la tarjeta y, si tus fechas no caen en él, se ve con la píldora «fuera de horario» y no se puede elegir. Un ítem con el horario general que no abre en tus fechas no aparece. Wireframes en `docs/specs/24-horarios/wireframes/`.
- **DD-22.** El bloqueo cruzado (S1, S2) se ve así:
  - en el catálogo del estudiante, un kit al que le falta una pieza en tus fechas lleva la píldora gris «faltan piezas», la nota «! ninguno libre en tus fechas» (o «! solo 1 libre…») debajo de la línea de «Incluye» que no alcanza y el botón deshabilitado «Falta una pieza en tus fechas»;
  - una unidad dentro de un kit aprobado se ve «en uso», como cualquier otra (S17);
  - en la tarjeta de un espacio, una estación ocupada deja «Completo» en «en uso», y el espacio completo ocupado deja todas sus estaciones en «en uso».

  Al aprobar un kit, el servidor le asigna sus unidades, sin que el admin las elija: la fija del componente si tiene, o las primeras libres por número, dejando para el final las que están en otra solicitud pendiente. El admin las ve debajo del kit en la bandeja y en «Editar la reserva», una por línea, con sangría y en gris. Los choques nuevos de la bandeja nombran el kit o el espacio con el que chocan. Un espacio con estaciones se nombra «Laboratorio MS-204 (completo)» en la bandeja, en Mis reservas y en los correos. Wireframes en `docs/specs/25-bloqueo-cruzado/wireframes/`.
- **DD-23.** El carrito vence tras 1 h sin actividad (S5). Cuentan como actividad agregar, quitar o cambiar un ítem, cambiar las fechas y abrir «Tus fechas», el catálogo o «Revisar y enviar». Al vencer se vacía solo el carrito, sin las fechas, y el catálogo muestra un aviso gris con el motivo. Al cambiar las fechas nada se borra solo:
  - «Tus fechas» avisa, si hay ítems, que se señalarán los que ya no estén libres;
  - el catálogo muestra un mensaje de error con «Revisar mi reserva»;
  - la barra inferior dice «3 ítems · 2 no libres» (el total cuenta piezas, DD-09, y «no libres» cuenta líneas);
  - en «Revisar y enviar», cada ítem marcado lleva icono, nombre en negrita y motivo, y «Enviar solicitud» queda deshabilitado con su motivo hasta quitarlos o cambiar las fechas.

  Wireframes en `docs/specs/26-carrito-vence/wireframes/`.
- **DD-24.** Los correos de la API que fallan se guardan en una cola en la base de datos, porque la API de Render se duerme. Se reintentan solos tres veces, a 1, 5 y 30 min, cuando la API está despierta (S30). Después del cuarto intento, Solicitudes muestra arriba de los contadores un mensaje de error («2 correos no salieron después de 4 intentos.») con «Ver correos sin enviar», que lleva a «Correos sin enviar» (`/admin/correos`). Esa pantalla muestra cada correo con qué es, para quién, la reserva y sus intentos, con «Reintentar» y «Descartar», sin confirmación. Desde 1024 px es una tabla. El panel nunca muestra el texto del correo ni las direcciones. Wireframes en `docs/specs/27-correos-fallidos/wireframes/`.
- **DD-25.** En «Nueva cuenta de estudiante», después de «Semestre», va «Carrera», una lista desplegable obligatoria con Cine, Periodismo, Comunicación y Otra (S56). Solo con Cine aparece debajo «Nivel de conocimiento», con 1, 2 y 3 como tallas, sin ninguno elegido, y la ayuda «En Cine se empieza en el nivel 1 y se termina en el 3.» (RN-47). El mensaje de éxito nombra la carrera entre paréntesis: «(Cine · nivel 2)». En Cuentas, la carrera va en su propia línea debajo del correo en el celular, y como columna «Carrera» después de «Sem.» desde 1024 px. Una cuenta creada antes dice «Sin carrera», en gris. La carrera se guarda aparte de `perfiles`, para que el estudiante no la pueda leer. Wireframes en `docs/specs/28-carrera-nivel/wireframes/`.
- **DD-26.** La reserva hecha por el admin (DD-14, RN-49): «Nueva reserva» es un botón secundario a la derecha del título «Solicitudes», porque ahí el primario ya es «Aprobar la de …». Abre «¿Para quién es?», con dos opciones de radio, «Un estudiante» y «Un profesor», y debajo el campo de la elegida: «Correo institucional del estudiante», que se comprueba antes de las fechas, o «Profesor y clase», que no puede quedar vacío. «Generar reserva» solo está en las cuentas activas y abre las fechas con ese estudiante elegido. Fechas, catálogo y «Revisar y crear» son los del estudiante, con el recuadro «Reserva para» y «Cambiar» arriba, «Libre en estas fechas» como título del catálogo, los espacios «Solo profesores y admin» incluidos con su etiqueta, y el primario «Crear reserva aprobada». Al crear, vuelve a Solicitudes con la reserva en «Por retirar». En la bandeja, la reserva de un profesor se titula con su nota y lleva «Reserva de profesor» donde va el semestre, y la primera columna de la tabla se llama «Para». El estudiante ve la suya en «Mis reservas» sin ninguna marca. Wireframes en `docs/specs/29-reserva-admin/wireframes/`.

## 11. Uso de IA
**Herramienta usada:** Claude Code

### Avance 2
- **PRD:** Se usó Claude para comparar las decisiones hechas en el PRD con lo establecido en las reuniones con el cliente. Se permitió que edite el archivo para asegurar que todo coincida, y se le informó que las decisiones del cliente tienen absoluta prioridad y que, si algo en el PRD contradice al cliente, se lo debe cambiar para coincidir con las decisiones del cliente. Se usó para asegurar que el PRD y los documentos de diseño coincidan. También se usó Claude para cuestionar el PRD después de los cambios, y se encontraron algunas contradicciones internas. Se le permitió editar para resolver estas contradicciones, recordándole que lo que dice el cliente manda en cualquier punto de conflicto.
- **PRD v1.3:** Se usó Claude para verificar el PRD contra todos los archivos de `docs/fuentes/`, con la regla de que, si se contradicen, gana lo que respondió el cliente el 11 nov, y de que lo que no está en las fuentes va solo en la sección 7. Claude movió a la sección 7 las decisiones del equipo y los datos del diagnóstico, y corrigió los puntos que no coincidían con las fuentes.
- **PRD v1.4:** Se le dieron a Claude aclaraciones del equipo (dominios USFQ, permisos iguales para los admins, traducción completa al inglés, planes gratis, cuentas de prueba del equipo y ciclo de estados confirmado) para que esos puntos dejen de figurar como supuestos.
- **brand-board-cocoa:** Se usó Claude para leer el brand board y asegurar que coincida con el PRD y DESIGN.md. Se creó una versión HTML del brand board para poder actualizarlo de manera más eficiente durante el proceso de chequeos de coincidencia.
- **DESIGN.md:** Se usó Claude para borrar la información de DESIGN.md del Invernadero Encantado, dejando solo una plantilla del documento. También se usó Claude para asegurar que todas las decisiones en DESIGN.md sean trazables a algo establecido en el brand board y el PRD. Se le permitió editar para asegurar esto.
- **Ortografía:** Se usó Claude para revisar la ortografía del PRD, DESIGN.md y el brand board (PDF y HTML).

### Primer avance del prototipo (2 dic)
- **Catálogo demo y PRD v1.5:** Se usó Claude para verificar el catálogo demo que entregó el profesor (integridad de los datos y fotos publicadas en Supabase; la consulta de las vistas la verificó el equipo desde el navegador) y para compararlo con el PRD y DESIGN.md. Claude propuso un plan, el equipo decidió que el catálogo es un dato del profesor (no una fuente de requisitos) y aceptó manejar por cantidad los ítems sin serie. Con eso, Claude escribió la migración `supabase/migrations/001_extension_catalogo.sql` y actualizó el PRD (S1, S3, S13, S46, S48 a S54 y DD-07 a DD-09), la revisión de catálogos, DESIGN.md, el brand board y el README.
