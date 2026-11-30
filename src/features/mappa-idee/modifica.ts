import { MAX_FIGLI, MAX_NOME, MAX_PAROLA, MAX_PAROLE, MAX_PILASTRI, MAX_PROFONDITA, type MappaIdee, type ParolaMappa } from "@mappa-forma/forma";

/**
 * Le correzioni a mano della mappa (30/11/2026, richiesta di Wesley: «aggiungere o eliminare rametti,
 * modificare il testo dentro le box», poi «anche dei rami secondari vorrei riuscire a creare rami»).
 * Funzioni pure: ricevono la mappa e ne restituiscono una nuova. Il testo vuoto non cambia niente; le
 * parole doppie sotto lo stesso genitore non si aggiungono.
 *
 * Una parola si indica con il ramo (indice del pilastro) e il `percorso`: [indice tra le parole del
 * pilastro, indice tra i figli, …]. Per aggiungere, `percorso` è il GENITORE ([] = direttamente sul ramo).
 */
export type ModificaMappa =
  | { tipo: "centro"; testo: string }
  | { tipo: "rinomina-ramo"; ramo: number; testo: string }
  | { tipo: "elimina-ramo"; ramo: number }
  | { tipo: "aggiungi-ramo"; testo: string; lato: "dx" | "sx" }
  | { tipo: "rinomina-parola"; ramo: number; percorso: number[]; testo: string }
  | { tipo: "elimina-parola"; ramo: number; percorso: number[] }
  | { tipo: "aggiungi-parola"; ramo: number; percorso: number[]; testo: string };

const pulito = (t: string, max: number) => t.replace(/\s+/g, " ").trim().slice(0, max);

/** Copia profonda di un elenco di parole (le modifiche non toccano la mappa di partenza). */
const copia = (l: ParolaMappa[]): ParolaMappa[] => l.map((p) => ({ ...p, sinonimi: [...p.sinonimi], ...(p.figli ? { figli: copia(p.figli) } : {}) }));

/** L'elenco che contiene la parola a `percorso` (genitore) e il suo indice, dentro una copia già fatta. */
function trova(parole: ParolaMappa[], percorso: number[]): { lista: ParolaMappa[]; i: number } | null {
  let lista = parole;
  for (let d = 0; d < percorso.length - 1; d++) {
    const p = lista[percorso[d]];
    if (!p) return null;
    p.figli = p.figli ?? [];
    lista = p.figli;
  }
  const i = percorso[percorso.length - 1];
  return lista[i] ? { lista, i } : null;
}

/** Si può aggiungere un ramo sotto la parola a questo percorso? (livello massimo e numero di figli) */
export const puoiAggiungereSotto = (percorso: number[], figli: number) => percorso.length <= MAX_PROFONDITA && figli < MAX_FIGLI;

export function applica(m: MappaIdee, c: ModificaMappa): MappaIdee {
  const pilastri = m.pilastri.map((p) => ({ ...p, parole: copia(p.parole) }));
  switch (c.tipo) {
    case "centro": {
      const t = pulito(c.testo, MAX_NOME);
      return t ? { ...m, centro: t } : m;
    }
    case "rinomina-ramo": {
      const t = pulito(c.testo, MAX_NOME);
      if (!t || !pilastri[c.ramo]) return m;
      pilastri[c.ramo] = { ...pilastri[c.ramo], nome: t };
      return { ...m, pilastri };
    }
    case "elimina-ramo":
      return { ...m, pilastri: pilastri.filter((_, i) => i !== c.ramo) };
    case "aggiungi-ramo": {
      const t = pulito(c.testo, MAX_NOME);
      if (!t || pilastri.length >= MAX_PILASTRI) return m;
      return { ...m, pilastri: [...pilastri, { nome: t, parole: [], problemi: [], soluzioni: [], lato: c.lato }] };
    }
    case "rinomina-parola": {
      const t = pulito(c.testo, MAX_PAROLA);
      const p = pilastri[c.ramo];
      const dove = p && c.percorso.length ? trova(p.parole, c.percorso) : null;
      if (!t || !dove) return m;
      dove.lista[dove.i] = { ...dove.lista[dove.i], k: t };
      return { ...m, pilastri };
    }
    case "elimina-parola": {
      const p = pilastri[c.ramo];
      const dove = p && c.percorso.length ? trova(p.parole, c.percorso) : null;
      if (!dove) return m;
      dove.lista.splice(dove.i, 1);
      return { ...m, pilastri };
    }
    case "aggiungi-parola": {
      const t = pulito(c.testo, MAX_PAROLA);
      const p = pilastri[c.ramo];
      if (!t || !p) return m;
      let lista: ParolaMappa[];
      if (!c.percorso.length) {
        if (p.parole.length >= MAX_PAROLE) return m;
        lista = p.parole;
      } else {
        const dove = trova(p.parole, c.percorso);
        if (!dove) return m;
        const genitore = dove.lista[dove.i];
        if (!puoiAggiungereSotto(c.percorso, genitore.figli?.length ?? 0)) return m;
        genitore.figli = genitore.figli ?? [];
        lista = genitore.figli;
      }
      if (lista.some((x) => x.k.toLowerCase() === t.toLowerCase())) return m;
      lista.push({ k: t, sinonimi: [] });
      return { ...m, pilastri };
    }
  }
}
