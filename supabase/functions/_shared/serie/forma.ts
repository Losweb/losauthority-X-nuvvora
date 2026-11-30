/**
 * La forma delle Content Series (30/11/2026, richiesta di Wesley: la sezione Idee con tre livelli,
 * «Content series»; il metodo è quello della sua skill LosContentSeries, con i tre tipi di
 * contenuto delle sue lezioni: valore, connessione, vendita). TypeScript puro: lo importano
 * aura-serie e il frontend (alias `@serie-forma/*`).
 *
 * Una content series è un contenuto che si ripete senza finire: una cosa resta fissa, una cambia.
 * Un gruppo di serie arriva alla stessa persona (l'avatar) da angoli diversi. Ogni serie ha un
 * lavoro (valore, connessione, vendita, anche due) e sta su un punto del ponte: dove l'avatar sta
 * adesso, come si passa, chi è già passato. La scheda completa si scrive a parte, una serie alla volta.
 */

export const LAVORI = ["valore", "connessione", "vendita"] as const;
export type LavoroSerie = (typeof LAVORI)[number];
export const NOME_LAVORO: Record<LavoroSerie, string> = { valore: "Valore", connessione: "Connessione", vendita: "Vendita" };

/** I tre punti del ponte tra dove sta l'avatar e dove vuole arrivare. */
export const PUNTI_PONTE = ["adesso", "passaggio", "arrivati"] as const;
export type PuntoPonte = (typeof PUNTI_PONTE)[number];
export const NOME_PONTE: Record<PuntoPonte, string> = { adesso: "Dove sta adesso", passaggio: "Come si passa", arrivati: "Chi è già passato" };
export const SPIEGA_PONTE: Record<PuntoPonte, string> = {
  adesso: "Chi guarda si riconosce: la sua scena, la sua idea, i suoi numeri.",
  passaggio: "Chi guarda vede come si fa: una prova, uno strumento, il punto di vista di chi sceglie.",
  arrivati: "Chi guarda vede chi ce l'ha fatta: un caso, una conversazione, il tuo lavoro da dentro.",
};

export const FATICHE = ["bassa", "media", "alta"] as const;
export type Fatica = (typeof FATICHE)[number];

export interface SchedaSerie {
  /** La prima frase, uguale in ogni puntata. */
  apertura: string;
  fisso: string;
  cambia: string;
  secondi: number | null;
  scaletta: string[];
  perche_ferma: string;
  /** Per le serie di valore: la cosa utile che resta a chi guarda. */
  si_porta_via?: string;
  /** Per le serie di vendita: la frase che chi guarda pensa alla fine, con le sue parole. */
  dove_porta?: string;
  puntate: string[];
  come_si_gira: string;
  commenti: string;
  porta: string;
  attenzioni: string[];
  come_capisci: string;
}

export interface Serie {
  id: string;
  nome: string;
  /** Il gioco, in una o due frasi: cosa resta fisso e cosa cambia. */
  gioco: string;
  lavori: LavoroSerie[];
  ponte: PuntoPonte;
  /** L'angolo da cui arriva all'avatar (lo specchio, la credenza, il conto…), in parole semplici. */
  angolo: string;
  a_chi: string;
  /** Cosa pensa o si porta via chi guarda, con le sue parole. */
  pensa: string;
  fatica: Fatica;
  /** Dove e come si gira (30/11/2026): «in strada, tra la gente», «in laboratorio», «a casa, dal pc»… */
  dove?: string;
  scheda?: SchedaSerie;
  /** Lo stile creato da questa serie (pagina Stili), se il cliente l'ha trasformata. */
  stile_id?: string;
}

export interface ContentSeries {
  /** Il quadro di partenza in poche righe: avatar, cosa dice e cosa sente, cosa crede, offerta, nemico, prove. */
  quadro: string[];
  /** Cosa manca oggi sul ponte: dove stanno i contenuti che pubblica già e i buchi. */
  manca: string;
  proporzione: { valore: number; connessione: number; vendita: number; perche: string } | null;
  serie: Serie[];
  partire: { serie: string[]; ritmo: string; perche: string } | null;
  scartate: { idea: string; perche: string }[];
  verificare: string[];
  /** Mentre Aura scrive (primo tempo fatto): quante idee ha trovato prima di scegliere. */
  idee_trovate?: number;
}

/**
 * Dove e come può girare il cliente (30/11/2026, Wesley: «dipende dalla disponibilità del cliente: può
 * uscire a registrare? chi non può uscire ma ha un tablet o un pc può inventarsi altro in casa»).
 * Le risposte alle domande di inizio delle Content Series.
 */
export const LUOGHI = [
  { valore: "fuori", etichetta: "In giro, tra la gente" },
  { valore: "lavoro", etichetta: "Dove lavoro (studio, laboratorio, negozio)" },
  { valore: "casa", etichetta: "A casa" },
  { valore: "schermo", etichetta: "Solo dallo schermo (pc, tablet, telefono)" },
] as const;
export const FACCIA = [
  { valore: "si", etichetta: "Sì" },
  { valore: "a_volte", etichetta: "A volte" },
  { valore: "no", etichetta: "Preferisco di no" },
] as const;
export const AIUTO = [
  { valore: "solo", etichetta: "Faccio da solo" },
  { valore: "a_volte", etichetta: "Qualcuno ogni tanto" },
  { valore: "si", etichetta: "Ho chi mi aiuta" },
] as const;
export const TEMPO = [
  { valore: "poco", etichetta: "Meno di 1 ora a settimana" },
  { valore: "medio", etichetta: "1-3 ore" },
  { valore: "tanto", etichetta: "Più di 3 ore" },
] as const;

export interface Disponibilita {
  luoghi: string[];
  faccia: string | null;
  aiuto: string | null;
  tempo: string | null;
}

const etichetta = (lista: readonly { valore: string; etichetta: string }[], v: string | null) => lista.find((x) => x.valore === v)?.etichetta;

/** La disponibilità in testo, per il prompt (e per la richiesta salvata). Vuota se non ha risposto. */
export function disponibilitaInTesto(d: Disponibilita | null | undefined): string {
  if (!d) return "";
  const righe: string[] = [];
  const luoghi = d.luoghi.map((l) => etichetta(LUOGHI, l)).filter(Boolean);
  if (luoghi.length) righe.push(`Dove può registrare: ${luoghi.join("; ")}.${d.luoghi.includes("fuori") ? "" : " NON può uscire a registrare tra la gente."}`);
  const f = etichetta(FACCIA, d.faccia);
  if (f) righe.push(`Mette la faccia: ${f.toLowerCase()}.`);
  const a = etichetta(AIUTO, d.aiuto);
  if (a) righe.push(`Chi lo aiuta a girare: ${a.toLowerCase()}.`);
  const t = etichetta(TEMPO, d.tempo);
  if (t) righe.push(`Tempo per girare: ${t.toLowerCase()}.`);
  return righe.join("\n");
}

/** Legge la disponibilità arrivata dal browser (valori sconosciuti scartati). */
export function pulisciDisponibilita(v: unknown): Disponibilita | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const valido = (lista: readonly { valore: string }[], x: unknown) => (typeof x === "string" && lista.some((l) => l.valore === x) ? x : null);
  const luoghi = (Array.isArray(o.luoghi) ? o.luoghi : []).filter((x): x is string => typeof x === "string" && LUOGHI.some((l) => l.valore === x));
  const d = { luoghi: [...new Set(luoghi)], faccia: valido(FACCIA, o.faccia), aiuto: valido(AIUTO, o.aiuto), tempo: valido(TEMPO, o.tempo) };
  return d.luoghi.length || d.faccia || d.aiuto || d.tempo ? d : null;
}

const testo = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

function elenco(v: unknown, max: number, lunghezza: number): string[] {
  return (Array.isArray(v) ? v : []).map((x) => testo(x, lunghezza)).filter(Boolean).slice(0, max);
}

function lavori(v: unknown): LavoroSerie[] {
  const grezzi = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,/+]| e /) : [];
  const fuori = new Set<LavoroSerie>();
  for (const x of grezzi) {
    const t = typeof x === "string" ? x.trim().toLowerCase() : "";
    if ((LAVORI as readonly string[]).includes(t)) fuori.add(t as LavoroSerie);
  }
  return LAVORI.filter((l) => fuori.has(l));
}

const comePonte = (v: unknown): PuntoPonte => (typeof v === "string" && (PUNTI_PONTE as readonly string[]).includes(v) ? (v as PuntoPonte) : "adesso");
const comeFatica = (v: unknown): Fatica => (typeof v === "string" && (FATICHE as readonly string[]).includes(v) ? (v as Fatica) : "media");

export function pulisciScheda(v: unknown): SchedaSerie | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const scaletta = elenco(o.scaletta, 7, 240);
  const puntate = elenco(o.puntate, 7, 200);
  if (!scaletta.length && !puntate.length) return undefined;
  const sec = typeof o.secondi === "number" && Number.isFinite(o.secondi) ? Math.round(o.secondi) : null;
  const siPorta = testo(o.si_porta_via, 300);
  const dove = testo(o.dove_porta, 300);
  return {
    apertura: testo(o.apertura, 240),
    fisso: testo(o.fisso, 300),
    cambia: testo(o.cambia, 300),
    secondi: sec && sec >= 5 && sec <= 600 ? sec : null,
    scaletta,
    perche_ferma: testo(o.perche_ferma, 300),
    ...(siPorta ? { si_porta_via: siPorta } : {}),
    ...(dove ? { dove_porta: dove } : {}),
    puntate,
    come_si_gira: testo(o.come_si_gira, 300),
    commenti: testo(o.commenti, 300),
    porta: testo(o.porta, 240),
    attenzioni: elenco(o.attenzioni, 5, 240),
    come_capisci: testo(o.come_capisci, 300),
  };
}

function pulisciSerie(v: unknown, i: number): Serie | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const nome = testo(o.nome, 60);
  const gioco = testo(o.gioco, 400);
  if (!nome || !gioco) return null;
  const id = typeof o.id === "string" && /^[a-z0-9-]{1,20}$/.test(o.id) ? o.id : `s${i + 1}`;
  const scheda = pulisciScheda(o.scheda);
  const stile = typeof o.stile_id === "string" && /^[0-9a-f-]{36}$/.test(o.stile_id) ? o.stile_id : undefined;
  const l = lavori(o.lavori ?? o.lavoro);
  const dove = testo(o.dove, 80);
  return {
    id,
    nome,
    gioco,
    lavori: l.length ? l : ["valore"],
    ponte: comePonte(o.ponte),
    angolo: testo(o.angolo, 120),
    a_chi: testo(o.a_chi, 200),
    pensa: testo(o.pensa, 240),
    fatica: comeFatica(o.fatica),
    ...(dove ? { dove } : {}),
    ...(scheda ? { scheda } : {}),
    ...(stile ? { stile_id: stile } : {}),
  };
}

function numero(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number.parseFloat(v) : Number.NaN;
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
}

/** Ripulisce le serie arrivate dal modello o dal database. Gli id doppi si rinumerano. */
export function pulisciSeries(v: unknown): ContentSeries {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const visti = new Set<string>();
  const serie = (Array.isArray(o.serie) ? o.serie : [])
    .map(pulisciSerie)
    .filter((s): s is Serie => s !== null)
    .slice(0, 8)
    .map((s, i) => {
      let id = s.id;
      if (visti.has(id)) id = `s${i + 1}x`;
      visti.add(id);
      return { ...s, id };
    });
  const p = (o.proporzione && typeof o.proporzione === "object" ? o.proporzione : null) as Record<string, unknown> | null;
  const proporzione = p ? { valore: numero(p.valore), connessione: numero(p.connessione), vendita: numero(p.vendita), perche: testo(p.perche, 300) } : null;
  const pa = (o.partire && typeof o.partire === "object" ? o.partire : null) as Record<string, unknown> | null;
  const ids = new Set(serie.map((s) => s.id));
  const partire = pa
    ? { serie: elenco(pa.serie, 4, 20).filter((id) => ids.has(id)), ritmo: testo(pa.ritmo, 240), perche: testo(pa.perche, 400) }
    : null;
  const scartate = (Array.isArray(o.scartate) ? o.scartate : [])
    .map((x) => {
      const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return { idea: testo(r.idea, 160), perche: testo(r.perche, 240) };
    })
    .filter((x) => x.idea)
    .slice(0, 8);
  return {
    quadro: elenco(o.quadro, 8, 300),
    manca: testo(o.manca, 600),
    proporzione: proporzione && proporzione.valore + proporzione.connessione + proporzione.vendita > 0 ? proporzione : null,
    serie,
    partire: partire && (partire.serie.length || partire.ritmo) ? partire : null,
    scartate,
    verificare: elenco(o.verificare, 8, 240),
    ...(typeof o.idee_trovate === "number" && o.idee_trovate > 0 ? { idee_trovate: Math.round(o.idee_trovate) } : {}),
  };
}

/**
 * Le istruzioni dello Stile che nasce da una serie (pagina Stili): la scheda in testo, così in
 * Idea Script Aura scrive le puntate con la parte fissa uguale e cambia solo quella variabile.
 */
export function istruzioniStile(s: Serie): string {
  const k = s.scheda;
  const righe = [`STILE NATO DA UNA CONTENT SERIES: «${s.nome}»`, "", `IL GIOCO: ${s.gioco}`, `LAVORO: ${s.lavori.map((l) => NOME_LAVORO[l]).join(" + ")}`];
  if (s.a_chi) righe.push(`A CHI PARLA: ${s.a_chi}`);
  if (k) {
    righe.push("", "OGNI IDEA È UNA PUNTATA: la parte fissa resta uguale, cambia solo la parte che cambia.");
    if (k.fisso) righe.push(`COSA RESTA FISSO: ${k.fisso}`);
    if (k.cambia) righe.push(`COSA CAMBIA: ${k.cambia}`);
    if (k.apertura) righe.push(`APERTURA FISSA (uguale in ogni puntata): ${k.apertura}`);
    if (k.scaletta.length) righe.push("", `I PASSI${k.secondi ? `, circa ${k.secondi} secondi` : ""}:`, ...k.scaletta.map((p, i) => `${i + 1}. ${p}`));
    if (k.perche_ferma) righe.push("", `PERCHÉ FERMA CHI GUARDA: ${k.perche_ferma}`);
    if (k.si_porta_via) righe.push(`COSA SI PORTA VIA: ${k.si_porta_via}`);
    if (k.dove_porta) righe.push(`DOVE LO PORTA (cosa pensa alla fine): ${k.dove_porta}`);
    if (k.commenti) righe.push(`RICHIESTA FISSA NEI COMMENTI: ${k.commenti}`);
    if (k.porta) righe.push(`PORTA: ${k.porta}`);
    if (k.puntate.length) righe.push("", "PUNTATE GIÀ PENSATE (spunti, non da ricopiare):", ...k.puntate.map((p) => `- ${p}`));
    if (k.attenzioni.length) righe.push("", "ATTENZIONI:", ...k.attenzioni.map((p) => `- ${p}`));
  } else if (s.pensa) {
    righe.push(`COSA PENSA CHI GUARDA: ${s.pensa}`);
  }
  return righe.join("\n").slice(0, 11000);
}
