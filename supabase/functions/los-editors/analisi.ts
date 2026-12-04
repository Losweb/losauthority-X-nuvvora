/**
 * Stile da un video (Los-editors, 04/12/2026; Wesley: «vorrei installare anche la capacità di creare lo stile grazie
 * a un video caricato, come già facevamo con l'analista»). Scelte di Wesley: lo stile che ne esce = regole + aspetto
 * sopra il motore retention; il video lo guardano Gemini e Claude QUI, così il metodo dell'analista non esce.
 *
 * Giro (lo guida la CLI `los stile da-video`):
 *   1. analisi_avvia   misure del PC (tagli, trascrizione) → riga `los_analisi` + link firmati per caricare video e copertina
 *   2. analisi_guarda  in sottofondo: Gemini guarda e ascolta il video (domanda = documento segreto `analista/gemini`)
 *   3. analisi_scrivi  in sottofondo: Claude, con fotogrammi + misure + risposta di Gemini e il metodo (`analista/stile`,
 *                      `logica`, `stile/retention` come esempio), scrive lo stile → `los_documenti` (segreto) + `los_stili`
 *   4. analisi_stato   a che punto è; a lavoro finito il riassunto (mai il documento dello stile)
 * Il video caricato si cancella appena Gemini l'ha guardato; anche il file su Google si cancella subito.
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

async function riga(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const id = typeof b.analisi_id === "string" ? b.analisi_id : "";
  if (!ID.test(id)) throw new HttpError(400, "analisi_id mancante");
  const { data, error } = await admin.from("los_analisi").select("*").eq("id", id).eq("cliente_id", utente).maybeSingle();
  if (error) throw new Error(`los_analisi: ${error.message}`);
  if (!data) throw new HttpError(404, "Analisi non trovata.");
  return data as { id: string; nome: string; stato: string; ingresso: Record<string, unknown>; video: string | null; gemini: string | null; risultato: Record<string, unknown> | null; errore: string | null };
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

// ---------------------------------------------------------------------------- 1. avvia
export async function avvia(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  if (!HAS_GEMINI) throw new HttpError(503, "L'analisi dei video non è configurata (manca la chiave Gemini).");
  const nome = testo(b.nome, 60);
  if (nome.length < 2) throw new HttpError(400, "nome: il nome dello stile (2–60 caratteri)");
  const durata = Number(b.durata);
  if (!Number.isFinite(durata) || durata < 3 || durata > 200) throw new HttpError(400, "durata: da 3 a 200 secondi (taglia il video con --da/--a)");
  const trascrizione = testo(b.trascrizione, 40_000);
  const misure = b.misure && typeof b.misure === "object" ? b.misure : {};
  if (JSON.stringify(misure).length > 30_000) throw new HttpError(400, "misure troppo grandi");

  const da = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("los_analisi").select("id", { count: "exact", head: true }).eq("cliente_id", utente).gte("created_at", da);
  if ((count ?? 0) >= MAX_AL_GIORNO) throw new HttpError(429, `Limite di ${MAX_AL_GIORNO} analisi in 24 ore raggiunto.`);

  const ingresso = {
    durata, trascrizione, misure, lingua: testo(b.lingua, 8), titolo: testo(b.titolo, 200), nota: testo(b.nota, 1000),
    larghezza: numero(b.larghezza, 1, 10000), altezza: numero(b.altezza, 1, 10000),
  };
  const { data, error } = await admin.from("los_analisi").insert({ cliente_id: utente, nome, ingresso }).select("id").single();
  if (error || !data) throw new Error(`los_analisi insert: ${error?.message}`);
  const id = (data as { id: string }).id;
  const cartella = `analisi/${utente}/${id}`;
  const st = admin.storage.from(BUCKET);
  const [v, c] = await Promise.all([st.createSignedUploadUrl(`${cartella}/video.mp4`), st.createSignedUploadUrl(`${cartella}/copertina.jpg`)]);
  if (v.error || c.error || !v.data || !c.data) throw new Error(`link di caricamento: ${v.error?.message ?? c.error?.message}`);
  await segna(admin, id, { video: `${cartella}/video.mp4` });
  return { analisi_id: id, carica: { video: v.data.signedUrl, copertina: c.data.signedUrl } };
}

// ---------------------------------------------------------------------------- 2. Gemini guarda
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

async function caricaSuGemini(bytes: ArrayBuffer, nome: string): Promise<{ name: string; uri: string; mime: string }> {
  const start = await fetch(`${GAPI}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": GEMINI_KEY, "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength), "X-Goog-Upload-Header-Content-Type": "video/mp4", "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: nome } }),
  });
  const url = start.headers.get("x-goog-upload-url");
  if (!start.ok || !url) throw new Error(`Gemini: caricamento non avviato (${start.status})`);
  const up = await fetch(url, { method: "POST", headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" }, body: bytes });
  const j = (await up.json().catch(() => ({}))) as { file?: { name?: string; uri?: string; mimeType?: string; state?: string } };
  if (!up.ok || !j.file?.name || !j.file.uri) throw new Error(`Gemini: caricamento non riuscito (${up.status})`);
  let stato = j.file.state;
  for (let i = 0; i < 40 && stato !== "ACTIVE"; i++) {
    await attesa(3000);
    const g = await gemini("GET", `${GAPI}/v1beta/${j.file.name}`);
    stato = String(g.j.state ?? "");
    if (stato === "FAILED") throw new Error("Gemini non ha accettato il video.");
  }
  if (stato !== "ACTIVE") throw new Error("Gemini ci mette troppo a preparare il video.");
  return { name: j.file.name, uri: j.file.uri, mime: j.file.mimeType ?? "video/mp4" };
}

export async function guarda(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const r = await riga(admin, utente, b);
  if (r.stato !== "caricamento") throw new HttpError(409, `Analisi già ${r.stato}.`);
  const domanda = await segreto(admin, "analista/gemini");
  await segna(admin, r.id, { stato: "guarda" });
  inSottofondo(lavoroGuarda(admin, r, domanda));
  return { stato: "guarda" };
}

async function lavoroGuarda(admin: SupabaseClient, r: Awaited<ReturnType<typeof riga>>, domanda: Documento) {
  let file: { name: string; uri: string; mime: string } | null = null;
  try {
    const { data: blob, error } = await admin.storage.from(BUCKET).download(r.video!);
    if (error || !blob) throw new Error("il video non è arrivato sul sito: ricaricalo");
    file = await caricaSuGemini(await blob.arrayBuffer(), r.id);
    const tr = String(r.ingresso.trascrizione ?? "");
    const prompt = `${tr ? `Trascrizione del video con i tempi, come guida per capire il senso di ogni immagine:\n${tr}\n\n` : ""}${domanda.testo}`;
    const corpo = { input: [{ type: "video", uri: file.uri, mime_type: file.mime }, { type: "text", text: prompt }], background: true };
    let out: RispostaG | null = null;
    for (const m of MODELLI_GEMINI) {
      for (let t = 0; t < 2 && !out; t++) {
        const g = await gemini("POST", `${GAPI}/v1beta/interactions`, { ...corpo, model: m });
        if (g.ok) out = g.j;
        else if ([429, 500, 503, 504].includes(g.status)) await attesa(5000 * (t + 1));
        else throw new Error(`Gemini ${g.status}: ${g.j.error?.message ?? "errore"}`);
      }
      if (out) break;
    }
    if (!out) throw new Error("Gemini è sovraccarico: riprova tra qualche minuto");
    const inizio = Date.now();
    while (["in_progress", "queued"].includes(String(out.status)) && Date.now() - inizio < 300_000) {
      await attesa(5000);
      const g = await gemini("GET", `${GAPI}/v1beta/interactions/${out.id}`);
      if (!g.ok) throw new Error(`Gemini ${g.status}: ${g.j.error?.message ?? "errore"}`);
      out = g.j;
    }
    if (out.status !== "completed") throw new Error(`Gemini ha chiuso con stato ${out.status}`);
    const steps = (out.steps ?? []) as { type?: string; content?: { text?: string }[] }[];
    const risposta = steps.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).map((c) => c.text ?? "").join("");
    if (risposta.length < 300) throw new Error("Gemini ha risposto troppo poco");
    const uso = (out.usage ?? {}) as Record<string, unknown>;
    await segna(admin, r.id, {
      stato: "guardato", gemini: risposta.slice(0, 120_000),
      ingresso: { ...r.ingresso, gemini_token: { in: uso.total_input_tokens ?? null, out: uso.total_output_tokens ?? null, modello: out.model ?? null } },
    });
  } catch (e) {
    await segna(admin, r.id, { stato: "errore", errore: `Gemini: ${e instanceof Error ? e.message : "errore"}`.slice(0, 480) }).catch(() => {});
  } finally {
    if (file) await gemini("DELETE", `${GAPI}/v1beta/${file.name}`).catch(() => {});
    if (r.video) await admin.storage.from(BUCKET).remove([r.video]).catch(() => {});
  }
}

// ---------------------------------------------------------------------------- 3. Claude scrive lo stile
const MAX_IMMAGINI = 8;
const MAX_BASE64 = 900_000;

export async function scrivi(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const r = await riga(admin, utente, b);
  if (!r.gemini || !["guardato", "errore"].includes(r.stato)) throw new HttpError(409, r.stato === "guarda" ? "Gemini sta ancora guardando il video." : `Analisi ${r.stato}: non si può scrivere lo stile.`);
  const immagini = Array.isArray(b.immagini) ? b.immagini : [];
  if (immagini.length > MAX_IMMAGINI) throw new HttpError(400, `immagini: al massimo ${MAX_IMMAGINI}`);
  const blocchi: Blocco[] = [];
  immagini.forEach((im: unknown, i: number) => {
    const o = (im && typeof im === "object" ? im : {}) as { nome?: unknown; base64?: unknown };
    const data = typeof o.base64 === "string" ? o.base64 : "";
    if (!data || data.length > MAX_BASE64 || !/^[A-Za-z0-9+/=]+$/.test(data)) throw new HttpError(400, `immagine ${i + 1}: JPEG base64 mancante o oltre 650 KB`);
    blocchi.push(bloccoTesto(`Foglio ${i + 1} (${testo(o.nome, 120) || "fotogrammi"}):`));
    blocchi.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } });
  });
  const docs = [await segreto(admin, "analista/stile"), await segreto(admin, "logica"), await segreto(admin, "stile/retention")];
  await segna(admin, r.id, { stato: "scrive", errore: null });
  inSottofondo(lavoroScrivi(admin, utente, r, docs, blocchi));
  return { stato: "scrive" };
}

const slugDi = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "stile";

async function lavoroScrivi(admin: SupabaseClient, utente: string, r: Awaited<ReturnType<typeof riga>>, docs: Documento[], immagini: Blocco[]) {
  try {
    const ing = r.ingresso;
    const sys = system(
      "Sei l'«analista» di Los-editors, lo strumento di montaggio di Wesley Caicedo: da un video di riferimento destrutturato scrivi uno stile nuovo che il regista applicherà con il motore retention, seguendo il METODO. «stile/retention» è l'esempio di come è fatto un documento di stile e di come si usano gli elementi del motore.",
      docs,
    );
    const set = impronta(docs.map((d) => d.testo));
    const base: Blocco[] = [
      ...immagini,
      bloccoTesto(`NOME DELLO STILE: ${r.nome}
${ing.nota ? `COSA PIACE DEL VIDEO A CHI L'HA SCELTO: ${ing.nota}\n` : ""}VIDEO DI RIFERIMENTO: ${ing.titolo || "senza titolo"} — ${ing.durata} s, ${ing.larghezza ?? "?"}×${ing.altezza ?? "?"}, lingua ${ing.lingua || "?"}

<misure del computer (tagli al fotogramma)>
${JSON.stringify(ing.misure, null, 1)}
</misure del computer (tagli al fotogramma)>

<trascrizione con i tempi>
${String(ing.trascrizione ?? "").slice(0, 30_000)}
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
        timeoutMs: 330_000,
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
      const trovate = fughe([descrizione, copione, ...preso, ...daCostruire.flatMap((d) => [d.cosa, d.al_posto])], set);
      if (trovate.length) errori.push("contiene frasi copiate dal metodo: scrivi tutto con parole tue");
      if (errori.length) { correzione = errori.join("; "); continue; }

      const aspetto = validaAspetto(o.aspetto);
      const slug = `${slugDi(r.nome)}-${r.id.slice(0, 4)}`;
      const docSlug = `stile/c-${utente.slice(0, 8)}/${slug}`;
      const { error: e1 } = await admin.from("los_documenti").insert({ slug: docSlug, versione: 1, tipo: "segreto", titolo: `Stile «${r.nome}» (da un video)`, testo: documento, creato_da: utente });
      if (e1) throw new Error(`los_documenti: ${e1.message}`);
      const cop = r.video ? r.video.replace(/video\.mp4$/, "copertina.jpg") : null;
      const { error: e2 } = await admin.from("los_stili").insert({
        slug, nome: r.nome, descrizione, formato: "9:16", durata: testo(o.durata, 40) || null,
        serve: (Array.isArray(o.serve) ? o.serve : []).map((x) => testo(x, 80)).filter(Boolean).slice(0, 6),
        video: null, copertina: cop, richiesta: `Fammi questo video nel mio stile «${r.nome}» di Los-editors: `.slice(0, 400),
        stato: "in_prova", ordine: 100, cliente_id: utente, motore: "retention", documento: docSlug, aspetto,
        origine: { analisi_id: r.id, titolo: ing.titolo || null, durata: ing.durata },
      });
      if (e2) throw new Error(`los_stili: ${e2.message}`);
      const risultato = { slug, nome: r.nome, descrizione, durata: testo(o.durata, 40), aspetto, preso_dal_video: preso, da_costruire: daCostruire, copione, caratteri_documento: documento.length };
      await segna(admin, r.id, { stato: "pronto", risultato, stile_slug: slug });
      return;
    }
    await segna(admin, r.id, { stato: "errore", errore: `stile non valido: ${correzione}`.slice(0, 480) });
  } catch (e) {
    await segna(admin, r.id, { stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------- 4. stato
export async function statoAnalisi(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const r = await riga(admin, utente, b);
  return { stato: r.stato, errore: r.errore, risultato: r.stato === "pronto" ? r.risultato : null, guardato: !!r.gemini };
}
