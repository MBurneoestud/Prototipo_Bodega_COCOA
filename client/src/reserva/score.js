import es from "../textos/es.js";
import en from "../textos/en.js";
import { idioma as idiomaPantalla } from "../textos/index.js";

// Spec 36 (DD-33): los textos del recuadro «Semestre y score» a partir del
// `score` de la API ({ score, restan, noRestan }). Recibe el idioma para
// probarlo en los dos sin pantalla (RN-42).
const TEXTOS = { es, en };

export function textosScore(score, idioma = idiomaPantalla) {
  const t = TEXTOS[idioma] ?? es;
  const con = (clave, valores) =>
    t[clave].replace(/\{(\w+)\}/g, (_, nombre) => String(valores[nombre]));
  const grupo = (clave, n) =>
    con(`score.${clave}.${n === 1 ? "uno" : "varios"}`, { n });

  const restan = score.restan.map((r) =>
    con("score.resta", { grupo: grupo(r.tipo, r.cantidad), puntos: r.puntos }),
  );
  const noRestan = score.noRestan.map((r) =>
    grupo(r.motivo === "anulada" ? `anulada.${r.tipo}` : r.motivo, r.cantidad),
  );
  const sinIncidencias = restan.length === 0 && noRestan.length === 0;
  return {
    titulo: t["score.titulo"],
    score: con("score.linea", { n: score.score }),
    restan: restan.length ? restan.join(" · ") : null,
    noRestan: sinIncidencias
      ? t["score.sinIncidencias"]
      : noRestan.length
        ? con("score.noRestan", { lista: noRestan.join(" · ") })
        : null,
  };
}
