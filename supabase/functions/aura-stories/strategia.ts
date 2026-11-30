/**
 * La strategia del piano della settimana, prima che si scrivano le storie.
 * 29/11/2026 (Wesley: «non voglio che sia un template o generico, ma che pensi davvero logicamente come
 * fare»): tre piani di fila avevano lo stesso scheletro perché Aura scriveva tutto in un colpo riempiendo
 * l'ordine del metodo. Da allora prima DECIDE (diagnosi, obiettivo, arco, il perché di ogni giorno), poi
 * scrive le storie dentro questa strategia (index.ts, `scrivi`).
 * 30/11/2026 (Wesley: «sembra un template e non una logica… pensiero critico del modello, angoli migliori
 * partendo da delle basi, ma con logica»; poi «voglio che si usi Opus 5.5»): ogni giorno ha anche un
 * ANGOLO e un FILO (metodo.ts, L'ANGOLO), trovati mettendo a confronto almeno tre angoli. Fatto tutto in
 * una chiamata, Opus con ragionamento medio non finiva in 130 s (e con «high» anche Sonnet pensava per
 * 13.000 token senza rispondere). Per questo la strategia ha due pezzi, ognuno nella sua chiamata della
 * Edge Function (index.ts, `decidi` e `codaScrittura`):
 *   1. `decidiSettimana`: diagnosi, obiettivo, arco e il ruolo di ogni giorno (Opus 5.5, medium);
 *   2. `trovaAngoli`: l'angolo e il filo di ogni giorno, un giorno per chiamata (Opus 5.5, medium): il
 *      primo da solo (scrive la cache del materiale), gli altri in parallelo leggendola.
 */
import { blocchiPrompt, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { METODO_STORIES } from "./metodo.ts";
import type { DatiPrompt } from "./prompt.ts";
import { costruisciPrompt } from "./prompt.ts";

const MODELLO_STRATEGIA = "claude-opus-5-5";

export const SYSTEM_SETTIMANA = `Sei Aura, la stratega di Los Authority (il metodo di Wesley Caicedo). Il cliente è un professionista bravo nel suo lavoro, alle prime armi con i social. Prima che qualcuno scriva le sue storie della settimana, tu decidi la STRATEGIA DELLA SETTIMANA: come penserebbe una brava stratega che lo conosce, non uno schema da riempire. L'angolo preciso di ogni giorno lo cerca dopo un'altra stratega, partendo dalle tue decisioni: tu dai la direzione.

${METODO_STORIES}

COSA DECIDI (pensaci davvero, nel tuo ragionamento, prima di rispondere)
- Leggi tutto il materiale e le ultime settimane. Chiediti: a che punto è questa persona? Cosa ha già visto chi la segue? Cosa succede davvero questa settimana? Quale anello della catena è rotto adesso?
- Scegli UN obiettivo concreto per la settimana e l'arco che ci porta. Spiega l'arco in una frase, con il perché per questa persona.
- Confronta con le settimane prima: se il tuo piano avrebbe la stessa forma (l'invito lo stesso giorno, gli stessi argomenti negli stessi giorni, una promessa simile), cambialo. Una settimana uguale alla precedente stanca chi guarda.
- Il MIX DEL CLIENTE: quanti giorni e quante storie per valore, connessione e vendita. Un giorno può partire da un pilastro e arrivare a un altro (vedi I TRE PILASTRI): scegli il pilastro di arrivo e, se serve, da dove parte.
- Controlla i giorni che arrivano alla vendita: due di fila solo con una scadenza o un evento vero di questa settimana, e allora il secondo cambia angolo (vedi DUE GIORNI DI VENDITA DI FILA).
- Per ogni giorno con storie: cosa deve muovere (la "direzione": la tensione o l'incrocio del materiale da cui partire, in una frase), il perché di quel giorno, la credenza che sposta, il segnale, se c'è una richiesta, e la scena vera da cui partire (dai fatti del cliente; se non ci sono, «da completare»). Giorni diversi partono da tensioni diverse.
- Tutto dal materiale del cliente: frasi vere dell'avatar, pezzi veri dell'offerta, casi veri, i fatti di questa settimana. Niente che potrebbe valere per chiunque del suo settore.

COME RISPONDI
Solo il blocco <dati>, JSON valido, niente altro testo. Corto: è una decisione, non il piano scritto.
- "diagnosi": 2-3 frasi, dal tu, massimo 35 parole ciascuna, su a che punto è (cosa funziona, cosa manca, cosa è rotto).
- "obiettivo": una frase, concreta e misurabile.
- "arco": una frase, l'arco scelto e perché.
- "promessa", "per_chi", "segnale": come nel piano. "regalo": {"parola", "cosa"} solo se la strategia ha un invito con parola, altrimenti null.
- "giorni": da 3 a 5, in ordine. Ognuno: "giorno" (lun…dom), "direzione" (massimo 25 parole), "ruolo" (il mattone o la mossa, se ce n'è uno, in poche parole), "perche" (massimo 25 parole), "credenza", "segnale", "richiesta" («parola», «sondaggio» o «nessuna»), "per" (la partenza o «tutti»), "scena", "pilastro" (di arrivo: «valore», «connessione» o «vendita»), "parte_da" (il pilastro da cui parte, se è diverso).
<dati>
{"diagnosi": ["…"], "obiettivo": "…", "arco": "…", "promessa": "…", "per_chi": "…", "segnale": "…", "regalo": {"parola": "…", "cosa": "…"}, "giorni": [{"giorno": "mar", "direzione": "…", "ruolo": "…", "perche": "…", "credenza": "…", "segnale": "…", "richiesta": "nessuna", "per": "…", "scena": "…", "pilastro": "connessione", "parte_da": "valore"}]}
</dati>
Dentro le stringhe usa le virgolette « » e mai le virgolette doppie. Scrivi nella lingua dell'onboarding del cliente.`;

export const SYSTEM_ANGOLO = `Sei Aura, la stratega di Los Authority (il metodo di Wesley Caicedo). Il cliente è un professionista bravo nel suo lavoro, alle prime armi con i social. La strategia della sua settimana di storie è già decisa. Tu lavori su UN giorno solo: trovi l'ANGOLO e il FILO del set di quel giorno, come dice il metodo (L'ANGOLO e IL FILO DEL SET).

${METODO_STORIES}

COME LAVORI (tutto nel tuo ragionamento, nella risposta solo il risultato)
1. Rileggi il materiale, la strategia della settimana e il giorno che ti tocca: pilastro di arrivo, direzione, credenza, scena, richiesta.
2. Cerca almeno tre angoli diversi: il primo che ti viene, più almeno due che partono da un incrocio o da una tensione diversa del materiale (un fatto di questa settimana con una credenza dell'avatar, un numero con la promessa dell'offerta, quello che fa lui con quello che fanno tutti; il perché sotto la frase dell'avatar; il fatto della settimana letto come prova di qualcosa).
3. Mettili a confronto, il primo compreso. Vince quello vero (sta in piedi con i fatti del materiale), suo (un altro del suo settore non potrebbe dirlo uguale), che apre una domanda (chi vede la prima storia vuole vedere la seconda), che porta per logica al pilastro di arrivo, che l'avatar riconosce con le sue parole e che suona come lo direbbe lui a un amico (vedi LA VOCE; se ci sono i suoi script, come parla lì). Scarta gli slogan, gli aforismi e i paradossi a effetto anche se sono brillanti. Puoi unire pezzi di angoli diversi.
4. Il tuo angolo è diverso da quelli degli altri giorni (te li dico, se ci sono già) e resta dentro l'arco della settimana.
5. Poi il FILO: i passi del set (3-6), ognuno nato dal precedente, fino al pilastro di arrivo e alla richiesta del giorno, se c'è. Il filo racconta e mostra (cosa fa, cosa succede, cosa ne pensa): non è una lezione a slide e non finisce per forza con un compito per chi guarda.

COME RISPONDI
Solo il blocco <dati>, JSON valido, niente altro testo:
- "angolo": il pensiero del set, massimo 20 parole: una frase che lui direbbe a voce, con parole normali; non un tema, non uno slogan.
- "filo": i passi del ragionamento, massimo 40 parole, «parte da… → … → arriva a…».
- "scena": la scena vera da cui parte la prima storia, massimo 20 parole (dai fatti del cliente; se mancano, «da completare»).
<dati>
{"angolo": "…", "filo": "…", "scena": "…"}
</dati>
Dentro le stringhe usa le virgolette « » e mai le virgolette doppie. Scrivi nella lingua dell'onboarding del cliente.`;

/** Il materiale del cliente per la strategia: lo stesso del piano (costruisciPrompt) senza la riga finale. */
export const materialeStrategia = (d: DatiPrompt) => costruisciPrompt(d).replace(/\n\nScrivi ora il piano completo[\s\S]*$/, "");

function leggiDati(testo: string | null): Record<string, unknown> {
  const m = testo?.match(/<dati>\s*([\s\S]*?)\s*<\/dati>/) ?? testo?.match(/(\{[\s\S]*\})/);
  if (!m) throw new Error(testo ? "risposta senza dati" : "nessuna risposta");
  return JSON.parse(m[1]) as Record<string, unknown>;
}

/** Pezzo 1: la strategia della settimana (senza angoli), in oggetto. null se non arriva o non si legge. */
export async function decidiSettimana(clienteId: string, d: DatiPrompt, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const testo = await streamAnthropicText({
      system: SYSTEM_SETTIMANA,
      user: `${materialeStrategia(d)}\n\nDecidi ora la strategia della settimana. Rispondi solo con il blocco <dati>.`,
      maxTokens: 6000,
      model: MODELLO_STRATEGIA,
      effort: "medium",
      tag: "aura-stories-strategia",
      utente: clienteId,
      signal,
      timeoutMs: 125_000,
    });
    const o = leggiDati(testo);
    if (!Array.isArray(o.giorni) || o.giorni.length === 0) throw new Error("strategia senza giorni");
    return o;
  } catch (e) {
    // Senza strategia il piano si scrive lo stesso, in un tempo solo (strategia_decisa = {}).
    await logError("aura-stories:strategia", e, { cliente: clienteId }, { silent: true });
    return null;
  }
}

type GiornoStrategia = Record<string, unknown> & { giorno?: unknown; scena?: unknown };

/** L'angolo di un giorno. null se non arriva (quel giorno si scrive con la sola direzione). */
async function angoloDelGiorno(clienteId: string, materiale: string, settimana: Record<string, unknown>, g: GiornoStrategia, altri: string[], signal: AbortSignal, timeoutMs: number) {
  try {
    const testo = await streamAnthropicText({
      system: SYSTEM_ANGOLO,
      // Materiale e strategia in cache: uguali per tutti i giorni (il primo li scrive, gli altri li leggono).
      user: blocchiPrompt([], [materiale, `=== LA STRATEGIA DELLA SETTIMANA (già decisa) ===\n${JSON.stringify(settimana)}`], [
        `=== IL TUO GIORNO ===\n${JSON.stringify(g)}`,
        ...(altri.length ? [`=== GLI ANGOLI GIÀ SCELTI PER GLI ALTRI GIORNI (il tuo è diverso) ===\n${altri.join("\n")}`] : []),
        "Trova ora l'angolo e il filo di questo giorno. Rispondi solo con il blocco <dati>.",
      ]),
      maxTokens: 3000,
      model: MODELLO_STRATEGIA,
      effort: "medium",
      tag: "aura-stories-angolo",
      utente: clienteId,
      signal,
      timeoutMs,
    });
    const o = leggiDati(testo);
    const angolo = typeof o.angolo === "string" ? o.angolo.slice(0, 240) : "";
    if (!angolo) throw new Error("angolo vuoto");
    return { angolo, filo: typeof o.filo === "string" ? o.filo.slice(0, 400) : undefined, scena: typeof o.scena === "string" ? o.scena.slice(0, 240) : undefined };
  } catch (e) {
    await logError("aura-stories:angolo", e, { cliente: clienteId, giorno: g.giorno }, { silent: true });
    return null;
  }
}

/**
 * Pezzo 2: l'angolo e il filo di ogni giorno, attaccati ai giorni della strategia. Il primo giorno da solo
 * (scrive la cache del materiale), gli altri insieme. Un giorno senza angolo resta con la sua direzione.
 */
export async function trovaAngoli(clienteId: string, d: DatiPrompt, settimana: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown>> {
  const giorni = (Array.isArray(settimana.giorni) ? settimana.giorni : []) as GiornoStrategia[];
  if (!giorni.length) return settimana;
  const materiale = materialeStrategia(d);
  const attacca = (g: GiornoStrategia, a: Awaited<ReturnType<typeof angoloDelGiorno>>) => (a ? { ...g, angolo: a.angolo, filo: a.filo, scena: a.scena || g.scena } : g);
  const [primo, ...resto] = giorni;
  const a1 = await angoloDelGiorno(clienteId, materiale, settimana, primo, [], signal, 65_000);
  const fatti = a1 ? [`${String(primo.giorno)}: ${a1.angolo}`] : [];
  const altri = await Promise.all(resto.map((g) => angoloDelGiorno(clienteId, materiale, settimana, g, fatti, signal, 70_000)));
  return { ...settimana, giorni: [attacca(primo, a1), ...resto.map((g, i) => attacca(g, altri[i]))] };
}
