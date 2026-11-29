/**
 * «Storie per oggi» (29/11/2026): la chat in cui il cliente chiede ad Aura il set di storie del giorno.
 * Una riga di `storie_oggi` per messaggio: prima quella del cliente, poi quella di Aura (`in_corso`
 * mentre scrive, poi `completato` con il messaggio e il set, o `errore`). Il set ha la forma di un
 * giorno del piano (GiornoPiano), così la pagina lo disegna con gli stessi telefoni e il calendario lo
 * riceve uguale.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";
import { ANTHROPIC_MODEL, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { comePilastro, GIORNI, mixDelleStorie, pulisciGiorno, type Giorno, type GiornoPiano, type MixPilastri, type Pilastro } from "../_shared/stories/forma.ts";
import { datiCliente, fattiVeri, riga } from "./dati.ts";
import { costruisciPromptOggi, SYSTEM_OGGI } from "./prompt-oggi.ts";

const MODELLO_OGGI = "claude-opus-5-5";
/** Quanti messaggi si tengono per cliente: i più vecchi escono quando ne arrivano di nuovi. */
const MAX_MESSAGGI = 80;
/** Quanti messaggi di prima legge Aura (l'ultimo set entra intero, gli altri solo col titolo). */
const MESSAGGI_STORIA = 8;

const FUSO = "Europe/Rome";
const CHIAVE_GIORNO: Record<string, Giorno> = { Mon: "lun", Tue: "mar", Wed: "mer", Thu: "gio", Fri: "ven", Sat: "sab", Sun: "dom" };

/** Oggi a Roma: la chiave del giorno (lun…dom) e la data per esteso («lunedì 30 novembre 2026»). */
export function oggiARoma(adesso = new Date()): { chiave: Giorno; testo: string } {
  const breve = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: FUSO }).format(adesso);
  const testo = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: FUSO }).format(adesso);
  return { chiave: CHIAVE_GIORNO[breve] ?? GIORNI[0], testo };
}

/** «2026-11-30» a Roma, spostato di `giorni`. */
function dataRoma(giorni: number, adesso = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(adesso.getTime() + giorni * 86_400_000));
}

/**
 * Il calendario delle stories attorno a oggi (3 giorni prima, 4 dopo). Serve SOLO quando il cliente non
 * ha idee: Aura propone tre varianti su quello che c'è in calendario (regola di Wesley, 29/11/2026).
 */
async function calendarioVicino(admin: SupabaseClient, clienteId: string): Promise<string> {
  const { data } = await admin
    .from("storie_calendario")
    .select("data, titolo, per, stato, storie")
    .eq("cliente_id", clienteId)
    .gte("data", dataRoma(-3))
    .lte("data", dataRoma(4))
    .order("data");
  const righe = ((data ?? []) as { data: string; titolo: string; per: string | null; stato: string; storie: { parola?: string; sondaggio?: unknown }[] }[]).map((r) => {
    const richiesta = (r.storie ?? []).map((x) => (x.parola ? `parola ${x.parola}` : x.sondaggio ? "sondaggio" : "")).find(Boolean);
    const quando = r.data === dataRoma(0) ? " (OGGI)" : r.data < dataRoma(0) ? " (passato)" : "";
    return `- ${r.data}${quando}: «${r.titolo}»${r.per ? ` per ${r.per}` : ""} · ${richiesta ?? "nessuna richiesta"} · stato ${r.stato}`;
  });
  return righe.length ? righe.join("\n") : "(niente nel calendario in questi giorni)";
}

/** Un'idea proposta quando il cliente non sa cosa pubblicare (29/11/2026): lui sceglie, Aura scrive il set. */
export interface IdeaOggi {
  titolo: string;
  perche: string;
  scena: string;
  pilastro?: Pilastro;
}

/**
 * Quante storie per pilastro negli ultimi 7 giorni (calendario + set della chat non portati nel
 * calendario): Aura pende verso il pilastro che manca rispetto al mix del cliente.
 */
async function bilancioPilastri(admin: SupabaseClient, clienteId: string): Promise<string> {
  const [{ data: cal }, { data: chat }] = await Promise.all([
    admin.from("storie_calendario").select("storie").eq("cliente_id", clienteId).gte("data", dataRoma(-7)).lte("data", dataRoma(0)),
    admin.from("storie_oggi").select("giorno").eq("cliente_id", clienteId).eq("ruolo", "aura").is("calendario_id", null).not("giorno", "is", null).gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString()),
  ]);
  const storie = [
    ...((cal ?? []) as { storie: { pilastro?: unknown }[] }[]).flatMap((r) => r.storie ?? []),
    ...((chat ?? []) as { giorno: { storie?: { pilastro?: unknown }[] } }[]).flatMap((r) => r.giorno?.storie ?? []),
  ].map((x) => ({ pilastro: comePilastro(x?.pilastro) }));
  const { mix, contate } = mixDelleStorie(storie);
  return contate ? `${contate} storie con pilastro: valore ${mix.valore}%, connessione ${mix.connessione}%, vendita ${mix.vendita}%` : "(nessuna storia con pilastro negli ultimi 7 giorni)";
}

interface RigaChat {
  ruolo: "cliente" | "aura";
  testo: string;
  giorno: GiornoPiano | null;
  idee?: IdeaOggi[] | null;
}

/** La chat di prima in testo: l'ultimo set di Aura intero (per «cambia la terza»), gli altri in breve. */
export function testoStoria(righe: RigaChat[]): string {
  const ultimoSet = righe.map((r) => !!r.giorno).lastIndexOf(true);
  return righe
    .map((r, i) => {
      if (r.ruolo === "cliente") return `CLIENTE: ${r.testo}`;
      const set = r.giorno ? (i === ultimoSet ? `\nSET (intero): ${JSON.stringify(r.giorno)}` : `\nSET: «${r.giorno.titolo}», ${r.giorno.storie.length} storie`) : "";
      const idee = r.idee?.length ? `\nIDEE PROPOSTE:\n${r.idee.map((x, k) => `${k + 1}. «${x.titolo}»${x.pilastro ? ` (${x.pilastro})` : ""}: ${x.perche} Scena: ${x.scena}`).join("\n")}` : "";
      return `AURA: ${r.testo}${set}${idee}`;
    })
    .join("\n\n");
}

/** Legge il blocco <dati>: il messaggio e il set (se c'è e ha storie). null se non si legge niente. */
const pezzo = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Le idee lette dalla risposta: titolo e scena obbligatori, al massimo 3. */
export function pulisciIdee(v: unknown): IdeaOggi[] {
  return (Array.isArray(v) ? v : [])
    .map((x) => {
      const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return { titolo: pezzo(o.titolo, 90), perche: pezzo(o.perche, 240), scena: pezzo(o.scena, 200), pilastro: comePilastro(o.pilastro) };
    })
    .filter((x) => x.titolo && x.scena)
    .slice(0, 3);
}

export function estraiOggi(testo: string, chiave: Giorno): { messaggio: string; giorno: GiornoPiano | null; idee: IdeaOggi[] } | null {
  const m = testo.match(/<dati>\s*([\s\S]*?)\s*<\/dati>/) ?? testo.match(/(\{[\s\S]*\})/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[1]) as { messaggio?: unknown; giorno?: unknown; idee?: unknown };
    const g = o.giorno && typeof o.giorno === "object" && !Array.isArray(o.giorno) ? pulisciGiorno({ ...(o.giorno as Record<string, unknown>), giorno: chiave }) : null;
    const giorno = g && g.storie.length > 0 ? g : null;
    const idee = giorno ? [] : pulisciIdee(o.idee);
    const messaggio = riga(o.messaggio, 600);
    if (!messaggio && !giorno && !idee.length) return null;
    return { messaggio: messaggio || (idee.length ? "Ecco tre strade per oggi: scegline una." : "Ecco le storie di oggi."), giorno, idee };
  } catch {
    return null;
  }
}

/** Il cliente chiede le storie di oggi: salva la domanda, fa scrivere Aura, salva la risposta. */
export async function storieOggi(admin: SupabaseClient, clienteId: string, richiesta: string, signal: AbortSignal, mix: MixPilastri | null = null): Promise<{ messaggio_id: string }> {
  const { data: prima } = await admin.from("storie_oggi").select("ruolo, testo, giorno, idee").eq("cliente_id", clienteId).eq("stato", "completato").order("created_at", { ascending: false }).limit(MESSAGGI_STORIA);
  const storia = testoStoria(((prima ?? []) as RigaChat[]).reverse());

  const { error: errCliente } = await admin.from("storie_oggi").insert({ cliente_id: clienteId, ruolo: "cliente", testo: richiesta });
  if (errCliente) throw errCliente;
  const { data: nuova, error } = await admin.from("storie_oggi").insert({ cliente_id: clienteId, ruolo: "aura", stato: "in_corso", modello: MODELLO_OGGI }).select("id").single();
  if (error || !nuova) throw error ?? new Error("messaggio non creato");
  const id = (nuova as { id: string }).id;

  const oggi = oggiARoma();
  let risposta: ReturnType<typeof estraiOggi> = null;
  let inizio: string | null = null;
  try {
    const [dati, fatti, calendario, bilancio] = await Promise.all([datiCliente(admin, clienteId), fattiVeri(admin, clienteId), calendarioVicino(admin, clienteId), bilancioPilastri(admin, clienteId)]);
    const testo = await streamAnthropicText({
      system: SYSTEM_OGGI,
      user: costruisciPromptOggi({ ...dati, fatti, calendario, bilancio, mix: mix ? `valore ${mix.valore}%, connessione ${mix.connessione}%, vendita ${mix.vendita}%` : undefined, oggi: oggi.testo, storia, richiesta }),
      // Un giorno solo (3-6 storie): ~1.500-2.500 token di uscita, 20-40 secondi con il ragionamento.
      maxTokens: 5000,
      model: MODELLO_OGGI,
      // medium: prima di scrivere ragiona su oggi, la settimana e i set di prima (29/11/2026).
      effort: "medium",
      riserva: { model: ANTHROPIC_MODEL, effort: "medium" },
      tag: "aura-stories-oggi",
      utente: clienteId,
      signal,
      timeoutMs: 110_000,
    });
    inizio = testo?.slice(0, 200) ?? null;
    risposta = testo ? estraiOggi(testo, oggi.chiave) : null;
  } catch (e) {
    await logError("aura-stories:oggi", e, { cliente: clienteId }, { silent: true });
  }

  if (!risposta) {
    await logError("aura-stories:oggi", new Error(inizio ? "risposta senza dati" : "nessuna risposta"), { cliente: clienteId, inizio }, { silent: true });
    await admin.from("storie_oggi").update({ stato: "errore", errore: "Aura non è riuscita a rispondere" }).eq("id", id);
    throw new HttpError(502, "Aura non è riuscita a scrivere le storie. Riprova tra poco.");
  }
  const { error: errSalva } = await admin.from("storie_oggi").update({ testo: risposta.messaggio, giorno: risposta.giorno, idee: risposta.idee.length ? risposta.idee : null, stato: "completato", errore: null }).eq("id", id);
  if (errSalva) throw errSalva;

  // Si tengono gli ultimi MAX_MESSAGGI: i più vecchi escono (i giorni già nel calendario restano lì).
  const { data: vecchi } = await admin.from("storie_oggi").select("id").eq("cliente_id", clienteId).order("created_at", { ascending: false }).range(MAX_MESSAGGI, MAX_MESSAGGI + 100);
  const ids = ((vecchi ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length) await admin.from("storie_oggi").delete().in("id", ids);
  return { messaggio_id: id };
}
