// La reserva que arma el admin para un profesor o un estudiante (Spec 29;
// HU-4.5, DD-26), sin React ni DOM.
// Vive en sessionStorage, «cocoa.reservaAdmin», aparte del carrito del
// estudiante. Tiene la forma de «cocoa.reserva» ({ rango, items }) más
// { para, estudiante, nota, clave, origen }: las funciones de almacen.js la
// leen y la guardan con `almacenAdmin()` como almacén.
import { texto, textoCon } from "../textos/index.js";
import { fechaLargaDia } from "../formato.js";
import { partesIso } from "./fechas.js";
import { borrarReserva, guardarEnReserva, leerReserva } from "./almacen.js";

const CLAVE = "cocoa.reservaAdmin";

export const RUTA_NUEVA = "/admin/reservas/nueva";
export const RUTA_FECHAS = `${RUTA_NUEVA}/fechas`;
export const RUTA_CATALOGO = `${RUTA_NUEVA}/catalogo`;
export const RUTA_REVISAR = `${RUTA_NUEVA}/revisar`;

// Un almacén con la interfaz de localStorage que siempre usa «cocoa.reservaAdmin».
export function almacenAdmin(sesion = globalThis.sessionStorage) {
  if (!sesion) return undefined;
  return {
    getItem: () => sesion.getItem(CLAVE),
    setItem: (_clave, valor) => sesion.setItem(CLAVE, valor),
    removeItem: () => sesion.removeItem(CLAVE),
  };
}

export const leerReservaAdmin = (almacen = almacenAdmin()) =>
  leerReserva(almacen);

// «Nueva reserva» (origen "solicitudes") o «Generar reserva» (origen "cuentas",
// con el estudiante ya elegido): empieza de cero, con una clave nueva (DD-05).
export function empezarReservaAdmin(
  { origen = "solicitudes", estudiante = null } = {},
  almacen = almacenAdmin(),
) {
  borrarReserva(almacen);
  guardarEnReserva(
    {
      origen,
      clave: crypto.randomUUID(),
      ...(estudiante && { para: "estudiante", estudiante, nota: "" }),
    },
    almacen,
  );
}

// «¿Para quién es?»: cambia el destinatario y conserva fechas e ítems. Al
// pasar de un profesor a un estudiante, la nota del profesor no se hereda.
export function elegirDestinatario(
  { para, estudiante = null, nota = "" },
  almacen = almacenAdmin(),
) {
  const actual = leerReserva(almacen);
  const notaNueva =
    para === "profesor"
      ? nota.trim()
      : actual.para === "estudiante"
        ? (actual.nota ?? "")
        : "";
  guardarEnReserva(
    {
      para,
      estudiante: para === "estudiante" ? estudiante : null,
      nota: notaNueva,
      clave: actual.clave ?? crypto.randomUUID(),
      origen: actual.origen ?? "solicitudes",
    },
    almacen,
  );
}

export function guardarNotaAdmin(nota, almacen = almacenAdmin()) {
  guardarEnReserva({ nota }, almacen);
}

export function borrarReservaAdmin(almacen = almacenAdmin()) {
  borrarReserva(almacen);
}

const conTexto = (valor) => typeof valor === "string" && valor.trim() !== "";

// Ya se sabe para quién es: un profesor con su nota o un estudiante con su id.
export const tieneDestinatario = (r) =>
  (r?.para === "profesor" && conTexto(r.nota)) ||
  (r?.para === "estudiante" && conTexto(r.estudiante?.id));

// El recuadro «Reserva para»: el nombre y, debajo, el correo y el semestre del
// estudiante, o «Reserva de profesor».
export function textoReservaPara(r) {
  if (r.para === "profesor") {
    return { nombre: r.nota.trim(), detalle: texto("nueva.deProfesor") };
  }
  return {
    nombre: r.estudiante.nombre,
    detalle: textoCon("nueva.correoSemestre", {
      correo: r.estudiante.correo,
      n: r.estudiante.semestre,
    }),
  };
}

// A dónde vuelven «Cancelar» y «←»: a donde se empezó.
export const rutaOrigen = (r) =>
  r?.origen === "cuentas" ? "/admin/cuentas" : "/admin/solicitudes";

// El cuerpo de POST /api/admin/reservas.
export function cuerpoReservaAdmin(r, nota, items) {
  return {
    para: r.para,
    ...(r.para === "estudiante" && { estudianteId: r.estudiante.id }),
    inicio: r.rango.inicio,
    fin: r.rango.fin,
    nota,
    clave: r.clave,
    items,
  };
}

// «Creaste la reserva de Prof. López · Cine II. Ya está aprobada: retira el
// viernes 4 de diciembre desde las 09:00.» `reserva`, la de la API.
export function mensajeCreada(reserva) {
  const { fecha, hora } = partesIso(reserva.inicio);
  return textoCon("nueva.creada", {
    nombre: reserva.nombre,
    fecha: fechaLargaDia(fecha),
    hora,
  });
}

// El mensaje de arriba cuando la reserva no se creó por un choque.
export const mensajeNoCreada = (mensaje) =>
  textoCon("nueva.noCreada", { mensaje });

// La línea debajo del ítem que choca: «Ya no está libre de 10:00 a 13:00.».
// shortcut: lee el «cuándo» del mensaje en español de la API; si la API
// mandara el rango aparte, se armaría con él.
export function lineaChoque(mensaje) {
  const cuando = /ya no está libre (.+?)\. /.exec(mensaje ?? "")?.[1];
  return cuando ? textoCon("nueva.yaNoLibre", { cuando, mensaje }) : mensaje;
}
