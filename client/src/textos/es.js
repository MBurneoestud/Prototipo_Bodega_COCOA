// Textos de la interfaz en español (idioma por defecto, RN-42).
export default {
  "app.nombre": "Bodega COCOA",
  "conexion.error":
    "No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.",

  "barra.logo": "COCOA · USFQ",
  "barra.misReservas": "Mis reservas",

  "sesion.cargando": "Cargando tu sesión…",

  "entrar.titulo": "Entra a la bodega",
  "entrar.subtitulo": "Usa tu correo institucional y tu clave.",
  "entrar.correo": "Correo institucional",
  "entrar.correoAyuda": "Solo correos que terminan en @estud.usfq.edu.ec.",
  "entrar.clave": "Clave",
  "entrar.boton": "Entrar",
  "entrar.enviando": "Entrando…",
  "entrar.olvido": "¿Olvidaste tu clave?",
  "entrar.error.correoVacio": "Escribe tu correo institucional.",
  "entrar.error.dominio": "Usa tu correo que termina en @estud.usfq.edu.ec.",
  "entrar.error.claveVacia": "Escribe tu clave.",
  "entrar.error.credenciales":
    "El correo o la clave no son correctos. Revísalos y vuelve a intentarlo.",

  "privacidad.titulo": "Cómo usamos tus datos",
  "privacidad.parrafo1":
    "Para gestionar tus reservas, la bodega del COCOA guarda tu nombre, tu correo institucional, tu semestre y el historial de tus reservas e incidencias.",
  "privacidad.parrafo2":
    "Con ese historial se calcula un puntaje de uso que solo ven los administradores de la bodega y que les ayuda a revisar las solicitudes.",
  "privacidad.parrafo3":
    "Seguridad recibe tus reservas aprobadas para entregar los equipos. Tus datos no se comparten fuera de la USFQ.",
  "privacidad.parrafo4":
    "La bodega define cuánto tiempo se guardan. Puedes pedir en la bodega que los revisen o los corrijan.",
  "privacidad.boton": "Entendido, continuar",
  "privacidad.enviando": "Guardando…",

  "fechas.titulo": "Tus fechas",
  "panel.titulo": "Panel de la bodega",

  // Fecha corta (DESIGN.md, «Datos y textos»): «mar 1 dic».
  "fecha.corta": "{dia} {numero} {mes}",
  "fecha.dias": ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"],
  "fecha.meses": [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ],
  // Fecha larga para mensajes (DESIGN.md): «viernes 18 de diciembre».
  "fecha.larga": "{dia} {numero} de {mes}",
  // Día siguiente de un bloqueo (Spec 06): «sábado 19».
  "fecha.diaYNumero": "{dia} {numero}",
  "fecha.diasLargos": [
    "domingo",
    "lunes",
    "martes",
    "miércoles",
    "jueves",
    "viernes",
    "sábado",
  ],
  "fecha.mesesLargos": [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ],

  "barraPanel.titulo": "Panel de la bodega",
  "barraPanel.solicitudes": "Solicitudes",
  "barraPanel.cuentas": "Cuentas",

  "cuentas.titulo": "Cuentas",
  "cuentas.nueva": "Nueva cuenta de estudiante",
  "cuentas.correo": "Correo institucional",
  "cuentas.correoAyuda": "Solo correos que terminan en @estud.usfq.edu.ec.",
  "cuentas.nombre": "Nombre",
  "cuentas.semestre": "Semestre",
  "cuentas.semestreAyuda": "Solo el número, por ejemplo 5.",
  "cuentas.boton": "Crear cuenta",
  "cuentas.enviando": "Creando cuenta…",
  "cuentas.exito":
    "Creamos la cuenta de {nombre}. Le enviamos una invitación a {correo} para que cree su clave.",
  "cuentas.lista": "Estudiantes ({n})",
  "cuentas.listaSinNumero": "Estudiantes",
  "cuentas.columnaCorreo": "Correo",
  "cuentas.cargando": "Cargando las cuentas…",
  "cuentas.vacia": "Todavía no hay cuentas de estudiante.",
  "cuentas.semestreTexto": "{n}.º semestre",
  "cuentas.columnaSemestre": "Sem.",
  "cuentas.columnaEstado": "Estado",
  "cuentas.columnaAcciones": "Acciones",
  "cuentas.estado.activa": "Activa",
  "cuentas.estado.bloqueada": "Bloqueada hasta el {fecha}",
  "cuentas.estado.baja": "Dada de baja",
  "cuentas.bloquear": "Bloquear",
  "cuentas.quitarBloqueo": "Quitar bloqueo",
  "cuentas.quitandoBloqueo": "Quitando bloqueo…",
  "cuentas.darDeBaja": "Dar de baja",
  "cuentas.desbloqueada": "Quitamos el bloqueo de {nombre}. Ya puede entrar.",
  "cuentas.noEncontrada": "No encontramos esa cuenta.",
  "cuentas.cargandoCuenta": "Cargando la cuenta…",

  "bloquear.titulo": "Bloquear la cuenta de {nombre}",
  "bloquear.datos": "{correo} · {semestre}",
  "bloquear.miga": "Bloquear",
  "bloquear.hasta": "Bloqueada hasta",
  "bloquear.ayuda":
    "Desde el día siguiente puede volver a entrar. Regla de la bodega: 1 día de retraso = 2 semanas sin sistema.",
  "bloquear.boton": "Bloquear",
  "bloquear.enviando": "Bloqueando…",
  "bloquear.cancelar": "Cancelar",
  "bloquear.exito":
    "Bloqueamos la cuenta de {nombre} hasta el {fecha}. Desde el {siguiente} puede volver a entrar.",

  "baja.titulo": "¿Dar de baja esta cuenta?",
  "baja.etiquetaCorreo": "Correo de la cuenta",
  "baja.datos": "{nombre} · {semestre}",
  "baja.texto":
    "Ya no va a poder entrar. Sus reservas pasadas se conservan para la bodega.",
  "baja.definitiva": "La baja no se puede deshacer.",
  "baja.boton": "Dar de baja esta cuenta",
  "baja.enviando": "Dando de baja…",
  "baja.cancelar": "Cancelar",
  "baja.exito":
    "Dimos de baja la cuenta de {correo}. Sus reservas pasadas se conservan.",

  "crearClave.titulo": "Crea tu clave",
  "crearClave.subtitulo": "Es la clave con la que vas a entrar a la bodega.",
  "crearClave.cargando": "Revisando el enlace…",
  "crearClave.correo": "Correo institucional",
  "crearClave.clave": "Clave",
  "crearClave.claveAyuda": "Al menos 8 caracteres.",
  "crearClave.repetida": "Repite la clave",
  "crearClave.boton": "Guardar clave",
  "crearClave.enviando": "Guardando clave…",
  "crearClave.error.corta": "Usa al menos 8 caracteres.",
  "crearClave.error.distintas": "Las claves no coinciden.",
  "crearClave.error.general":
    "No pudimos guardar tu clave. Vuelve a intentarlo.",

  "enlaceVencido.titulo": "Este enlace ya no sirve",
  "enlaceVencido.texto":
    "Puede que ya lo hayas usado o que haya vencido. Pide a la bodega que te envíe otra invitación.",
  "enlaceVencido.boton": "Ir a entrar",

  "recuperar.titulo": "Restablece tu clave",
  "recuperar.subtitulo":
    "Te enviamos un enlace a tu correo para crear una clave nueva.",
  "recuperar.correo": "Correo institucional",
  "recuperar.correoAyuda": "Solo correos que terminan en @estud.usfq.edu.ec.",
  "recuperar.boton": "Enviar enlace",
  "recuperar.enviando": "Enviando enlace…",
  "recuperar.volver": "Volver a entrar",
  "recuperar.enviado.titulo": "Revisa tu correo",
  "recuperar.enviado.texto":
    "Si hay una cuenta con {correo}, te enviamos un enlace para crear una clave nueva. Revisa tu bandeja de entrada y la carpeta de correo no deseado.",

  "nuevaClave.titulo": "Crea una clave nueva",
  "nuevaClave.subtitulo": "Con ella vas a entrar a la bodega desde ahora.",
  "nuevaClave.clave": "Clave nueva",
  "nuevaClave.vencido.texto": "Puede que ya lo hayas usado o que haya vencido.",
  "nuevaClave.vencido.boton": "Pedir otro enlace",

  "sinAcceso.titulo": "No tienes acceso al panel de la bodega",
  "sinAcceso.texto": "Esta sección es solo para los administradores.",
  "sinAcceso.boton": "Ir al catálogo",
};
