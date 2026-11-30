/**
 * La forma della Mappa di idee (30/11/2026, richiesta di Wesley: la sezione Idee con tre livelli,
 * «Mappa di idee basata sulla mia skill Mappa di Idee»). TypeScript puro: lo importano aura-mappa
 * e il frontend (alias `@mappa-forma/*`).
 *
 * Il metodo è quello della skill LosMappa: dal centro (la nicchia) ai pilastri (i capitoli del
 * libro), sotto ogni pilastro le parole chiave isolate con i sinonimi (come la gente le chiama
 * davvero), i problemi e le soluzioni; poi i livelli in più (storia, nicchia allargata,
 * differenziatori, prima/durante/dopo), il focus e le linee rosse.
 */

/** Una parola chiave (mai una frase) con le parole che la gente usa davvero per dirla o cercarla. */
export interface ParolaMappa {
  k: string;
  sinonimi: string[];
  /**
   * I rami che il cliente fa partire da questa parola (30/11/2026, Wesley: «da "content series" mi vengono
   * in mente altre idee, per esempio "ricerca di format"»). Fino a MAX_PROFONDITA livelli sotto la parola.
   */
  figli?: ParolaMappa[];
}

export interface PilastroMappa {
  nome: string;
  /** Perché è un capitolo a sé della nicchia, in una frase. */
  perche?: string;
  parole: ParolaMappa[];
  problemi: string[];
  soluzioni: string[];
  /** Il lato della mappa scelto dal cliente quando ha aggiunto il ramo con «+» (30/11/2026); senza, lo decide il disegno. */
  lato?: "dx" | "sx";
}

export interface LineaNegoziabile {
  cosa: string;
  proposta: string;
}

export interface MappaIdee {
  /** La nicchia in 1-3 parole. */
  centro: string;
  pilastri: PilastroMappa[];
  /** Storia personale e casi veri: funzionano dopo che la gente ti conosce. */
  storia: string[];
  /** Nicchia allargata: parole che parlano a un pubblico più ampio. */
  allargata: { soldi: string[]; salute: string[]; intrattenimento: string[]; emozioni: string[] };
  differenziatori: string[];
  /** L'esperienza di chi compra: prima, durante, dopo. */
  processo: { prima: string[]; durante: string[]; dopo: string[] };
  focus?: { tipo: "ampio" | "stretto"; perche: string };
  linee_rosse: { si: string[]; no: string[]; negoziabili: LineaNegoziabile[] };
  /** Le parole da cercare per prime su TikTok e Instagram, con il sinonimo da provare. */
  da_cercare: string[];
}

export const NOMI_ALLARGATA: Record<keyof MappaIdee["allargata"], string> = {
  soldi: "Soldi",
  salute: "Salute",
  intrattenimento: "Intrattenimento",
  emozioni: "Emozioni",
};

export const NOMI_PROCESSO: Record<keyof MappaIdee["processo"], string> = {
  prima: "Prima",
  durante: "Durante",
  dopo: "Dopo",
};

/** Quanti rami e quante parole per ramo al massimo (anche aggiungendoli a mano). */
export const MAX_PILASTRI = 10;
export const MAX_PAROLE = 20;
/** Quanti rami figli per parola e quanti livelli sotto la parola chiave (la parola è il livello 0). */
export const MAX_FIGLI = 12;
export const MAX_PROFONDITA = 3;
/** Lunghezza massima del testo di un box. */
export const MAX_NOME = 50;
export const MAX_PAROLA = 60;

const testo = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Elenco di stringhe pulite e senza doppioni (maiuscole/minuscole ignorate). */
export function elenco(v: unknown, max: number, lunghezza = 90): string[] {
  if (!Array.isArray(v)) return [];
  const visti = new Set<string>();
  const fuori: string[] = [];
  for (const x of v) {
    const t = testo(x, lunghezza);
    const chiave = t.toLowerCase();
    if (!t || visti.has(chiave)) continue;
    visti.add(chiave);
    fuori.push(t);
    if (fuori.length >= max) break;
  }
  return fuori;
}

/** Le parole di un ramo, pulite e senza doppioni; `livello` = quanti livelli sotto la parola chiave. */
function parole(v: unknown, max: number, livello: number): ParolaMappa[] {
  const viste = new Set<string>();
  return (Array.isArray(v) ? v : [])
    .map((x) => parola(x, livello))
    .filter((p): p is ParolaMappa => p !== null && !viste.has(p.k.toLowerCase()) && !!viste.add(p.k.toLowerCase()))
    .slice(0, max);
}

function parola(v: unknown, livello = 0): ParolaMappa | null {
  if (typeof v === "string") {
    const k = testo(v, 60);
    return k ? { k, sinonimi: [] } : null;
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const k = testo(o.k ?? o.parola, 60);
  if (!k) return null;
  const figli = livello < MAX_PROFONDITA ? parole(o.figli, MAX_FIGLI, livello + 1) : [];
  return { k, sinonimi: elenco(o.sinonimi, 5, 60).filter((s) => s.toLowerCase() !== k.toLowerCase()), ...(figli.length ? { figli } : {}) };
}

function pilastro(v: unknown): PilastroMappa | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const nome = testo(o.nome, 50);
  if (!nome) return null;
  const lista = parole(o.parole, MAX_PAROLE, 0);
  const perche = testo(o.perche, 200);
  const lato = o.lato === "dx" || o.lato === "sx" ? o.lato : undefined;
  return { nome, ...(perche ? { perche } : {}), parole: lista, problemi: elenco(o.problemi, 4, 140), soluzioni: elenco(o.soluzioni, 4, 140), ...(lato ? { lato } : {}) };
}

/** Ripulisce una mappa arrivata dal modello o dal database: quello che non ha la forma giusta si scarta. */
export function pulisciMappa(v: unknown): MappaIdee {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const all = (o.allargata && typeof o.allargata === "object" ? o.allargata : {}) as Record<string, unknown>;
  const pro = (o.processo && typeof o.processo === "object" ? o.processo : {}) as Record<string, unknown>;
  const lr = (o.linee_rosse && typeof o.linee_rosse === "object" ? o.linee_rosse : {}) as Record<string, unknown>;
  const fo = (o.focus && typeof o.focus === "object" ? o.focus : null) as Record<string, unknown> | null;
  const tipoFocus = fo?.tipo === "stretto" ? "stretto" : fo?.tipo === "ampio" ? "ampio" : null;
  const negoziabili = (Array.isArray(lr.negoziabili) ? lr.negoziabili : [])
    .map((x) => {
      const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return { cosa: testo(r.cosa, 140), proposta: testo(r.proposta, 200) };
    })
    .filter((x) => x.cosa)
    .slice(0, 5);
  return {
    centro: testo(o.centro, 50),
    pilastri: (Array.isArray(o.pilastri) ? o.pilastri : []).map(pilastro).filter((p): p is PilastroMappa => p !== null).slice(0, MAX_PILASTRI),
    storia: elenco(o.storia, 8),
    allargata: { soldi: elenco(all.soldi, 6), salute: elenco(all.salute, 6), intrattenimento: elenco(all.intrattenimento, 6), emozioni: elenco(all.emozioni, 6) },
    differenziatori: elenco(o.differenziatori, 6, 160),
    processo: { prima: elenco(pro.prima, 6, 120), durante: elenco(pro.durante, 6, 120), dopo: elenco(pro.dopo, 6, 120) },
    ...(tipoFocus && fo ? { focus: { tipo: tipoFocus, perche: testo(fo.perche, 300) } } : {}),
    linee_rosse: { si: elenco(lr.si, 6, 160), no: elenco(lr.no, 6, 160), negoziabili },
    da_cercare: elenco(o.da_cercare, 12, 120),
  };
}

/** Quante parole chiave ha la mappa (per dire se è vuota e per il riassunto in pagina). */
const contaTutte = (l: ParolaMappa[]): number => l.reduce((n, p) => n + 1 + contaTutte(p.figli ?? []), 0);
export const contaParole = (m: MappaIdee): number => m.pilastri.reduce((n, p) => n + contaTutte(p.parole), 0);

/** Una parola in testo, con i suoi rami figli tra parentesi: «content series (> ricerca di format)». */
const parolaInTesto = (x: ParolaMappa): string =>
  `${x.k}${x.sinonimi.length ? ` (= ${x.sinonimi.join(" = ")})` : ""}${x.figli?.length ? ` (> ${x.figli.map(parolaInTesto).join(", ")})` : ""}`;

/** La mappa in testo corto, per i prompt di altre funzioni (Content Series). */
export function mappaInTesto(m: MappaIdee): string {
  const righe = [`Centro: ${m.centro}`];
  for (const p of m.pilastri) {
    righe.push(`Pilastro «${p.nome}»: ${p.parole.map(parolaInTesto).join(", ")}`);
    if (p.problemi.length) righe.push(`  problemi: ${p.problemi.join(" · ")}`);
    if (p.soluzioni.length) righe.push(`  soluzioni: ${p.soluzioni.join(" · ")}`);
  }
  if (m.processo.prima.length || m.processo.durante.length || m.processo.dopo.length) {
    righe.push(`Prima: ${m.processo.prima.join(" · ")} | Durante: ${m.processo.durante.join(" · ")} | Dopo: ${m.processo.dopo.join(" · ")}`);
  }
  if (m.differenziatori.length) righe.push(`Differenziatori: ${m.differenziatori.join(" · ")}`);
  if (m.linee_rosse.no.length) righe.push(`Linee rosse (non si fa): ${m.linee_rosse.no.join(" · ")}`);
  return righe.join("\n").slice(0, 6000);
}
