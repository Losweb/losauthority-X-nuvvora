/**
 * tendenze — le «Tendenze della settimana» della dashboard del cliente (01/12/2026, richiesta di Wesley):
 * i video di professionisti più apprezzati della settimana (Apify, per mestiere), i video che Wesley
 * sceglie (gestionale o cartella «alunni» di Instagram, portati da Claudio) e gli argomenti leva
 * (notizie della settimana scelte e spiegate da Aura). Escono il sabato alle 19:00.
 *
 * Chiamata da pg_cron ogni 10 minuti e dal trigger quando arriva un link (CRON_SECRET, corpo {}),
 * oppure dal team: { azione: "leve" | "ricerca" | "giro", settimana? }.
 * Il giro fa una cosa alla volta, senza superare i tempi della Edge Function:
 *   1. legge i link nuovi (Apify per link + Aura);
 *   2. il sabato dalle 07:00: argomenti leva, poi avvia le ricerche per mestiere, poi le raccoglie;
 *   3. il sabato dalle 17:00, se qualcosa manca, avvisa Wesley.
 * Se un attore di Apify non funziona: messaggio URGENTE su Telegram (al massimo uno all'ora).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { notifyTelegram } from "../_shared/telegram.ts";
import { logError } from "../_shared/log.ts";
import { rigaLink, sitoGestionale } from "../_shared/sito.ts";
import { ATTORI, avviaRun, daInstagram, daRicercaReel, daTiktok, ErroreApify, itemsDataset, runSincrona, statoRun, type RunAvviata, type VideoLetto } from "./apify.ts";
import { leggiNotizie } from "./notizie.ts";
import { scegliLeve, scegliVideo, scriviAngoli, spiegaVideo, type Spiegazione } from "./aura.ts";

/** Lavoro dopo la risposta: su Supabase la funzione resta viva finché finisce. */
function inSottofondo(p: Promise<unknown>): void {
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
}

const ORA_INIZIO = 7; // il sabato si comincia alle 07:00 (ora italiana)
const ORA_ALLARME = 17; // alle 17:00 si controlla che sia tutto pronto per le 19:00
const LINK_PER_GIRO = 5;
const TENTATIVI_MAX = 3;
const MAX_DOLLARI_RICERCA = 1;

type Admin = SupabaseClient;

function oraRoma(): { data: string; ora: number; sabato: boolean } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { data: `${p.year}-${p.month}-${p.day}`, ora: Number(p.hour) % 24, sabato: p.weekday === "Sat" };
}

/** Messaggio urgente a Wesley, al massimo uno all'ora per lo stesso tipo. */
async function allarme(admin: Admin, tipo: string, testo: string): Promise<void> {
  const scope = `tendenze:${tipo}`;
  const { data } = await admin.from("error_log").select("id").eq("scope", scope).gte("created_at", new Date(Date.now() - 3_600_000).toISOString()).limit(1);
  await logError(scope, testo, {}, { silent: true });
  if (data && data.length > 0) return;
  const sito = await sitoGestionale(admin);
  await notifyTelegram(`🚨 URGENTE · Tendenze della settimana\n${testo}${rigaLink(sito, "/tendenze")}`);
}

async function allarmeApify(admin: Admin, err: ErroreApify): Promise<void> {
  await allarme(
    admin,
    "apify",
    `L'attore di Apify «${err.attore}» non funziona: ${err.message.slice(0, 300)}\nVa cambiato l'attore (secret APIFY_TENDENZE_*) o controllato il token/credito di Apify.`,
  );
}

async function assicuraSettimana(admin: Admin, settimana: string) {
  await admin.from("tendenze_settimane").upsert({ settimana }, { onConflict: "settimana", ignoreDuplicates: true });
  const { data, error } = await admin.from("tendenze_settimane").select("*").eq("settimana", settimana).single();
  if (error) throw error;
  return data as { settimana: string; leve_stato: string; video_stato: string; apify_runs: RunAvviata[]; avvisato_il: string | null; updated_at: string };
}

// ---------------------------------------------------------------------------
// Niente copie dei contenuti degli altri (01/12/2026, per restare in regola): non si salvano copertine,
// didascalie né trascrizioni; i clienti guardano il video con il lettore ufficiale. Qui si tolgono le
// copertine salvate prima di questa regola.

async function togliCopertineVecchie(admin: Admin): Promise<void> {
  const { data } = await admin.from("tendenze_video").select("id, copertina_path").not("copertina_path", "is", null).limit(200);
  if (data?.length) await admin.from("tendenze_video").update({ copertina_path: null }).in("id", data.map((r) => r.id));
  // Il bucket non serve più: si svuota (cartelle per settimana).
  const bucket = admin.storage.from("tendenze");
  const { data: cartelle } = await bucket.list("", { limit: 100 });
  for (const c of cartelle ?? []) {
    const { data: file } = await bucket.list(c.name, { limit: 1000 });
    if (file?.length) await bucket.remove(file.map((f) => `${c.name}/${f.name}`));
  }
}

// ---------------------------------------------------------------------------
// 1. I link di Wesley

interface RigaLink {
  id: string;
  settimana: string;
  piattaforma: "instagram" | "tiktok";
  url: string;
  codice: string;
  tentativi: number;
}

async function leggiLink(admin: Admin): Promise<number> {
  // Si prendono in carico (lettura_avviata_il) così due giri insieme non leggono lo stesso link.
  const scaduta = new Date(Date.now() - 5 * 60_000).toISOString();
  const libere = `lettura_avviata_il.is.null,lettura_avviata_il.lt.${scaduta}`;
  const { data: daLeggere, error: e1 } = await admin.from("tendenze_video").select("id").eq("stato", "da_leggere").or(libere).order("created_at").limit(LINK_PER_GIRO);
  if (e1) throw e1;
  if (!daLeggere?.length) return 0;
  const { data: presi, error } = await admin
    .from("tendenze_video")
    .update({ lettura_avviata_il: new Date().toISOString() })
    .in("id", daLeggere.map((r) => r.id))
    .eq("stato", "da_leggere")
    .or(libere)
    .select("id, settimana, piattaforma, url, codice, tentativi");
  if (error) throw error;
  const righe = (presi ?? []) as RigaLink[];
  if (righe.length === 0) return 0;

  const letti = new Map<string, VideoLetto>();
  for (const piattaforma of ["instagram", "tiktok"] as const) {
    const gruppo = righe.filter((r) => r.piattaforma === piattaforma);
    if (gruppo.length === 0) continue;
    try {
      const items = piattaforma === "instagram"
        ? await runSincrona(ATTORI.igLink, { directUrls: gruppo.map((r) => r.url), resultsType: "posts", resultsLimit: 1, addParentData: false })
        : await runSincrona(ATTORI.ttLink, { videoUrls: gruppo.map((r) => r.url), maxItems: gruppo.length });
      for (const raw of items) {
        const v = piattaforma === "instagram" ? daInstagram(raw) : daTiktok(raw);
        if (!v) continue;
        const riga = gruppo.find((r) => r.codice === v.codice || r.url.includes(v.codice) || v.url.includes(r.codice)) ?? (gruppo.length === 1 ? gruppo[0] : undefined);
        if (riga && !letti.has(riga.id)) letti.set(riga.id, v);
      }
    } catch (err) {
      if (err instanceof ErroreApify) await allarmeApify(admin, err);
      else await logError("tendenze:link", err, { piattaforma }, { silent: true });
    }
  }

  const trovati = righe.filter((r) => letti.has(r.id));
  const spiegazioni = trovati.length ? await spiegaVideo(trovati.map((r) => letti.get(r.id)!)) : null;

  for (const r of righe) {
    const v = letti.get(r.id);
    if (!v) {
      const tentativi = r.tentativi + 1;
      await admin.from("tendenze_video").update({
        tentativi,
        lettura_avviata_il: null,
        stato: tentativi >= TENTATIVI_MAX ? "errore" : "da_leggere",
        errore: tentativi >= TENTATIVI_MAX ? "Video non letto: privato, cancellato o link sbagliato?" : null,
      }).eq("id", r.id);
      continue;
    }
    const s: Spiegazione | undefined = spiegazioni?.find((x) => x.indice === trovati.indexOf(r));
    await admin.from("tendenze_video").update({
      stato: s ? "pronto" : "da_leggere",
      lettura_avviata_il: null,
      tentativi: s ? r.tentativi : r.tentativi + 1,
      autore: v.autore,
      pubblicato_il: v.pubblicatoIl,
      mi_piace: v.miPiace,
      visualizzazioni: v.visualizzazioni,
      commenti: v.commenti,
      gancio: s?.gancio || null,
      perche_funziona: s?.perche_funziona ?? null,
      come_rifarlo: s?.come_rifarlo ?? null,
      mestiere: s?.mestiere ?? null,
      errore: null,
    }).eq("id", r.id);
  }
  return righe.length;
}

// ---------------------------------------------------------------------------
// 2a. Argomenti leva

async function faiLeve(admin: Admin, settimana: string): Promise<void> {
  await admin.from("tendenze_settimane").update({ leve_stato: "in_corso" }).eq("settimana", settimana);
  const { notizie, mancanti } = await leggiNotizie();
  if (notizie.length < 15) {
    await admin.from("tendenze_settimane").update({ leve_stato: "errore", errore: `Notizie non lette: ${mancanti.join("; ")}`.slice(0, 1000) }).eq("settimana", settimana);
    await allarme(admin, "notizie", `Non riesco a leggere le notizie per gli argomenti leva (${mancanti.join("; ").slice(0, 400)}).`);
    return;
  }
  const leve = await scegliLeve(notizie, new Date().toLocaleDateString("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  if (!leve) {
    await admin.from("tendenze_settimane").update({ leve_stato: "errore", errore: "Aura non ha scritto gli argomenti leva" }).eq("settimana", settimana);
    await allarme(admin, "leve", "Aura non è riuscita a scrivere gli argomenti leva della settimana (riprova dal gestionale).");
    return;
  }
  await admin.from("tendenze_leve").delete().eq("settimana", settimana);
  const righe = leve.map((l, i) => ({ ...l, fonte_url: l.fonte_url && l.fonte_url.length <= 2000 ? l.fonte_url : null, settimana, ordine: i, angoli: [] }));
  const { error } = await admin.from("tendenze_leve").insert(righe);
  if (error) {
    await admin.from("tendenze_settimane").update({ leve_stato: "errore", errore: `Argomenti non salvati: ${error.message}`.slice(0, 1000) }).eq("settimana", settimana);
    await logError("tendenze:leve", error, { settimana });
    return;
  }
  // Primo passaggio fatto: il trigger `tendenze_leve_angoli` fa partire subito il secondo (cuore e angoli).
  await admin.from("tendenze_settimane").update({ leve_stato: "angoli", errore: mancanti.length ? `Fonti mancanti: ${mancanti.join("; ")}`.slice(0, 1000) : null }).eq("settimana", settimana);
}

/** Secondo passaggio: per ogni leva il cuore della notizia e 3 angoli (Opus, ragionamento alto). */
async function faiAngoli(admin: Admin, settimana: string, statoLetto: string, aggiornataIl: string): Promise<void> {
  // Presa in carico: passa solo chi ha letto lo stesso stato (due giri insieme non scrivono due volte).
  const { data: presa } = await admin
    .from("tendenze_settimane")
    .update({ leve_stato: "angoli_in_corso" })
    .eq("settimana", settimana)
    .eq("leve_stato", statoLetto)
    .eq("updated_at", aggiornataIl)
    .select("settimana");
  if (!presa?.length) return;
  const { data: leve, error } = await admin.from("tendenze_leve").select("id, titolo, cosa_succede, perche_se_ne_parla, delicata").eq("settimana", settimana).order("ordine");
  if (error) throw error;
  const angoli = leve?.length ? await scriviAngoli(leve) : null;
  if (!angoli) {
    await admin.from("tendenze_settimane").update({ leve_stato: "errore", errore: "Aura non ha scritto gli angoli delle leve" }).eq("settimana", settimana);
    await allarme(admin, "leve", "Aura non è riuscita a scrivere gli angoli degli argomenti leva (riprova dal gestionale).");
    return;
  }
  for (const a of angoli) {
    const leva = leve![a.indice];
    await admin.from("tendenze_leve").update({ cuore: a.cuore, come_usarla: a.come_usarla || null, angoli: a.angoli, esempio: a.angoli[0]?.esempio ?? null }).eq("id", leva.id);
  }
  // Le leve senza angoli (Aura le ha saltate) non si mostrano: meglio poche e buone.
  const senza = leve!.filter((_, i) => !angoli.some((a) => a.indice === i)).map((l) => l.id);
  if (senza.length) await admin.from("tendenze_leve").update({ nascosta: true }).in("id", senza);
  await admin.from("tendenze_settimane").update({ leve_stato: "fatte" }).eq("settimana", settimana);
}

// ---------------------------------------------------------------------------
// 2b. Ricerca per mestiere

interface Impostazioni {
  giorni: number;
  min_like_italia: number;
  min_like_estero: number;
  quanti_italia: number;
  quanti_estero: number;
  per_parola: number;
}

async function impostazioni(admin: Admin): Promise<Impostazioni> {
  const { data } = await admin.from("tendenze_impostazioni").select("*").eq("id", true).maybeSingle();
  return {
    giorni: data?.giorni ?? 7,
    min_like_italia: data?.min_like_italia ?? 200,
    min_like_estero: data?.min_like_estero ?? 1000,
    quanti_italia: data?.quanti_italia ?? 5,
    quanti_estero: data?.quanti_estero ?? 10,
    per_parola: data?.per_parola ?? 15,
  };
}

/** Parola di ricerca (minuscola) → mestiere e gruppo. */
async function mestieri(admin: Admin): Promise<Map<string, { mestiere: string; estero: boolean }>> {
  const { data, error } = await admin.from("tendenze_mestieri").select("nome, hashtag, parole_estere").eq("attivo", true).order("ordine");
  if (error) throw error;
  const perParola = new Map<string, { mestiere: string; estero: boolean }>();
  const pulisci = (p: string) => p.toLowerCase().replace(/^#/, "").trim();
  for (const m of data ?? []) {
    for (const p of (m.hashtag as string[]) ?? []) perParola.set(pulisci(p), { mestiere: m.nome as string, estero: false });
    for (const p of (m.parole_estere as string[]) ?? []) perParola.set(pulisci(p), { mestiere: m.nome as string, estero: true });
  }
  return perParola;
}

/** Due ricerche su Instagram (parole italiane e straniere), ognuna con il suo minimo di «mi piace». */
async function avviaRicerca(admin: Admin, settimana: string): Promise<void> {
  const parole = await mestieri(admin);
  const imp = await impostazioni(admin);
  const runs: RunAvviata[] = [];
  for (const estero of [false, true]) {
    const keywords = [...parole.entries()].filter(([, v]) => v.estero === estero).map(([k]) => k);
    if (keywords.length === 0 || (estero ? imp.quanti_estero : imp.quanti_italia) === 0) continue;
    try {
      runs.push(await avviaRun("instagram", ATTORI.igRicerca, {
        keywords,
        maxResultsPerKeyword: imp.per_parola,
        maxResults: keywords.length * imp.per_parola,
        maxAgeDays: imp.giorni,
        minLikes: estero ? imp.min_like_estero : imp.min_like_italia,
        // L'ordine di Instagram porta in alto i reel che stanno andando forte; poi li ordiniamo noi per viralità.
        sortBy: "relevance",
        includeDetails: true,
        includeTranscript: true,
        includeVideoUrl: false,
      }, MAX_DOLLARI_RICERCA, estero ? "estero" : "italia"));
    } catch (err) {
      if (err instanceof ErroreApify) await allarmeApify(admin, err);
      else throw err;
    }
  }
  await admin.from("tendenze_settimane").update({
    video_stato: runs.length ? "in_corso" : "errore",
    apify_runs: runs,
    avviata_il: new Date().toISOString(),
    errore: runs.length ? null : "Nessuna ricerca partita (vedi Telegram)",
  }).eq("settimana", settimana);
}

export type Candidato = VideoLetto & { mestiereCercato: string; estero: boolean };

/**
 * «Virali» (Wesley, 01/12/2026) = i video con più «mi piace» dell'ultima settimana, e se non bastano
 * dell'ultimo mese. Per ogni mestiere e gruppo: prima i più apprezzati dei 7 giorni, poi quelli del mese.
 */
function candidati(video: (VideoLetto & { estero: boolean })[], perParola: Map<string, { mestiere: string; estero: boolean }>): Candidato[] {
  const gruppi = new Map<string, Candidato[]>();
  const visti = new Set<string>();
  for (const v of video) {
    const trovato = v.hashtag ? perParola.get(v.hashtag) : undefined;
    if (!trovato || !v.eVideo || v.pubblicita || visti.has(v.codice)) continue;
    visti.add(v.codice);
    const chiave = `${trovato.mestiere}|${v.estero}`;
    gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), { ...v, mestiereCercato: trovato.mestiere }]);
  }
  const scelti: Candidato[] = [];
  const settimanaFa = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  const perLike = (a: VideoLetto, b: VideoLetto) => (b.miPiace ?? 0) - (a.miPiace ?? 0);
  for (const gruppo of gruppi.values()) {
    const settimana = gruppo.filter((v) => (v.pubblicatoIl ?? "") >= settimanaFa).sort(perLike);
    const mese = gruppo.filter((v) => (v.pubblicatoIl ?? "") < settimanaFa).sort(perLike);
    scelti.push(...[...settimana, ...mese].slice(0, 2));
  }
  return [...scelti.filter((v) => !v.estero).slice(0, 60), ...scelti.filter((v) => v.estero).slice(0, 60)];
}

async function raccogliRicerca(admin: Admin, settimana: string, runs: RunAvviata[]): Promise<boolean> {
  const stati = await Promise.all(runs.map(async (r) => {
    try {
      return await statoRun(r);
    } catch (err) {
      if (err instanceof ErroreApify) await allarmeApify(admin, err);
      return "SCONOSCIUTO";
    }
  }));
  if (stati.some((s) => s === "READY" || s === "RUNNING")) return false; // non ancora finite

  const video: (VideoLetto & { estero: boolean })[] = [];
  for (const [i, r] of runs.entries()) {
    if (stati[i] !== "SUCCEEDED") {
      await allarmeApify(admin, new ErroreApify(r.attore, `la ricerca su ${r.piattaforma} è finita con stato ${stati[i]}`));
      continue;
    }
    try {
      const items = await itemsDataset(r);
      for (const raw of items) {
        const v = daRicercaReel(raw);
        if (v) video.push({ ...v, estero: r.gruppo === "estero" });
      }
      if (items.length === 0) {
        await allarme(admin, "ricerca-vuota", `La ricerca ${r.gruppo === "estero" ? "straniera" : "italiana"} su Instagram non ha trovato nessun reel con i filtri attuali: se succede di nuovo abbassa i «mi piace» minimi in Tendenze → Mestieri da cercare, o controlla l'attore «${r.attore}».`);
      }
    } catch (err) {
      if (err instanceof ErroreApify) await allarmeApify(admin, err);
      else throw err;
    }
  }

  const imp = await impostazioni(admin);
  const lista = candidati(video, await mestieri(admin));
  if (lista.length === 0) {
    await admin.from("tendenze_settimane").update({ video_stato: "errore", errore: "Nessun video utile dalla ricerca" }).eq("settimana", settimana);
    return true;
  }
  const scelte = await scegliVideo(lista, imp.quanti_italia, imp.quanti_estero);
  if (!scelte || scelte.length === 0) {
    await admin.from("tendenze_settimane").update({ video_stato: "errore", errore: "Aura non ha scelto i video" }).eq("settimana", settimana);
    await allarme(admin, "video", "Aura non è riuscita a scegliere i video della settimana (riprova dal gestionale).");
    return true;
  }
  await admin.from("tendenze_video").delete().eq("settimana", settimana).eq("origine", "ricerca");
  for (const [ordine, s] of scelte.entries()) {
    const v = lista[s.indice];
    if (!v) continue;
    const { error } = await admin.from("tendenze_video").insert({
      settimana,
      piattaforma: v.piattaforma,
      url: v.url,
      codice: v.codice,
      origine: "ricerca",
      stato: "pronto",
      mestiere: s.mestiere ?? v.mestiereCercato,
      autore: v.autore,
      pubblicato_il: v.pubblicatoIl,
      mi_piace: v.miPiace,
      visualizzazioni: v.visualizzazioni,
      commenti: v.commenti,
      gancio: s.gancio || null,
      perche_funziona: s.perche_funziona,
      come_rifarlo: s.come_rifarlo,
      estero: v.estero,
      ordine: (v.estero ? 200 : 100) + ordine,
    });
    if (error) await logError("tendenze:video", error, { codice: v.codice }, { silent: true });
  }
  await admin.from("tendenze_settimane").update({ video_stato: "fatti", errore: null }).eq("settimana", settimana);
  return true;
}

// ---------------------------------------------------------------------------

async function controllaPronta(admin: Admin, settimana: string): Promise<void> {
  const s = await assicuraSettimana(admin, settimana);
  if (s.avvisato_il || (s.leve_stato === "fatte" && s.video_stato === "fatti")) return;
  await admin.from("tendenze_settimane").update({ avvisato_il: new Date().toISOString() }).eq("settimana", settimana);
  await allarme(admin, "ritardo", `Alle 19:00 escono le tendenze ma non sono pronte: argomenti leva «${s.leve_stato}», video «${s.video_stato}». Controlla dal gestionale.`);
}

/**
 * «Ogni 4 settimane si azzera» (Wesley, 01/12/2026): restano le ultime 4 settimane uscite più quella in
 * preparazione; le altre si cancellano con video e argomenti (cascata). I video di Wesley già visti
 * restano ricordati in `tendenze_salvati_visti`, così Claudio non li riporta.
 */
const SETTIMANE_TENUTE = 4;
async function togliSettimaneVecchie(admin: Admin): Promise<void> {
  const { data } = await admin.from("tendenze_settimane").select("settimana").order("settimana", { ascending: false });
  const oggi = oraRoma().data;
  const uscite = (data ?? []).map((r) => r.settimana as string).filter((w) => w < oggi || (w === oggi && oraRoma().ora >= 19));
  const vecchie = uscite.slice(SETTIMANE_TENUTE);
  if (vecchie.length) await admin.from("tendenze_settimane").delete().in("settimana", vecchie);
}

async function giro(admin: Admin): Promise<Record<string, unknown>> {
  const inizio = Date.now();
  await togliCopertineVecchie(admin);
  await togliSettimaneVecchie(admin);
  const fatto: Record<string, unknown> = { link: await leggiLink(admin) };

  // Secondo passaggio delle leve (cuore e angoli): appena le notizie sono scelte, in qualsiasi giorno.
  const { data: daAngoli } = await admin.from("tendenze_settimane").select("settimana, leve_stato, updated_at").in("leve_stato", ["angoli", "angoli_in_corso"]).limit(1);
  const angoliPronti = daAngoli?.[0] && (daAngoli[0].leve_stato === "angoli" || Date.now() - Date.parse(daAngoli[0].updated_at as string) > 10 * 60_000);
  if (angoliPronti && (fatto.link as number) === 0 && Date.now() - inizio < 10_000) {
    await faiAngoli(admin, daAngoli![0].settimana as string, daAngoli![0].leve_stato as string, daAngoli![0].updated_at as string);
    fatto.angoli = true;
    return fatto;
  }

  // Argomenti da rifare per una settimana già uscita (rimessa «da fare» dal team): si rifanno subito.
  const oggiRoma = oraRoma().data;
  const { data: daRifare } = await admin.from("tendenze_settimane").select("settimana").eq("leve_stato", "da_fare").lt("settimana", oggiRoma).limit(1);
  if (daRifare?.length && (fatto.link as number) === 0 && Date.now() - inizio < 10_000) {
    await faiLeve(admin, daRifare[0].settimana as string);
    fatto.leve = true;
    return fatto;
  }

  // Ricerche partite (anche a mano dal gestionale): si raccolgono appena finiscono.
  const { data: inCorso } = await admin.from("tendenze_settimane").select("settimana, apify_runs").eq("video_stato", "in_corso").limit(1);
  if (inCorso?.length && Date.now() - inizio < 45_000) {
    fatto.ricerca = (await raccogliRicerca(admin, inCorso[0].settimana, inCorso[0].apify_runs as RunAvviata[])) ? "raccolta" : "in corso";
    return fatto;
  }

  const ora = oraRoma();
  if (!ora.sabato || ora.ora < ORA_INIZIO || ora.ora >= 19) return fatto;
  // Gli argomenti leva chiedono fino a ~2 minuti: solo in un giro che non ha letto link.
  if ((fatto.link as number) > 0 || Date.now() - inizio > 10_000) return fatto;

  const s = await assicuraSettimana(admin, ora.data);
  const leveFerme = s.leve_stato === "in_corso" && Date.now() - Date.parse(s.updated_at) > 10 * 60_000;
  if (s.leve_stato === "da_fare" || leveFerme) {
    await faiLeve(admin, ora.data);
    fatto.leve = true;
  } else if (s.video_stato === "da_fare") {
    await avviaRicerca(admin, ora.data);
    fatto.ricerca = "avviata";
  }
  if (ora.ora >= ORA_ALLARME) await controllaPronta(admin, ora.data);
  return fatto;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const chi = await richiediCronOTeam(req);
    const admin = adminClient();
    if (chi === "cron") return json({ ok: true, ...(await giro(admin)) });

    const body = await leggiBody<{ azione?: unknown; settimana?: unknown }>(req);
    const azione = typeof body.azione === "string" ? body.azione : "giro";
    const settimana = typeof body.settimana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.settimana) ? body.settimana : null;
    if (azione === "giro") return json({ ok: true, ...(await giro(admin)) });
    if (!settimana) throw new HttpError(400, "Manca la settimana.");
    const s = await assicuraSettimana(admin, settimana);
    if (azione === "leve") {
      // Fino a ~2 minuti: si risponde subito e la pagina guarda lo stato.
      await admin.from("tendenze_settimane").update({ leve_stato: "in_corso" }).eq("settimana", settimana);
      inSottofondo(faiLeve(admin, settimana).catch((err) => logError("tendenze:leve", err, { settimana })));
      return json({ ok: true, leve: "in corso" });
    }
    if (azione === "ricerca") {
      // Una ricerca in corso la raccoglie il giro appena finisce; qui se ne avvia una nuova.
      if (s.video_stato === "in_corso" && s.apify_runs.length) return json({ ok: true, ricerca: "in corso" });
      await avviaRicerca(admin, settimana);
      return json({ ok: true, ricerca: "avviata" });
    }
    throw new HttpError(400, "Azione non riconosciuta.");
  } catch (err) {
    return gestisciErrore(err);
  }
});
