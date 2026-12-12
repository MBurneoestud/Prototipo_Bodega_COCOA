// Textos de «Políticas de la bodega» (Spec 33, DD-30). Función pura, sin React.
// `horario`: el general de GET /api/horario ({ dias, desde, hasta }), o null si
// no se pudo leer. `feriados`: ["AAAA-MM-DD", …]. `hoy`: "AAAA-MM-DD" en Ecuador.
// Los textos son provisionales hasta que el cliente entregue los suyos.
import { texto, textoCon } from "../textos/index.js";
import { etiquetaDia, lista, textoHorario } from "./fechas.js";

const MAX_FERIADOS = 3;

export function textosPoliticas({ horario, feriados, hoy }) {
  const proximos = horario
    ? [...(feriados ?? [])]
        .filter((f) => f >= hoy)
        .sort()
        .slice(0, MAX_FERIADOS)
    : [];
  const frasesFinde = [
    texto("politicas.findeTexto"),
    proximos.length > 0 &&
      textoCon("politicas.proximosFeriados", {
        feriados: lista(proximos.map(etiquetaDia)),
      }),
    texto("politicas.espacios"),
  ];
  return [
    {
      titulo: texto("politicas.horario"),
      texto: horario
        ? textoCon("politicas.horarioTexto", {
            horario: textoHorario([horario]),
          })
        : texto("politicas.horarioRespaldo"),
    },
    {
      titulo: texto("politicas.finde"),
      texto: frasesFinde.filter(Boolean).join(" "),
    },
    ...["cancelar", "noRetiro", "retrasos"].map((clave) => ({
      titulo: texto(`politicas.${clave}`),
      texto: texto(`politicas.${clave}Texto`),
    })),
  ];
}
