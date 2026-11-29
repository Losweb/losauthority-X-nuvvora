/**
 * Il primo tempo del piano della settimana (29/11/2026, Wesley: «non voglio che sia un template o
 * generico, ma che pensi davvero logicamente come fare»). Tre piani di fila avevano lo stesso
 * scheletro (lunedì invito, martedì prova, mercoledì «nel mio settore non funziona»…) perché Aura
 * scriveva tutto in un colpo riempiendo l'ordine del metodo. Adesso prima DECIDE: diagnosi, obiettivo,
 * arco della settimana e il perché di ogni giorno (modello forte, più ragionamento, risposta corta);
 * poi un secondo tempo scrive le storie dentro questa strategia (index.ts, `scrivi`).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { ANTHROPIC_MODEL, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { METODO_STORIES } from "./metodo.ts";
import type { DatiPrompt } from "./prompt.ts";
import { costruisciPrompt } from "./prompt.ts";

// Il modello normale con ragionamento medio: Opus con lo stesso ragionamento superava i 45 s
// (prova del 29/11/2026: niente in 45 s, poi Sonnet in 15 s con una strategia buona).
const MODELLO_STRATEGIA = ANTHROPIC_MODEL;

export const SYSTEM_STRATEGIA = `Sei Aura, la stratega di Los Authority (il metodo di Wesley Caicedo). Il cliente è un professionista bravo nel suo lavoro, alle prime armi con i social. Prima che qualcuno scriva le sue storie della settimana, tu decidi la STRATEGIA: come penserebbe una brava stratega che lo conosce, non uno schema da riempire.

${METODO_STORIES}

COSA DECIDI (pensaci davvero, nel tuo ragionamento, prima di rispondere)
- Leggi tutto il materiale e le ultime settimane. Chiediti: a che punto è questa persona? Cosa ha già visto chi la segue? Cosa succede davvero questa settimana? Quale anello della catena è rotto adesso?
- Scegli UN obiettivo concreto per la settimana e l'arco che ci porta. Spiega l'arco in una frase, con il perché per questa persona.
- Confronta con le settimane prima: se il tuo piano avrebbe la stessa forma (l'invito lo stesso giorno, gli stessi argomenti negli stessi giorni, una promessa simile), cambialo. Una settimana uguale alla precedente stanca chi guarda.
- Il MIX DEL CLIENTE: quanti giorni e quante storie per valore, connessione e vendita. Un giorno può partire da un pilastro e arrivare a un altro (vedi I TRE PILASTRI): scegli il pilastro di arrivo e, se serve, da dove parte.
- Controlla i giorni che arrivano alla vendita: due di fila solo con una scadenza o un evento vero di questa settimana, e allora il secondo cambia angolo (vedi DUE GIORNI DI VENDITA DI FILA).
- Per ogni giorno con storie: il perché di quel giorno (legato a cosa succede o a cosa deve muovere), la credenza che sposta, il segnale, se c'è una richiesta, e la scena vera da cui partire (dai fatti del cliente; se non ci sono, «da completare»).
- Tutto dal materiale del cliente: frasi vere dell'avatar, pezzi veri dell'offerta, casi veri, i fatti di questa settimana. Niente che potrebbe valere per chiunque del suo settore.

COME RISPONDI
Solo il blocco <dati>, JSON valido, niente altro testo. Corto: è una decisione, non il piano scritto.
- "diagnosi": 2-3 frasi, dal tu, massimo 35 parole ciascuna, su a che punto è (cosa funziona, cosa manca, cosa è rotto).
- "obiettivo": una frase, concreta e misurabile.
- "arco": una frase, l'arco scelto e perché.
- "promessa", "per_chi", "segnale": come nel piano. "regalo": {"parola", "cosa"} solo se la strategia ha un invito con parola, altrimenti null.
- "giorni": da 3 a 5, in ordine. Ognuno: "giorno" (lun…dom), "ruolo" (il mattone o la mossa, in poche parole), "perche" (massimo 25 parole), "credenza", "segnale", "richiesta" («parola», «sondaggio» o «nessuna»), "per" (la partenza o «tutti»), "scena", "pilastro" (di arrivo: «valore», «connessione» o «vendita»), "parte_da" (il pilastro da cui parte, se è diverso).
<dati>
{"diagnosi": ["…"], "obiettivo": "…", "arco": "…", "promessa": "…", "per_chi": "…", "segnale": "…", "regalo": {"parola": "…", "cosa": "…"}, "giorni": [{"giorno": "mar", "ruolo": "…", "perche": "…", "credenza": "…", "segnale": "…", "richiesta": "nessuna", "per": "…", "scena": "…", "pilastro": "connessione", "parte_da": "valore"}]}
</dati>
Dentro le stringhe usa le virgolette « » e mai le virgolette doppie. Scrivi nella lingua dell'onboarding del cliente.`;

/** La strategia della settimana in testo JSON, pronta per il secondo tempo. null se non arriva o non si legge. */
export async function decidiStrategia(admin: SupabaseClient, clienteId: string, d: DatiPrompt, signal: AbortSignal): Promise<string | null> {
  // Lo stesso materiale del piano (costruisciPrompt), senza la riga finale che chiede di scrivere.
  const materiale = costruisciPrompt(d).replace(/\n\nScrivi ora il piano completo[\s\S]*$/, "");
  try {
    const testo = await streamAnthropicText({
      system: SYSTEM_STRATEGIA,
      user: `${materiale}\n\nDecidi ora la strategia della settimana. Rispondi solo con il blocco <dati>.`,
      maxTokens: 2500,
      model: MODELLO_STRATEGIA,
      effort: "medium",
      tag: "aura-stories-strategia",
      utente: clienteId,
      signal,
      timeoutMs: 40_000,
    });
    const m = testo?.match(/<dati>\s*([\s\S]*?)\s*<\/dati>/) ?? testo?.match(/(\{[\s\S]*\})/);
    if (!m) throw new Error(testo ? "risposta senza dati" : "nessuna risposta");
    const o = JSON.parse(m[1]) as { giorni?: unknown };
    if (!Array.isArray(o.giorni) || o.giorni.length === 0) throw new Error("strategia senza giorni");
    return JSON.stringify(o);
  } catch (e) {
    // Senza strategia il piano si scrive lo stesso in un tempo solo (come prima).
    await logError("aura-stories:strategia", e, { cliente: clienteId }, { silent: true });
    return null;
  }
}
