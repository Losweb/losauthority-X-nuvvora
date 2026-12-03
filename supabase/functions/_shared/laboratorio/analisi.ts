/**
 * La forma dell'analisi del Laboratorio video (03/12/2026), scritta da Aura in `laboratorio_video.analisi`.
 * TypeScript puro: la usano aura-laboratorio (per ripulire la risposta) e il frontend (per leggerla).
 *
 * da_migliorare: i momenti sono i punti dove la gente è uscita, con la correzione.
 * ha_funzionato: i momenti spiegano perché un gancio, un tratto piatto o una risalita hanno tenuto;
 *                la «correzione» è come ripeterlo, e c'è `da_ripetere`.
 */

export interface MomentoAnalisi {
  da: number;
  a: number;
  tipo: string;
  cosa_succede: string;
  causa: string;
  alternativa: string;
  correzione: string;
}

/**
 * Un punto da migliorare trovato guardando TUTTO il video (anche oltre l'ultimo punto della curva), con la logica della
 * retention: non è un calo misurato, è un rischio (Wesley, 3/12: «la curva è indicativa… dovrebbe analizzare tutto il video»).
 */
export interface PuntoDaMigliorare {
  da: number;
  a: number;
  cosa_succede: string;
  perche: string;
  correzione: string;
}

export interface AnalisiVideo {
  quadro: string;
  momenti: MomentoAnalisi[];
  altri: PuntoDaMigliorare[];
  da_tenere: string[];
  da_ripetere: string[];
  top3: string[];
}

// Limiti larghi (3/12: col primo video vero le frasi uscivano tagliate a metà parola con 300/600): sono un tetto di sicurezza,
// la lunghezza giusta la chiede il prompt.
const testo = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const numero = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".").replace(/[^\d.]/g, "")) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
};
const lista = (v: unknown, max: number, lunghezza: number) =>
  (Array.isArray(v) ? v : [])
    .map((x) => testo(x, lunghezza))
    .filter(Boolean)
    .slice(0, max);

/** Ripulisce l'analisi (dal modello o dal database): campi mancanti → vuoti, momenti senza tempi o senza testo → via. */
export function pulisciAnalisi(v: unknown): AnalisiVideo {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const momenti = (Array.isArray(o.momenti) ? o.momenti : [])
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x): MomentoAnalisi | null => {
      const da = numero(x.da);
      const a = numero(x.a);
      const cosa = testo(x.cosa_succede, 1500);
      if (da === null || a === null || !cosa) return null;
      return {
        da: Math.min(da, a),
        a: Math.max(da, a),
        tipo: testo(x.tipo, 40),
        cosa_succede: cosa,
        causa: testo(x.causa, 900),
        alternativa: testo(x.alternativa, 700),
        correzione: testo(x.correzione, 1200),
      };
    })
    .filter((x): x is MomentoAnalisi => x !== null)
    .sort((x, y) => x.da - y.da)
    .slice(0, 10);
  const altri = (Array.isArray(o.altri) ? o.altri : [])
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x): PuntoDaMigliorare | null => {
      const da = numero(x.da);
      const a = numero(x.a);
      const cosa = testo(x.cosa_succede, 1200);
      const correzione = testo(x.correzione, 1000);
      if (da === null || a === null || !cosa || !correzione) return null;
      return { da: Math.min(da, a), a: Math.max(da, a), cosa_succede: cosa, perche: testo(x.perche, 700), correzione };
    })
    .filter((x): x is PuntoDaMigliorare => x !== null)
    .sort((x, y) => x.da - y.da)
    .slice(0, 8);
  return {
    quadro: testo(o.quadro, 900),
    momenti,
    altri,
    da_tenere: lista(o.da_tenere, 6, 600),
    da_ripetere: lista(o.da_ripetere, 6, 600),
    top3: lista(o.top3, 3, 700),
  };
}

/** Un'analisi si salva solo se dice qualcosa: il quadro e almeno un momento. */
export const analisiValida = (a: AnalisiVideo) => a.quadro.length >= 20 && a.momenti.length > 0;
