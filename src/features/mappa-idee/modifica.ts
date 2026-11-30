import { MAX_NOME, MAX_PAROLA, MAX_PAROLE, MAX_PILASTRI, type MappaIdee } from "@mappa-forma/forma";

/**
 * Le correzioni a mano della mappa (30/11/2026, richiesta di Wesley: «aggiungere o eliminare rametti,
 * modificare il testo dentro le box»). Funzioni pure: ricevono la mappa e ne restituiscono una nuova.
 * Il testo vuoto non cambia niente; le parole doppie nello stesso ramo non si aggiungono.
 */
export type ModificaMappa =
  | { tipo: "centro"; testo: string }
  | { tipo: "rinomina-ramo"; ramo: number; testo: string }
  | { tipo: "elimina-ramo"; ramo: number }
  | { tipo: "aggiungi-ramo"; testo: string; lato: "dx" | "sx" }
  | { tipo: "rinomina-parola"; ramo: number; parola: number; testo: string }
  | { tipo: "elimina-parola"; ramo: number; parola: number }
  | { tipo: "aggiungi-parola"; ramo: number; testo: string };

const pulito = (t: string, max: number) => t.replace(/\s+/g, " ").trim().slice(0, max);

export function applica(m: MappaIdee, c: ModificaMappa): MappaIdee {
  const pilastri = m.pilastri.map((p) => ({ ...p, parole: [...p.parole] }));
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
      if (!t || !p?.parole[c.parola]) return m;
      p.parole[c.parola] = { ...p.parole[c.parola], k: t };
      return { ...m, pilastri };
    }
    case "elimina-parola": {
      const p = pilastri[c.ramo];
      if (!p) return m;
      p.parole = p.parole.filter((_, k) => k !== c.parola);
      return { ...m, pilastri };
    }
    case "aggiungi-parola": {
      const t = pulito(c.testo, MAX_PAROLA);
      const p = pilastri[c.ramo];
      if (!t || !p || p.parole.length >= MAX_PAROLE || p.parole.some((x) => x.k.toLowerCase() === t.toLowerCase())) return m;
      p.parole.push({ k: t, sinonimi: [] });
      return { ...m, pilastri };
    }
  }
}
