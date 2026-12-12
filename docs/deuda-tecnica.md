# Deuda técnica

Registro de los atajos que el equipo tomó para llegar al prototipo del 2 dic 2026 y de lo que quedó pendiente. Cada entrada dice qué se hizo, qué riesgo deja y cómo se paga. Las entradas se citan por su id (DT-xx).

**Cómo se mantiene:**

- Una spec que toma un atajo lo anota en su sección «Pendientes» y lo agrega aquí en el mismo commit.
- Una spec que paga una deuda mueve la entrada a «Pagada», con la spec que la pagó. Los ids no se reutilizan.
- Lo que falta de funcionalidad (historias que todavía no se hacen) vive en `docs/backlog/` y su orden, en [epicas.md](backlog/epicas.md#orden-para-el-avance-3). Aquí solo se anota cuando el prototipo de hoy lo cubre con un atajo.

**Estado al 2 dic 2026:** Specs 01 a 17 implementadas; la Spec 18 (cerrar sesión) está por hacer.

---

## 1. Funcionalidad cubierta con un atajo

Del recorte del primer avance ([PRD §7](prd/PRD.md#recorte-del-primer-avance-2-dic)). Las historias vuelven en el avance 3 con su prioridad.

| Id | Atajo de hoy | Riesgo | Se paga con |
| --- | --- | --- | --- |
| DT-57 | Los horarios reales de los sábados (S57) y de la sala de edición (S21) no están cargados: el Podcast y los demás usan el general hasta que el admin los cargue (Spec 24). | El estudiante no puede reservar un sábado aunque la bodega abra. | El admin los carga en «Horario especial» cuando el cliente los dé |
| DT-58 | Un kit o una unidad no tienen horario propio: los kits usan el general y las unidades, el de su producto (Spec 24). | Un kit que solo sale en un horario se reserva fuera de él. | Una spec que lo pida |
| DT-59 | Guardar un horario, un feriado o un fin de semestre nuevos no avisa de las reservas que ya existen y quedan fuera (Spec 24). | Una reserva aprobada cae en un feriado nuevo sin que nadie lo note. | Listar las afectadas al guardar |
| DT-63 | El admin no elige ni cambia a mano las unidades de un kit: el servidor las asigna al aprobar, y «Editar unidades» no las toca. Para cambiarlas, quita el kit y lo vuelve a agregar (Spec 25, DD-22). | Una unidad asignada que se daña antes del retiro obliga a quitar y volver a agregar el kit. | Una spec de cambio de piezas |
| DT-64 | Una reserva aprobada que queda con un choque (una pieza de su kit pasa a mantenimiento, o se aprueba algo que la pisa por SQL) no avisa a nadie (Spec 25). | El admin se entera al preparar el retiro. | Una spec de avisos de reservas afectadas |
| DT-65 | «(completo)» se decide con las estaciones que ve el estudiante (`v_unidades_estudiante`), no con todas las que no están de baja; el artículo de «el laboratorio está reservado completo» sale de la primera palabra del nombre; y el cliente traduce «(completo)» por el sufijo de la etiqueta (Spec 25). | Un espacio con todas sus estaciones dañadas se nombra sin «(completo)»; un nombre femenino que no termine en «a» lleva «el». | Guardar el artículo del espacio y mandar las etiquetas con su tipo |
| DT-66 | El 409 de `POST /api/reservas` revisa cada kit por separado contra lo libre: no suma lo que pide la misma solicitud de ese producto (un kit y una unidad suelta del mismo producto). `conflictos_reserva` sí lo suma, al aprobar (Spec 25). | La solicitud se envía y el choque aparece en la bandeja. | Sumar la demanda de la solicitud en `revisarItems` |
| DT-67 | Un estudiante que está en Supabase Auth sin fila en `perfiles` pasa la sesión, pero al reservar recibe un 500: falla la llave foránea `reservas_estudiante_id_fkey`. Pasó con una cuenta de prueba creada a mano (Spec 25, CA-25.12). | Una cuenta creada fuera de la invitación no puede reservar y ve «Algo salió mal». | Exigir el perfil en `requerirSesion` o crearlo al entrar |
| DT-60 | Al editar una reserva (Spec 20), el admin no valida el horario (Spec 24). | El admin puede dejar un ítem fuera de su horario especial. | Validar con `validarRango` y los especiales en la edición |
| DT-61 | Los feriados que se repiten cada año se cargan uno por uno (Spec 24). | Olvidar cargar el feriado del año siguiente. | Feriados con repetición anual |
| DT-68 | El carrito vence solo en el teléfono (`localStorage`) y no aparta nada mientras está armado (RN-17, Spec 26). | Dos estudiantes arman el mismo ítem a la vez; el segundo se entera al enviar (409). | Una spec que aparte los ítems en el servidor, si el cliente lo pide |
| DT-69 | «Revisar y enviar» no tiene selector de cantidad: un ítem por cantidad que pide de más se quita y se vuelve a agregar desde el catálogo (Spec 26). | Un paso más para el estudiante. | Un selector de cantidad en «Revisar» |
| DT-70 | No se avisa antes de que el carrito venza (Spec 26). | El estudiante que vuelve a la hora y un minuto encuentra el carrito vacío sin haber sido avisado. | Un aviso unos minutos antes |
| DT-71 | El carrito guarda solo el nombre en español de un espacio completo: en inglés, «Revisar y enviar» muestra «Estudio Podcast» (Specs 09 y 23; visto en las capturas de la Spec 26). Las estaciones sí guardan `nombreEn`. | Un texto en español en la pantalla en inglés (RN-42). | Guardar `nombreEn` al agregar un espacio y usar `nombreEnIdioma` en `etiqueta` |
| DT-72 | Los correos de Supabase Auth (invitación y recuperación de clave) no pasan por la API: no entran en la cola ni en «Correos sin enviar» (Spec 27). | Un estudiante sin invitación no aparece en ningún aviso del panel. | Leer los fallos de Auth en sus registros, o enviar esos correos desde la API |
| DT-73 | Si el correo deja de funcionar, el admin solo se entera al abrir Solicitudes: no hay aviso por otro medio (Spec 27). | Días sin correos si nadie entra al panel. | Un aviso por otro canal (por ejemplo, el resumen diario de HU-5.5) |
| DT-74 | Los reintentos solo corren cuando la API está despierta: al arrancar y después de una petición, una vez por minuto como mucho (Spec 27, DT-31). | Con la API dormida, un correo espera a la siguiente visita. | Un ping o un cron que despierte la API |
| DT-75 | La cola guarda los destinatarios del momento del fallo: si cambian `CORREOS_ADMIN` o `CORREO_SEGURIDAD`, el reintento va a los de antes (Spec 27). | Un aviso a una dirección que ya no se usa. | Guardar el destino y armar `para` al reintentar |
| DT-76 | Mientras Resend no tenga dominio (DT-29), todo correo a un estudiante falla con `EMESSAGE` y termina en «Correos sin enviar» (visto en el recorrido de la Spec 27). | El panel se llena de correos que no pueden salir. | Verificar el dominio en Resend (DT-29) |
| DT-77 | La carrera y el nivel solo se registran al crear la cuenta (Spec 28). Una cuenta que ya existía queda «Sin carrera» y no hay forma de cambiarla desde el panel (S56). | Las cuentas de antes del 11 dic nunca tienen carrera. | Spec para editar el perfil académico de una cuenta |
| DT-78 | La lista de carreras (Cine, Periodismo, Comunicación, Otra) es provisional (S56). Está en el `check` de `perfiles_academicos`, en `CARRERAS` del dominio y del cliente. | Si el COCOA usa otras carreras, hay que tocar tres lugares. | Lista del cliente → migración nueva y los dos `CARRERAS` |
| DT-79 | El nivel de Cine se guarda pero no se usa (S55), y solo se ve en Cuentas y en el perfil del estudiante (Spec 30). La bandeja no lo trae. | El admin no ve el nivel al aprobar. | Regla del cliente sobre el uso del nivel (S55) |
| DT-86 | El perfil del estudiante (Spec 30) no muestra los «materiales retirados» ni el «nivel de uso» del alcance 19: HU-4.6 tiene criterios parciales. | El admin decide sin ver cuánto usa la bodega cada estudiante. | Los criterios del cliente para HU-4.6 |
| DT-87 | Al perfil solo se llega desde Cuentas: no desde el nombre del estudiante en Solicitudes, y sus reservas no se abren desde el perfil (Spec 30). | El admin vuelve a Solicitudes para actuar sobre una reserva que vio en el perfil. | Una spec de navegación del panel |
| DT-88 | El perfil trae todas las reservas del estudiante, sin paginar (Spec 30). | Con muchos semestres de historial, el perfil carga lento. | Paginar o limitar por semestre cuando haga falta |
| DT-89 | `leerNombres` nombra las unidades con `v_unidades_estudiante`: una unidad dañada, extraviada o de baja sale como «Unidad», sin nombre ni número. Pasa en la bandeja y en el perfil (visto en el recorrido de la Spec 30, en una reserva rechazada). | El admin no sabe qué unidad tenía una reserva vieja. | Leer `assets` en las rutas del admin |
| DT-90 | La búsqueda del catálogo (Spec 31) solo mira el nombre: no la descripción, la marca, el número de serie ni el contenido de un kit. | «z90» no encuentra un kit que la lleve si su nombre no la dice. | Pedido del cliente o del uso real |
| DT-91 | La búsqueda está en el catálogo del estudiante (Spec 31) y en el panel (Spec 32), pero no en el catálogo de la reserva del admin (Spec 29) ni en «Agregar un ítem» al editar una reserva. | El admin busca a mano entre pestañas al armar o editar una reserva. | Una spec para esas dos pantallas |
| DT-92 | El COCOA no ha visto la búsqueda del catálogo (S59): dónde va y cómo se ve salen de los wireframes de la Spec 31. | Puede pedir cambios después de usarla. | Próxima visita al cliente |
| DT-93 | La búsqueda del panel (Spec 32) mira el nombre, la nota, las etiquetas de los ítems y el correo, según la pantalla: no busca por número de serie, por fechas ni en el historial de reservas antiguas, y cada pantalla busca por separado. | El admin no encuentra una reserva vieja ni una unidad por su serie. | Pedido del cliente o del uso real |
| DT-95 | El COCOA no ha visto la búsqueda del panel (S60, D10): dónde va y cómo se ve salen de los wireframes de la Spec 32. | Puede pedir cambios después de usarla. | Próxima visita al cliente |
| DT-09 | Seguridad recibe al aprobar un correo de texto, sin el PDF ni el Excel. No recibe aviso si la reserva se modifica o se cancela (S39). | Seguridad no tiene el documento que usa para revisar lo que sale. | HU-5.3 |
| DT-10 | En la bandeja, el perfil del estudiante es solo el semestre. La carrera y el nivel se registran y se ven en Cuentas desde la Spec 28 y en el perfil desde la Spec 30, pero no en la bandeja (DT-79). No hay incidencias ni score. | El admin aprueba sin el historial que pidió el 11 nov. | HU-4.7, HU-4.8 |
| DT-99 | No hay casilla de «acepto las políticas» antes de enviar: «Políticas de la bodega» solo se lee (Spec 33, DD-30). | No queda constancia de que el estudiante las leyó. | Pedido del cliente |
| DT-100 | Las políticas solo se abren desde «Revisar y enviar» o con el enlace directo `/politicas`: no hay enlace en la barra superior ni en el aviso de privacidad (Spec 33). | El estudiante no las encuentra si no está armando una reserva. | Pedido del cliente o del uso real |
| DT-12 | El idioma es el español (`client/src/textos/index.js`); el inglés solo se activa a mano con `cocoa.idioma` = `en` en localStorage, para capturas y tests (Spec 25). La interfaz tiene sus textos en inglés, pero no hay selector, y los mensajes de error de la API, los correos y el contenido del catálogo (`name_en`, `description_en`) existen solo en español. | Un estudiante de intercambio no puede usar la página en inglés (RN-42). | Alcance 32, después de cerrar los textos de las pantallas nuevas |
| DT-44 | Al modificar los ítems de una reserva (Spec 20) no sale ningún correo: ni al estudiante ni a seguridad, aunque la reserva ya esté aprobada (S39). El cambio queda en «Cambios» de la reserva. | El estudiante llega a retirar lo que pidió y le entregan otra unidad sin aviso; seguridad revisa la salida con la lista vieja. | HU-5.3 y el correo de modificación al estudiante |
| DT-45 | Desde el panel no se da de baja un producto entero, ni se crea un producto por cantidad, ni se cambian sus existencias (`stock_items`) (Spec 21). Los productos por cantidad solo se editan en sus datos y fotos. | Cambiar las existencias o retirar un producto pide SQL. | Una spec de productos por cantidad y baja de productos (DD-09) |
| DT-46 | Al pasar una unidad a `dañado` o `extraviado` no se avisa de las reservas aprobadas que la tienen (Spec 21). La bandeja sigue mostrando la reserva sin choque. | El admin aprueba o entrega algo que ya no está. | Una spec que marque esas reservas en la bandeja |
| DT-47 | El nivel del producto (S55) se guarda y se muestra al admin, pero no impide ninguna reserva ni se le muestra al estudiante (Spec 21, CA-2.2.9). | Si el cliente confirma S55, falta la regla. | Confirmar S55 con el cliente (RN-47) |
| DT-50 | Desde el panel no se borra un kit entero, no se le asignan unidades fijas (`kit_items.asset_id`, S1) y no se editan los kits que ya tienen alguna: `guardar_kit` responde `unidades_fijas` (Spec 22). Ninguno del demo la tiene. | Borrar un kit o fijar sus unidades pide SQL. | Una spec de unidades fijas y baja de kits |
| DT-51 | El kit no tiene nombre en inglés: `kits.name_en` queda nulo y en inglés se ve el nombre propio (Spec 22, S50). | Ninguno mientras los nombres sean propios (RN-31). | Confirmar con el cliente si hace falta |
| DT-52 | Al cambiar el contenido de un kit no se avisa al admin de las reservas que ya lo tienen: se preparan con el contenido que tenga al retirarlas (Spec 22). El panel tampoco muestra la disponibilidad del kit en un rango. | El admin prepara una reserva vieja con otro contenido. | Una spec de avisos de reservas afectadas |
| DT-54 | Desde el panel no se cambia el estado de un espacio (mantenimiento o baja) ni se borra (Spec 23). | Cerrar un espacio por arreglos pide SQL. | Una spec de estado y baja de espacios |
| DT-55 | Al marcar un espacio «Solo profesores y admin» no se avisa de las solicitudes de estudiantes que ya lo tenían (Spec 23). La reserva del admin con esos espacios ya existe (pagada en parte con la Spec 29). | El admin decide esas solicitudes en la bandeja sin aviso. | Una spec de avisos de reservas afectadas |
| DT-80 | La reserva de un profesor no se cuenta en ningún reporte ni se excluye de un score, porque todavía no existen (S20, Spec 29). | Si se agregan sin mirar `estudiante_id`, la de un profesor se pierde o rompe el cálculo. | Las specs del reporte semestral y del score |
| DT-85 | El admin no puede cancelar una reserva aprobada desde el panel: la de un profesor solo se cierra con «No retirada» después de su inicio (Spec 29). El recorrido de la Spec 29 dejó aprobada la reserva 121 (Estudio de TV, mar 15 dic · 09:00 – 10:00, nota «Prueba Spec 29 · Prof. López · Cine II»). | Un profesor que ya no viene deja el espacio ocupado hasta su hora. | Una spec de cancelación por el admin |
| DT-81 | La reserva del admin busca al estudiante por su correo, no por su nombre, y los profesores no se guardan como contactos: cada reserva lleva su nota (DD-14, Spec 29). | El admin escribe el correo o la nota cada vez. | Una spec de búsqueda en el panel (S60) |
| DT-101 | El formato del Excel de «Importar desde Excel» es provisional: seis hojas con las columnas del catálogo demo, referencias por `slug` y `legacy_id` (Spec 34, DD-31). Las fotos y los espacios no vienen en el Excel, y una importación no se puede deshacer. | Si el cliente usa otro formato, su archivo no pasa la validación; una importación equivocada se corrige subiendo el archivo bien. | El formato del cliente y la revisión de catálogos: ajustar `HOJAS` y `validarCatalogo` en `src/dominio/importacion.js` |
| DT-102 | Una categoría nueva del Excel se crea sin `grupo` y no aparece en ninguna pestaña; y al volver a importar, una unidad no cambia de producto (cambiaría su número, S49) (Spec 34). | Los productos de esa categoría no se ven hasta asignarle un grupo; mover una unidad de producto pide darla de baja y crear otra. | Una columna `grupo` en la hoja «Categorías» cuando el cliente confirme el formato |
| DT-104 | «Importar desde Excel» no cubre todos los casos (revisión adversarial de la Spec 34):<br>- archivos que pasan la validación y fallan con un 500 al importar (nombres de categoría o de kit repetidos o que chocan con la base, enteros mayores que 2147483647);<br>- el 409 de una reserva de profesor dice «Prof.» en lugar de la nota completa;<br>- se pierde la unidad fija de un kit (S1);<br>- se puede bajar la cantidad de un ítem por debajo de lo reservado (RN-18);<br>- sin una hoja o una columna, la pantalla dice «1 fila tiene errores»;<br>- reimportar cambia `\r\n` por `\n` en los textos del demo. | Un archivo con esos casos da un error genérico, o deja un kit sin su unidad fija o un ítem con menos de lo reservado, sin aviso. | Una spec que valide repetidos y rangos, compruebe los choques con la base en la revisión y bloquee los kits con unidad fija y las cantidades por debajo de lo reservado |
| DT-56 | Los espacios y estaciones son los cinco del Excel (S52); el cliente no dijo cuántas estaciones tiene cada uno (revisión de catálogos, preguntas 9 a 11). El recorrido de la Spec 23 dejó el producto «Estación · Laboratorio MS-204» con las estaciones #1 y #2 de baja: la siguiente que se agregue será la #3 (S53). | El laboratorio no tiene estaciones reservables hasta que el admin las agregue. | Respuesta del cliente |

## 2. Base de datos y seguridad

| Id | Atajo de hoy | Riesgo | Se paga con |
| --- | --- | --- | --- |
| DT-13 | `v_catalogo_estudiante` y `v_unidades_estudiante` son vistas `security definer` a propósito (S51), y el linter de Supabase las marca como error (`security_definer_view`). La decisión no está registrada en el PRD (Spec 03). | Alguien puede «arreglar» el aviso y abrirle al estudiante las unidades completas (costo, serie, notas internas). | Registrarlo en el PRD, o pasar las vistas a funciones `security definer` en una migración |
| DT-14 | `authenticated` puede llamar a `public.cuenta_activa()` por RPC (aviso WARN 0029 de `get_advisors`). Solo devuelve un booleano sobre la fila de quien llama (Spec 06). | Bajo; el aviso queda abierto. | Cambiarla a `security invoker` en una migración |
| DT-15 | El límite de cancelación de 1 h solo lo valida la API: `cambiar_estado_reserva` no lo comprueba porque no sabe quién cancela (Spec 12). | Un cliente que llame a la RPC directo podría cancelar tarde. Hoy solo la API la llama. | Llevar la regla a la base de datos si otro cliente llega a usar la RPC |
| DT-16 | `service_role` no lee `assets` (migración 006). Si una unidad de una reserva pendiente pasa a dañada o extraviada, la bandeja la muestra como «Unidad» (Spec 10). | El admin no sabe qué unidad es. | Migración que le dé a la API lectura de `assets`, con su spec |
| DT-17 | No está comprobado que `005_reservas.sql` se pueda volver a correr sin error: la segunda aplicación no se registró en `list_migrations` (Spec 07). Desde la extensión de VS Code, `apply_migration` con SQL destructivo vuelve «declined» sin aviso. | Restaurar el catálogo (CA-2.5.2) podría fallar a mitad de camino. | Volver a aplicar la 005 desde la CLI de Claude Code en una terminal |

## 3. Código de la API y del cliente

| Id | Atajo de hoy | Riesgo | Se paga con |
| --- | --- | --- | --- |
| DT-18 | `POST /api/reservas` valida el rango antes de buscar la clave ya usada: un reintento legítimo después de la hora de inicio da 400 en vez de 200 (Spec 09, media). | Un estudiante con mala señal ve un error aunque su solicitud se creó. | Buscar primero por `clave` y validar solo si la solicitud es nueva |
| DT-19 | Con un 200 por clave repetida, «Solicitud enviada» dice «Pendiente de aprobación» aunque la reserva ya esté aprobada (Spec 09, media). | Texto equivocado en un caso raro. | Mostrar la etiqueta según `reserva.estado`, con su test |
| DT-20 | Dos envíos simultáneos con la misma clave reciben 201 los dos; no se crean dos reservas (Spec 09, media). | Bajo. | Que `crear_reserva` diga si ya existía y responder 200 |
| DT-21 | En `revisar-error`, cada ítem muestra el mensaje completo de la API en vez de un motivo corto, y los textos 409 de kits y espacios no están en la spec (Spec 09, baja). | Diferencia con el wireframe. | Aceptarlo o actualizar el wireframe y la spec |
| DT-22 | La bandeja pide `conflictos_reserva` una vez por pendiente (Spec 10). | Lento si la bandeja crece. | Una función que devuelva los choques de todas en una llamada |
| DT-23 | Quien ya entró puede abrir `/nueva-clave` o `/crear-clave` a mano y cambiar su propia clave sin el correo (Spec 05). No permite cambiar la de otra persona. | Bajo. | Exigir `type=recovery` o el evento `PASSWORD_RECOVERY`, en una spec |
| DT-24 | La bodega no puede reenviar una invitación vencida, y volver a crear la cuenta da 409. Hoy se sale con «¿Olvidaste tu clave?» o borrando el usuario en Supabase (Spec 04). | El estudiante queda trabado si no conoce la salida. | Decidir si se agrega «Reenviar invitación» |
| DT-25 | Con un 500 de la API, el cliente dice «No pudimos conectar con el servidor» (Spec 15). | Confunde un error del servidor con uno de conexión. | Un mensaje propio para el 500 |
| DT-26 | `prettier --check` marca archivos por los finales de línea CRLF de Windows; no hay `.gitattributes` ni `endOfLine` en Prettier (Spec 04). | Diffs ruidosos y formato que no se puede comprobar. | Agregar `.gitattributes` o `endOfLine` y reformatear en un commit aparte |
| DT-27 | `npm install` en `client/` avisa que el `postinstall` de esbuild quedó sin aprobar (Spec 01). Vite compila igual. | Puede romper la compilación en otro entorno. | Revisar `npm approve-scripts` |
| DT-28 | `scripts/captura.js` no puede bajar la página antes de capturar (Spec 17). | Lo que pasa al hacer scroll se prueba a mano. | Una opción `--bajar <px>` |
| DT-49 | Un archivo que se sube al bucket `catalogo` y después no se registra (se corta la red entre la subida y el registro) queda huérfano. Al quitar una foto del demo no se borra su archivo, porque los kits comparten fotos (Spec 21). | Archivos que nadie usa en Storage. | Una limpieza periódica de `catalogo/productos/` contra `product_images` |
| DT-82 | En «Revisar y crear» del admin, la línea del ítem que choca sale de leer con una expresión regular el mensaje en español de la API (`lineaChoque` en `client/src/reserva/reservaAdmin.js`, Spec 29); en inglés se muestra el mensaje entero (DT-12). | Si cambia el texto de la API, la línea muestra el mensaje entero. | Que la API mande el rango del choque en `detalles` |
| DT-83 | En «Fechas» del admin, la cuadrícula marca los días con el horario general: los tramos del horario especial de un espacio «Solo profesores y admin» no abren días extra (Spec 29). La API valida las fechas igual. | El admin no ve de antemano un sábado abierto solo para ese espacio. | Leer `/nueva/catalogo` con su horario, como el del estudiante |
| DT-84 | Al dar de baja una unidad que tiene retirada una reserva de profesor, el aviso de «en uso» no nombra a nadie, porque busca el nombre en `perfiles` (`enUsoPor` en `src/routes/adminCatalogo.js`, Spec 29). Lo mismo en la pantalla de producto y en la búsqueda «#3» (Spec 32), que la muestran «En uso» sin «retirada por». Desde la Spec 32, `enUsoPor` ya no pregunta por un estudiante null, que hacía fallar la consulta. | El admin no sabe quién la tiene. | Usar la nota de la reserva cuando no hay estudiante |
| DT-62 | El catálogo del estudiante decide si el rango cae en un día «solo esp.» con una heurística (fin de semana) para el aviso, en vez de leerlo del horario (`diaSoloEspacios` en `Catalogo.jsx`, Spec 24). | Si el general abriera un sábado o cerrara un martes, el aviso nombraría mal el día. | Que la API mande el día en `soloEspacios` |
| DT-94 | `normalizarBusqueda` está dos veces: en `src/dominio/busqueda.js` (CommonJS) y en `client/src/catalogo/busqueda.js` (ESM) (Spec 32). Un test comprueba que den lo mismo. | Un cambio en una sin la otra hace que la API y el cliente busquen distinto; el test lo detecta. | Un paquete compartido o pasar la API a ESM |
| DT-103 | Los motivos de cada fila con error de «Importar desde Excel» llegan de la API solo en español (DT-12, Spec 34); el resto de la pantalla sí cambia de idioma. Dos dependencias nuevas: `read-excel-file` (lee el .xlsx en la API) y `write-excel-file` (de desarrollo, para el archivo de ejemplo y los tests). | Un admin en inglés lee los motivos en español; dos paquetes más que mantener al día. | Lo mismo que DT-12: códigos de error que el cliente traduce |
| DT-96 | Solicitudes busca en las etiquetas de los ítems tal como llegan de la API, en español (Spec 32): en inglés, «station» o «(complete)» no encuentran estaciones ni espacios completos. | Un admin en inglés no encuentra una estación por esa palabra; por el nombre del espacio sí. | Filtrar por el texto que muestra la pantalla |

## 4. Configuración, datos y operación

| Id | Atajo de hoy | Riesgo | Se paga con |
| --- | --- | --- | --- |
| DT-29 | El SMTP de Supabase Auth es Resend sin dominio verificado (remitente `onboarding@resend.dev`): solo entrega a la cuenta dueña de Resend, no a los estudiantes (S12, D8). Por eso la invitación, la recuperación de clave y la prueba manual de los correos de la API (CA-11.6) no se pueden hacer con estudiantes reales. | Un estudiante real no recibe ningún correo. | Dominio de la USFQ aprobado por TI (D8), verificado en Resend |
| DT-30 | La configuración de Supabase Auth de las Specs 04 y 05 (URLs de redirección, largo mínimo de clave, plantillas en español, vencimiento de los enlaces) se hace a mano en el panel y no está en el repositorio. | Un proyecto nuevo de Supabase no queda igual. | Anotarla en el README o en una spec |
| DT-31 | Render usa el plan gratis: el Web Service se duerme sin tráfico y la primera llamada tarda. No hay ping programado ni dominio propio (Spec 14). | La primera pantalla del día tarda en cargar. | Plan pago o ping programado, si el cliente lo decide |
| DT-32 | Las cuentas de prueba se crearon a mano en Supabase. El perfil del estudiante de prueba tiene `correo`, `nombre` y `semestre` vacíos y no aparece en Cuentas (Spec 15). La reserva 19 de esa cuenta quedó `aprobada` como dato de prueba (Spec 14). | Datos de prueba mezclados con los reales. | Completar el perfil o volver a crear la cuenta desde Cuentas; limpiar los datos de prueba antes de pasar a producción |
| DT-33 | El catálogo es el demo del profesor (30 productos), no el del cliente. La importación desde el Excel existe desde la Spec 34, pero el Excel del cliente todavía no se importó (DT-101). El recorrido de la Spec 34 solo revisó el archivo de ejemplo con la API real (0 nuevos, 0 bajas): no lo importó, para no reescribir el contenido de los kits del catálogo real. | El cliente no ve sus equipos. | HU-2.7 (formato del Excel y revisión de catálogos, del cliente) |

## 5. Diseño y contenido provisional

| Id | Atajo de hoy | Riesgo | Se paga con |
| --- | --- | --- | --- |
| DT-34 | La barra muestra «Bodega COCOA» en texto en lugar del logo reducido en negativo (Spec 01). | No cumple el alcance 31 (diseño COCOA con su logo). | Archivo del logo, del cliente |
| DT-35 | Los títulos usan Arial Black en lugar de NEXA, que tiene licencia (DESIGN.md, «Tipografía»). | Diferencia visual con el manual de marca. | Archivos de NEXA en `fonts/` |
| DT-36 | El texto del aviso de privacidad es provisional (S28, Spec 03). | Puede no cumplir la ley de protección de datos. | Validación del cliente |
| DT-37 | El correo del estudiante en «Confirmar la baja» va en 19 px (`--texto-boton`) en vez de los 20 px de la spec, porque no hay token de 20 px (Spec 06). | Diferencia mínima con la spec. | Aceptarlo o agregar el token en DESIGN.md y el PRD §10 |
| DT-38 | Las etiquetas «Activa», «Bloqueada» y «Dada de baja» usan colores neutros que DESIGN.md no define (Spec 06). | Decisión de diseño sin registrar. | Registrarla en el PRD §10 |
| DT-39 | Un botón deshabilitado sobre `--color-superficie` (tarjeta atrasada o pendiente vencida) tiene el mismo gris que el fondo y solo se distingue por el texto (Specs 10 y 13). | Bajo contraste del control. | Definirlo en DESIGN.md |
| DT-40 | En el celular en horizontal, la cabecera fija del catálogo ocuparía casi la mitad de la pantalla (Spec 17). En Cuentas a 1024 y 1280 px, la columna de la tabla es angosta y las etiquetas se parten (Spec 16). | Incomodidad en tamaños poco comunes. | Decidir con el cliente |
| DT-41 | El brand board v1.3 no incluye lo que se agregó después del PRD 1.5 (DD-10 a DD-15, RN-47, RN-10). Rige el PRD (§10). | Quien diseñe solo con el brand board se equivoca. | Brand board v1.4, con el PDF exportado por el equipo |
| DT-98 | Los textos de «Políticas de la bodega» son provisionales: salen de las reglas del PRD (RN-07, RN-08, RN-10, RN-22, RN-23) porque el cliente todavía no entregó los suyos (Spec 33). | Pueden no decir lo que la bodega quiere comunicar. | El texto del cliente, cambiando solo `politicas.*` en `es.js` y `en.js` |

## 6. Documentación desactualizada

| Id | Atajo de hoy | Se paga con |
| --- | --- | --- |
| DT-42 | `docs/specs/10-bandeja-admin.md` todavía nombra `pedirSolicitudes`, `aprobarReserva` y `rechazarReserva`, que la Spec 13 reemplazó por `pedirBandeja` y `actuarReserva`. | Corregir la spec 10 |
| DT-97 | DESIGN.md y los wireframes nombran los estados de la unidad en femenino («En mantenimiento», «Dañada», «Extraviada»), pero la pantalla de producto, y con ella la búsqueda por número (Spec 32), muestran «Mantenimiento», «Dañado» y «Extraviado». | Textos distintos para el mismo estado. | Elegir una forma y unificar `estadoUnidad.*` y DESIGN.md |

---

## Pagada

| Id | Deuda | Pagada con |
| --- | --- | --- |
| DT-11 | La pantalla de políticas no existía: el estudiante enviaba sin poder leer las reglas. Sus textos siguen provisionales (DT-98). | Spec 33 |
| DT-91, en parte | La búsqueda solo estaba en el catálogo del estudiante: el admin buscaba a mano en Solicitudes, el catálogo y Cuentas (S60). | Spec 32 |
| DT-43 | El admin no tenía una pantalla de historial: una aprobada que el estudiante canceló salía de Solicitudes a su hora de inicio y solo quedaba en la base de datos. Las reservas de un profesor (Spec 29) siguen sin historial. | Spec 30 (perfil del estudiante con todas sus reservas) |
| DT-08 | Un correo que fallaba quedaba en el registro del servidor y no se reintentaba. | Spec 27, migración 015 |
| DT-06 | El carrito no vencía a la hora sin actividad ni avisaba al cambiar las fechas: el estudiante se enteraba del choque al enviar. | Spec 26 |
| DT-05 | Un kit solo chocaba con otra reserva del mismo kit, sin bloquear las unidades sueltas de sus componentes, y un espacio solo con otra reserva del mismo espacio (S1). | Spec 25, migración 014 |
| DT-53 | El espacio completo y sus estaciones no se bloqueaban entre sí (S2, CA-3.2.6). | Spec 25, migración 014 |
| DT-03 | El horario era el general de la Spec 02, sin pantalla ni horarios especiales, y los feriados se cargaban por migración. | Spec 24, migración 013 |
| DT-04 | `fin_semestre` era `2026-12-18`, provisional, y solo se cambiaba con una migración. | Spec 24 («Fin de semestre» en el panel) |
| DT-01 | Los espacios no se mantenían desde la app: eran los del catálogo demo y la migración 001. Lo que falta está en DT-53 a DT-56. | Spec 23, migración 012 |
| DT-02 | La marca «solo profesores y admin» de un espacio no se cambiaba desde la app, y las estaciones de laboratorio no existían. | Spec 23, migración 012 |
| DT-48 | La pestaña activa del catálogo del panel se guardaba en memoria, no en la URL: al recargar volvía a Cámaras (Spec 21). | Spec 22 (`?pestana=`) |
| DT-07 | Una solicitud con choque no se editaba: el admin la rechazaba y hablaba con el estudiante (contradecía RN-19). | Spec 20, migración 009 |
| — | La API no tenía permisos de lectura sobre las tablas y vistas que usa: `service_role` recibía «permission denied» contra la base real (Spec 08). | Migración 006 |
| — | La API no podía escribir en `perfiles`: el aviso de privacidad, el alta de cuentas, el bloqueo y la baja daban 403. Para probar en Render, el aviso se marcó a mano en el SQL Editor (Specs 09 y 14). | Spec 15, migración 007 |
| — | Un 401 en Cuentas mostraba el mensaje pero no llevaba a `/entrar` (Spec 04). | Spec 06 (`debeCerrarSesion`) |
| — | «Mis reservas» redirigía a `/fechas` (Spec 03). | Spec 12 |
| — | Registro público abierto en Supabase Auth (RN-01). | El equipo desactivó «Allow new users to sign up» (1 dic) |
