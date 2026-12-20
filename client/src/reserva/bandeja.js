// Lógica de la pantalla «Solicitudes» del panel (Specs 10 y 13), sin React ni DOM.
// Las reservas son las de GET /api/admin/reservas?estado=pendiente, aprobada y retirada.
import { texto, textoCon } from "../textos/index.js";

// «Bruno Andrade» → «Bruno».
export function primerNombre(nombre) {
  if (typeof nombre !== "string") return null;
  const [primero] = nombre.trim().split(/\s+/);
  return primero || null;
}

// Spec 29 (DD-26): la reserva de un profesor no tiene estudiante; se nombra
// con su nota completa («Prof. López · Cine II»).
const nombreDe = (reserva) =>
  (reserva.profesor ? reserva.nombre : null) ??
  primerNombre(reserva.estudiante?.nombre) ??
  texto("solicitudes.estudianteSinNombre");

// Spec 43 (DD-36): las acciones que no se deshacen preguntan antes (RN-50).
// «Aprobar» no: se puede rechazar o editar después.
const CONFIRMAR = {
  rechazar: "confirmar.rechazar",
  retirada: "confirmar.retirada",
  devuelta: "confirmar.devuelta",
  "no-retirada": "confirmar.noRetirada",
};

export const pideConfirmacion = (accion) => accion in CONFIRMAR;

// La pregunta, con el nombre de pila, y el texto del primario «Sí, …».
export function textoConfirmar(reserva, accion) {
  const clave = CONFIRMAR[accion];
  return {
    pregunta: textoCon(clave, { nombre: nombreDe(reserva) }),
    si: texto(`${clave}Si`),
  };
}

// El título de la tarjeta o de la fila: el estudiante o la nota del profesor.
export const nombreCompleto = (reserva) =>
  reserva.profesor ? reserva.nombre : reserva.estudiante?.nombre;

// «Aprobar la de Bruno» (DESIGN.md, «Pantallas del producto · Admin»).
export function textoAprobar(reserva) {
  const nombre = primerNombre(reserva.estudiante?.nombre);
  return nombre
    ? textoCon("solicitudes.aprobar", { nombre })
    : texto("solicitudes.aprobarSinNombre");
}

// La API nombra el espacio con estaciones «Laboratorio MS-204 (completo)» y la
// estación «Laboratorio MS-204 · estación 2» (Specs 23 y 25): se arman de
// nuevo en el idioma de la pantalla (DT-65).
const COMPLETO = " (completo)";
const ESTACION = /^(.+) · estación (\d+)$/;
export function etiquetaItem(etiqueta) {
  if (typeof etiqueta !== "string") return etiqueta;
  if (etiqueta.endsWith(COMPLETO))
    return `${etiqueta.slice(0, -COMPLETO.length)} ${texto("solicitudes.completo")}`;
  const estacion = etiqueta.match(ESTACION);
  return estacion
    ? textoCon("solicitudes.estacion", {
        espacio: estacion[1],
        numero: estacion[2],
      })
    : etiqueta;
}

// «Oculus quest #2 choca con la reserva de Ana» (S35). Spec 25: con qué kit,
// espacio o estación choca (`con`), o qué pieza le falta a un kit (`falta`).
export function textoChoque(conflicto) {
  const etiqueta = etiquetaItem(conflicto.etiqueta);
  const nombre = conflicto.estudiante;
  const con = conflicto.con;
  if (conflicto.falta !== undefined) {
    return textoCon("solicitudes.faltaPieza", {
      etiqueta,
      producto: conflicto.falta,
    });
  }
  if (!nombre) return textoCon("solicitudes.choqueSinReserva", { etiqueta });
  if (con?.tipo === "kit") {
    return textoCon("solicitudes.choqueKit", {
      etiqueta,
      kit: con.nombre,
      nombre,
    });
  }
  if (con?.tipo === "espacio") {
    return textoCon("solicitudes.choqueEspacio", {
      etiqueta,
      espacio: con.nombre,
      nombre,
    });
  }
  if (con?.tipo === "estacion") {
    return textoCon("solicitudes.choqueEstacion", {
      espacio: con.espacio,
      numero: con.numero,
      nombre,
    });
  }
  return textoCon("solicitudes.choque", { etiqueta, nombre });
}

// «4.º semestre · score 80» (Spec 36, DD-33), o «Reserva de profesor» donde no
// hay estudiante (Spec 29).
export function textoSemestre(reserva) {
  if (reserva.profesor) return texto("solicitudes.reservaProfesor");
  const semestre = reserva.estudiante?.semestre;
  const score = reserva.estudiante?.score;
  if (semestre == null) return "";
  return score == null
    ? textoCon("solicitudes.semestre", { n: semestre })
    : textoCon("solicitudes.semestreYScore", { n: semestre, score });
}

// Spec 36: la reserva que devuelve una acción (aprobar, retirada…) no trae el
// score; conserva el de la tarjeta hasta que la bandeja se recarga.
export function conservarScore(nueva, anterior) {
  const score = anterior?.estudiante?.score;
  if (!nueva?.estudiante || nueva.estudiante.score != null || score == null) {
    return nueva;
  }
  return { ...nueva, estudiante: { ...nueva.estudiante, score } };
}

// RN-18, S35: con un choque no se ofrece «Aprobar».
export const sePuedeAprobar = (reserva) =>
  !reserva.conflictos || reserva.conflictos.length === 0;

// Mensaje de éxito de cada acción (Specs 10 y 13): «Aprobaste la reserva de
// Bruno.», «Marcaste como retirada la reserva de Carla.»…
const CLAVES_EXITO = {
  aprobar: "solicitudes.aprobada",
  rechazar: "solicitudes.rechazada",
  retirada: "solicitudes.marcadaRetirada",
  devuelta: "solicitudes.marcadaDevuelta",
  "no-retirada": "solicitudes.marcadaNoRetirada",
};

export function mensajeExito(accion, reserva) {
  return textoCon(CLAVES_EXITO[accion], { nombre: nombreDe(reserva) });
}

// "AAAA-MM-DD" de un instante en Ecuador (S36), nunca con la hora local.
const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guayaquil",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const diaEcuador = (instante) => formatoDia.format(new Date(instante));

// Contadores del panel a partir de las tres listas (CA-4.1.1, CA-4.4.5), como
// los calcula la API: «Hoy», las aprobadas que empiezan hoy en Ecuador.
export function contarBandeja({ pendientes, aprobadas, retiradas }, ahora) {
  const hoy = diaEcuador(ahora);
  return {
    pendientes: pendientes.length,
    hoy: aprobadas.filter((r) => diaEcuador(r.inicio) === hoy).length,
    retiradas: retiradas.length,
    atrasadas: retiradas.filter((r) => r.atrasada).length,
  };
}

// Inserta `reserva` en `lista` ordenada por `campo`, después de las iguales.
function insertarPor(lista, reserva, campo) {
  const t = Date.parse(reserva[campo]);
  const i = lista.findIndex((r) => Date.parse(r[campo]) > t);
  return i === -1
    ? [...lista, reserva]
    : [...lista.slice(0, i), reserva, ...lista.slice(i)];
}

// De qué lista sale y a cuál entra la reserva con cada acción (RN-16).
const MOVIMIENTOS = {
  aprobar: { sale: "pendientes", entra: "aprobadas", orden: "inicio" },
  rechazar: { sale: "pendientes" },
  retirada: { sale: "aprobadas", entra: "retiradas", orden: "fin" },
  devuelta: { sale: "retiradas" },
  "no-retirada": { sale: "aprobadas" },
};

// Con 200, la reserva cambia de sección (o sale de la lista) y se recalculan
// los contadores. `reserva` es la que devolvió la API, ya con su estado nuevo.
export function aplicarCambio(datos, accion, reserva, ahora) {
  const { sale, entra, orden } = MOVIMIENTOS[accion];
  const nuevos = {
    ...datos,
    [sale]: datos[sale].filter((r) => r.id !== reserva.id),
  };
  if (entra) {
    nuevos[entra] = insertarPor(
      nuevos[entra].filter((r) => r.id !== reserva.id),
      reserva,
      orden,
    );
  }
  nuevos.contadores = contarBandeja(nuevos, ahora);
  return nuevos;
}
