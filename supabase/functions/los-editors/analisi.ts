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
import { type Blocco, bloccoTesto, streamAnthropicText } from "../_shared/anthropic.ts";
import { estraiOggetto } from "../_shared/json.ts";
import { inSottofondo } from "../_shared/fondamenta-cliente.ts";
import { ultimo, type Documento } from "./documenti.ts";
import { formaRetention, validaPermessi } from "./retention.ts";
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

/** Luminanza 0–1 di un #RRGGBB e contrasto WCAG (stesse formule del motore, src/retention/aspetto.tsx). */
function luce(h: string): number {
  const n = parseInt(h.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrasto = (a: string, b: string) => { const x = luce(a), y = luce(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** L'aspetto di uno stile, solo campi noti e valori nei limiti. Vuoto = i valori del motore. */
export function validaAspetto(v: unknown): Record<string, unknown> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const s = (o.sottotitoli && typeof o.sottotitoli === "object" ? o.sottotitoli : {}) as Record<string, unknown>;
  const t = (o.titolo && typeof o.titolo === "object" ? o.titolo : {}) as Record<string, unknown>;
  const b = (o.barra && typeof o.barra === "object" ? o.barra : {}) as Record<string, unknown>;
  const stile = ["ombra", "contorno", "riquadro"].includes(s.stile as string) ? (s.stile as string) : undefined;
  let evidenzaStile = ["colore", "riquadro"].includes(s.evidenza_stile as string) ? (s.evidenza_stile as string) : undefined;
  // parole chiave quasi dello stesso colore del testo (successo in due prove del 04/12/2026): non si distinguono, quindi a riquadro
  const ev = hex(s.evidenza), col = hex(s.colore);
  if (evidenzaStile !== "riquadro" && ev && col && contrasto(ev, col) < 1.8) evidenzaStile = "riquadro";
  const sott = pulito({
    mostra: bool(s.mostra) === false ? false : undefined,
    font: font(s.font), dimensione: numero(s.dimensione, 34, 90), y: numero(s.y, 860, 1400), colore: hex(s.colore),
    evidenza: evidenzaStile === "riquadro" && ev && col && contrasto(ev, col) < 1.8 ? (luce(col) < 0.4 ? "#FFFFFF" : "#111111") : ev,
    evidenza_stile: evidenzaStile, evidenza_fondo: hex(s.evidenza_fondo) ?? (evidenzaStile === "riquadro" && col ? (luce(col) < 0.4 ? col : "#111111") : undefined),
    maiuscolo: bool(s.maiuscolo), parole: numero(s.parole, 1, 4), stile, riquadro: hex(s.riquadro),
  });
  const tit = pulito({
    mostra: bool(t.mostra), font: font(t.font), fondo1: hex(t.fondo1), colore1: hex(t.colore1), fondo2: hex(t.fondo2),
    colore2: hex(t.colore2), ruotato: bool(t.ruotato), maiuscolo: bool(t.maiuscolo),
  });
  const bar = pulito({ mostra: bool(b.mostra), colore: hex(b.colore) });
  const dc = (o.decor && typeof o.decor === "object" ? o.decor : {}) as Record<string, unknown>;
  const decor = pulito({ griglia: bool(dc.griglia) || undefined, foglie: bool(dc.foglie) || undefined, vignetta: bool(dc.vignetta) || undefined, archi: bool(dc.archi) || undefined, tratteggi: bool(dc.tratteggi) || undefined });
  return pulito({
    accento: hex(o.accento), inchiostro: hex(o.inchiostro), fondo: hex(o.fondo), font_titoli: font(o.font_titoli),
    // niente bianco e nero (Wesley, 04/12/2026: «se uno stile mi piace per i colori perché me lo devi fare in bianco e nero»)
    clip: ["desaturato", "caldo", "freddo"].includes(o.clip as string) ? (o.clip as string) : undefined,
    sottotitoli: Object.keys(sott).length ? sott : undefined,
    titolo: Object.keys(tit).length ? tit : undefined,
    barra: Object.keys(bar).length ? bar : undefined,
    // il decor vale solo su un fondo pieno chiaro (il motore lo disegna lì e basta)
    decor: Object.keys(decor).length && hex(o.fondo) ? decor : undefined,
    passaggio: o.passaggio === "camera" ? "camera" : undefined,
    font_corsivo: ["Playfair Display", "Instrument Serif", "Lora"].includes(font(o.font_corsivo) ?? "") ? font(o.font_corsivo) : undefined,
    deriva: o.deriva === true ? true : undefined,
    suoni: suoniAspetto(o.suoni),
  });
}

/** Come suona lo stile quando il regista non scrive gli effetti (05/12/2026): pochi, morbidi, solo su ciò che arriva. */
function suoniAspetto(v: unknown): Record<string, unknown> | undefined {
  const o = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  if (!o) return undefined;
  // solo effetti profondi o click veri: pop morbidi e swish suonano digitali (Wesley, 05/12/2026)
  const entrata = ["nessuno", "pop_deep", "whoosh_deep", "thump", "click_mouse"].includes(o.entrata as string) ? (o.entrata as string) : "pop_deep";
  const solo = (Array.isArray(o.solo) ? o.solo : []).filter((x) => ["pillole", "logo", "pillola", "oggetto", "parola", "variabili", "carte", "scheda", "notifiche", "segui"].includes(x as string)).slice(0, 6) as string[];
  const vol = Number(o.volume), dist = Number(o.distanza);
  return pulito({ entrata, solo: solo.length ? solo : undefined, volume: Number.isFinite(vol) ? Math.min(0.35, Math.max(0.05, vol)) : 0.18, distanza: Number.isFinite(dist) ? Math.min(6, Math.max(1, dist)) : 1.8 });
}

const FORMA_ASPETTO = `{
  "accento": "#rrggbb  (parole evidenziate, barra, contatore, etichette)",
  "inchiostro": "#rrggbb  (il testo sopra l'accento)",
  "fondo": "#rrggbb  (solo se il video ha un fondo pieno di colore dietro testi e schede: prende il posto del clip sfocato dietro gli elementi)",
  "clip": "normale"|"desaturato"|"caldo"|"freddo"  (solo se nel video i clip sono chiaramente trattati così; di base "normale": i clip restano con i loro colori. Mai bianco e nero),
  "font_titoli": "<font delle scritte grafiche>",
  "passaggio": "stacco"|"camera"  ("camera" se nel riferimento tra un'immagine e l'altra la camera scorre nello stesso piano invece di tagliare),
  "suoni": { "entrata": "nessuno"|"pop_deep"|"whoosh_deep"|"thump"|"click_mouse", "solo": ["<i tipi di elemento che suonano quando arrivano: di solito pillole, logo, pillola; MAI ogni oggetto o parola>"], "volume": <0.08–0.3>, "distanza": <secondi minimi tra due effetti, 1.5–3> }  (il suono di base dello stile, preso da come suona il riferimento: se non ha effetti, "entrata": "nessuno"),
  "font_corsivo": "Playfair Display"|"Instrument Serif"|"Lora"  (se il testo è a due livelli: riga piccola in corsivo con grazie + parola grande in grassetto),
  "deriva": <true se la camera non sta mai ferma: zoom o pan lentissimo e continuo>,
  "decor": { "archi": <true se dietro ci sono grandi archi o cerchi grigi con ombra che si muovono>, "tratteggi": <true se ci sono linee curve tratteggiate>, "griglia": <true se il fondo chiaro ha una griglia sottile>, "foglie": <true se ci sono ombre di foglie/piante sfocate negli angoli>, "vignetta": <true se i bordi scuriscono> }  (solo con "fondo"),
  "sottotitoli": { "mostra": <false se il riferimento NON ha sottotitoli che scorrono sotto la voce: il testo a schermo sono parole grandi, titoli o pillole>, "font": "<font>", "dimensione": <altezza in px su 1920, 34–90>, "y": <centro verticale, 860–1400: sopra ci sono titolo e schede del motore>, "colore": "#rrggbb", "evidenza": "#rrggbb", "maiuscolo": <true|false>, "parole": <1–4 parole alla volta>, "stile": "ombra"|"contorno"|"riquadro", "riquadro": "#rrggbb se stile riquadro", "evidenza_stile": "colore"|"riquadro" (le parole chiave solo colorate, o dentro un riquadro pieno), "evidenza_fondo": "#rrggbb del riquadro delle parole chiave" },
  "titolo": { "mostra": <true|false>, "font": "<font>", "fondo1": "#…", "colore1": "#…", "fondo2": "#…", "colore2": "#…", "ruotato": <true|false>, "maiuscolo": <true|false> },
  "barra": { "mostra": <true|false>, "colore": "#…" }
}
Font possibili (scegli il più simile per forma e peso): ${FONT.join(", ")}. Ogni campo è facoltativo: metti solo quello che hai visto.
I sottotitoli passano anche sopra clip e girato: il motore mette da solo un riquadro dietro le parole quando il loro colore non si legge sul fondo di quel momento, e sul fondo «pieno» di una battuta inverte le lettere se serve.
Una battuta con fondo «pieno» (un solo colore, es. nero) è nel catalogo: se il riferimento ha frasi a fondo pieno (rottura, svolta), scrivi nel documento quando usarla e con quale colore.`;

// ---------------------------------------------------------------------------- utilità
function testo(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

type Riga = { id: string; cliente_id: string; nome: string; stato: string; ingresso: Record<string, unknown>; video: string | null; gemini: string | null; risultato: Record<string, unknown> | null; errore: string | null; stile_slug: string | null; created_at: string; updated_at: string };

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

/** Un'analisi finita male toglie il video; fogli e copertina restano (05/12/2026): servono a rifare l'analisi con un metodo
 * migliore senza ricaricare il video. */
async function pulisci(admin: SupabaseClient, r: { cliente_id: string; id: string }) {
  const dir = cartella(r);
  const { data } = await admin.storage.from(BUCKET).list(dir, { limit: 40 });
  const file = (data ?? []).filter((f) => f.name.startsWith("video.")).map((f) => `${dir}/${f.name}`);
  if (file.length) await admin.storage.from(BUCKET).remove(file).catch(() => {});
}

/** Le misure dell'ingegneria inversa in testo leggibile (movimenti della camera, palette, scritte con i tempi). */
export function misureInTesto(m: Record<string, unknown>): string {
  const mov = (m.movimenti as { da: number; a: number; tipo: string; ampiezza: string; velocita: string }[] | undefined) ?? [];
  const pal = (m.palette as { hex: string; quota: number }[] | undefined) ?? [];
  const tst = (m.testi as { testo: string; compare: number; completo: number; sparisce: number; x: number; y: number; h: number; costruito: boolean }[] | undefined) ?? [];
  const parti: string[] = [];
  if (mov.length) parti.push(`MOVIMENTI DELLA CAMERA misurati (tutto il quadro si sposta o si ingrandisce; px su 1080×1920):\n${mov.map((x) => `- ${x.da}–${x.a} s: ${x.tipo} ${x.ampiezza} (${x.velocita})`).join("\n")}`);
  else if (m.passo_fogli) parti.push("MOVIMENTI DELLA CAMERA misurati: nessuno (la camera è ferma; i cambi sono tagli o elementi che si muovono da soli).");
  if (pal.length) parti.push(`PALETTE misurata dai pixel: ${pal.map((x) => `${x.hex} ${x.quota}%`).join(", ")}`);
  if (tst.length) parti.push(`SCRITTE lette con l'OCR (secondo di comparsa → completa → sparisce; y = centro, h = altezza delle lettere in px su 1920; «si costruisce» = compare a pezzi, parola per parola):\n${tst.map((x) => `- ${x.compare}→${x.completo}→${x.sparisce} s «${x.testo}» y ${x.y} h ${x.h}${x.costruito ? " · si costruisce" : ""}`).join("\n")}`);
  return parti.join("\n\n");
}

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
  if (JSON.stringify(misure).length > 150_000) throw new HttpError(400, "misure troppo grandi");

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
  await segreto(admin, "analista/gemini");
  await segna(admin, r.id, { stato: "guarda" });
  inSottofondo(passoGuarda(admin, { ...r, stato: "guarda" }));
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

/*
 * Il lavoro in sottofondo di una funzione viene chiuso dopo ~2,5 minuti (visto il 04/12/2026: «shutdown» a metà della
 * fase), mentre Gemini su un video ci mette anche di più. Quindi niente attese lunghe: Google elabora per conto suo
 * (interazioni «background»), e la funzione fa PASSI BREVI (avvia / controlla), salvando dove è arrivata in
 * `ingresso.g`, poi si richiama da sola (`analisi_continua`) finché la fase è finita. Ogni passo sta sotto i 100 s.
 */
type StatoG = { file?: string; uri?: string; mime?: string; fase?: "trascrizione" | "descrizione"; id?: string; dal?: number; modello?: number; giri?: number; token_in?: number; token_out?: number; motivi?: string[] };
const PASSO_MS = 95_000;
const MAX_GIRI = 30;

async function avviaInterazione(video: Record<string, unknown>, domanda: string, json: boolean, modello: number): Promise<string> {
  const corpo: Record<string, unknown> = { input: [video, { type: "text", text: domanda }], background: true, model: MODELLI_GEMINI[modello % MODELLI_GEMINI.length] };
  if (json) corpo.response_format = { type: "text", mime_type: "application/json" };
  const g = await gemini("POST", `${GAPI}/v1beta/interactions`, corpo);
  if (!g.ok) throw Object.assign(new Error(`Gemini ${g.status}: ${g.j.error?.message ?? "errore"}`), { riprova: [429, 500, 503, 504].includes(g.status) });
  return String(g.j.id);
}

const DOMANDA_TRASCRIZIONE = `Trascrivi parola per parola tutto il parlato di questo video, nella lingua in cui è detto (non tradurre).
Rispondi SOLO con JSON: {"lingua":"<codice ISO, es. it>","righe":[{"s":<secondo d'inizio, al decimo>,"testo":"<frase breve, max 14 parole>"}]}
Una riga per frase o pezzo di frase, nell'ordine, con il secondo in cui comincia. Se nel video non si parla: {"lingua":"","righe":[]}.`;

function videoDi(r: Riga, g: StatoG): Record<string, unknown> {
  const v: Record<string, unknown> = { type: "video", uri: g.uri, mime_type: g.mime };
  const fino = Number(r.ingresso.durata);
  if (Number(r.ingresso.durata_file) > fino + 1) v.processing = { type: "static", end_offset: `${Math.floor(fino)}s` };
  return v;
}

/** Un passo della fase «Gemini guarda»: carica, avvia o controlla; se non ha finito, si richiama. */
async function passoGuarda(admin: SupabaseClient, r: Riga) {
  const inizio = Date.now();
  let g: StatoG = { ...((r.ingresso.g as StatoG) ?? {}) };
  const salva = async (campi: Record<string, unknown> = {}) => {
    r.ingresso = { ...r.ingresso, g };
    await segna(admin, r.id, { ingresso: r.ingresso, ...campi });
  };
  const fallisci = async (msg: string) => {
    if (g.file) await gemini("DELETE", `${GAPI}/v1beta/${g.file}`).catch(() => {});
    await pulisci(admin, r);
    await segna(admin, r.id, { stato: "errore", errore: `Gemini: ${msg}`.slice(0, 480) }).catch(() => {});
  };
  try {
    g.giri = (g.giri ?? 0) + 1;
    if (g.giri > MAX_GIRI) return await fallisci("ci sta mettendo troppo, riprova più tardi");
    await salva(); // segno di vita: un'analisi lenta non va scambiata per ferma
    const domanda = await segreto(admin, "analista/gemini");

    // 1. il video va su Gemini (una volta sola)
    if (!g.file) {
      const { data: blob, error } = await admin.storage.from(BUCKET).download(r.video!);
      if (error || !blob) return await fallisci("il video non è arrivato sul sito, ricaricalo");
      const f = await caricaSuGemini(await blob.arrayBuffer(), r.id, String(r.ingresso.tipo ?? "video/mp4"));
      g = { ...g, file: f.name, uri: f.uri, mime: f.mime, fase: "trascrizione", modello: 0, motivi: [] };
      await salva();
      await admin.storage.from(BUCKET).remove([r.video!]).catch(() => {});
    }

    while (Date.now() - inizio < PASSO_MS) {
      const trascrizione = String(r.ingresso.trascrizione ?? "");
      const testoDomanda = g.fase === "trascrizione"
        ? DOMANDA_TRASCRIZIONE
        : `${trascrizione ? `Trascrizione del video con i tempi, come guida per capire il senso di ogni immagine:\n${trascrizione}\n\n` : ""}${misureInTesto((r.ingresso.misure ?? {}) as Record<string, unknown>) ? `Misure fatte sul video fotogramma per fotogramma (usale e correggile guardando: sono numeri, non interpretazioni):\n${misureInTesto((r.ingresso.misure ?? {}) as Record<string, unknown>)}\n\n` : ""}${domanda.testo}`;
      // 2. avvia la domanda della fase (se non è già partita)
      if (!g.id) {
        if ((g.modello ?? 0) >= MODELLI_GEMINI.length * 2) return await fallisci(`non disponibile ora (${(g.motivi ?? []).join("; ")}), riprova tra qualche minuto`);
        try {
          g.id = await avviaInterazione(videoDi(r, g), testoDomanda, g.fase === "trascrizione", g.modello ?? 0);
          g.dal = Date.now();
        } catch (e) {
          if (!(e as { riprova?: boolean }).riprova) throw e;
          g.motivi = [...(g.motivi ?? []), (e as Error).message].slice(-6);
          g.modello = (g.modello ?? 0) + 1;
        }
        await salva();
        continue;
      }
      // 3. controlla
      const q = await gemini("GET", `${GAPI}/v1beta/interactions/${g.id}`);
      const out = q.j;
      if (q.ok && ["in_progress", "queued"].includes(String(out.status))) {
        // oltre 4 minuti sulla stessa domanda: quel modello è bloccato, si passa al successivo
        if (!g.dal) { g.dal = Date.now(); await salva(); }
        if (Date.now() - g.dal < 240_000) { await attesa(4000); continue; }
        out.status = "bloccata";
      }
      if (!q.ok || out.status !== "completed") {
        const err = (out.errors as { code?: string }[] | undefined)?.[0];
        g.motivi = [...(g.motivi ?? []), `${MODELLI_GEMINI[(g.modello ?? 0) % MODELLI_GEMINI.length]}: ${q.ok ? out.status : q.status}${err?.code ? ` ${err.code}` : ""}`].slice(-6);
        g.modello = (g.modello ?? 0) + 1;
        g.id = undefined;
        g.dal = undefined;
        await salva();
        continue;
      }
      const steps = (out.steps ?? []) as { type?: string; content?: { text?: string }[] }[];
      const risposta = steps.filter((x) => x.type === "model_output").flatMap((x) => x.content ?? []).map((c) => c.text ?? "").join("");
      const uso = (out.usage ?? {}) as Record<string, number>;
      g.token_in = (g.token_in ?? 0) + (uso.total_input_tokens ?? 0);
      g.token_out = (g.token_out ?? 0) + (uso.total_output_tokens ?? 0) + (uso.total_thought_tokens ?? 0);
      if (g.fase === "trascrizione") {
        let lingua = "", righe: { s: number; testo: string }[] = [];
        try {
          const j = JSON.parse(risposta.replace(/^```(json)?|```$/g, "")) as { lingua?: string; righe?: { s?: number; testo?: string }[] };
          lingua = testo(j.lingua, 8);
          righe = (j.righe ?? []).map((x) => ({ s: Number(x.s), testo: testo(x.testo, 200) })).filter((x) => Number.isFinite(x.s) && x.testo).slice(0, 600);
        } catch { /* senza trascrizione si va avanti: lo stile si fa lo stesso dalle immagini */ }
        r.ingresso = { ...r.ingresso, lingua, trascrizione: righe.map((x) => `[${mmss(x.s)}] ${x.testo}`).join("\n") };
        g = { ...g, fase: "descrizione", id: undefined, modello: 0 };
        await salva();
        continue;
      }
      // descrizione pronta: fase finita
      if (risposta.length < 300) return await fallisci("ha risposto troppo poco");
      await gemini("DELETE", `${GAPI}/v1beta/${g.file}`).catch(() => {});
      g = { ...g, id: undefined };
      await salva({ stato: "guardato", gemini: risposta.slice(0, 120_000) });
      await prossimaFase(r.id);
      return;
    }
    await prossimaFase(r.id); // non ha finito in questo passo: il prossimo riprende da qui
  } catch (e) {
    await fallisci(e instanceof Error ? e.message : "errore");
  }
}

// ---------------------------------------------------------------------------- 3. l'analista scrive lo stile
const MAX_IMMAGINI = 16;

/** Chiamata interna (CRON_SECRET): il passo successivo, in una funzione nuova (tempo pieno). */
export async function continua(admin: SupabaseClient, b: Record<string, unknown>) {
  const r = await leggi(admin, String(b.analisi_id ?? ""));
  if (r.stato === "guarda") {
    inSottofondo(passoGuarda(admin, r));
    return { stato: "guarda" };
  }
  if (r.stato !== "guardato" || !r.gemini) throw new HttpError(409, `Analisi ${r.stato}: niente da fare.`);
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
${JSON.stringify({ ...(ing.misure as Record<string, unknown>), movimenti: undefined, palette: undefined, testi: undefined }, null, 1)}
</misure del ritmo>

<misure dell'ingegneria inversa (numeri veri: movimenti della camera, colori, scritte lette; i fogli sono ogni ${(ing.misure as { passo_fogli?: number })?.passo_fogli ?? 0.5} s e l'ultimo foglio, se c'è, ha i ritagli dei testi più grandi per riconoscere il font)>
${misureInTesto((ing.misure ?? {}) as Record<string, unknown>) || "(non disponibili: analisi fatta prima del 5 dicembre)"}
</misure dell'ingegneria inversa>

<trascrizione con i tempi>
${String(ing.trascrizione ?? "").slice(0, 30_000) || "(nessun parlato)"}
</trascrizione con i tempi>

<descrizione di Gemini, che ha guardato e ascoltato il video (da verificare sui fogli)>
${r.gemini}
</descrizione di Gemini>

<catalogo del motore: il piano che il regista scriverà ha questa forma, con questi fondi ed elementi>
${formaRetention(60, true)}
</catalogo del motore>

FEDELTÀ AL RIFERIMENTO (05/12/2026, Wesley: lo stile deve somigliare al video caricato). Lo stile riporta SOLO quello che il riferimento ha. Se il riferimento non mostra video veri (Gemini: 0% di riprese reali, tutto grafica, 3D o illustrazioni), lo stile NON ha clip: niente "clip", "diviso", "girato_con_video", "scheda", e nel documento non scrivi una sezione sui clip se non per dire che non ci sono. Se chi parla non compare mai, niente "girato" né ritaglio e nessuna regola sul volto. Se il riferimento non ha sottotitoli che scorrono, "sottotitoli": false (anche in aspetto) e il testo a schermo si fa con "parola" (la parola gigante) e "pillole". Quello che il riferimento ha e il motore sa fare si usa con l'elemento giusto (parola gigante → "parola"; lista di pillole → "pillole"; oggetti 3D → "oggetto" con posizione "basso" davanti alla "parola"; griglia e ombre di foglie → aspetto.decor), NON con il pezzo più vicino di un altro stile. "permessi" è un vincolo duro per il regista: ciò che non c'è, il regista non potrà usarlo.

Rispondi SOLO con un oggetto JSON (niente testo prima o dopo):
{
  "descrizione": "<per la scheda dello stile: cosa fa questo stile, 1–3 frasi, max 500 caratteri, senza nomi del riferimento>",
  "durata": "<durata tipica, es. 30–45 secondi>",
  "serve": ["<cosa serve per fare un video in questo stile, max 4 voci>"],
  "documento": "<il documento dello stile in Markdown, con le sezioni del METODO, 2.500–7.000 caratteri>",
  "aspetto": ${FORMA_ASPETTO},
  "preso_dal_video": ["<6–10 righe brevi: cosa hai preso dal riferimento (ritmo misurato, gancio, struttura, chi parla, testi, suono) e cosa hai cambiato perché contrario alla logica>"],
  "permessi": { "fondi": ["<solo i fondi del catalogo che il riferimento ha davvero>"], "elementi": ["<solo gli elementi del catalogo che servono a rifare ciò che il riferimento mostra>"], "sottotitoli": <false se il riferimento non ha sottotitoli che scorrono> },
  "scene": [{ "da": <s>, "a": <s>, "detto": "<la frase, breve>", "set": "<fondo e oggetti di contorno>", "oggetto": "<cosa c'è al centro e come entra>", "testo": "<scritte: posto, livelli, come entrano>", "camera": "<movimento e passaggio alla scena dopo, con i numeri misurati>", "profondita": "<cosa sta dietro e cosa davanti>" }],
  "grammatica": "<la logica in Markdown: quando cambia il set, cosa fa la camera per ogni funzione della frase (continua, colpisce, riassume, cambia argomento, elenca), come entrano gli oggetti, dove sta il testo e come entra, quanti livelli di profondità, il suono; con le misure>",
  "ricette": [{ "id": "<id corto, minuscolo-con-trattini>", "cosa": "<il pezzo del riferimento che il motore NON ha>", "perche": "<a cosa serve nel video: quale funzione del discorso>", "come": "<scheda tecnica per costruirlo nel motore: forma, misure in px su 1080×1920, tempi in s, curve, cosa fa nel tempo, cosa resta dopo; abbastanza preciso da rifarlo senza il video>", "libreria": "<la libreria Remotion/React adatta: three.js (@remotion/three), @remotion/motion-blur, @remotion/noise, @remotion/paths, @remotion/lottie, @remotion/layout-utils, solo CSS/SVG…>", "al_posto": "<cosa usa lo stile finché non c'è>", "priorita": "alta"|"media"|"bassa" }],
  "copione": "<il copione-modello in Markdown: pezzi con i tempi e la formula di ognuno, in astratto>"
}`),
    ];
    // Un tentativo per chiamata (il lavoro in sottofondo viene chiuso dopo ~2,5 minuti): se non va, il prossimo
    // tentativo parte in una chiamata nuova con la correzione, al massimo 3 volte.
    const tentativo = Number(ing.scritture ?? 0) + 1;
    let correzione = String(ing.correzione ?? "");
    const riprova = async (motivo: string) => {
      if (tentativo >= 3) { await pulisci(admin, r); await segna(admin, r.id, { stato: "errore", errore: `stile non riuscito: ${motivo}`.slice(0, 480) }); return; }
      await segna(admin, r.id, { stato: "guardato", ingresso: { ...ing, scritture: tentativo, correzione: motivo } });
      await prossimaFase(r.id);
    };
    {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? [...base, bloccoTesto(`La versione precedente non andava: ${correzione}\nRifalla tutta.`)] : base,
        maxTokens: 14000,
        tag: "los-editors:analisi-stile",
        utente,
        model: MODELLO,
        effort: tentativo >= 2 ? "low" : "medium",
        timeoutMs: 125_000,
      });
      const o = (risposta ? estraiOggetto(risposta) : null) as Record<string, unknown> | null;
      if (!o) return await riprova(risposta ? "la risposta non è un JSON leggibile" : "l'analista non ha finito in tempo: scrivi più corto");
      const documento = testo(o.documento, 14_000);
      const descrizione = testo(o.descrizione, 600);
      const preso = (Array.isArray(o.preso_dal_video) ? o.preso_dal_video : []).map((x) => testo(x, 240)).filter(Boolean).slice(0, 12);
      const daCostruire = (Array.isArray(o.da_costruire) ? o.da_costruire : []).map((x) => {
        const d = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        const cosa = testo(d.cosa, 200);
        return cosa ? { cosa, al_posto: testo(d.al_posto, 200) } : null;
      }).filter((x): x is { cosa: string; al_posto: string } => !!x).slice(0, 10);
      const copione = testo(o.copione, 6000);
      const scene = (Array.isArray(o.scene) ? o.scene : []).slice(0, 40).map((x) => { const y = (x ?? {}) as Record<string, unknown>; return { da: Number(y.da) || 0, a: Number(y.a) || 0, detto: testo(y.detto, 200), set: testo(y.set, 200), oggetto: testo(y.oggetto, 240), testo: testo(y.testo, 240), camera: testo(y.camera, 240), profondita: testo(y.profondita, 200) }; });
      const grammatica = testo(o.grammatica, 8000);
      const ricette = (Array.isArray(o.ricette) ? o.ricette : []).slice(0, 15).map((x) => { const y = (x ?? {}) as Record<string, unknown>; const cosa = testo(y.cosa, 200); return cosa ? { id: (testo(y.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, "-") || cosa.slice(0, 20).toLowerCase().replace(/[^a-z0-9]+/g, "-")), cosa, perche: testo(y.perche, 300), come: testo(y.come, 2500), libreria: testo(y.libreria, 200), al_posto: testo(y.al_posto, 200), priorita: ["alta", "media", "bassa"].includes(y.priorita as string) ? y.priorita : "media", stato: "da_fare" } : null; }).filter(Boolean) as Record<string, unknown>[];
      // compatibilità con la pagina di prima: «da costruire» = le ricette
      if (!daCostruire.length) daCostruire.push(...ricette.map((x) => ({ cosa: String(x.cosa), al_posto: String(x.al_posto ?? "") })));
      const errori: string[] = [];
      if (documento.length < 1500) errori.push("il documento dello stile è troppo corto (servono 2.500–7.000 caratteri con tutte le sezioni)");
      if (!scene.length || !grammatica) errori.push("mancano la tabella «scene» o la «grammatica»: l'analisi va fatta scena per scena e poi la logica");
      if (!descrizione) errori.push("manca la descrizione");
      if (fughe([descrizione, copione, ...preso, ...daCostruire.flatMap((d) => [d.cosa, d.al_posto])], set).length) errori.push("contiene frasi copiate dal metodo: scrivi tutto con parole tue");
      if (errori.length) { correzione = errori.join("; "); return await riprova(correzione); }

      const aspetto = validaAspetto(o.aspetto);
      // i permessi seguono anche l'aspetto: senza sottotitoli nell'aspetto, niente sottotitoli nei permessi e viceversa
      const permessiGrezzi = validaPermessi(o.permessi);
      const senzaSub = permessiGrezzi?.sottotitoli === false || (aspetto.sottotitoli as { mostra?: boolean } | undefined)?.mostra === false;
      const permessi = permessiGrezzi ? { ...permessiGrezzi, ...(senzaSub ? { sottotitoli: false } : {}) } : null;
      if (senzaSub) aspetto.sottotitoli = { ...((aspetto.sottotitoli as Record<string, unknown> | undefined) ?? {}), mostra: false };
      // categoria della pagina (05/12/2026): chi parla compare solo se i permessi hanno un fondo col girato
      const conGirato = !permessi?.fondi?.length || permessi.fondi.some((f) => f === "girato" || f === "girato_con_video" || f === "diviso");
      const categoria = conGirato ? "personaggio" : "solo_voce";
      const slug = ing.rifai && r.stile_slug ? String(r.stile_slug) : `${slugDi(r.nome)}-${r.id.slice(0, 4)}`;
      const docSlug = `stile/c-${utente.slice(0, 8)}/${slug}`;
      const prima = await ultimo(admin, docSlug);
      const { error: e1 } = await admin.from("los_documenti").insert({ slug: docSlug, versione: (prima?.versione ?? 0) + 1, tipo: "segreto", titolo: `Stile «${r.nome}» (da un video)`, testo: documento, creato_da: utente });
      if (e1) throw new Error(`los_documenti: ${e1.message}`);
      if (ing.rifai && r.stile_slug) {
        // «Rifai l'analisi»: lo stesso stile, documento nuovo, aspetto, permessi e ricette nuovi
        const { error: eu } = await admin.from("los_stili").update({ descrizione, aspetto, permessi, ricette, categoria }).eq("slug", slug).eq("cliente_id", utente);
        if (eu) throw new Error(`los_stili: ${eu.message}`);
        const risultato = { slug, nome: r.nome, descrizione, durata: testo(o.durata, 40), aspetto, permessi, preso_dal_video: preso, da_costruire: daCostruire, copione, scene, grammatica, ricette, caratteri_documento: documento.length, rifatta: true };
        await segna(admin, r.id, { stato: "pronto", risultato, ingresso: { ...ing, rifai: false } });
        return;
      }
      const { error: e2 } = await admin.from("los_stili").insert({
        slug, nome: r.nome, descrizione, formato: "9:16", durata: testo(o.durata, 40) || null,
        serve: (Array.isArray(o.serve) ? o.serve : []).map((x) => testo(x, 80)).filter(Boolean).slice(0, 6),
        video: null, copertina: `${dir}/copertina.jpg`, richiesta: `Fammi questo video nel mio stile «${r.nome}» di Los-editors: `.slice(0, 400),
        stato: "in_prova", ordine: 100, cliente_id: utente, motore: "retention", documento: docSlug, aspetto, permessi, ricette, categoria,
        origine: { analisi_id: r.id, titolo: ing.titolo || null, durata: ing.durata },
      });
      if (e2) throw new Error(`los_stili: ${e2.message}`);
      const risultato = { slug, nome: r.nome, descrizione, durata: testo(o.durata, 40), aspetto, permessi, preso_dal_video: preso, da_costruire: daCostruire, copione, scene, grammatica, ricette, caratteri_documento: documento.length };
      // i fogli restano (05/12/2026): servono a «Rifai l'analisi» con un metodo migliore
      await segna(admin, r.id, { stato: "pronto", risultato, stile_slug: slug });
    }
  } catch (e) {
    await pulisci(admin, r);
    await segna(admin, r.id, { stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------- 4. stato ed elenco (per la pagina)
/** Un passo interrotto senza scrivere niente (oltre 6 minuti fermo) diventa un errore visibile, non «in corso» per sempre. */
async function ferme(admin: SupabaseClient, righe: Riga[]) {
  const limite = Date.now() - 6 * 60_000;
  for (const r of righe) {
    if (["guarda", "guardato", "scrive"].includes(r.stato) && new Date(r.updated_at).getTime() < limite) {
      r.stato = "errore";
      r.errore = "L'analisi si è interrotta: riprova.";
      await pulisci(admin, r);
      await segna(admin, r.id, { stato: "errore", errore: r.errore }).catch(() => {});
    }
  }
  return righe;
}

const pubblica = (r: Riga) => ({
  analisi_id: r.id, nome: r.nome, stato: r.stato, errore: r.errore, creata: r.created_at,
  risultato: r.stato === "pronto" ? r.risultato : null,
});

export async function statoAnalisi(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  return pubblica((await ferme(admin, [await leggi(admin, String(b.analisi_id ?? ""), utente)]))[0]);
}

/** Le analisi delle ultime 48 ore (quelle in corso e quelle appena finite). */
export async function elencoAnalisi(admin: SupabaseClient, utente: string) {
  const da = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data, error } = await admin.from("los_analisi").select("*").eq("cliente_id", utente).gte("created_at", da).order("created_at", { ascending: false }).limit(10);
  if (error) throw new Error(`los_analisi: ${error.message}`);
  return { analisi: (await ferme(admin, (data ?? []) as Riga[])).map(pubblica) };
}

// ---------------------------------------------------------------------------- 5. rifai e ricette (05/12/2026)
/** «Rifai l'analisi»: riscrive lo stile con il metodo di oggi dai fogli e dalla descrizione di Gemini già salvati. */
export async function rifai(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const r = await leggi(admin, String(b.analisi_id ?? ""), utente);
  if (!r.gemini || !r.stile_slug) throw new HttpError(409, "Questa analisi non è finita: non c'è niente da rifare.");
  if (r.stato !== "pronto" && r.stato !== "errore") throw new HttpError(409, "L'analisi è già in corso.");
  await segna(admin, r.id, { stato: "guardato", errore: null, ingresso: { ...r.ingresso, scritture: 0, correzione: "", rifai: true } });
  await prossimaFase(r.id);
  return { ok: true, stato: "scrittura" };
}

type Ricetta = { id: string; cosa: string; perche?: string; come?: string; libreria?: string; al_posto?: string; priorita?: string; stato?: string; fatta_il?: string };
/** Le ricette di uno stile del cliente: i pezzi del riferimento che il motore non ha ancora, con la scheda per costruirli. */
export async function elencoRicette(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const stile = String(b.stile ?? "");
  const { data, error } = await admin.from("los_stili").select("slug, nome, ricette").eq("slug", stile).eq("cliente_id", utente).maybeSingle();
  if (error) throw new Error(`los_stili: ${error.message}`);
  if (!data) throw new HttpError(404, "Stile non trovato tra i tuoi.");
  return { stile: data.slug, nome: data.nome, ricette: ((data.ricette as Ricetta[] | null) ?? []) };
}
/** Segna una ricetta come costruita (o di nuovo da fare). */
export async function segnaRicetta(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const { ricette, stile } = await elencoRicette(admin, utente, b);
  const id = String(b.id ?? ""); const r = ricette.find((x) => x.id === id);
  if (!r) throw new HttpError(404, `Ricetta «${id}» non trovata.`);
  r.stato = b.fatta === false ? "da_fare" : "fatta"; r.fatta_il = r.stato === "fatta" ? new Date().toISOString() : undefined;
  const { error } = await admin.from("los_stili").update({ ricette }).eq("slug", stile).eq("cliente_id", utente);
  if (error) throw new Error(`los_stili: ${error.message}`);
  return { ok: true, ricetta: r };
}
