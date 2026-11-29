/**
 * La forma del Piano Stories (29/11/2026, richiesta di Wesley: «visivamente è molto bello
 * da avere sul sito, questa funzione per vedere il piano»). TypeScript puro: lo importano
 * aura-stories e il frontend (alias `@stories-forma/*`).
 *
 * Una settimana di storie Instagram: una promessa, i giorni, e per ogni giorno le storie
 * una per una (cosa si riprende, il testo sullo schermo, cosa si dice, il segnale che manda)
 * più la conversazione privata del dopo.
 */

/** Come si gira la storia: decide lo sfondo del telefono nella pagina. */
export const TIPI_STORIA = ["pov", "foto", "lavagna", "parlato", "schermo", "screenshot", "testo"] as const;
export type TipoStoria = (typeof TIPI_STORIA)[number];

export const GIORNI = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"] as const;
export type Giorno = (typeof GIORNI)[number];
export const NOME_GIORNO: Record<Giorno, string> = { lun: "Lunedì", mar: "Martedì", mer: "Mercoledì", gio: "Giovedì", ven: "Venerdì", sab: "Sabato", dom: "Domenica" };

/** I tre scopi di una storia (29/11/2026, regola di Wesley): dare valore, creare connessione, vendere. */
export const PILASTRI = ["valore", "connessione", "vendita"] as const;
export type Pilastro = (typeof PILASTRI)[number];
export const NOME_PILASTRO: Record<Pilastro, string> = { valore: "Valore", connessione: "Connessione", vendita: "Vendita" };

/** Quanto spazio dare a ogni pilastro, in percentuale (somma 100). */
export type MixPilastri = Record<Pilastro, number>;
/** I due punti di partenza suggeriti da Wesley: chi inizia, e chi è già avviato / in lancio / vuole vendere. */
export const MIX_INIZIO: MixPilastri = { valore: 70, connessione: 20, vendita: 10 };
export const MIX_VENDERE: MixPilastri = { valore: 40, connessione: 20, vendita: 40 };

export const comePilastro = (v: unknown): Pilastro | undefined => (typeof v === "string" && (PILASTRI as readonly string[]).includes(v.toLowerCase()) ? (v.toLowerCase() as Pilastro) : undefined);

/** Un mix valido (numeri da 0 a 100 che fanno 100), oppure null. */
export function pulisciMix(v: unknown): MixPilastri | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.round(Math.min(100, Math.max(0, x))) : NaN);
  const m = { valore: n(o.valore), connessione: n(o.connessione), vendita: n(o.vendita) };
  if (Object.values(m).some(Number.isNaN) || m.valore + m.connessione + m.vendita !== 100) return null;
  return m;
}

/** Il mix reale di un gruppo di storie, in percentuale (le storie senza pilastro non contano). */
export function mixDelleStorie(storie: { pilastro?: Pilastro }[]): { mix: MixPilastri; contate: number } {
  const conta: MixPilastri = { valore: 0, connessione: 0, vendita: 0 };
  for (const s of storie) if (s.pilastro) conta[s.pilastro]++;
  const tot = conta.valore + conta.connessione + conta.vendita;
  if (!tot) return { mix: conta, contate: 0 };
  const mix = { valore: Math.round((conta.valore * 100) / tot), connessione: Math.round((conta.connessione * 100) / tot), vendita: 0 };
  mix.vendita = 100 - mix.valore - mix.connessione;
  return { mix, contate: tot };
}

export interface Sondaggio {
  domanda: string;
  a: string;
  b: string;
}

export interface Storia {
  tipo: TipoStoria;
  /** Cosa si riprende (la scena). */
  ripresa: string;
  /** Il testo scritto sulla storia, una riga per etichetta. */
  testo: string[];
  /** Solo se si parla: le parole da dire, intere. */
  voce?: string;
  /** Solo se si parla: la riga dei sottotitoli che si vede nell'anteprima. */
  sottotitolo?: string;
  sondaggio?: Sondaggio;
  /** La parola da scrivere in risposta (la porta). */
  parola?: string;
  /** Il segnale che manda la storia («Ti capisco», «Ho clienti»…). */
  segnale: string;
  /** Il formato in poche parole («Foto + testo», «Video parlato 20 secondi»). */
  formato: string;
  /** Una versione di riserva (es. se manca il permesso di un cliente). */
  alternativa?: string;
  /** Lo scopo della storia: valore, connessione o vendita (29/11/2026). */
  pilastro?: Pilastro;
  /** Quando pubblicarla (29/11/2026, storie di oggi): «Prima della call», «Alle 16, dopo la call». */
  quando?: string;
  /** Da dove viene, nel materiale del cliente («Frase vera di Marco», «UPSCALE: call 1:1 di onboarding»). */
  fonte?: string;
}

/** Una riga della conversazione privata del dopo: chi scrive e cosa. */
export interface RigaDopo {
  chi: "tu" | "lui" | "nota";
  testo: string;
}

export interface GiornoPiano {
  giorno: Giorno;
  /** Il nome della sequenza («Valore + invito»). Vuoto nei giorni senza storie. */
  titolo: string;
  /** A quale partenza dell'avatar parla (il nome di lavoro), oppure «tutti». */
  per: string;
  /** Cosa pensa o fa la persona dopo l'ultima storia. */
  fine: string;
  /** Il reel abbinato, se c'è. */
  reel?: string;
  /** Perché questo giorno, nella strategia della settimana (29/11/2026). */
  perche?: string;
  /** Il pilastro di arrivo del set: dove porta chi guarda (può partire da un altro). */
  pilastro?: Pilastro;
  storie: Storia[];
  dopo: RigaDopo[];
}

/**
 * La strategia della settimana (29/11/2026, Wesley: «non voglio un template, deve pensare davvero»):
 * Aura la decide PRIMA di scrivere le storie e il cliente la legge nell'«Angolo della settimana».
 */
export interface StrategiaSettimana {
  /** A che punto è il cliente: cosa funziona, cosa manca, quale anello è rotto (2-3 righe). */
  diagnosi: string[];
  /** L'obiettivo concreto della settimana. */
  obiettivo: string;
  /** L'arco scelto e perché, in una frase. */
  arco: string;
}

export interface Regalo {
  parola: string;
  cosa: string;
}

export interface PianoStories {
  /** La promessa della settimana, una frase dal tu. */
  promessa?: string;
  /** A chi parla la settimana e in che proporzione. */
  per_chi?: string;
  /** Il segnale su cui spinge la settimana e perché. */
  segnale?: string;
  regalo?: Regalo;
  strategia?: StrategiaSettimana;
  /** Il mix scelto dal cliente quando ha chiesto il piano. */
  mix?: MixPilastri;
  giorni?: GiornoPiano[];
  /** Cosa serve prima di partire (permessi, materiali, numeri veri). */
  da_preparare?: string[];
}

export const LIMITI_STORIES = { giorni: 7, storie: 8, righeTesto: 4, dopo: 8, daPreparare: 10 } as const;

const testo = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return t ? t.slice(0, max) : null;
};
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj).filter((x): x is Record<string, unknown> => !!x) : []);

function pulisciStoria(o: Record<string, unknown>): Storia | null {
  const ripresa = testo(o.ripresa, 260);
  const righe = (Array.isArray(o.testo) ? o.testo : typeof o.testo === "string" ? [o.testo] : [])
    .map((x) => testo(x, 140))
    .filter((x): x is string => !!x)
    .slice(0, LIMITI_STORIES.righeTesto);
  const s = obj(o.sondaggio);
  const sondaggio = s && testo(s.domanda, 90) && testo(s.a, 60) && testo(s.b, 60) ? { domanda: testo(s.domanda, 90) as string, a: testo(s.a, 60) as string, b: testo(s.b, 60) as string } : undefined;
  if (!ripresa || (!righe.length && !sondaggio && !testo(o.sottotitolo, 140))) return null;
  const tipo = (TIPI_STORIA as readonly string[]).includes(o.tipo as string) ? (o.tipo as TipoStoria) : "foto";
  const parola = (testo(o.parola, 24) ?? "").replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();
  return {
    tipo,
    ripresa,
    testo: righe,
    voce: testo(o.voce, 700) ?? undefined,
    sottotitolo: testo(o.sottotitolo, 140) ?? undefined,
    sondaggio,
    parola: parola || undefined,
    segnale: testo(o.segnale, 40) ?? "",
    formato: testo(o.formato, 80) ?? "",
    alternativa: testo(o.alternativa, 300) ?? undefined,
    quando: testo(o.quando, 40) ?? undefined,
    fonte: testo(o.fonte, 120) ?? undefined,
    pilastro: comePilastro(o.pilastro),
  };
}

/** Pulisce un giorno (una sequenza): lo usa anche «Storie per oggi», che riceve un giorno solo. */
export function pulisciGiorno(o: Record<string, unknown>): GiornoPiano | null {
  if (!(GIORNI as readonly string[]).includes(o.giorno as string)) return null;
  const storie = lista(o.storie)
    .map(pulisciStoria)
    .filter((x): x is Storia => !!x)
    .slice(0, LIMITI_STORIES.storie);
  const dopo = lista(o.dopo)
    .map((r): RigaDopo | null => {
      const t = testo(r.testo, 400);
      const chi = r.chi === "tu" || r.chi === "lui" ? r.chi : "nota";
      return t ? { chi, testo: t } : null;
    })
    .filter((x): x is RigaDopo => !!x)
    .slice(0, LIMITI_STORIES.dopo);
  return {
    giorno: o.giorno as Giorno,
    titolo: testo(o.titolo, 80) ?? "",
    per: testo(o.per, 40) ?? "",
    // Anche «Alla fine la persona…»: la pagina lo scrive già davanti.
    fine: testo(typeof o.fine === "string" ? o.fine.replace(/^\s*alla fine,?\s*(la persona\s*)?/i, "") : o.fine, 200) ?? "",
    // Aura a volte comincia con «Reel:»: l'etichetta la mette già la pagina.
    reel: testo(typeof o.reel === "string" ? o.reel.replace(/^\s*reel\s*(del giorno)?\s*:\s*/i, "") : o.reel, 160) ?? undefined,
    perche: testo(o.perche, 240) ?? undefined,
    pilastro: comePilastro(o.pilastro),
    storie,
    dopo,
  };
}

function pulisciStrategia(v: unknown): StrategiaSettimana | undefined {
  const o = obj(v);
  if (!o) return undefined;
  const diagnosi = (Array.isArray(o.diagnosi) ? o.diagnosi : typeof o.diagnosi === "string" ? [o.diagnosi] : [])
    .map((x) => testo(x, 400))
    .filter((x): x is string => !!x)
    .slice(0, 4);
  const obiettivo = testo(o.obiettivo, 200) ?? "";
  const arco = testo(o.arco, 400) ?? "";
  return diagnosi.length || obiettivo || arco ? { diagnosi, obiettivo, arco } : undefined;
}

/** Pulisce quello che arriva da Aura: tiene solo i campi noti, taglia le lunghezze, ordina i giorni. */
export function pulisciPiano(v: unknown): PianoStories {
  const o = obj(v);
  const p: PianoStories = {};
  if (!o) return p;
  p.promessa = testo(o.promessa, 240) ?? undefined;
  p.per_chi = testo(o.per_chi, 300) ?? undefined;
  p.segnale = testo(o.segnale, 400) ?? undefined;
  const r = obj(o.regalo);
  const parola = (testo(r?.parola, 24) ?? "").replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();
  const cosa = testo(r?.cosa, 300);
  if (parola && cosa) p.regalo = { parola, cosa };
  p.strategia = pulisciStrategia(o.strategia);
  p.mix = pulisciMix(o.mix) ?? undefined;
  const visti = new Set<string>();
  const giorni = lista(o.giorni)
    .map(pulisciGiorno)
    .filter((g): g is GiornoPiano => !!g && !visti.has(g.giorno) && !!visti.add(g.giorno))
    .sort((a, b) => GIORNI.indexOf(a.giorno) - GIORNI.indexOf(b.giorno))
    .slice(0, LIMITI_STORIES.giorni);
  if (giorni.length) p.giorni = giorni;
  const prep = (Array.isArray(o.da_preparare) ? o.da_preparare : [])
    .map((x) => testo(x, 300))
    .filter((x): x is string => !!x)
    .slice(0, LIMITI_STORIES.daPreparare);
  if (prep.length) p.da_preparare = prep;
  return p;
}

/** Quante storie ha il piano in tutto. */
export const contaStorie = (p: PianoStories): number => (p.giorni ?? []).reduce((n, g) => n + g.storie.length, 0);

/** Le parti da completare di un giorno: i segnaposto tra parentesi quadre ([risultato vero], [nome del cliente]). */
export function contaSegnaposto(g: GiornoPiano): number {
  const testi = g.storie.flatMap((s) => [s.ripresa, ...s.testo, s.voce, s.sottotitolo, s.sondaggio?.domanda, s.sondaggio?.a, s.sondaggio?.b, s.alternativa]);
  return [...testi, ...g.dopo.map((r) => r.testo)].reduce((n, t) => n + (t?.match(/\[[^\]\n]{2,80}\]/g)?.length ?? 0), 0);
}
