/**
 * Chiamate ad Apify con la chiave di riserva (05/12/2026, richiesta di Wesley).
 * Si prova `APIFY_TOKEN`; se Apify risponde che i crediti sono finiti (o la chiave non vale)
 * si ripete la stessa chiamata con `APIFY_TOKEN_RISERVA`. Le run e i dataset appartengono
 * all'account che li ha creati: una lettura (GET) che non li trova con una chiave prova l'altra.
 */
import { APIFY_TOKEN, APIFY_TOKEN_RISERVA } from "./config.ts";

export const CHIAVI_APIFY = [APIFY_TOKEN, APIFY_TOKEN_RISERVA].filter((c) => c.length > 0);
export const HAS_APIFY = CHIAVI_APIFY.length > 0;

/** Chiave da provare per prima in questa istanza: dopo un «crediti finiti» si parte dalla riserva. */
let prima = 0;

/** Crediti finiti, limite mensile superato, chiave non valida: con l'altra chiave può andare. */
const CREDITI = /not-enough-usage|usage hard limit|monthly usage|platform-feature-disabled|insufficient (credit|fund|balance)|run out of credit/i;

function daRiprovare(stato: number, testo: string, metodo: string): boolean {
  if (stato === 401 || stato === 402 || stato === 403) return true;
  if (stato === 404 && metodo === "GET") return true;
  return CREDITI.test(testo);
}

/**
 * `fetch` verso l'API di Apify (URL completo, senza `token=`): la chiave va nell'header.
 * Con `chiave` si usa solo quella (per chiedere qualcosa a un account preciso).
 */
export async function apifyFetch(url: string, init: RequestInit = {}, chiave?: string): Promise<Response> {
  const metodo = (init.method ?? "GET").toUpperCase();
  const ordine = chiave ? [chiave] : [...CHIAVI_APIFY.slice(prima), ...CHIAVI_APIFY.slice(0, prima)];
  if (ordine.length === 0) throw new Error("APIFY_TOKEN mancante");
  let ultima: Response | null = null;
  for (let i = 0; i < ordine.length; i++) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${ordine[i]}`);
    const res = await fetch(url, { ...init, headers });
    if (res.ok || i === ordine.length - 1) return res;
    const testo = await res.clone().text().catch(() => "");
    if (!daRiprovare(res.status, testo, metodo)) return res;
    if (!chiave && metodo !== "GET") prima = CHIAVI_APIFY.indexOf(ordine[i + 1]);
    ultima = res;
  }
  return ultima as Response;
}
