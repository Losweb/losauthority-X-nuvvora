/**
 * Stile da un video (Los-editors, 04/12/2026; Wesley: «vorrei installare anche la capacità di creare lo stile grazie
 * a un video caricato, come già facevamo con l'analista»). Scelte di Wesley: lo stile che ne esce = regole + aspetto
 * sopra il motore retention; il video lo guardano Gemini e Claude QUI, così il metodo dell'analista non esce.
 *
 * Poi (04/12/2026): «il lavoro di analisi deve essere fatto direttamente dal nostro sistema… l'utente lo carica dal
 * sistema». Quindi tutto parte dalla PAGINA «I miei stili» e niente gira sul computer del cliente:
 *   - la pagina misura nel browser (tagli fotogramma per fotogramma, fogli di fotogrammi, copertina) e chiama
 *   1. analisi_avvia    → riga `los_analisi` + link firmati per caricare video, copertina e fogli
 *   2. analisi_parti    → in sottofondo: Gemini trascrive (JSON con i tempi), poi guarda e ascolta il video
 *                         (domanda = documento segreto `analista/gemini`); a fine fase chiama la funzione stessa
 *   3. analisi_continua (interna, CRON_SECRET) → in sottofondo: Claude, con fogli + misure + trascrizione + Gemini e il
 *                         metodo (`analista/stile`, `logica`, `stile/retention` come esempio), scrive lo stile →
 *                         `los_documenti` (segreto) + `los_stili` del cliente
 *   4. analisi_stato / analisi_elenco → a che punto è; a lavoro finito il riassunto (mai il documento dello stile)
 * Ogni fase è una chiamata nuova (tempo pieno) e va avanti anche se la pagina è chiusa. Il video si cancella appena
 * Gemini l'ha guardato (anche il file su Google), i fogli appena lo stile è scritto; resta solo la copertina.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";
import { ANTHROPIC_MODEL, type Blocco, bloccoTesto, streamAnthropicText } from "../_shared/anthropic.ts";
import { estraiOggetto } from "../_shared/json.ts";
import { inSottofondo } from "../_shared/fondamenta-cliente.ts";
import { ultimo, type Documento } from "./documenti.ts";
import { formaRetention } from "./retention.ts";
import { fughe, impronta } from "./fuga.ts";
import { system } from "./regista.ts";

const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
export const HAS_GEMINI = GEMINI_KEY.length > 0;
const GAPI = "https://generativelanguage.googleapis.com";
const MODELLI_GEMINI = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.7-flash"];
const MODELLO = Deno.env.get("LOS_EDITORS_MODEL") || "claude-opus-5-5";
const BUCKET = "los-editors";
const MAX_AL_GIORNO = 6;
const ID = /^[0-9a-f-]{36}$/;

// ---------------------------------------------------------------------------- aspetto
/** I font che il motore sa caricare (src/retention/aspetto.ts di los-video): stessa lista là. */
export const FONT = [
  "Proxima", "Hiragino", "TikTok Sans", "Montserrat", "Inter", "Poppins", "Anton", "Bebas Neue", "Oswald",
  "Archivo Black", "DM Sans", "Roboto", "Playfair Display", "Instrument Serif", "Lora",
];
const HEX = /^#[0-9a-fA-F]{6}$/;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toUpperCase() : undefined);
const font = (v: unknown) => (typeof v === "string" ? FONT.find((f) => f.toLowerCase() === v.trim().toLowerCase()) : undefined);
const numero = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined;
};
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const pulito = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** L'aspetto di uno stile, solo campi noti e valori nei limiti. Vuoto = i valori del motore. */
export function validaAspetto(v: unknown): Record<string, unknown> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = (o.sottotitoli && typeof o.sottotitoli === "object" ? o.sottotitoli : {}) as Record<string, unknown>;
  const t = (o.titolo && typeof o.titolo === "object" ? o.titolo : {}) as Record<string, unknown>;
  const b = (o.barra && typeof o.barra === "object" ? o.barra : {}) as Record<string, unknown>;
  const stile = ["ombra", "contorno", "riquadro"].includes(s.stile as string) ? (s.stile as string) : undefined;
  const sott = pulito({
    font: font(s.font), dimensione: numero(s.dimensione, 34, 90), y: numero(s.y, 860, 1400), colore: hex(s.colore),
    evidenza: hex(s.evidenza), maiuscolo: bool(s.maiuscolo), parole: numero(s.parole, 1, 4), stile, riquadro: hex(s.riquadro),
  });
  const tit = pulito({
    mostra: bool(t.mostra), font: font(t.font), fondo1: hex(t.fondo1), colore1: hex(t.colore1), fondo2: hex(t.fondo2),
    colore2: hex(t.colore2), ruotato: bool(t.ruotato), maiuscolo: bool(t.maiuscolo),
  });
  const bar = pulito({ mostra: bool(b.mostra), colore: hex(b.colore) });
  return pulito({
    accento: hex(o.accento), inchiostro: hex(o.inchiostro), fondo: hex(o.fondo), font_titoli: font(o.font_titoli),
    sottotitoli: Object.keys(sott).length ? sott : undefined,
    titolo: Object.keys(tit).length ? tit : undefined,
    barra: Object.keys(bar).length ? bar : undefined,
  });
}

const FORMA_ASPETTO = `{
  "accento": "#rrggbb  (parole evidenziate, barra, contatore, etichette)",
  "inchiostro": "#rrggbb  (il testo sopra l'accento)",
  "fondo": "#rrggbb  (solo se il video ha un fondo pieno di colore dietro testi e schede: prende il posto del clip sfocato dietro gli elementi)",
  "font_titoli": "<font delle scritte grafiche>",
  "sottotitoli": { "font": "<font>", "dimensione": <altezza in px su 1920, 34–90>, "y": <centro verticale, 860–1400: sopra ci sono titolo e schede del motore>, "colore": "#rrggbb", "evidenza": "#rrggbb", "maiuscolo": <true|false>, "parole": <1–4 parole alla volta>, "stile": "ombra"|"contorno"|"riquadro", "riquadro": "#rrggbb se stile riquadro" },
  "titolo": { "mostra": <true|false>, "font": "<font>", "fondo1": "#…", "colore1": "#…", "fondo2": "#…", "colore2": "#…", "ruotato": <true|false>, "maiuscolo": <true|false> },
  "barra": { "mostra": <true|false>, "colore": "#…" }
}
Font possibili (scegli il più simile per forma e peso): ${FONT.join(", ")}. Ogni campo è facoltativo: metti solo quello che hai visto.
I sottotitoli passano anche sopra clip e girato: il motore mette da solo un riquadro dietro le parole quando il loro colore non si legge sul fondo di quel momento.`;

// ---------------------------------------------------------------------------- utilità
function testo(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

type Riga = { id: string; cliente_id: string; nome: string; stato: string; ingresso: Record<string, unknown>; video: string | null; gemini: string | null; risultato: Record<string, unknown> | null; errore: string | null; created_at: string };

async function leggi(admin: SupabaseClient, id: string, utente?: string): Promise<Riga> {
  if (!ID.test(id)) throw new HttpError(400, "analisi_id mancante");
  let q = admin.from("los_analisi").select("*").eq("id", id);
  if (utente) q = q.eq("cliente_id", utente);
  const { data, error } = await q.maybeSingle();
  if (error) throw new Error(`los_analisi: ${error.message}`);
  if (!data) throw new HttpError(404, "Analisi non trovata.");
  return data as Riga;
}

async function segna(admin: SupabaseClient, id: string, campi: Record<string, unknown>) {
  const { error } = await admin.from("los_analisi").update(campi).eq("id", id);
  if (error) throw new Error(`los_analisi update: ${error.message}`);
}

async function segreto(admin: SupabaseClient, slug: string): Promise<Documento> {
  const d = await ultimo(admin, slug);
  if (!d || d.tipo !== "segreto") throw new HttpError(409, `Manca il documento ${slug}: pubblicalo prima con \`los pubblica\`.`);
  return d;
}

const attesa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const cartella = (r: { cliente_id: string; id: string }) => `analisi/${r.cliente_id}/${r.id}`;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** La fase dopo parte in una NUOVA chiamata della funzione (tempo pieno per ogni fase), anche se la pagina è chiusa. */
async function prossimaFase(id: string) {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/los-editors`, {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("CRON_SECRET") ?? ""}`, "Content-Type": "application/json" },
    body: JSON.stringify({ azione: "analisi_continua", analisi_id: id }),
  });
  if (!r.ok) throw new Error(`fase successiva non partita (${r.status})`);
}

// ---------------------------------------------------------------------------- 1. avvia (dalla pagina)
const ESTENSIONI: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
export const MAX_VIDEO = 80 * 1024 * 1024;

/**
 * La pagina ha già misurato il video nel browser (tagli fotogramma per fotogramma, fogli di fotogrammi, copertina):
 * qui si crea la riga e si danno i link firmati per caricare tutto in `analisi/<cliente>/<id>/`.
 */
export async function avvia(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  if (!HAS_GEMINI) throw new HttpError(503, "L'analisi dei video non è configurata (manca la chiave Gemini).");
  const nome = testo(b.nome, 60);
  if (nome.length < 2) throw new HttpError(400, "Dai un nome allo stile (2–60 caratteri).");
  const durata = Number(b.durata);
  if (!Number.isFinite(durata) || durata < 3 || durata > 1800) throw new HttpError(400, "Il video deve durare almeno 3 secondi.");
  const tipo = typeof b.tipo === "string" ? b.tipo : "";
  if (!ESTENSIONI[tipo]) throw new HttpError(400, "Formato non supportato: carica un MP4, MOV o WEBM.");
  const dimensione = Number(b.dimensione);
  if (!Number.isFinite(dimensione) || dimensione <= 0 || dimensione > MAX_VIDEO) throw new HttpError(400, "Il video supera 80 MB: esportalo più leggero (1080p o meno) e riprova.");
  const fogli = Math.round(Number(b.fogli));
  if (!Number.isFinite(fogli) || fogli < 1 || fogli > MAX_IMMAGINI) throw new HttpError(400, `fogli: da 1 a ${MAX_IMMAGINI}`);
  const misure = b.misure && typeof b.misure === "object" ? b.misure : {};
  if (JSON.stringify(misure).length > 30_000) throw new HttpError(400, "misure troppo grandi");

  const da = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("los_analisi").select("id", { count: "exact", head: true }).eq("cliente_id", utente).gte("created_at", da);
  if ((count ?? 0) >= MAX_AL_GIORNO) throw new HttpError(429, `Puoi creare al massimo ${MAX_AL_GIORNO} stili al giorno: riprova domani.`);

  const ingresso = {
    durata: Math.round(Math.min(durata, MAX_ANALISI) * 100) / 100, durata_file: durata, tipo, dimensione, fogli, misure,
    titolo: testo(b.nome_file, 200), nota: testo(b.nota, 1000), larghezza: numero(b.larghezza, 1, 10000), altezza: numero(b.altezza, 1, 10000),
  };
  const { data, error } = await admin.from("los_analisi").insert({ cliente_id: utente, nome, ingresso }).select("id").single();
  if (error || !data) throw new Error(`los_analisi insert: ${error?.message}`);
  const id = (data as { id: string }).id;
  const dir = cartella({ cliente_id: utente, id });
  const st = admin.storage.from(BUCKET);
  const percorsi = [`${dir}/video.${ESTENSIONI[tipo]}`, `${dir}/copertina.jpg`, ...Array.from({ length: fogli }, (_, i) => `${dir}/foglio-${i + 1}.jpg`)];
  const link = await Promise.all(percorsi.map((p) => st.createSignedUploadUrl(p)));
  const sbagliato = link.find((l) => l.error || !l.data);
  if (sbagliato) throw new Error(`link di caricamento: ${sbagliato.error?.message}`);
  await segna(admin, id, { video: percorsi[0] });
  const url = link.map((l) => l.data!.signedUrl);
  return { analisi_id: id, carica: { video: url[0], copertina: url[1], fogli: url.slice(2) } };
}

/** Tutto caricato: parte il lavoro sul sito (Gemini, poi l'analista). */
export async function parti(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const r = await leggi(admin, String(b.analisi_id ?? ""), utente);
  if (r.stato !== "caricamento") throw new HttpError(409, `Analisi già ${r.stato}.`);
  const { data: files } = await admin.storage.from(BUCKET).list(cartella(r), { limit: 20 });
  const nomi = new Set((files ?? []).map((f) => f.name));
  if (!r.video || !nomi.has(r.video.split("/").pop()!)) throw new HttpError(409, "Il video non è arrivato: ricaricalo.");
  const domanda = await segreto(admin, "analista/gemini");
  await segna(admin, r.id, { stato: "guarda" });
  inSottofondo(faseGuarda(admin, r, domanda));
  return { stato: "guarda" };
}

// ---------------------------------------------------------------------------- 2. Gemini trascrive, guarda e ascolta
const MAX_ANALISI = 180;
type RispostaG = Record<string, unknown> & { error?: { message?: string } };
async function gemini(metodo: string, url: string, corpo?: unknown): Promise<{ ok: boolean; status: number; j: RispostaG }> {
  const r = await fetch(url, {
    method: metodo,
    headers: { "x-goog-api-key": GEMINI_KEY, ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  const j = (await r.json().catch(() => ({}))) as RispostaG;
  return { ok: r.ok, status: r.status, j };
}

async function caricaSuGemini(bytes: ArrayBuffer, nome: string, tipo: string): Promise<{ name: string; uri: string; mime: string }> {
  const start = await fetch(`${GAPI}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": GEMINI_KEY, "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength), "X-Goog-Upload-Header-Content-Type": tipo, "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: nome } }),
  });
  const url = start.headers.get("x-goog-upload-url");
  if (!start.ok || !url) throw new Error(`caricamento su Gemini non avviato (${start.status})`);
  const up = await fetch(url, { method: "POST", headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" }, body: bytes });
  const j = (await up.json().catch(() => ({}))) as { file?: { name?: string; uri?: string; mimeType?: string; state?: string } };
  if (!up.ok || !j.file?.name || !j.file.uri) throw new Error(`caricamento su Gemini non riuscito (${up.status})`);
  let stato = j.file.state;
  for (let i = 0; i < 40 && stato !== "ACTIVE"; i++) {
    await attesa(3000);
    const g = await gemini("GET", `${GAPI}/v1beta/${j.file.name}`);
    stato = String(g.j.state ?? "");
    if (stato === "FAILED") throw new Error("Gemini non ha accettato il video.");
  }
  if (stato !== "ACTIVE") throw new Error("Gemini ci mette troppo a preparare il video.");
  return { name: j.file.name, uri: j.file.uri, mime: j.file.mimeType ?? tipo };
}

/** Una domanda a Gemini sul video (in background da Google, con ripiego sui modelli). */
async function chiediGemini(video: Record<string, unknown>, domanda: string, json: boolean, scadenza: number) {
  const corpo: Record<string, unknown> = { input: [video, { type: "text", text: domanda }], background: true };
  if (json) corpo.response_format = { type: "text", mime_type: "application/json" };
  let out: RispostaG | null = null;
  for (const m of MODELLI_GEMINI) {
    for (let t = 0; t < 2 && !out; t++) {
      const g = await gemini("POST", `${GAPI}/v1beta/interactions`, { ...corpo, model: m });
      if (g.ok) out = g.j;
      else if ([429, 500, 503, 504].includes(g.status)) await attesa(4000 * (t + 1));
      else throw new Error(`Gemini ${g.status}: ${g.j.error?.message ?? "errore"}`);
    }
    if (out) break;
  }
  if (!out) throw new Error("Gemini è sovraccarico: riprova tra qualche minuto");
  while (["in_progress", "queued"].includes(String(out.status)) && Date.now() < scadenza) {
    await attesa(4000);
    const g = await gemini("GET", `${GAPI}/v1beta/interactions/${out.id}`);
    if (!g.ok) throw new Error(`Gemini ${g.status}: ${g.j.error?.message ?? "errore"}`);
    out = g.j;
  }
  if (out.status !== "completed") throw new Error(out.status === "in_progress" ? "Gemini ci mette troppo: riprova con un video più corto" : `Gemini ha chiuso con stato ${out.status}`);
  const steps = (out.steps ?? []) as { type?: string; content?: { text?: string }[] }[];
  const testoOut = steps.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).map((c) => c.text ?? "").join("");
  const uso = (out.usage ?? {}) as Record<string, number>;
  return { testo: testoOut, tokenIn: uso.total_input_tokens ?? 0, tokenOut: (uso.total_output_tokens ?? 0) + (uso.total_thought_tokens ?? 0), modello: String(out.model ?? "") };
}

const DOMANDA_TRASCRIZIONE = `Trascrivi parola per parola tutto il parlato di questo video, nella lingua in cui è detto (non tradurre).
Rispondi SOLO con JSON: {"lingua":"<codice ISO, es. it>","righe":[{"s":<secondo d'inizio, al decimo>,"testo":"<frase breve, max 14 parole>"}]}
Una riga per frase o pezzo di frase, nell'ordine, con il secondo in cui comincia. Se nel video non si parla: {"lingua":"","righe":[]}.`;

async function faseGuarda(admin: SupabaseClient, r: Riga, domanda: Documento) {
  const inizio = Date.now();
  const scadenza = inizio + 330_000;
  let file: { name: string; uri: string; mime: string } | null = null;
  try {
    const { data: blob, error } = await admin.storage.from(BUCKET).download(r.video!);
    if (error || !blob) throw new Error("il video non è arrivato sul sito: ricaricalo");
    file = await caricaSuGemini(await blob.arrayBuffer(), r.id, String(r.ingresso.tipo ?? "video/mp4"));
    const fino = Number(r.ingresso.durata);
    const video: Record<string, unknown> = { type: "video", uri: file.uri, mime_type: file.mime };
    if (Number(r.ingresso.durata_file) > fino + 1) video.processing = { type: "static", end_offset: `${Math.floor(fino)}s` };

    // a) la trascrizione con i tempi (prima, perché guida la descrizione)
    const tr = await chiediGemini(video, DOMANDA_TRASCRIZIONE, true, scadenza);
    let lingua = "", righe: { s: number; testo: string }[] = [];
    try {
      const j = JSON.parse(tr.testo.replace(/^```(json)?|```$/g, "")) as { lingua?: string; righe?: { s?: number; testo?: string }[] };
      lingua = testo(j.lingua, 8);
      righe = (j.righe ?? []).map((x) => ({ s: Number(x.s), testo: testo(x.testo, 200) })).filter((x) => Number.isFinite(x.s) && x.testo).slice(0, 600);
    } catch { /* senza trascrizione si va avanti: lo stile si fa lo stesso dalle immagini */ }
    const trascrizione = righe.map((x) => `[${mmss(x.s)}] ${x.testo}`).join("\n");

    // b) cosa si vede e si sente, con la trascrizione come guida
    const desc = await chiediGemini(video, `${trascrizione ? `Trascrizione del video con i tempi, come guida per capire il senso di ogni immagine:\n${trascrizione}\n\n` : ""}${domanda.testo}`, false, scadenza);
    if (desc.testo.length < 300) throw new Error("Gemini ha risposto troppo poco");
    await segna(admin, r.id, {
      stato: "guardato", gemini: desc.testo.slice(0, 120_000),
      ingresso: { ...r.ingresso, trascrizione, lingua, gemini_token: { in: tr.tokenIn + desc.tokenIn, out: tr.tokenOut + desc.tokenOut, modello: desc.modello, secondi: Math.round((Date.now() - inizio) / 1000) } },
    });
  } catch (e) {
    await segna(admin, r.id, { stato: "errore", errore: `Gemini: ${e instanceof Error ? e.message : "errore"}`.slice(0, 480) }).catch(() => {});
    return;
  } finally {
    if (file) await gemini("DELETE", `${GAPI}/v1beta/${file.name}`).catch(() => {});
    if (r.video) await admin.storage.from(BUCKET).remove([r.video]).catch(() => {});
  }
  await prossimaFase(r.id).catch((e) => segna(admin, r.id, { stato: "errore", errore: String(e instanceof Error ? e.message : e).slice(0, 480) }));
}

// ---------------------------------------------------------------------------- 3. l'analista scrive lo stile
const MAX_IMMAGINI = 8;

/** Chiamata interna (CRON_SECRET): parte la scrittura dello stile in una funzione nuova. */
export async function continua(admin: SupabaseClient, b: Record<string, unknown>) {
  const r = await leggi(admin, String(b.analisi_id ?? ""));
  if (r.stato !== "guardato" || !r.gemini) throw new HttpError(409, `Analisi ${r.stato}: niente da scrivere.`);
  const docs = [await segreto(admin, "analista/stile"), await segreto(admin, "logica"), await segreto(admin, "stile/retention")];
  await segna(admin, r.id, { stato: "scrive" });
  inSottofondo(faseScrivi(admin, r, docs));
  return { stato: "scrive" };
}

const slugDi = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "stile";

function base64(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

async function faseScrivi(admin: SupabaseClient, r: Riga, docs: Documento[]) {
  const utente = r.cliente_id;
  const dir = cartella(r);
  const fogli = Array.from({ length: Number(r.ingresso.fogli ?? 0) }, (_, i) => `${dir}/foglio-${i + 1}.jpg`);
  try {
    const immagini: Blocco[] = [];
    for (const [i, p] of fogli.entries()) {
      const { data } = await admin.storage.from(BUCKET).download(p);
      if (!data) continue;
      const buf = await data.arrayBuffer();
      if (buf.byteLength > 3_500_000) continue;
      immagini.push(bloccoTesto(`Foglio ${i + 1} (${i === 0 ? "una immagine per inquadratura, col tempo" : "fotogrammi a passo fisso, col tempo"}):`));
      immagini.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64(buf) } });
    }
    const ing = r.ingresso;
    const sys = system(
      "Sei l'«analista» di Los-editors, lo strumento di montaggio di Wesley Caicedo: da un video di riferimento destrutturato scrivi uno stile nuovo che il regista applicherà con il motore retention, seguendo il METODO. «stile/retention» è l'esempio di come è fatto un documento di stile e di come si usano gli elementi del motore.",
      docs,
    );
    const set = impronta(docs.map((d) => d.testo));
    const base: Blocco[] = [
      ...immagini,
      bloccoTesto(`NOME DELLO STILE: ${r.nome}
${ing.nota ? `COSA PIACE DEL VIDEO A CHI L'HA SCELTO: ${ing.nota}\n` : ""}VIDEO DI RIFERIMENTO: ${ing.titolo || "senza titolo"} — analizzati ${ing.durata} s, ${ing.larghezza ?? "?"}×${ing.altezza ?? "?"}, lingua ${ing.lingua || "?"}

<misure del ritmo (tagli contati fotogramma per fotogramma)>
${JSON.stringify(ing.misure, null, 1)}
</misure del ritmo>

<trascrizione con i tempi>
${String(ing.trascrizione ?? "").slice(0, 30_000) || "(nessun parlato)"}
</trascrizione con i tempi>

<descrizione di Gemini, che ha guardato e ascoltato il video (da verificare sui fogli)>
${r.gemini}
</descrizione di Gemini>

<catalogo del motore: il piano che il regista scriverà ha questa forma, con questi fondi ed elementi>
${formaRetention(60, true)}
</catalogo del motore>

Rispondi SOLO con un oggetto JSON (niente testo prima o dopo):
{
  "descrizione": "<per la scheda dello stile: cosa fa questo stile, 1–3 frasi, max 500 caratteri, senza nomi del riferimento>",
  "durata": "<durata tipica, es. 30–45 secondi>",
  "serve": ["<cosa serve per fare un video in questo stile, max 4 voci>"],
  "documento": "<il documento dello stile in Markdown, con le sezioni del METODO, 2.500–7.000 caratteri>",
  "aspetto": ${FORMA_ASPETTO},
  "preso_dal_video": ["<6–10 righe brevi: cosa hai preso dal riferimento (ritmo misurato, gancio, struttura, chi parla, testi, suono) e cosa hai cambiato perché contrario alla logica>"],
  "da_costruire": [{ "cosa": "<una cosa del riferimento che il motore non sa fare>", "al_posto": "<cosa usa lo stile intanto>" }],
  "copione": "<il copione-modello in Markdown: pezzi con i tempi e la formula di ognuno, in astratto>"
}`),
    ];
    let correzione = "";
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? [...base, bloccoTesto(`La versione precedente non andava: ${correzione}\nRifalla tutta.`)] : base,
        maxTokens: 16000,
        tag: "los-editors:analisi-stile",
        utente,
        model: MODELLO,
        effort: "medium",
        timeoutMs: 300_000,
        riserva: { model: ANTHROPIC_MODEL },
      });
      const o = (risposta ? estraiOggetto(risposta) : null) as Record<string, unknown> | null;
      if (!o) { correzione = "la risposta non è un JSON leggibile"; continue; }
      const documento = testo(o.documento, 14_000);
      const descrizione = testo(o.descrizione, 600);
      const preso = (Array.isArray(o.preso_dal_video) ? o.preso_dal_video : []).map((x) => testo(x, 240)).filter(Boolean).slice(0, 12);
      const daCostruire = (Array.isArray(o.da_costruire) ? o.da_costruire : []).map((x) => {
        const d = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        const cosa = testo(d.cosa, 200);
        return cosa ? { cosa, al_posto: testo(d.al_posto, 200) } : null;
      }).filter((x): x is { cosa: string; al_posto: string } => !!x).slice(0, 10);
      const copione = testo(o.copione, 6000);
      const errori: string[] = [];
      if (documento.length < 1500) errori.push("il documento dello stile è troppo corto (servono 2.500–7.000 caratteri con tutte le sezioni)");
      if (!descrizione) errori.push("manca la descrizione");
      if (fughe([descrizione, copione, ...preso, ...daCostruire.flatMap((d) => [d.cosa, d.al_posto])], set).length) errori.push("contiene frasi copiate dal metodo: scrivi tutto con parole tue");
      if (errori.length) { correzione = errori.join("; "); continue; }

      const aspetto = validaAspetto(o.aspetto);
      const slug = `${slugDi(r.nome)}-${r.id.slice(0, 4)}`;
      const docSlug = `stile/c-${utente.slice(0, 8)}/${slug}`;
      const { error: e1 } = await admin.from("los_documenti").insert({ slug: docSlug, versione: 1, tipo: "segreto", titolo: `Stile «${r.nome}» (da un video)`, testo: documento, creato_da: utente });
      if (e1) throw new Error(`los_documenti: ${e1.message}`);
      const { error: e2 } = await admin.from("los_stili").insert({
        slug, nome: r.nome, descrizione, formato: "9:16", durata: testo(o.durata, 40) || null,
        serve: (Array.isArray(o.serve) ? o.serve : []).map((x) => testo(x, 80)).filter(Boolean).slice(0, 6),
        video: null, copertina: `${dir}/copertina.jpg`, richiesta: `Fammi questo video nel mio stile «${r.nome}» di Los-editors: `.slice(0, 400),
        stato: "in_prova", ordine: 100, cliente_id: utente, motore: "retention", documento: docSlug, aspetto,
        origine: { analisi_id: r.id, titolo: ing.titolo || null, durata: ing.durata },
      });
      if (e2) throw new Error(`los_stili: ${e2.message}`);
      const risultato = { slug, nome: r.nome, descrizione, durata: testo(o.durata, 40), aspetto, preso_dal_video: preso, da_costruire: daCostruire, copione, caratteri_documento: documento.length };
      await segna(admin, r.id, { stato: "pronto", risultato, stile_slug: slug });
      await admin.storage.from(BUCKET).remove(fogli).catch(() => {});
      return;
    }
    await segna(admin, r.id, { stato: "errore", errore: `stile non valido: ${correzione}`.slice(0, 480) });
  } catch (e) {
    await segna(admin, r.id, { stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------- 4. stato ed elenco (per la pagina)
const pubblica = (r: Riga) => ({
  analisi_id: r.id, nome: r.nome, stato: r.stato, errore: r.errore, creata: r.created_at,
  risultato: r.stato === "pronto" ? r.risultato : null,
});

export async function statoAnalisi(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  return pubblica(await leggi(admin, String(b.analisi_id ?? ""), utente));
}

/** Le analisi delle ultime 48 ore (quelle in corso e quelle appena finite). */
export async function elencoAnalisi(admin: SupabaseClient, utente: string) {
  const da = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data, error } = await admin.from("los_analisi").select("*").eq("cliente_id", utente).gte("created_at", da).order("created_at", { ascending: false }).limit(10);
  if (error) throw new Error(`los_analisi: ${error.message}`);
  return { analisi: ((data ?? []) as Riga[]).map(pubblica) };
}
