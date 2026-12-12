// Textos de «Importar desde Excel» (Spec 34; DD-31), sin React. Lo que dice
// cada fila con error viene de la API, en español (DT-12); lo demás se arma
// aquí, en el idioma de la pantalla.
import { texto, textoCon } from "../textos/index.js";
import { fechaCorta } from "../formato.js";
import { lista } from "../reserva/fechas.js";

const MAX_BYTES = 5 * 1024 * 1024;
const TIPOS = ["productos", "unidades", "items", "kits"];

// «12 nuevos» / «1 nuevo»: clave.uno con n = 1, clave con {n} si no.
const contar = (clave, n) =>
  n === 1 ? texto(`${clave}.uno`) : textoCon(clave, { n });

// [{ tipo, texto }]: «Productos» · «12 nuevos · 30 se actualizan»; las
// unidades, además, «3 pasan a baja» si hay bajas.
export function filasResumen(resumen) {
  return TIPOS.map((tipo) => {
    const r = resumen?.[tipo] ?? {};
    const partes = [
      contar(
        tipo === "unidades" ? "importar.nuevas" : "importar.nuevos",
        r.nuevos ?? 0,
      ),
      contar("importar.actualizan", r.actualizados ?? 0),
    ];
    if (tipo === "unidades" && r.bajas > 0)
      partes.push(contar("importar.bajas", r.bajas));
    return { tipo: texto(`importar.tipo.${tipo}`), texto: partes.join(" · ") };
  });
}

// «Hoja Unidades · filas 22 y 31»; sin filas (falta la hoja), solo la hoja.
export function textoFilas({ hoja, filas }) {
  const nombre = textoCon("importar.hoja", { hoja });
  if (!filas?.length) return nombre;
  const clave = filas.length === 1 ? "importar.fila" : "importar.filas";
  return `${nombre} · ${textoCon(clave, { filas: lista(filas.map(String)) })}`;
}

export const mensajeErrores = (n) => contar("importar.errores", n);
export const textoMasErrores = (n) => textoCon("importar.masErrores", { n });
export const textoErroresTitulo = (n) =>
  textoCon("importar.erroresTitulo", { n });
export const textoBajasTitulo = (n) => textoCon("importar.bajasTitulo", { n });

// El 409 de la API: { unidad, estudiante, inicio }.
export const mensajeBajaConReserva = ({ unidad, estudiante, inicio }) =>
  textoCon("importar.bajaConReserva", {
    unidad,
    estudiante: estudiante ?? texto("importar.unEstudiante"),
    fecha: fechaCorta(new Date(inicio)),
  });

export const textoVerReserva = (nombre) =>
  nombre
    ? textoCon("importar.verReserva", { nombre })
    : texto("importar.verReservaSola");

export function mensajeImportado(resumen) {
  return textoCon("importar.importado", {
    productos: contar(
      "importar.productosNuevos",
      resumen?.productos?.nuevos ?? 0,
    ),
    actualizados: contar(
      "importar.actualizados",
      resumen?.productos?.actualizados ?? 0,
    ),
    bajas: contar("importar.bajasHechas", resumen?.unidades?.bajas ?? 0),
  });
}

// Mientras se importa no se sale de la pantalla: un clic en cualquier enlace
// (barra del panel, «← Catálogo», «Cancelar») se detiene. Devuelve si lo detuvo.
export function detenerSiImporta(evento, importando) {
  if (!importando || !evento.target?.closest?.("a")) return false;
  evento.preventDefault();
  evento.stopPropagation();
  return true;
}

// Antes de subirlo: otro formato o más de 5 MB (lo mismo que dice la API).
export function errorArchivo(archivo) {
  if (!archivo) return null;
  const xlsx = /\.xlsx$/i.test(archivo.name ?? "");
  return xlsx && archivo.size <= MAX_BYTES
    ? null
    : texto("importar.errorArchivo");
}

// «84 KB»; desde 1 MB, «2,5 MB» (con la coma o el punto del idioma).
export function textoTamano(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = (bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "");
  return `${mb.replace(".", texto("importar.decimal"))} MB`;
}
