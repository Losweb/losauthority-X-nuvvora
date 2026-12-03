/**
 * La curva di retention del Laboratorio video (03/12/2026). TypeScript puro: lo importano
 * aura-laboratorio e il frontend (alias `@laboratorio-forma/*`).
 *
 * Porting di `classifica` e della finestra di ogni calo di `los-video/scripts/retention.py`
 * (skill diagnosi-retention di Wesley): ogni tratto tra due punti si confronta con la discesa
 * tipica del corpo del video. Un calo è un «indirizzo»: la causa si cerca da 3 s prima a 1 s dopo.
 * Le soglie sono la prima taratura proposta dalla ricerca (CONOSCENZA.md): da rivedere coi dati veri.
 */

export interface PuntoCurva {
  /** Secondi dall'inizio. */
  t: number;
  /** Percentuale di chi sta ancora guardando. */
  p: number;
}

export interface Parola {
  startMs: number;
  endMs: number;
  text: string;
}

export type TipoTratto = "gancio" | "calo netto" | "risalita" | "finale" | "piatto" | "discesa";

export interface Tratto {
  da: number;
  a: number;
  p_da: number;
  p_a: number;
  /** Punti persi (negativo) o guadagnati nel tratto. */
  delta: number;
  /** Punti al secondo. */
  pendenza: number;
  tipo: TipoTratto;
}

export const GANCIO_FINE = 3;
export const FINESTRA_PRIMA = 3;
export const FINESTRA_DOPO = 1;
export const PAUSA_S = 0.35;
/** Un foglio di fotogrammi copre 5 secondi: 10 fotogrammi, uno ogni 0,5 s. */
export const SECONDI_FOGLIO = 5;
export const FOTOGRAMMI_FOGLIO = 10;
export const PASSO_FOTOGRAMMI = 0.5;

/** Firme nel parlato che la ricerca lega alle uscite (da retention.py): indizi, non verdetti. */
export const FIRME: Record<string, string[]> = {
  "saluto o preambolo": ["ciao a tutti", "ciao ragazzi", "benvenuti", "oggi vi parlo", "oggi ti parlo", "oggi parliamo", "allora", "prima di iniziare", "prima di tutto"],
  "elenco «e poi»": ["e poi", "inoltre", "un'altra cosa", "poi c'è", "in più", "anche"],
  "confine senza ponte": ["detto questo", "secondo punto", "terzo punto", "passiamo", "adesso parliamo", "ok quindi"],
  ripetizione: ["come dicevo", "come ho detto", "ripeto", "cioè"],
  "segnale di fine": ["ricapitolando", "riassumendo", "in conclusione", "per concludere", "quindi in sintesi", "spero ti sia", "spero vi sia", "ultima cosa", "seguimi", "seguitemi", "lascia un like", "commenta", "link in bio", "fammi sapere"],
  "vendita a metà": ["link in bio", "scrivimi", "prenota", "il mio corso", "la mia consulenza", "offerta"],
  "frase che esclude": ["se sei già", "se sei esperto", "le aziende", "molti imprenditori"],
  intercalare: ["praticamente", "diciamo", "un attimino", "tipo", "insomma", "ehm"],
};

const tondo = (v: number, cifre: number) => Math.round(v * 10 ** cifre) / 10 ** cifre;

/** «1:07.5» */
export function mmss(s: number): string {
  const m = Math.floor(s / 60);
  const resto = s - m * 60;
  return `${m}:${resto.toFixed(1).padStart(4, "0")}`;
}

/** Punti ordinati, senza doppioni sullo stesso secondo, con 0 s → 100 % in testa. */
export function normalizzaCurva(punti: PuntoCurva[]): PuntoCurva[] {
  const perSecondo = new Map<number, number>();
  for (const q of punti) {
    if (!Number.isFinite(q.t) || !Number.isFinite(q.p) || q.t < 0) continue;
    perSecondo.set(tondo(q.t, 1), Math.min(150, Math.max(0, q.p)));
  }
  perSecondo.set(0, 100);
  return [...perSecondo.entries()].sort((a, b) => a[0] - b[0]).map(([t, p]) => ({ t, p }));
}

/** La curva da un valore qualsiasi (jsonb): punti validi, ordinati, con l'inizio fisso. */
export function leggiCurva(v: unknown): PuntoCurva[] {
  const lista = Array.isArray(v) ? v : [];
  const punti = lista
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x) => ({ t: Number(x.t), p: Number(x.p) }));
  return normalizzaCurva(punti);
}

/** Retention al secondo t (interpolazione lineare; oltre l'ultimo punto resta l'ultimo valore). */
export function retentionA(punti: PuntoCurva[], t: number): number {
  if (punti.length === 0) return 100;
  if (t <= punti[0].t) return punti[0].p;
  for (let i = 1; i < punti.length; i++) {
    const a = punti[i - 1];
    const b = punti[i];
    if (t <= b.t) return b.t === a.t ? b.p : a.p + ((b.p - a.p) * (t - a.t)) / (b.t - a.t);
  }
  return punti[punti.length - 1].p;
}

function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Ogni tratto tra due punti: quanto scende al secondo, confrontato con la discesa tipica del corpo. */
export function classifica(punti: PuntoCurva[], durata: number): { tratti: Tratto[]; tipica: number } {
  const base = punti.slice(1).map((q, i) => {
    const prima = punti[i];
    const dt = Math.max(q.t - prima.t, 0.1);
    const dp = q.p - prima.p;
    return { da: prima.t, a: q.t, p_da: prima.p, p_a: q.p, delta: tondo(dp, 1), pendenza: tondo(dp / dt, 2) };
  });
  const corpo = base.filter((x) => x.da >= GANCIO_FINE && x.delta < 0).map((x) => x.pendenza);
  const tipica = corpo.length > 0 ? mediana(corpo) : -1;
  const tratti = base.map((x): Tratto => {
    const fine = durata > 0 && x.a >= durata - Math.max(3, 0.08 * durata);
    let tipo: TipoTratto;
    if (x.da < GANCIO_FINE) tipo = "gancio";
    else if (x.delta > 0.5) tipo = "risalita";
    else if (fine && x.pendenza < 1.5 * tipica) tipo = "finale";
    else if (x.pendenza <= 2 * tipica && x.delta <= -4) tipo = "calo netto";
    else if (x.pendenza > -0.15) tipo = "piatto";
    else tipo = "discesa";
    return { ...x, tipo };
  });
  return { tratti, tipica: tondo(tipica, 2) };
}

/** I tratti dove si è perso molto (da evidenziare sul grafico). */
export const eCalo = (t: Tratto) => t.tipo === "calo netto" || t.tipo === "finale" || (t.tipo === "gancio" && t.delta <= -20);

export interface Finestra {
  tratto: Tratto;
  da: number;
  a: number;
  primaDelCalo: string;
  duranteIlCalo: string;
  subitoDopo: string;
  pause: Array<{ da: number; durata: number; dopo: string }>;
  paroleAlSecondo: number;
  firme: string[];
}

const PRIORITA: Record<TipoTratto, number> = { gancio: 0, "calo netto": 1, finale: 2, risalita: 3, discesa: 4, piatto: 5 };

/** Le finestre da guardare, dalla più importante: gancio, cali netti (dal più forte), finale, risalite, discese, piatti. */
export function finestre(tratti: Tratto[], parole: Parola[], durata: number, max = 10): Finestra[] {
  const tra = (a: number, b: number) =>
    parole
      .filter((p) => p.startMs / 1000 >= a && p.startMs / 1000 < b)
      .map((p) => p.text.trim())
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  const scelti = tratti
    .filter((t) => t.tipo !== "piatto" || t.a - t.da >= 3)
    .sort((x, y) => PRIORITA[x.tipo] - PRIORITA[y.tipo] || x.delta - y.delta)
    .slice(0, max);
  return scelti.map((t) => {
    const a = t.tipo === "gancio" ? 0 : Math.max(0, t.da - FINESTRA_PRIMA);
    const b = Math.min(durata, t.a + FINESTRA_DOPO);
    const pause: Finestra["pause"] = [];
    for (let i = 1; i < parole.length; i++) {
      const gap = (parole[i].startMs - parole[i - 1].endMs) / 1000;
      const inizio = parole[i - 1].endMs / 1000;
      if (gap >= PAUSA_S && inizio >= a && inizio < b) pause.push({ da: tondo(inizio, 2), durata: tondo(gap, 2), dopo: parole[i - 1].text.trim() });
    }
    const testo = ` ${tra(a, b).toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/\s+/g, " ")} `;
    const firme = Object.entries(FIRME).flatMap(([nome, frasi]) => frasi.filter((f) => testo.includes(` ${f} `)).map((f) => `${nome} («${f}»)`));
    const nParole = parole.filter((p) => p.startMs / 1000 >= a && p.startMs / 1000 < b).length;
    return {
      tratto: t,
      da: a,
      a: b,
      primaDelCalo: tra(a, t.da),
      duranteIlCalo: tra(t.da, b),
      subitoDopo: tra(b, b + 4),
      pause,
      paroleAlSecondo: tondo(nParole / Math.max(b - a, 0.1), 1),
      firme,
    };
  });
}

/** Indice del foglio che contiene il secondo t. */
export const foglioDi = (t: number) => Math.max(0, Math.floor(t / SECONDI_FOGLIO));

/**
 * I fogli da mandare ad Aura: i primi 10 secondi, poi quelli delle finestre in ordine di importanza, poi il resto
 * del video in ordine, fino a `max` (24 fogli = 2 minuti).
 */
export function fogliDaGuardare(f: Finestra[], nFogli: number, max = 12): number[] {
  const scelti: number[] = [];
  const aggiungi = (k: number) => {
    if (k >= 0 && k < nFogli && !scelti.includes(k) && scelti.length < max) scelti.push(k);
  };
  aggiungi(0);
  aggiungi(1);
  for (const w of f) {
    // Prima il foglio del punto di calo, poi quelli prima (la decisione arriva 1-3 s prima), poi il resto.
    const centro = foglioDi(w.tratto.da);
    aggiungi(centro);
    aggiungi(centro - 1);
    for (let k = foglioDi(w.da); k <= foglioDi(Math.max(w.da, w.a - 0.01)); k++) aggiungi(k);
  }
  // poi tutto il resto del video (3/12: Aura guarda il video intero, non solo dove c'è la curva)
  for (let k = 0; k < nFogli; k++) aggiungi(k);
  return scelti.sort((a, b) => a - b);
}

export const ETICHETTA_TRATTO: Record<TipoTratto, string> = {
  gancio: "gancio",
  "calo netto": "calo netto",
  risalita: "risalita",
  finale: "finale",
  piatto: "tratto piatto",
  discesa: "discesa",
};
