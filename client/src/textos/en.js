// Interface texts in English (RN-42). Same keys as es.js.
export default {
  "app.nombre": "Bodega COCOA",
  "conexion.error":
    "We couldn't connect to the server. Check your connection and try again.",

  "barra.logo": "COCOA · USFQ",
  "barra.misReservas": "My bookings",

  "sesion.cargando": "Loading your session…",

  "entrar.titulo": "Sign in to the equipment room",
  "entrar.subtitulo": "Use your university email and your password.",
  "entrar.correo": "University email",
  "entrar.correoAyuda": "Only emails ending in @estud.usfq.edu.ec.",
  "entrar.clave": "Password",
  "entrar.boton": "Sign in",
  "entrar.enviando": "Signing in…",
  "entrar.olvido": "Forgot your password?",
  "entrar.error.correoVacio": "Enter your university email.",
  "entrar.error.dominio": "Use your email ending in @estud.usfq.edu.ec.",
  "entrar.error.claveVacia": "Enter your password.",
  "entrar.error.credenciales":
    "The email or the password is not correct. Check them and try again.",

  "privacidad.titulo": "How we use your data",
  "privacidad.parrafo1":
    "To manage your bookings, the COCOA equipment room keeps your name, your university email, your semester and the history of your bookings and incidents.",
  "privacidad.parrafo2":
    "That history is used to calculate a usage score that only the equipment room administrators see and that helps them review requests.",
  "privacidad.parrafo3":
    "Security receives your approved bookings to hand over the equipment. Your data is not shared outside USFQ.",
  "privacidad.parrafo4":
    "The equipment room decides how long it is kept. You can ask the equipment room to review or correct it.",
  "privacidad.boton": "Got it, continue",
  "privacidad.enviando": "Saving…",

  "fechas.titulo": "Your dates",
  "panel.titulo": "Equipment room panel",

  // Short date: «Tue Dec 1».
  "fecha.corta": "{dia} {mes} {numero}",
  "fecha.dias": ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  "fecha.meses": [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ],
  // Long date for messages: «Friday, December 18».
  "fecha.larga": "{dia}, {mes} {numero}",
  // Day after a block (Spec 06): «Saturday 19».
  "fecha.diaYNumero": "{dia} {numero}",
  "fecha.diasLargos": [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  "fecha.mesesLargos": [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],

  "barraPanel.titulo": "Equipment room panel",
  "barraPanel.solicitudes": "Requests",
  "barraPanel.cuentas": "Accounts",

  "cuentas.titulo": "Accounts",
  "cuentas.nueva": "New student account",
  "cuentas.correo": "University email",
  "cuentas.correoAyuda": "Only emails ending in @estud.usfq.edu.ec.",
  "cuentas.nombre": "Name",
  "cuentas.semestre": "Semester",
  "cuentas.semestreAyuda": "Just the number, for example 5.",
  "cuentas.boton": "Create account",
  "cuentas.enviando": "Creating account…",
  "cuentas.exito":
    "We created {nombre}'s account. We sent an invitation to {correo} to set their password.",
  "cuentas.lista": "Students ({n})",
  "cuentas.listaSinNumero": "Students",
  "cuentas.columnaCorreo": "Email",
  "cuentas.cargando": "Loading the accounts…",
  "cuentas.vacia": "There are no student accounts yet.",
  "cuentas.semestreTexto": "Semester {n}",
  "cuentas.columnaSemestre": "Sem.",
  "cuentas.columnaEstado": "Status",
  "cuentas.columnaAcciones": "Actions",
  "cuentas.estado.activa": "Active",
  "cuentas.estado.bloqueada": "Blocked until {fecha}",
  "cuentas.estado.baja": "Deactivated",
  "cuentas.bloquear": "Block",
  "cuentas.quitarBloqueo": "Remove block",
  "cuentas.quitandoBloqueo": "Removing block…",
  "cuentas.darDeBaja": "Deactivate",
  "cuentas.desbloqueada":
    "We removed the block on {nombre}. They can sign in now.",
  "cuentas.noEncontrada": "We couldn't find that account.",
  "cuentas.cargandoCuenta": "Loading the account…",

  "bloquear.titulo": "Block {nombre}'s account",
  "bloquear.datos": "{correo} · {semestre}",
  "bloquear.miga": "Block",
  "bloquear.hasta": "Blocked until",
  "bloquear.ayuda":
    "They can sign in again the next day. Equipment room rule: 1 day late = 2 weeks without the system.",
  "bloquear.boton": "Block",
  "bloquear.enviando": "Blocking…",
  "bloquear.cancelar": "Cancel",
  "bloquear.exito":
    "We blocked {nombre}'s account until {fecha}. They can sign in again on {siguiente}.",

  "baja.titulo": "Deactivate this account?",
  "baja.etiquetaCorreo": "Account email",
  "baja.datos": "{nombre} · {semestre}",
  "baja.texto":
    "They won't be able to sign in. Their past reservations are kept for the equipment room.",
  "baja.definitiva": "Deactivation can't be undone.",
  "baja.boton": "Deactivate this account",
  "baja.enviando": "Deactivating…",
  "baja.cancelar": "Cancel",
  "baja.exito":
    "We deactivated the account for {correo}. Their past reservations are kept.",

  "crearClave.titulo": "Create your password",
  "crearClave.subtitulo":
    "This is the password you will use to sign in to the equipment room.",
  "crearClave.cargando": "Checking the link…",
  "crearClave.correo": "University email",
  "crearClave.clave": "Password",
  "crearClave.claveAyuda": "At least 8 characters.",
  "crearClave.repetida": "Repeat the password",
  "crearClave.boton": "Save password",
  "crearClave.enviando": "Saving password…",
  "crearClave.error.corta": "Use at least 8 characters.",
  "crearClave.error.distintas": "The passwords don't match.",
  "crearClave.error.general": "We couldn't save your password. Try again.",

  "enlaceVencido.titulo": "This link no longer works",
  "enlaceVencido.texto":
    "You may have already used it or it may have expired. Ask the equipment room to send you another invitation.",
  "enlaceVencido.boton": "Go to sign in",

  "recuperar.titulo": "Reset your password",
  "recuperar.subtitulo":
    "We'll send a link to your email so you can create a new password.",
  "recuperar.correo": "University email",
  "recuperar.correoAyuda": "Only emails ending in @estud.usfq.edu.ec.",
  "recuperar.boton": "Send link",
  "recuperar.enviando": "Sending link…",
  "recuperar.volver": "Back to sign in",
  "recuperar.enviado.titulo": "Check your email",
  "recuperar.enviado.texto":
    "If there is an account for {correo}, we sent you a link to create a new password. Check your inbox and your spam folder.",

  "nuevaClave.titulo": "Create a new password",
  "nuevaClave.subtitulo":
    "You will use it to sign in to the equipment room from now on.",
  "nuevaClave.clave": "New password",
  "nuevaClave.vencido.texto":
    "You may have already used it or it may have expired.",
  "nuevaClave.vencido.boton": "Request another link",

  "sinAcceso.titulo": "You don't have access to the equipment room panel",
  "sinAcceso.texto": "This section is only for administrators.",
  "sinAcceso.boton": "Go to the catalog",
};
