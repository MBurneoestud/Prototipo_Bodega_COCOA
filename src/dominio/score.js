// Spec 36 (HU-4.8, S4, S22, S63): score de 0 a 100 a partir de las incidencias.
// Se calcula cada vez que se pide; no se guarda. El orden de RESTA es el del
// desglose.
const RESTA = {
  entrega_tardia: 10,
  no_retiro: 10,
  dano: 25,
  extravio: 25,
  multa: 25,
  bloqueo: 25,
};

const MOTIVOS = ["bloqueo_por_retraso", "anulada", "otra"];
const DIA = 24 * 60 * 60 * 1000;
const dia = (fecha) => Date.parse(`${fecha}T00:00:00Z`) / DIA;

// Recibe [{ id, tipo, fecha, anulaId, anuladaPor }] y devuelve
// { score, restan: [{ tipo, cantidad, puntos }], noRestan: [{ motivo, tipo, cantidad }] }.
function calcularScore(incidencias) {
  const vigentes = incidencias.filter((i) => !i.anuladaPor);
  // S22, S63: el bloqueo con una tardía que cuenta ese día o en los 7 anteriores es su consecuencia.
  const tardias = vigentes
    .filter((i) => i.tipo === "entrega_tardia")
    .map((i) => dia(i.fecha));
  const motivo = (i) => {
    if (i.anuladaPor) return "anulada";
    if (i.tipo === "otra") return "otra";
    if (i.tipo === "bloqueo") {
      const b = dia(i.fecha);
      if (tardias.some((t) => t <= b && t >= b - 7))
        return "bloqueo_por_retraso";
    }
    return RESTA[i.tipo] === undefined ? "otra" : null;
  };

  const restan = new Map();
  const noRestan = new Map();
  for (const i of incidencias) {
    const m = motivo(i);
    const grupo = m ? noRestan : restan;
    const clave = m ? `${m}|${i.tipo}` : i.tipo;
    grupo.set(clave, (grupo.get(clave) ?? 0) + 1);
  }

  const tipos = [...Object.keys(RESTA), "otra"];
  const desglose = Object.keys(RESTA)
    .filter((tipo) => restan.has(tipo))
    .map((tipo) => ({
      tipo,
      cantidad: restan.get(tipo),
      puntos: restan.get(tipo) * RESTA[tipo],
    }));
  const total = desglose.reduce((s, r) => s + r.puntos, 0);
  return {
    score: Math.min(100, Math.max(0, 100 - total)),
    restan: desglose,
    noRestan: MOTIVOS.flatMap((m) =>
      tipos
        .filter((tipo) => noRestan.has(`${m}|${tipo}`))
        .map((tipo) => ({
          motivo: m,
          tipo,
          cantidad: noRestan.get(`${m}|${tipo}`),
        })),
    ),
  };
}

module.exports = { RESTA, calcularScore };
