/**
 * Lavorare sul copy insieme ad Aura (05/12/2026, Wesley: «che una volta date le idee l'utente possa ragionare
 * insieme per cambiare parti del copy a seconda delle richieste, come faccio qui con te»).
 *
 * - Le idee della conversazione entrano nel prompt intere e numerate (prima Aura vedeva solo le sue frasi di
 *   presentazione, non gli script): «nella seconda cambia il gancio» si capisce anche senza matita.
 * - Un modello piccolo legge il messaggio e dice che lavoro è (`smista`): parlare, un pezzo, il tono, alternative
 *   o idee nuove. Da lì modello e ragionamento: Opus medio per pezzi e risposte, Opus alto per tono e alternative,
 *   il giro doppio (bozza + revisione) solo per le idee nuove.
 * - Una modifica arriva come blocco <modifica idea="N">: «questa frase diventa quest'altra» (<cambia>) oppure lo
 *   script intero (<script>) quando cambia il tono di tutto. Le sostituzioni le fa il codice (`applicaCambi`),
 *   così il resto dello script resta identico lettera per lettera.
 */
import { ANTHROPIC_MODEL, streamAnthropicText, type Effort } from "../_shared/anthropic.ts";

export const MODELLO_PICCOLO = "claude-haiku-5-5";

/** Un'idea della conversazione come la vede Aura. `numero` è lo stesso che il cliente vede sulla card. */
export interface IdeaSessione {
  id: string;
  numero: number;
  messaggio_id: string | null;
  titolo: string;
  hook: string | null;
  script: string | null;
  tipologia: string | null;
  stato: string;
  created_at: string;
  sessione_id: string | null;
}

/**
 * Le idee della sessione numerate come nella pagina: tutte le righe che non sono versioni precedenti, in ordine di
 * created_at, che una modifica non cambia: il numero resta lo stesso per tutta la conversazione (l'idea scende sotto
 * la risposta che l'ha cambiata perché cambia `messaggio_id`).
 */
export function numera<T extends { created_at: string }>(righe: T[]): Array<T & { numero: number }> {
  return [...righe].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r, i) => ({ ...r, numero: i + 1 }));
}

const STATO_LEGGIBILE: Record<string, string> = {
  proposta: "proposta",
  salvata: "salvata dal cliente",
  usata: "già nel Workflow: non si modifica qui",
  scartata: "scartata dal cliente",
};

const MAX_IDEE_INTERE = 10;
const MAX_SCRIPT = 3500;

/** Il blocco con le idee della conversazione: testo intero per le ultime, solo il titolo per le scartate. */
export function bloccoIdeeSessione(idee: IdeaSessione[], focus: IdeaSessione | null): string | null {
  if (idee.length === 0) return null;
  // L'ultimo gruppo di proposte (la risposta più recente con idee): «la seconda» di solito vuol dire la seconda di quelle.
  const ultimoGruppo = [...idee].reverse().find((i) => i.stato !== "scartata")?.messaggio_id ?? null;
  const delGruppo = idee.filter((i) => i.messaggio_id === ultimoGruppo);
  const intere = new Set(idee.filter((i) => i.stato !== "scartata").slice(-MAX_IDEE_INTERE).map((i) => i.id));
  const righe = idee.map((i) => {
    const pos = i.messaggio_id === ultimoGruppo && delGruppo.length > 1 ? ` · nell'ultima risposta con idee, la ${delGruppo.indexOf(i) + 1}ª di ${delGruppo.length}` : "";
    const testa = `[Idea ${i.numero}] «${i.titolo}» · ${i.tipologia ?? "nessuna tipologia"} · ${STATO_LEGGIBILE[i.stato] ?? i.stato}${pos}`;
    if (!intere.has(i.id)) return testa;
    const script = i.script ? (i.script.length > MAX_SCRIPT ? `${i.script.slice(0, MAX_SCRIPT)}…` : i.script) : "(senza script)";
    return `${testa}\nHook: ${i.hook ?? "(nessuno)"}\nScript:\n${script}`;
  });
  const testa = `=== LE IDEE DI QUESTA CONVERSAZIONE (il cliente le vede come card con il numero «Idea N») ===`;
  const nota = focus
    ? `\nIl cliente ha la MATITA accesa su [Idea ${focus.numero}] «${focus.titolo}»: se il messaggio non nomina un'altra idea, parla di questa.`
    : "";
  return `${testa}${nota}\n\n${righe.join("\n\n")}`;
}

// ---------------------------------------------------------------------------
// Lo smistamento: che lavoro chiede il messaggio.

export type Lavoro = "parla" | "pezzo" | "tono" | "alternative" | "nuove";
export const LAVORI: readonly Lavoro[] = ["parla", "pezzo", "tono", "alternative", "nuove"];

export interface Smistamento {
  lavoro: Lavoro;
  /** Il messaggio dice qualcosa di duraturo su come parla o come la pensa il cliente: vale la pena impararlo. */
  impara: boolean;
}

/** Modello, ragionamento e spazio per ogni lavoro (il giro doppio delle idee nuove resta in index.ts). */
export const GIRO: Record<Exclude<Lavoro, "nuove">, { effort: Effort; maxTokens: number; tag: string }> = {
  parla: { effort: "medium", maxTokens: 5000, tag: "aura-idee-parla" },
  pezzo: { effort: "medium", maxTokens: 6000, tag: "aura-idee-pezzo" },
  tono: { effort: "high", maxTokens: 9000, tag: "aura-idee-tono" },
  alternative: { effort: "high", maxTokens: 7000, tag: "aura-idee-alternative" },
};

const SYSTEM_SMISTA = `Leggi l'ultimo messaggio di un cliente che lavora con Aura sugli script dei suoi video brevi e dici che lavoro chiede. Rispondi SOLO con un JSON su una riga: {"lavoro":"…","impara":true|false}

lavoro:
- "parla": una domanda, un dubbio, un parere, «spiegami», «perché hai messo…», «cosa ne pensi», «non mi convince» detto senza dire cosa cambiare, oppure una risposta a una domanda di Aura che non chiede ancora di scrivere. Aura risponde a parole e non cambia niente.
- "pezzo": cambiare UNA parte precisa di uno o più script già scritti (il gancio, una frase, la chiusura, la CTA, un esempio, accorciare un pezzo, «usa la 2» dopo delle alternative, aggiungere un suo fatto in un punto).
- "tono": cambiare il tono o lo stile di TUTTO uno script già scritto («troppo da venditore», «più leggero», «più naturale», «più come parlo io», «più semplice», «accorcialo tutto», «rifallo per voce fuori campo»).
- "alternative": vuole opzioni da scegliere su una parte («dammi 3 ganci», «alternative della CTA», «altri titoli», «altri modi di chiudere»).
- "nuove": vuole idee o script NUOVI (altre idee, un altro argomento, «un'altra idea come la terza», sistemare un suo testo incollato nel messaggio), oppure è il primo messaggio della conversazione.

impara = true solo se il cliente dice qualcosa di DURATURO su come parla o come la pensa (es. «io non parlo così», «troppo da venditore», «non dico mai "garantito"», «per me la dieta non è sacrificio», «io do del lei ai pazienti»). Una richiesta che vale solo per questo script («accorcialo», «cambia il gancio») è false.`;

/** Il modello piccolo decide il lavoro. Se non risponde: con la matita o con idee in conversazione «pezzo», se no «nuove». */
export async function smista(opts: { messaggio: string; ultimaAura: string | null; idee: IdeaSessione[]; focus: IdeaSessione | null; utente: string }): Promise<Smistamento> {
  const riserva: Smistamento = { lavoro: opts.focus ? "pezzo" : "nuove", impara: false };
  if (opts.idee.length === 0 && !opts.focus) return { lavoro: "nuove", impara: false };
  const elenco = opts.idee.slice(-8).map((i) => `Idea ${i.numero}: «${i.titolo}»`).join("\n");
  const user = [
    `Idee già scritte nella conversazione:\n${elenco || "(nessuna)"}`,
    opts.focus ? `Il cliente ha la matita su: Idea ${opts.focus.numero}` : "",
    opts.ultimaAura ? `Ultima risposta di Aura (inizio): ${opts.ultimaAura.slice(0, 600)}` : "",
    `Messaggio del cliente:\n${opts.messaggio.slice(0, 2000)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  const testo = await streamAnthropicText({
    system: SYSTEM_SMISTA,
    user,
    maxTokens: 120,
    model: MODELLO_PICCOLO,
    effort: "low",
    riserva: { model: ANTHROPIC_MODEL, effort: "low" },
    tag: "aura-idee-smista",
    utente: opts.utente,
    timeoutMs: 20_000,
  });
  return leggiSmistamento(testo) ?? riserva;
}

export function leggiSmistamento(testo: string | null): Smistamento | null {
  if (!testo) return null;
  const m = testo.match(/\{[\s\S]*?\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]) as { lavoro?: unknown; impara?: unknown };
    const lavoro = typeof o.lavoro === "string" && (LAVORI as readonly string[]).includes(o.lavoro) ? (o.lavoro as Lavoro) : null;
    return lavoro ? { lavoro, impara: o.impara === true } : null;
  } catch {
    return null;
  }
}

/** Cosa ha capito lo smistamento, per Aura (in fondo al messaggio). È una lettura veloce: Aura può correggerla. */
export const INDICAZIONE_LAVORO: Record<Lavoro, string> = {
  parla: "Sembra una domanda o una discussione: rispondi a parole, spiega il perché, proponi se serve, e NON cambiare niente (niente <modifica> né <idee>), salvo che il cliente chieda chiaramente di cambiare.",
  pezzo: "Sembra una richiesta di cambiare un pezzo preciso di uno script già scritto: usa <modifica> con <cambia> solo su quel pezzo; il resto non si tocca.",
  tono: "Sembra una richiesta di cambiare il tono di tutto uno script: rileggilo tutto e cambia ogni frase dove il problema c'è, tenendo idea, fatti, ordine e le frasi che vanno già bene; usa <modifica> (con <cambia> se cambi meno di metà delle frasi, se no con <script>).",
  alternative: "Sembra una richiesta di alternative su una parte: proponile a parole, in un elenco numerato, la consigliata per prima con mezza riga sul perché; non cambiare lo script finché il cliente non sceglie.",
  nuove: "Sembra una richiesta di idee o script nuovi.",
};

// ---------------------------------------------------------------------------
// Le modifiche: blocco <modifica idea="N"> … </modifica>.

export interface Cambio {
  prima: string;
  dopo: string;
}

export interface ModificaRichiesta {
  numero: number;
  cambi: Cambio[];
  script: string | null;
  titolo: string | null;
  hook: string | null;
  tipologia: string | null;
}

function tag(testo: string, nome: string): string | null {
  const m = testo.match(new RegExp(`<${nome}>([\\s\\S]*?)</${nome}>`));
  return m ? m[1].replace(/^\n+|\n+$/g, "") : null;
}

/** Toglie dal testo i blocchi <modifica> e li restituisce letti. */
export function estraiModifiche(testo: string): { testo: string; modifiche: ModificaRichiesta[] } {
  const modifiche: ModificaRichiesta[] = [];
  const resto = testo.replace(/<modifica\s+idea="?(\d+)"?\s*>([\s\S]*?)(?:<\/modifica>|$)/g, (_t, n: string, corpo: string) => {
    const cambi: Cambio[] = [];
    for (const c of corpo.matchAll(/<cambia>([\s\S]*?)<\/cambia>/g)) {
      const prima = tag(c[1], "prima");
      const dopo = tag(c[1], "dopo");
      if (prima && prima.trim() && dopo !== null) cambi.push({ prima, dopo });
    }
    const senzaCambi = corpo.replace(/<cambia>[\s\S]*?<\/cambia>/g, "");
    modifiche.push({
      numero: Number(n),
      cambi,
      script: tag(senzaCambi, "script")?.trim() || null,
      titolo: tag(senzaCambi, "titolo")?.trim() || null,
      hook: tag(senzaCambi, "hook")?.trim() || null,
      tipologia: tag(senzaCambi, "tipologia")?.trim().toLowerCase().replace(/\s+/g, "_") || null,
    });
    return "";
  });
  return { testo: resto.trim(), modifiche };
}

/** Caratteri equivalenti per cercare il pezzo da cambiare: virgolette e apostrofi diversi, spazi e a capo. */
function normaChar(c: string): string {
  if (/[“”"«»„]/.test(c)) return '"';
  if (/[‘’'`]/.test(c)) return "'";
  if (/[–—]/.test(c)) return "-";
  if (c === "…") return "...";
  return c.toLowerCase();
}

/** Il testo normalizzato con, per ogni carattere, la posizione nell'originale. */
function normalizzaConMappa(t: string): { n: string; pos: number[] } {
  let n = "";
  const pos: number[] = [];
  let spazio = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (/\s/.test(c)) {
      if (!spazio && n.length > 0) {
        n += " ";
        pos.push(i);
      }
      spazio = true;
      continue;
    }
    spazio = false;
    for (const x of normaChar(c)) {
      n += x;
      pos.push(i);
    }
  }
  return { n: n.trimEnd(), pos };
}

/** Dove sta `pezzo` in `testo` (anche con virgolette o spazi diversi): [inizio, fine) nell'originale, o null. */
export function trova(testo: string, pezzo: string): [number, number] | null {
  const esatto = testo.indexOf(pezzo);
  if (esatto !== -1) return [esatto, esatto + pezzo.length];
  const t = normalizzaConMappa(testo);
  const p = normalizzaConMappa(pezzo).n.trim();
  if (!p) return null;
  const i = t.n.indexOf(p);
  if (i === -1) return null;
  return [t.pos[i], t.pos[i + p.length - 1] + 1];
}

/** Applica le sostituzioni una dopo l'altra. Quelle che non trova le restituisce. */
export function applicaCambi(testo: string, cambi: Cambio[]): { testo: string; mancati: Cambio[] } {
  let t = testo;
  const mancati: Cambio[] = [];
  for (const c of cambi) {
    const dove = trova(t, c.prima);
    if (!dove) {
      mancati.push(c);
      continue;
    }
    t = t.slice(0, dove[0]) + c.dopo + t.slice(dove[1]);
  }
  return { testo: t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), mancati };
}

/** La prima frase di uno script (per l'hook quando lo script cambia tutto). */
export function primaFrase(script: string): string {
  const riga = script.trim().split(/\n/)[0] ?? "";
  const m = riga.match(/^.+?[.?!…](?=\s|$)/);
  return (m ? m[0] : riga).slice(0, 500).trim();
}

const confronto = (t: string) => normalizzaConMappa(t).n.replace(/[^a-zà-ú0-9 ]/g, "").trim();

export interface IdeaNuova {
  titolo: string;
  hook: string | null;
  script: string | null;
  tipologia: string | null;
}

/**
 * La versione nuova di un'idea. Le sostituzioni valgono per lo script e, uguali, per l'hook (che di solito è
 * l'inizio dello script). Con lo script intero: l'hook nuovo è quello scritto da Aura, o la prima frase se l'hook
 * vecchio era l'inizio dello script vecchio. `cambiata` false se alla fine è tutto uguale.
 */
export function versioneNuova(idea: IdeaNuova, m: ModificaRichiesta, tipologieValide: readonly string[]): { nuova: IdeaNuova; mancati: Cambio[]; cambiata: boolean } {
  let script = idea.script ?? "";
  let hook = idea.hook;
  let mancati: Cambio[] = [];
  if (m.script) {
    const hookEraInizio = !!hook && confronto(script).startsWith(confronto(hook));
    script = m.script;
    hook = m.hook ?? (hookEraInizio || !hook ? primaFrase(script) : hook);
  } else if (m.cambi.length > 0) {
    const r = applicaCambi(script, m.cambi);
    script = r.testo;
    mancati = r.mancati;
    if (hook) {
      // L'hook cambia con le stesse sostituzioni (quelle che ci trova).
      hook = applicaCambi(hook, m.cambi.filter((c) => trova(hook ?? "", c.prima))).testo;
    }
    if (m.hook) hook = m.hook;
  } else if (m.hook) {
    hook = m.hook;
  }
  const tipologia = m.tipologia && tipologieValide.includes(m.tipologia) ? m.tipologia : idea.tipologia;
  const nuova: IdeaNuova = { titolo: (m.titolo ?? idea.titolo).slice(0, 200), hook: hook ? hook.slice(0, 500) : null, script: script ? script.slice(0, 20000) : null, tipologia };
  const uguale = nuova.titolo === idea.titolo && nuova.hook === idea.hook && nuova.script === idea.script && nuova.tipologia === idea.tipologia;
  return { nuova, mancati, cambiata: !uguale };
}
