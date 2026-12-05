/**
 * «Cosa Aura ha imparato di te» (05/12/2026, Wesley: «tutto questo può servire ad Aura per iniziare a imparare
 * stile di parlato e visione del cliente?»). Note brevi in `voce_cliente`: VOCE (come parla, cosa non dice mai,
 * come apre e chiude) e VISIONE (come la pensa sul suo lavoro). Nascono dalle correzioni del cliente in Idea
 * Script: un modello piccolo le scrive in parallelo alla risposta di Aura, e quando sono tante le unisce.
 * Sono note e non un sistema vettoriale: poche, valgono sempre (non «quando è simile»), il cliente le legge e le
 * corregge, entrano intere nel prompt (tratto del cliente, in cache).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { streamAnthropicText } from "../anthropic.ts";
import { logError } from "../log.ts";

const MODELLO_VOCE = "claude-haiku-5-5";
/** Oltre questo numero di note (scritte da Aura) si prova a unire i doppioni. */
const SOGLIA_UNIONE = 30;
const MAX_NOTE = 80;

export interface NotaVoce {
  id: string;
  tipo: "voce" | "visione";
  testo: string;
  conferme: number;
  origine: string;
}

export async function leggiVoce(admin: SupabaseClient, clienteId: string): Promise<NotaVoce[]> {
  const { data } = await admin.from("voce_cliente").select("id, tipo, testo, conferme, origine").eq("cliente_id", clienteId).order("created_at").limit(MAX_NOTE);
  return ((data ?? []) as NotaVoce[]).filter((n) => n.tipo === "voce" || n.tipo === "visione");
}

/** Il blocco per i prompt (null se non c'è ancora niente). */
export function bloccoVoce(note: NotaVoce[]): string | null {
  if (note.length === 0) return null;
  const riga = (n: NotaVoce) => `- ${n.testo}${n.origine === "cliente" ? " (scritta da lui)" : n.conferme > 1 ? ` (confermata ${n.conferme} volte)` : ""}`;
  const voce = note.filter((n) => n.tipo === "voce");
  const visione = note.filter((n) => n.tipo === "visione");
  return [
    "=== LA VOCE E LA VISIONE DEL CLIENTE (imparate dalle sue correzioni: valgono in OGNI script, prima delle abitudini generali) ===",
    voce.length > 0 ? `Come parla:\n${voce.map(riga).join("\n")}` : "",
    visione.length > 0 ? `Come la pensa:\n${visione.map(riga).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const SYSTEM_IMPARA = `Tieni il quaderno di Aura su UN cliente: come parla nei suoi video (VOCE) e come la pensa sul suo lavoro (VISIONE). Leggi il suo ultimo messaggio (una correzione o un commento a uno script scritto da Aura) e decidi se insegna qualcosa di DURATURO.

Scrivi una nota solo se vale anche per i prossimi script:
- voce: parole che usa o che evita, tono (es. «Niente toni da venditore: niente promesse gonfiate né inviti insistenti»), come apre o chiude, del tu o del lei, frasi corte o lunghe, ironia sì/no, dialetto o inglesismi.
- visione: cosa crede del suo lavoro e del suo cliente, cosa non direbbe mai, le sue posizioni (es. «Per lui la dieta non è sacrificio: non parla mai di rinunce»).
NON scrivere note su richieste che valgono solo per quello script («accorcialo», «cambia il gancio», «usa la 2»), né cose dedotte da Aura: solo quello che il cliente ha detto o mostrato con la sua correzione. Una nota è una frase chiara in terza persona che descrive LUI (come parla, cosa pensa), completa da sola, senza parlare di «script» o di «Aura», max 200 caratteri. Massimo 2 note nuove.
Se una nota del quaderno dice già la stessa cosa, NON riscriverla: confermala.

Rispondi SOLO così (anche vuoto, se non c'è niente da imparare):
<note>
<nota tipo="voce">…</nota>
<conferma id="n3"/>
</note>`;

/**
 * Impara dal messaggio del cliente: note nuove (legate alla risposta di Aura `auraId`) o conferme di quelle che
 * ci sono. Non lancia mai. Torna quante note nuove ha scritto.
 */
export async function imparaVoce(admin: SupabaseClient, opts: { clienteId: string; auraId: string; messaggio: string; conversazione: string; script: string | null }): Promise<number> {
  try {
    const note = await leggiVoce(admin, opts.clienteId);
    const quaderno = note.length > 0 ? note.map((n, i) => `[n${i + 1}] (${n.tipo}) ${n.testo}`).join("\n") : "(vuoto)";
    const user = [
      `Quaderno attuale:\n${quaderno}`,
      opts.conversazione ? `Ultimi messaggi:\n${opts.conversazione}` : "",
      opts.script ? `Lo script di cui parla:\n${opts.script.slice(0, 3000)}` : "",
      `Ultimo messaggio del cliente:\n${opts.messaggio.slice(0, 3000)}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const testo = await streamAnthropicText({ system: SYSTEM_IMPARA, user, maxTokens: 500, model: MODELLO_VOCE, effort: "low", tag: "aura-idee-voce", utente: opts.clienteId, timeoutMs: 30_000 });
    if (!testo) return 0;
    const conferme = [...testo.matchAll(/<conferma\s+id="n(\d+)"\s*\/?>/g)].map((m) => note[Number(m[1]) - 1]).filter((n): n is NotaVoce => !!n);
    for (const n of new Set(conferme)) {
      await admin.from("voce_cliente").update({ conferme: Math.min(n.conferme + 1, 1000) }).eq("id", n.id);
    }
    const visti = new Set(note.map((n) => n.testo.toLowerCase()));
    const nuove = [...testo.matchAll(/<nota\s+tipo="(voce|visione)"\s*>([\s\S]*?)<\/nota>/g)]
      .map((m) => ({ tipo: m[1], testo: m[2].replace(/\s+/g, " ").trim().slice(0, 400) }))
      .filter((n) => n.testo.length >= 3 && !visti.has(n.testo.toLowerCase()))
      .slice(0, 2)
      .slice(0, Math.max(0, MAX_NOTE - note.length));
    if (nuove.length > 0) {
      const { error } = await admin
        .from("voce_cliente")
        .insert(nuove.map((n, i) => ({ cliente_id: opts.clienteId, tipo: n.tipo, testo: n.testo, origine: "idee", messaggio_id: opts.auraId, created_at: new Date(Date.now() + i).toISOString() })));
      if (error) throw error;
    }
    if (note.filter((n) => n.origine === "idee").length + nuove.length >= SOGLIA_UNIONE) await uniscinote(admin, opts.clienteId);
    return nuove.length;
  } catch (e) {
    await logError("aura-idee:voce", e, { user: opts.clienteId }, { silent: true });
    return 0;
  }
}

const SYSTEM_UNISCI = `Nel quaderno di un cliente (note su come parla e come la pensa) ci sono note che dicono la stessa cosa o quasi. Trova i gruppi da unire e scrivi per ognuno UNA nota che dice tutto, chiara, max 200 caratteri, in terza persona. Non unire note che dicono cose diverse. Non toccare le note che restano da sole.
Rispondi SOLO così (anche vuoto):
<unisci ids="n2,n7">testo unito</unisci>`;

/** Unisce le note doppie scritte da Aura (quelle scritte dal cliente non si toccano). */
async function uniscinote(admin: SupabaseClient, clienteId: string): Promise<void> {
  const note = (await leggiVoce(admin, clienteId)).filter((n) => n.origine === "idee");
  if (note.length < SOGLIA_UNIONE) return;
  const quaderno = note.map((n, i) => `[n${i + 1}] (${n.tipo}) ${n.testo}`).join("\n");
  const testo = await streamAnthropicText({ system: SYSTEM_UNISCI, user: quaderno, maxTokens: 1500, model: MODELLO_VOCE, effort: "low", tag: "aura-idee-voce-unisci", utente: clienteId, timeoutMs: 40_000 });
  if (!testo) return;
  for (const m of testo.matchAll(/<unisci\s+ids="([^"]+)"\s*>([\s\S]*?)<\/unisci>/g)) {
    const gruppo = m[1]
      .split(",")
      .map((s) => note[Number(s.trim().replace(/^n/, "")) - 1])
      .filter((n): n is NotaVoce => !!n);
    const unita = m[2].replace(/\s+/g, " ").trim().slice(0, 400);
    if (gruppo.length < 2 || unita.length < 3 || new Set(gruppo.map((n) => n.tipo)).size > 1) continue;
    const [prima, ...altre] = gruppo;
    const conferme = Math.min(gruppo.reduce((s, n) => s + n.conferme, 0), 1000);
    await admin.from("voce_cliente").update({ testo: unita, conferme }).eq("id", prima.id);
    await admin.from("voce_cliente").delete().in("id", altre.map((n) => n.id));
  }
}
