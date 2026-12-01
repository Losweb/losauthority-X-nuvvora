/**
 * Aura nelle Tendenze: sceglie gli argomenti leva tra le notizie, sceglie i video della ricerca e
 * spiega ogni video (gancio, perché funziona, come rifarlo in un altro mestiere).
 * Aura NON vede i video: legge didascalia, numeri e autore. Il prompt glielo dice, così non
 * inventa cosa succede sullo schermo.
 */
import { streamAnthropicText } from "../_shared/anthropic.ts";
import { leggiJson, riparaJson } from "../_shared/json.ts";
import type { Notizia } from "./notizie.ts";
import type { VideoLetto } from "./apify.ts";

export const MODELLO = "claude-opus-5-5";
const RISERVA = { model: "claude-sonnet-5-5", effort: "medium" as const };

export const CATEGORIE = ["personaggi", "sport", "cinema_tv", "giochi", "musica", "moda", "tecnologia", "politica", "spettacolo", "evento", "economia", "costume", "cronaca", "altro"] as const;
export type Categoria = (typeof CATEGORIE)[number];

function estrai(testo: string | null): unknown {
  if (!testo) return null;
  const m = testo.match(/<dati>\s*([\s\S]*?)\s*(?:<\/dati>|$)/) ?? testo.match(/(\{[\s\S]*\})/);
  if (!m) return null;
  const grezzo = m[1].trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  // Virgole prima di } o ] (errore tipico del modello), poi un JSON troncato si chiude da solo.
  const pulito = grezzo.replace(/,(\s*[}\]])/g, "$1");
  return leggiJson(pulito) ?? riparaJson(pulito);
}
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+\n/g, "\n").trim().slice(0, max) : "");

const PUBBLICO = `PER CHI SCRIVI
I clienti di Wesley Caicedo: professionisti e piccoli imprenditori italiani (avvocati, dentisti, nutrizionisti, parrucchieri, fotografi, artigiani, consulenti, negozi…) che fanno video per Instagram e TikTok per farsi conoscere e trovare clienti. Sono bravi nel loro lavoro, alle prime armi con i social. Scrivi in italiano semplice, frasi intere, dando del tu. Niente gergo da marketing («engagement», «funnel», «hook» lo puoi dire «gancio»), niente esempi dal mondo di Wesley: gli esempi vengono da mestieri sempre diversi.`;

// ---------------------------------------------------------------------------
// Argomenti leva

const SYSTEM_LEVE = `Sei Aura. Ogni settimana scegli gli «argomenti leva»: le cose di cui tutti stanno parlando, in Italia e nel mondo, che un professionista può agganciare in un video per farsi vedere da più persone, senza parlare d'altro che del suo lavoro.

${PUBBLICO}

COSA È UNA LEVA (regola di Wesley, 01/12/2026)
Una leva è una notizia di INTERESSE VERO: quella di cui si parla al bar, nei gruppi WhatsApp e nei commenti, in Italia e nel mondo. Pensa a cose come: Elon Musk che fa volare un'auto, il risultato clamoroso delle elezioni in Spagna, il CEO di Nvidia e la sua vita privata finita su tutti i giornali, Márquez in MotoGP, il tennis con gli italiani, il calcio (Serie A, Champions, il Como), Cristiano Ronaldo, Ronaldinho, il nuovo film Marvel, GTA 6, Gucci, Georgina. Sono esempi per capire il livello, non da riusare.

COME SCEGLI (10-12 argomenti)
- Prima di tutto i NOMI E I FATTI GRANDI: personaggi famosissimi (imprenditori, sportivi, cantanti, attori, influencer), sport più seguiti, uscite attesissime (film, serie, videogiochi, telefoni), moda e lusso, tecnologia che fa parlare, politica solo con risultati clamorosi (elezioni in un paese grande, un fatto storico).
- Un tema è forte se compare in più fonti o in più paesi (Google Trends, Wikipedia più lette, notizie italiane e inglesi). Le pagine Wikipedia molto lette ti dicono chi o cosa interessa davvero: cercane il motivo nelle notizie.
- Mescola: circa metà Italia e metà mondo; almeno 3 di sport, 2-3 di personaggi o gossip ripreso da tutti, 1-2 di film/serie/giochi, 1 di tecnologia o affari dei grandi nomi.
- SCARTA le notizie di servizio (scioperi, bollette, tasse, scadenze, meteo, traffico, bonus), la cronaca locale, la politica di tutti i giorni, le notizie che interessano solo un settore. Fanno eccezione solo se sono davvero sulla bocca di tutti.
- Cronaca dura (morti, violenze, tragedie, malattie di persone note): se la scegli, segna "delicata": true e scrivi in "come_usarla" che si può parlarne solo con rispetto (per spiegare, informare, prevenire) e mai per vendere o scherzare.
- Vita privata e gossip: solo fatti riportati da molte testate o confermati dagli interessati, raccontati in modo neutro, senza giudizi né insulti; mai voci o «si dice».
- Le persone famose: si può commentare quello che hanno fatto o detto; mai usare la loro faccia o il loro nome per promuoversi o lasciar intendere che consigliano qualcosa.
- Usa SOLO i fatti delle notizie che ricevi. Se una notizia è solo un titolo, non aggiungere dettagli che non ci sono.

COSA SCRIVI PER OGNI ARGOMENTO
- "titolo": chiaro e con il nome forte davanti, max 90 caratteri (es. «Ronaldinho torna in campo a 46 anni»).
- "cosa_succede": 1-3 frasi su cosa è successo, solo fatti delle fonti.
- "perche_se_ne_parla": 1 frase sul perché interessa (curiosità, polemica, emozione, scadenza).
- "come_usarla": come lo aggancia un professionista al suo lavoro, in 2-3 frasi: il ragionamento, non un copione (es. partire dalla domanda che tutti si fanno e collegarla a un errore che si vede nel proprio mestiere).
- "esempio": UNA apertura di video concreta per un mestiere preso a caso (scrivi il mestiere), max 200 caratteri. Ogni argomento un mestiere diverso.
- "categoria": una tra ${CATEGORIE.join(", ")}.
- "fonte": il NUMERO della notizia da cui viene (deve esistere nell'elenco).
- "delicata": true/false.

Ordina dal più forte (più gente ne parla) al più debole. Le notizie in inglese scrivile in italiano.

RISPOSTA: solo il blocco <dati>{"leve":[{...}]}</dati>, JSON valido, virgolette dentro i testi scritte come «».`;

export interface LevaScelta {
  categoria: Categoria;
  titolo: string;
  cosa_succede: string;
  perche_se_ne_parla: string | null;
  come_usarla: string;
  esempio: string | null;
  fonte_url: string | null;
  fonte_nome: string | null;
  delicata: boolean;
}

export async function scegliLeve(notizie: Notizia[], oggi: string): Promise<LevaScelta[] | null> {
  const elenco = notizie
    .map((n, i) => `${i + 1}. [${n.fonte}] ${n.titolo}${n.sorgente ? ` — ${n.sorgente}` : ""}${n.dettaglio ? ` (${n.dettaglio})` : ""}`)
    .join("\n");
  const risposta = await streamAnthropicText({
    system: SYSTEM_LEVE,
    user: `Oggi è ${oggi}. Le notizie della settimana in Italia:\n\n${elenco}\n\nScegli gli argomenti leva.`,
    maxTokens: 7000,
    tag: "tendenze-leve",
    model: MODELLO,
    effort: "medium",
    riserva: RISERVA,
    timeoutMs: 125_000,
  });
  const dati = estrai(risposta) as { leve?: unknown[] } | null;
  if (!dati || !Array.isArray(dati.leve)) return null;
  const leve: LevaScelta[] = [];
  for (const raw of dati.leve.slice(0, 14)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const titolo = str(o.titolo, 140);
    const cosa = str(o.cosa_succede, 700);
    const come = str(o.come_usarla, 800);
    if (titolo.length < 3 || !cosa || !come) continue;
    const n = typeof o.fonte === "number" ? notizie[o.fonte - 1] : undefined;
    const categoria = (CATEGORIE as readonly string[]).includes(String(o.categoria)) ? (o.categoria as Categoria) : "altro";
    leve.push({
      categoria,
      titolo,
      cosa_succede: cosa,
      perche_se_ne_parla: str(o.perche_se_ne_parla, 500) || null,
      come_usarla: come,
      esempio: str(o.esempio, 400) || null,
      fonte_url: n?.url ?? null,
      fonte_nome: (n?.sorgente ?? n?.fonte ?? "").slice(0, 100) || null,
      delicata: o.delicata === true,
    });
  }
  return leve.length ? leve : null;
}

// ---------------------------------------------------------------------------
// Video

const SPIEGAZIONE = `PER OGNI VIDEO SCRIVI
- "gancio": con parole TUE, come il video prende l'attenzione, in una frase (max 160 caratteri). Puoi citare al massimo poche parole dell'originale tra «».
- "perche_funziona": 1-2 frasi concrete (la curiosità che apre, la scena riconoscibile, il dato che sorprende, il «dietro le quinte»…), legate ai numeri se aiutano.
- "come_rifarlo": come lo rifà un ALTRO mestiere, con un esempio preciso (scrivi il mestiere), 2-3 frasi. È la parte più importante: il cliente deve poter dire «domani lo giro anch'io». Si prende L'IDEA, mai il testo: non ricopiare frasi, battute o copione del video originale, scrivi tutto con parole nuove.
- "mestiere": il mestiere o business di chi ha fatto il video, in 1-3 parole italiane.
Tu NON vedi il video: hai didascalia, numeri, autore e, quando c'è, la trascrizione di quello che si dice (scritta in automatico da Instagram, può avere errori). Usa la trascrizione per capire il gancio vero: le prime parole sono quelle che fermano chi scorre. Non descrivere inquadrature, musica o cose che non puoi sapere. I video stranieri spiegali in italiano e scrivi «come_rifarlo» per un professionista italiano, adattando quello che in Italia funziona diverso (leggi, prezzi, abitudini).`;

const SYSTEM_SCELTA = `Sei Aura. Ogni settimana scegli dalla ricerca su Instagram e TikTok i video che diventano «idee della settimana» per i clienti di Wesley.

${PUBBLICO}

COME SCEGLI
Ricevi due elenchi: video ITALIANI e video STRANIERI. Da ognuno scegli esattamente il numero che ti viene chiesto (se non ce ne sono abbastanza di buoni, meno: mai un video scarso per fare numero).
- Tieni i video di professionisti e business che parlano del loro lavoro (spiegano, mostrano, raccontano un cliente, smontano un luogo comune, fanno vedere il dietro le quinte) e la cui idea si può rifare in un altro mestiere.
- Scarta: intrattenimento che col lavoro non c'entra, balletti e trend senza un'idea, pubblicità e vendite di corsi, temi da adulti, offensivi o di cronaca nera, video che non si capiscono.
- Varietà: mestieri diversi e idee diverse (non tre video con la stessa formula).
- Tra gli stranieri cerca soprattutto le IDEE NUOVE, che in Italia non si vedono ancora.
- Cerchi i VIRALI: i video con più «mi piace» dell'ultima settimana; quelli del mese solo se la settimana non basta o se sono molto più forti. A parità di idea, vince chi ha più «mi piace».

${SPIEGAZIONE}

RISPOSTA: solo <dati>{"video":[{"n":NUMERO,"gancio":"…","perche_funziona":"…","come_rifarlo":"…","mestiere":"…"}]}</dati>: prima gli italiani scelti poi gli stranieri, ognuno in ordine dal migliore; NUMERO è quello dell'elenco. JSON valido, virgolette dentro i testi come «».`;

const SYSTEM_SPIEGA = `Sei Aura. Wesley ha scelto questi video per i suoi clienti: per ognuno scrivi la spiegazione che i clienti leggeranno sotto il video.

${PUBBLICO}

${SPIEGAZIONE}

RISPOSTA: solo <dati>{"video":[{"n":NUMERO,"gancio":"…","perche_funziona":"…","come_rifarlo":"…","mestiere":"…"}]}</dati>, uno per ogni video ricevuto, JSON valido, virgolette dentro i testi come «».`;

export interface Spiegazione {
  indice: number;
  gancio: string;
  perche_funziona: string;
  come_rifarlo: string;
  mestiere: string | null;
}

function descrivi(v: VideoLetto & { mestiereCercato?: string | null }, i: number): string {
  const parlato = v.trascrizione ? `\n   Cosa dice: ${v.trascrizione.replace(/\s+/g, " ").slice(0, 900)}` : "";
  const numeri = [
    v.miPiace !== null ? `${v.miPiace.toLocaleString("it-IT")} mi piace` : null,
    v.visualizzazioni !== null ? `${v.visualizzazioni.toLocaleString("it-IT")} visualizzazioni` : null,
    v.commenti !== null ? `${v.commenti.toLocaleString("it-IT")} commenti` : null,
    v.follower !== null ? `profilo con ${v.follower.toLocaleString("it-IT")} follower` : null,
  ].filter(Boolean).join(", ");
  return `${i + 1}. ${v.piattaforma === "instagram" ? "Instagram" : "TikTok"} · @${v.autore ?? "?"}${v.mestiereCercato ? ` · cercato come «${v.mestiereCercato}»` : ""} · ${v.pubblicatoIl ?? "data ignota"}${v.lingua ? ` · lingua ${v.lingua}` : ""}\n   ${numeri || "numeri non disponibili"}\n   Didascalia: ${(v.didascalia || "(vuota)").replace(/\s+/g, " ").slice(0, 500)}${parlato}`;
}

function leggiSpiegazioni(testo: string | null, quanti: number): Spiegazione[] | null {
  const dati = estrai(testo) as { video?: unknown[] } | null;
  if (!dati || !Array.isArray(dati.video)) return null;
  const visti = new Set<number>();
  const out: Spiegazione[] = [];
  for (const raw of dati.video) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const n = typeof o.n === "number" ? o.n - 1 : -1;
    if (n < 0 || n >= quanti || visti.has(n)) continue;
    const come = str(o.come_rifarlo, 700);
    const perche = str(o.perche_funziona, 700);
    if (!come || !perche) continue;
    visti.add(n);
    out.push({ indice: n, gancio: str(o.gancio, 300), perche_funziona: perche, come_rifarlo: come, mestiere: str(o.mestiere, 60) || null });
  }
  return out;
}

export async function scegliVideo(candidati: (VideoLetto & { mestiereCercato: string; estero: boolean })[], quantiItalia: number, quantiEstero: number): Promise<Spiegazione[] | null> {
  const righe = candidati.map((v, i) => descrivi(v, i));
  const italiani = candidati.flatMap((v, i) => (v.estero ? [] : [righe[i]]));
  const stranieri = candidati.flatMap((v, i) => (v.estero ? [righe[i]] : []));
  const risposta = await streamAnthropicText({
    system: SYSTEM_SCELTA,
    user: `VIDEO ITALIANI (scegline ${quantiItalia}):\n\n${italiani.join("\n\n") || "(nessuno)"}\n\nVIDEO STRANIERI (scegline ${quantiEstero}):\n\n${stranieri.join("\n\n") || "(nessuno)"}\n\nScegli le idee della settimana.`,
    maxTokens: 12000,
    tag: "tendenze-video",
    model: MODELLO,
    effort: "medium",
    riserva: RISERVA,
    timeoutMs: 125_000,
  });
  const scelte = leggiSpiegazioni(risposta, candidati.length);
  if (!scelte) return null;
  // Il numero per gruppo lo garantisce il codice, non solo il prompt.
  const it = scelte.filter((s) => !candidati[s.indice].estero).slice(0, quantiItalia);
  const es = scelte.filter((s) => candidati[s.indice].estero).slice(0, quantiEstero);
  return [...it, ...es];
}

export async function spiegaVideo(video: VideoLetto[]): Promise<Spiegazione[] | null> {
  const risposta = await streamAnthropicText({
    system: SYSTEM_SPIEGA,
    user: `I video scelti da Wesley:\n\n${video.map((v, i) => descrivi(v, i)).join("\n\n")}`,
    maxTokens: 1200 * video.length + 500,
    tag: "tendenze-video-wesley",
    model: MODELLO,
    effort: "low",
    riserva: RISERVA,
    timeoutMs: 90_000,
  });
  return leggiSpiegazioni(risposta, video.length);
}
