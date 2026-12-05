/**
 * Cosa è cambiato tra due versioni di uno script, parola per parola (05/12/2026: la card evidenzia le parole
 * nuove dopo una modifica di Aura, così il cliente vede subito se ha toccato troppo).
 */
export interface Pezzo {
  testo: string;
  tipo: "uguale" | "nuovo" | "tolto";
}

/** Parole e spazi, tenuti separati così il testo si ricompone identico. */
const dividi = (t: string) => t.split(/(\s+)/).filter((p) => p.length > 0);

/** Oltre questo numero di parole per lato il confronto costerebbe troppo: si mostra tutto come nuovo. */
const MAX_PAROLE = 1500;

export function differenze(prima: string, dopo: string): Pezzo[] {
  const a = dividi(prima);
  const b = dividi(dopo);
  if (a.length > MAX_PAROLE || b.length > MAX_PAROLE) return [{ testo: dopo, tipo: "nuovo" }];
  // Sottosequenza comune più lunga (tabella dal fondo).
  const n = a.length;
  const m = b.length;
  const lcs: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const pezzi: Pezzo[] = [];
  const aggiungi = (testo: string, tipo: Pezzo["tipo"]) => {
    const ultimo = pezzi.at(-1);
    if (ultimo && ultimo.tipo === tipo) ultimo.testo += testo;
    else pezzi.push({ testo, tipo });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      aggiungi(a[i], "uguale");
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      aggiungi(a[i], "tolto");
      i++;
    } else {
      aggiungi(b[j], "nuovo");
      j++;
    }
  }
  while (i < n) aggiungi(a[i++], "tolto");
  while (j < m) aggiungi(b[j++], "nuovo");
  // Uno spazio o un a capo «tolto» da solo non si mostra (il testo nuovo ha già i suoi).
  return raggruppa(pezzi.filter((p) => !(p.tipo === "tolto" && p.testo.trim() === "")));
}

/**
 * Parola per parola il risultato è illeggibile («lo tiEcco doperché…»: le parolette uguali come «il», «a», «e»
 * spezzano i cambi). Qui ogni cambio diventa un blocco: prima tutto quello che è stato tolto, poi tutto il nuovo.
 * Le parti uguali di una o due parole in mezzo a un cambio entrano nel blocco.
 */
function raggruppa(pezzi: Pezzo[]): Pezzo[] {
  const out: Pezzo[] = [];
  let tolto = "";
  let nuovo = "";
  const chiudi = () => {
    if (tolto.trim()) out.push({ testo: tolto, tipo: "tolto" });
    if (nuovo) out.push({ testo: nuovo, tipo: "nuovo" });
    tolto = "";
    nuovo = "";
  };
  pezzi.forEach((p, k) => {
    if (p.tipo === "tolto") tolto += p.testo;
    else if (p.tipo === "nuovo") nuovo += p.testo;
    else {
      const corto = p.testo.trim().split(/\s+/).filter(Boolean).length <= 2 && p.testo.length <= 16 && !p.testo.includes("\n");
      const inMezzo = (tolto || nuovo) && pezzi[k + 1] !== undefined;
      if (corto && inMezzo) {
        tolto += p.testo;
        nuovo += p.testo;
        return;
      }
      chiudi();
      out.push(p);
    }
  });
  chiudi();
  return out;
}

/** Quota di parole cambiate (0-1): sopra metà è una riscrittura, e le parole tolte non si mostrano. */
export function quotaCambiata(pezzi: Pezzo[]): number {
  const conta = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const uguali = pezzi.filter((p) => p.tipo === "uguale").reduce((s, p) => s + conta(p.testo), 0);
  const cambiate = pezzi.filter((p) => p.tipo !== "uguale").reduce((s, p) => s + conta(p.testo), 0);
  return uguali + cambiate === 0 ? 0 : cambiate / (uguali + cambiate);
}
