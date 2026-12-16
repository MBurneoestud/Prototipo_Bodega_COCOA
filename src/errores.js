// Formato de toda respuesta de error de la API:
// { "error": "<mensaje para la persona>", "detalles": { "<campo>": "<mensaje>" }, "codigo": "<código>" }
// `detalles` solo aparece cuando hay errores por campo. `codigo` (Spec 06) solo
// aparece cuando el cliente necesita distinguir el caso sin leer el mensaje
// (por ejemplo, para cerrar la sesión).

// Mensajes generales en el idioma de la petición (`req.idioma`, Spec 42).
const MENSAJES = {
  es: {
    inesperado: "Algo salió mal. Vuelve a intentarlo en unos minutos.",
    jsonNoValido: "El cuerpo de la petición no es un JSON válido.",
    rutaNoEncontrada: "No encontramos esa ruta.",
  },
  en: {
    inesperado: "Something went wrong. Try again in a few minutes.",
    jsonNoValido: "The request body isn’t valid JSON.",
    rutaNoEncontrada: "We couldn’t find that route.",
  },
};

// «en» solo con X-Idioma: en; cualquier otro caso, español (CA-42.14).
// No lee Accept-Language: el navegador lo manda en su idioma.
const idiomaDe = (req) => (req.get("x-idioma") === "en" ? "en" : "es");

function ponerIdioma(req, _res, next) {
  req.idioma = idiomaDe(req);
  next();
}

const mensajes = (req) => MENSAJES[req.idioma ?? idiomaDe(req)];

class ErrorApi extends Error {
  constructor(status, mensaje, detalles, codigo) {
    super(mensaje);
    this.name = "ErrorApi";
    this.status = status;
    this.detalles = detalles;
    this.codigo = codigo;
  }
}

function rutaNoEncontrada(req, _res, next) {
  next(new ErrorApi(404, mensajes(req).rutaNoEncontrada));
}

// Middleware de errores de Express: necesita los cuatro parámetros.
// eslint-disable-next-line no-unused-vars
function manejarErrores(error, req, res, _next) {
  if (error instanceof ErrorApi) {
    const cuerpo = { error: error.message };
    if (error.detalles && Object.keys(error.detalles).length > 0) {
      cuerpo.detalles = error.detalles;
    }
    if (error.codigo) cuerpo.codigo = error.codigo;
    return res.status(error.status).json(cuerpo);
  }

  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: mensajes(req).jsonNoValido });
  }

  // Error inesperado: completo en la consola del servidor, genérico para la persona.
  console.error(error);
  return res.status(500).json({ error: mensajes(req).inesperado });
}

module.exports = {
  ErrorApi,
  manejarErrores,
  rutaNoEncontrada,
  ponerIdioma,
  MENSAJES,
};
