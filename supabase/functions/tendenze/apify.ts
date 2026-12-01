/**
 * Gli attori di Apify delle Tendenze. I nomi si cambiano con i secret (APIFY_TENDENZE_*) senza toccare
 * il codice: se un attore smette di funzionare, Aura avvisa su Telegram e si sostituisce lì.
 *  - Ricerca settimanale (solo Instagram, dal 01/12/2026): `deepmine/instagram-reels-search`: reel per
 *    parola, filtri per età e «mi piace» (gli scartati non si pagano, ~0,65 $ ogni 1000 reel) e la
 *    trascrizione del parlato di Instagram.
 *  - Instagram per link:    `apify/instagram-scraper` (directUrls), lo stesso di instagram-sync
 *  - TikTok per link:       `xmolodtsov/tiktok-search-scraper` (videoUrls, quasi gratis)
 * Provati il 01/12/2026: le ricerche per hashtag davano soprattutto video «migliori di sempre» e da tutto
 * il mondo; la ricerca per parola con i filtri dà reel della settimana con i «mi piace» voluti.
 */
import { APIFY_TOKEN } from "../_shared/config.ts";

export const ATTORI = {
  igRicerca: Deno.env.get("APIFY_TENDENZE_IG_RICERCA") || "deepmine~instagram-reels-search",
  igLink: Deno.env.get("APIFY_TENDENZE_IG_LINK") || "apify~instagram-scraper",
  ttLink: Deno.env.get("APIFY_TENDENZE_TT_LINK") || "xmolodtsov~tiktok-search-scraper",
};

const BASE = "https://api.apify.com/v2";

export type Piattaforma = "instagram" | "tiktok";

/** Un video letto da Apify, già normalizzato. */
export interface VideoLetto {
  piattaforma: Piattaforma;
  url: string;
  codice: string;
  autore: string | null;
  didascalia: string;
  pubblicatoIl: string | null;
  miPiace: number | null;
  visualizzazioni: number | null;
  commenti: number | null;
  copertina: string | null;
  /** Per le ricerche: la parola che l'ha trovato (minuscola, senza #). */
  hashtag: string | null;
  /** Quello che si dice nel video (trascrizione di Instagram), se c'è. */
  trascrizione: string | null;
  /** Follower di chi l'ha pubblicato (per capire se è virale: tanti «mi piace» rispetto ai follower). */
  follower: number | null;
  lingua: string | null;
  eVideo: boolean;
  pubblicita: boolean;
}

/** Errore di Apify (attore rotto, token scaduto, credito finito): va avvisato Wesley. */
export class ErroreApify extends Error {
  constructor(public attore: string, dettaglio: string) {
    super(`${attore}: ${dettaglio}`);
  }
}

const intero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const testo = (v: unknown): string => (typeof v === "string" ? v : "");
function data(v: unknown): string | null {
  if (typeof v === "number" && v > 1e9) return new Date(v * 1000).toISOString().slice(0, 10);
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
function campo(o: Record<string, unknown>, percorso: string): unknown {
  return percorso.split(".").reduce<unknown>((x, k) => (x && typeof x === "object" ? (x as Record<string, unknown>)[k] : undefined), o);
}

/** Item di Instagram (hashtag o link) → video. */
export function daInstagram(raw: unknown): VideoLetto | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const codice = testo(o.shortCode);
  const url = testo(o.url) || (codice ? `https://www.instagram.com/reel/${codice}/` : "");
  if (!codice || !url) return null;
  const tag = /\/explore\/tags\/([^/?#]+)/i.exec(testo(o.inputUrl))?.[1] ?? null;
  return {
    piattaforma: "instagram",
    url,
    codice,
    autore: testo(o.ownerUsername) || null,
    didascalia: testo(o.caption).slice(0, 2000),
    pubblicatoIl: data(o.timestamp),
    miPiace: intero(o.likesCount),
    visualizzazioni: intero(o.videoPlayCount) ?? intero(o.igPlayCount) ?? intero(o.videoViewCount),
    commenti: intero(o.commentsCount),
    copertina: testo(o.displayUrl) || null,
    hashtag: tag ? decodeURIComponent(tag).toLowerCase() : null,
    trascrizione: null,
    follower: null,
    lingua: null,
    eVideo: o.type === "Video" || o.productType === "clips" || o.productType === "igtv",
    pubblicita: o.paidPartnership === true,
  };
}

/** Item di TikTok: formato di clockworks (hashtag) o di xmolodtsov (link). */
export function daTiktok(raw: unknown): VideoLetto | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const codice = testo(o.id);
  const url = testo(o.webVideoUrl) || testo(o.postPage);
  if (!codice || !url) return null;
  return {
    piattaforma: "tiktok",
    url,
    codice,
    autore: testo(campo(o, "authorMeta.name")) || testo(campo(o, "channel.username")) || null,
    didascalia: (testo(o.text) || testo(o.title)).slice(0, 2000),
    pubblicatoIl: data(o.createTimeISO) ?? data(o.uploadedAtFormatted) ?? data(o.createTime) ?? data(o.uploadedAt),
    miPiace: intero(o.diggCount) ?? intero(o.likes),
    visualizzazioni: intero(o.playCount) ?? intero(o.views),
    commenti: intero(o.commentCount) ?? intero(o.comments),
    copertina: testo(campo(o, "videoMeta.coverUrl")) || testo(campo(o, "video.cover")) || null,
    hashtag: testo(campo(o, "searchHashtag.name")).toLowerCase() || null,
    trascrizione: null,
    follower: intero(campo(o, "authorMeta.fans")),
    lingua: testo(o.textLanguage) || null,
    eVideo: o.isSlideshow !== true,
    pubblicita: o.isAd === true || o.isSponsored === true,
  };
}

/** Item di `deepmine/instagram-reels-search` → video. */
export function daRicercaReel(raw: unknown): VideoLetto | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const codice = testo(o.shortCode);
  const url = testo(o.reelUrl) || (codice ? `https://www.instagram.com/reel/${codice}/` : "");
  if (!codice || !url) return null;
  const trascrizione = testo(o.transcript).trim();
  return {
    piattaforma: "instagram",
    url,
    codice,
    autore: testo(o.authorUsername) || null,
    didascalia: testo(o.caption).slice(0, 2000),
    pubblicatoIl: data(o.postedAt),
    miPiace: intero(o.likes),
    visualizzazioni: intero(o.plays) ?? intero(o.views),
    commenti: intero(o.comments),
    copertina: testo(o.cover) || null,
    hashtag: testo(o.keyword).toLowerCase() || null,
    trascrizione: trascrizione.length > 20 ? trascrizione.slice(0, 6000) : null,
    follower: intero(o.authorFollowers),
    lingua: testo(o.transcriptLanguage) || null,
    eVideo: true,
    pubblicita: o.isPaidPartnership === true,
  };
}

async function chiamata(attore: string, percorso: string, init?: RequestInit, secondi = 30): Promise<unknown> {
  if (!APIFY_TOKEN) throw new ErroreApify(attore, "APIFY_TOKEN mancante");
  const sep = percorso.includes("?") ? "&" : "?";
  let res: Response;
  try {
    res = await fetch(`${BASE}${percorso}${sep}token=${encodeURIComponent(APIFY_TOKEN)}`, { ...init, signal: AbortSignal.timeout(secondi * 1000) });
  } catch (err) {
    throw new ErroreApify(attore, `rete: ${String(err).slice(0, 150)}`);
  }
  if (!res.ok) {
    const corpo = (await res.text().catch(() => "")).slice(0, 300);
    throw new ErroreApify(attore, `HTTP ${res.status} ${corpo}`);
  }
  return res.json();
}

/** Una run che gira da sola (le ricerche della settimana): si guarda dopo con `statoRun`. */
export interface RunAvviata {
  piattaforma: Piattaforma;
  /** Ricerca con le parole italiane o con quelle straniere. */
  gruppo?: "italia" | "estero";
  attore: string;
  run_id: string;
  dataset_id: string;
}

export async function avviaRun(piattaforma: Piattaforma, attore: string, input: Record<string, unknown>, maxDollari: number, gruppo?: "italia" | "estero"): Promise<RunAvviata> {
  const r = (await chiamata(attore, `/acts/${attore}/runs?timeout=1200&maxTotalChargeUsd=${maxDollari}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  })) as { data?: { id?: string; defaultDatasetId?: string } };
  const id = r.data?.id;
  const dataset = r.data?.defaultDatasetId;
  if (!id || !dataset) throw new ErroreApify(attore, "risposta senza id della run");
  return { piattaforma, gruppo, attore, run_id: id, dataset_id: dataset };
}

/** RUNNING / SUCCEEDED / FAILED / TIMED-OUT / ABORTED… */
export async function statoRun(run: RunAvviata): Promise<string> {
  const r = (await chiamata(run.attore, `/actor-runs/${run.run_id}`)) as { data?: { status?: string } };
  return r.data?.status ?? "SCONOSCIUTO";
}

export async function itemsDataset(run: RunAvviata, limite = 3000): Promise<unknown[]> {
  const r = await chiamata(run.attore, `/datasets/${run.dataset_id}/items?clean=true&limit=${limite}`, undefined, 60);
  return Array.isArray(r) ? r : [];
}

/** Run sincrona (i link aggiunti da Wesley: pochi video, risposta in decine di secondi). */
export async function runSincrona(attore: string, input: Record<string, unknown>, secondi = 90): Promise<unknown[]> {
  const r = await chiamata(attore, `/acts/${attore}/run-sync-get-dataset-items?timeout=${secondi}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }, secondi + 15);
  if (!Array.isArray(r)) throw new ErroreApify(attore, "il dataset non è una lista");
  return r;
}
