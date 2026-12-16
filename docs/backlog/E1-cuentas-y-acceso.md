# E1 · Cuentas y acceso: historias de usuario

Épica: [epicas.md](epicas.md#e1--cuentas-y-acceso). Fuente: [PRD](../prd/PRD.md). Los ids de alcance (§3), reglas (RN), supuestos (S) y decisiones de diseño (DD) son los del PRD. Los textos de pantalla salen de [DESIGN.md](../../DESIGN.md).

**Vía de login para el 2 dic (S16, S25):** el corte se fijó el 30 nov y el 2 dic usa la alternativa que aceptó el cliente: el admin crea la cuenta, al estudiante le llega una invitación por correo y crea su clave. Microsoft se prueba después del avance; si se confirma, HU-1.1 y HU-1.3 se revisan, y un hook de Auth rechaza los correos que el admin no dio de alta (S16).

**Requisito previo (S12):** un SMTP propio configurado en Supabase Auth. El correo por defecto de Supabase solo envía a los miembros del equipo del proyecto, así que sin SMTP no llegan la invitación (CA-1.2.1, CA-1.2.5) ni la recuperación de clave (HU-1.3). Lo configura el equipo en el panel de Supabase; no es una spec.

### HU-1.1 · Iniciar sesión con el correo institucional
Como estudiante o admin, quiero entrar con mi correo institucional, para usar el sistema sin crear una cuenta yo mismo.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 1, 3. **Reglas:** RN-01, RN-02, RN-04, RN-05, RN-06. **Supuestos:** S16, S25, S28, S54.

**Criterios de aceptación:**

- **CA-1.1.1 · Estudiante dado de alta**
  DADO un estudiante con cuenta activa `ana.perez@estud.usfq.edu.ec` y su clave,
  CUANDO entra con ese correo y esa clave,
  ENTONCES llega a la pantalla de fechas del catálogo con su sesión iniciada.
- **CA-1.1.2 · Admin**
  DADO un admin con cuenta `santiago@usfq.edu.ec`,
  CUANDO entra con su correo y su clave,
  ENTONCES llega al «Panel de la bodega».
- **CA-1.1.3 · Sin registro público**
  DADO cualquier persona en la pantalla de entrada,
  CUANDO la recorre,
  ENTONCES no hay ningún botón ni enlace para crear una cuenta.
- **CA-1.1.4 · Dominio no permitido**
  DADO un correo `ana@gmail.com` (o cualquier dominio que no sea `@estud.usfq.edu.ec` ni `@usfq.edu.ec`),
  CUANDO intenta entrar,
  ENTONCES se rechaza con «Usa tu correo que termina en @estud.usfq.edu.ec.» y no se inicia sesión.
- **CA-1.1.5 · Correo no dado de alta**
  DADO un correo `@estud.usfq.edu.ec` que el admin no dio de alta,
  CUANDO intenta entrar,
  ENTONCES no se inicia sesión y el mensaje no revela si la cuenta existe.
- **CA-1.1.6 · Cuenta bloqueada**
  DADO un estudiante bloqueado hasta el `vie 18 dic`,
  CUANDO intenta entrar antes de esa fecha,
  ENTONCES no se inicia sesión y se le dice que su cuenta está bloqueada hasta el viernes 18 de diciembre.
- **CA-1.1.7 · Mayúsculas y espacios**
  DADO el correo `  Ana.Perez@ESTUD.usfq.edu.ec ` con la clave correcta,
  CUANDO entra,
  ENTONCES se reconoce como `ana.perez@estud.usfq.edu.ec`.
- **CA-1.1.8 · Rol por dominio (S54)**
  DADO un estudiante con sesión iniciada,
  CUANDO intenta abrir una ruta del panel admin o llamar a la API del admin,
  ENTONCES se le niega el acceso.
- **CA-1.1.9 · Aviso de privacidad (S28)**
  DADO un estudiante que entra por primera vez,
  CUANDO inicia sesión,
  ENTONCES ve el aviso de privacidad antes de usar el catálogo, y no vuelve a verlo en las siguientes entradas.

### HU-1.2 · Crear una cuenta de estudiante
Como admin, quiero dar de alta a un estudiante con su correo institucional y su semestre, para que solo entren los estudiantes del COCOA.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 2, 3. **Reglas:** RN-01 a RN-03. **Supuestos:** S6, S42, S43.

**Criterios de aceptación:**

- **CA-1.2.1 · Alta válida**
  DADO el admin en «Cuentas»,
  CUANDO crea la cuenta de `ana.perez@estud.usfq.edu.ec`, nombre «Ana Pérez», semestre 5,
  ENTONCES la cuenta queda creada como estudiante y a ese correo le llega una invitación para crear su clave.
- **CA-1.2.2 · Dominio del estudiante (RN-02, RN-03)**
  DADO el admin creando una cuenta de estudiante,
  CUANDO usa `ana@gmail.com` o `ana@usfq.edu.ec`,
  ENTONCES la cuenta no se crea y se le dice que el estudiante necesita un correo `@estud.usfq.edu.ec`.
- **CA-1.2.3 · Correo repetido**
  DADO una cuenta que ya existe para `ana.perez@estud.usfq.edu.ec`,
  CUANDO el admin intenta crearla otra vez (también con otras mayúsculas),
  ENTONCES no se crea una segunda cuenta y se le dice que ya existe.
- **CA-1.2.4 · Datos obligatorios**
  DADO el formulario de alta,
  CUANDO falta el correo, el nombre o el semestre,
  ENTONCES la cuenta no se crea y se marca qué dato falta.
- **CA-1.2.5 · Invitación de un solo uso (S42)**
  DADO un enlace de invitación,
  CUANDO se usa una vez para crear la clave,
  ENTONCES el mismo enlace ya no sirve; y un enlace vencido tampoco sirve.
- **CA-1.2.6 · Solo el admin crea cuentas (RN-01)**
  DADO un estudiante con sesión iniciada,
  CUANDO llama a la API de alta de cuentas,
  ENTONCES se le niega el acceso y no se crea nada.

### HU-1.3 · Restablecer la clave
Como estudiante, quiero restablecer mi clave desde mi correo, para volver a entrar si la olvido.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 4. **Reglas:** RN-02, RN-04. **Supuestos:** S42.

**Criterios de aceptación:**

- **CA-1.3.1 · Pedir el enlace**
  DADO un estudiante con cuenta activa,
  CUANDO pide restablecer la clave con su correo,
  ENTONCES le llega un enlace a ese correo y la pantalla dice que revise su bandeja.
- **CA-1.3.2 · Correo desconocido**
  DADO un correo que no tiene cuenta,
  CUANDO se pide restablecer la clave,
  ENTONCES la pantalla muestra el mismo mensaje que en CA-1.3.1 (no revela si la cuenta existe) y no se envía nada.
- **CA-1.3.3 · Enlace de un solo uso (S42)**
  DADO un enlace de recuperación,
  CUANDO se usa para crear una clave nueva,
  ENTONCES la clave nueva sirve para entrar, la anterior no, y el enlace ya no sirve otra vez.

### HU-1.4 · Bloquear o dar de baja una cuenta
Como admin, quiero bloquear a un estudiante por un tiempo o dar de baja su cuenta, para aplicar las reglas de la bodega.

- **Estado:** refinada. **2 dic:** Must.
- **Alcance:** 5. **Reglas:** RN-06, RN-07. **Supuestos:** S4 (el bloqueo lo aplica el admin a mano, con fecha de fin).

**Criterios de aceptación:**

- **CA-1.4.1 · Bloquear con fecha de fin**
  DADO un estudiante activo,
  CUANDO el admin lo bloquea hasta el `vie 18 dic`,
  ENTONCES el estudiante no puede entrar ni enviar solicitudes hasta esa fecha (CA-1.1.6), y desde el sábado 19 vuelve a entrar sin que el admin haga nada.
- **CA-1.4.2 · Fecha de fin no válida**
  DADO el admin bloqueando una cuenta,
  CUANDO elige una fecha de fin pasada o no elige ninguna,
  ENTONCES el bloqueo no se aplica y se le dice por qué.
- **CA-1.4.3 · Desbloquear**
  DADO un estudiante bloqueado,
  CUANDO el admin quita el bloqueo,
  ENTONCES el estudiante puede entrar de inmediato.
- **CA-1.4.4 · Dar de baja**
  DADO un estudiante activo con reservas en su historial,
  CUANDO el admin da de baja su cuenta,
  ENTONCES el estudiante ya no puede entrar, y sus reservas pasadas se conservan para el admin.
- **CA-1.4.5 · Sesión abierta**
  DADO un estudiante con sesión iniciada,
  CUANDO el admin lo bloquea o lo da de baja,
  ENTONCES su siguiente acción en la API se rechaza.

### HU-1.5 · Cerrar sesión
Como estudiante o admin, quiero cerrar mi sesión, para que otra persona pueda entrar con su cuenta en el mismo equipo y nadie use la mía.

- **Estado:** refinada; spec escrita: Spec 18 (Por hacer). **Avance 3:** segunda del orden (se encontró al preparar la demo del 2 dic: no había forma de salir sin borrar los datos del navegador).
- **Alcance:** 1. **Reglas:** RN-01. **Supuestos:** S61 (decisión del equipo: enlace «Salir» en la barra superior). **Decisiones:** DD-15 (lugar y forma del enlace, wireframes aprobados en `docs/specs/18-cerrar-sesion/wireframes/`).

**Criterios de aceptación:**

- **CA-1.5.1 · Salir como estudiante**
  DADO un estudiante con sesión iniciada,
  CUANDO toca «Salir» en la barra superior,
  ENTONCES se cierra su sesión en ese navegador y ve «Entra a la bodega»; y si después abre `/fechas` o cualquier otra pantalla, va a `/entrar`.
- **CA-1.5.2 · Salir como admin**
  DADO el admin con sesión iniciada,
  CUANDO toca «Salir» en la barra del panel, en el celular o en la computadora,
  ENTONCES se cierra su sesión en ese navegador y ve «Entra a la bodega».
- **CA-1.5.3 · Lo guardado en el navegador**
  DADO un estudiante con fechas elegidas y un carrito armado,
  CUANDO sale,
  ENTONCES las fechas y el carrito guardados en ese navegador se borran, para que el siguiente estudiante no los vea.
- **CA-1.5.4 · Otra cuenta en el mismo navegador**
  DADO que un estudiante salió,
  CUANDO el admin entra en el mismo navegador,
  ENTONCES ve el panel de la bodega, sin rastros de la sesión anterior.

### HU-1.6 · Registrar la carrera y el nivel del estudiante
Como admin, quiero registrar la carrera de cada estudiante y, si es de Cine, su nivel de conocimiento, para saber con quién trato al revisar sus reservas.

- **Estado:** refinada. **Prioridad:** la pidió el cliente en la demo del 2 dic (D2); después del primer avance.
- **Alcance:** 2. **Reglas:** RN-47. **Supuestos:** S56 (lista de carreras). **Decisiones:** DESIGN.md, «Nueva cuenta de estudiante».
- **Amplía:** HU-1.2 (el formulario «Nueva cuenta de estudiante» de la Spec 04).

**Criterios de aceptación:**

- **CA-1.6.1 · Carrera al crear la cuenta**
  DADO el admin en «Nueva cuenta de estudiante»,
  CUANDO crea la cuenta de Ana con la carrera Periodismo,
  ENTONCES la cuenta queda con esa carrera, el formulario no pide nivel y la lista de Cuentas muestra la carrera.
- **CA-1.6.2 · Nivel solo para Cine**
  DADO el admin creando una cuenta,
  CUANDO elige la carrera Cine,
  ENTONCES aparece el campo «Nivel de conocimiento» con los valores 1, 2 y 3, y la cuenta no se crea sin un nivel.
- **CA-1.6.3 · Valores no válidos**
  DADO el admin creando una cuenta,
  CUANDO envía una carrera que no está en la lista, un nivel fuera de 1 a 3, o un nivel con una carrera que no es Cine,
  ENTONCES la API lo rechaza con un mensaje en el campo, y la base de datos tampoco lo acepta.
- **CA-1.6.4 · Solo el admin**
  DADO un estudiante con sesión iniciada,
  CUANDO usa la app o la API,
  ENTONCES nunca ve ni puede cambiar su carrera ni su nivel.
- **CA-1.6.5 · Cuentas creadas antes (S56)**
  DADO una cuenta creada antes de esta historia,
  CUANDO el admin la ve en Cuentas,
  ENTONCES aparece sin carrera, y el resto sigue funcionando igual.

### HU-1.7 · Acciones de Cuentas en celulares angostos
Como admin, quiero ver todas las acciones de cada cuenta en mi celular sin desplazarme de lado, para bloquear o dar de baja rápido.

- **Estado:** refinada. **Prioridad:** baja. La pidió el cliente en la demo del 2 dic (D6), pero solo pasa por debajo de unos 325 px de ancho.
- **Alcance:** 5, 31. **Decisiones:** DD-13, DD-26.
- **Depende de:** HU-4.5 (la Spec 29 agrega «Generar reserva» a la tarjeta y ya pone «Dar de baja» en la línea siguiente).

**Criterios de aceptación:**

- **CA-1.7.1 · Acciones que no caben**
  DADO Cuentas en un celular de 320 px de ancho,
  CUANDO el admin ve la tarjeta de un estudiante activo,
  ENTONCES «Generar reserva» va debajo de «Bloquear», los dos en todo el ancho, «Dar de baja» sigue debajo, y no hay desplazamiento horizontal (`scrollWidth` igual al ancho de la ventana). La tarjeta de un estudiante bloqueado tampoco se desplaza.
- **CA-1.7.2 · Sin cambios donde sí caben**
  DADO Cuentas a 390 px de ancho,
  CUANDO el admin ve las tarjetas,
  ENTONCES coinciden con los wireframes de las Specs 29 y 30: «Bloquear» y «Generar reserva» lado a lado, y «Dar de baja» debajo.

### HU-1.8 · Elegir el idioma de la página
Como estudiante de intercambio, quiero cambiar la página a inglés, para reservar sin depender del español.

- **Estado:** refinada; spec escrita: Spec 42 (Por hacer), con wireframes aprobados en `docs/specs/42-idioma/wireframes/`. Falta que el cliente valide S68. **Prioridad:** Should (alcance 32); después de cerrar los textos de las pantallas nuevas.
- **Alcance:** 32. **Reglas:** RN-42. **Supuestos:** S50 (textos del catálogo en inglés), S61 (lo que se borra al salir), S68 (dónde va el selector y cómo se recuerda).
- **Ya existe:** todos los textos de la interfaz en `client/src/textos/en.js`; hoy el inglés solo se activa a mano en el navegador (DT-12).
- **Fuera de esta historia:** los correos en inglés (para eso hay que guardar el idioma en la cuenta) y los mensajes de error de las rutas del admin (DT-12, DT-82, DT-96, DT-103). Quedan pendientes del alcance 32. Lo que ve el estudiante en pantalla, incluidos los mensajes de error de la API, entra completo: la opción es para los estudiantes de intercambio.

**Criterios de aceptación:**

- **CA-1.8.1 · Español por defecto**
  DADO un navegador en el que nunca se eligió el idioma,
  CUANDO se abre cualquier pantalla,
  ENTONCES se ve en español, aunque el navegador esté configurado en inglés.
- **CA-1.8.2 · Cambiar a inglés**
  DADO un estudiante en el catálogo, con fechas elegidas y un carrito armado,
  CUANDO toca «English» en la barra superior,
  ENTONCES la pantalla entera pasa a inglés, incluidas las fechas («Fri Dec 25»; las horas siguen en 24 h), sigue en la misma pantalla con sus fechas y su carrito, el enlace pasa a decir «Español» y el idioma del documento (`lang`) pasa a `en`.
- **CA-1.8.3 · Volver al español**
  DADO la página en inglés,
  CUANDO toca «Español»,
  ENTONCES todo vuelve al español, con las mismas fechas y el mismo carrito.
- **CA-1.8.4 · Antes de entrar**
  DADO alguien sin sesión en «Entra a la bodega», «Crea una clave nueva» o «Crea tu clave»,
  CUANDO toca «English»,
  ENTONCES esa pantalla y las que siguen, incluido el catálogo después de entrar, se ven en inglés.
- **CA-1.8.5 · El admin también**
  DADO el admin en el panel, en el celular o en la computadora,
  CUANDO toca «English» en la barra del panel,
  ENTONCES el panel pasa a inglés igual que la página del estudiante.
- **CA-1.8.6 · Se recuerda en el navegador**
  DADO que alguien eligió inglés,
  CUANDO cierra la pestaña y vuelve otro día, o toca «Salir»,
  ENTONCES la página sigue en inglés en ese navegador. Salir borra las fechas y el carrito (CA-1.5.3), pero no el idioma.
- **CA-1.8.7 · Contenido del catálogo**
  DADO la página en inglés,
  CUANDO el estudiante ve el catálogo, el carrito o Mis reservas,
  ENTONCES los productos, los espacios y las categorías salen con su nombre y su descripción en inglés (`name_en`, `description_en`), y los kits con su descripción en inglés y su contenido con los nombres en inglés de cada producto. Si algo no tiene traducción, sale en español (S50), y un kit sale con su nombre propio (RN-31).
- **CA-1.8.8 · Una pantalla, un idioma**
  DADO la página en inglés,
  CUANDO se recorren todas las pantallas del estudiante y del admin,
  ENTONCES ningún texto de la interfaz sale en español, salvo el enlace «Español» y lo que escribió una persona (nombres de las cuentas, notas y textos del catálogo que no tienen traducción). En las pantallas del estudiante y sin sesión, eso incluye los mensajes de error que llegan de la API; en el panel, esos mensajes siguen en español hasta que se pague DT-12.
