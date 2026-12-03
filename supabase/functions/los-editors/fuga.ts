/**
 * Controllo anti-fuga del metodo: nessun pezzo di 8 parole di fila dei documenti segreti deve finire in una risposta.
 * Le frasi che il metodo dice di usare così come sono (tra virgolette, «», `codice` o *corsivo*) non contano: per
 * esempio la chiusura standard della CTA del carosello.
 */
const N = 8;

function parole(s: string): string[] {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}

function pezzi(ws: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i + N <= ws.length; i++) out.push(ws.slice(i, i + N).join(" "));
  return out;
}

export function impronta(segreti: string[]): Set<string> {
  const set = new Set<string>();
  for (const t of segreti) {
    const senzaCitazioni = t
      .replace(/\*\*/g, " ") // prima il grassetto, se no i suoi asterischi si accoppiano con quelli del corsivo
      .replace(/\*[^*\n]+\*/g, " | ")
      .replace(/"[^"\n]*"/g, " | ")
      .replace(/«[^»\n]*»/g, " | ")
      .replace(/`[^`\n]*`/g, " | ");
    // Ogni riga e ogni pezzo tra citazioni è un tratto a sé: niente pezzi a cavallo.
    for (const tratto of senzaCitazioni.split(/\n|\|/)) for (const p of pezzi(parole(tratto))) set.add(p);
  }
  return set;
}

/** I pezzi del metodo trovati nei testi (vuoto = nessuna fuga). */
export function fughe(testi: string[], set: Set<string>): string[] {
  const trovati: string[] = [];
  for (const t of testi) for (const p of pezzi(parole(t))) if (set.has(p)) trovati.push(p);
  return [...new Set(trovati)];
}
