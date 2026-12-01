// Formato de toda respuesta de error de la API:
// { "error": "<mensaje para la persona>", "detalles": { "<campo>": "<mensaje>" }, "codigo": "<código>" }
// `detalles` solo aparece cuando hay errores por campo. `codigo` (Spec 06) solo
// aparece cuando el cliente necesita distinguir el caso sin leer el mensaje
// (por ejemplo, para cerrar la sesión).

const MENSAJE_INESPERADO =
  "Algo salió mal. Vuelve a intentarlo en unos minutos.";
const MENSAJE_JSON_NO_VALIDO = "El cuerpo de la petición no es un JSON válido.";
const MENSAJE_RUTA_NO_ENCONTRADA = "No encontramos esa ruta.";

class ErrorApi extends Error {
  constructor(status, mensaje, detalles, codigo) {
    super(mensaje);
    this.name = "ErrorApi";
    this.status = status;
    this.detalles = detalles;
    this.codigo = codigo;
  }
}

function rutaNoEncontrada(_req, _res, next) {
  next(new ErrorApi(404, MENSAJE_RUTA_NO_ENCONTRADA));
}

// Middleware de errores de Express: necesita los cuatro parámetros.
// eslint-disable-next-line no-unused-vars
function manejarErrores(error, _req, res, _next) {
  if (error instanceof ErrorApi) {
    const cuerpo = { error: error.message };
    if (error.detalles && Object.keys(error.detalles).length > 0) {
      cuerpo.detalles = error.detalles;
    }
    if (error.codigo) cuerpo.codigo = error.codigo;
    return res.status(error.status).json(cuerpo);
  }

  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: MENSAJE_JSON_NO_VALIDO });
  }

  // Error inesperado: completo en la consola del servidor, genérico para la persona.
  console.error(error);
  return res.status(500).json({ error: MENSAJE_INESPERADO });
}

module.exports = { ErrorApi, manejarErrores, rutaNoEncontrada };
