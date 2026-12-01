/**
 * skool-novita — le novità della community Skool per la dashboard del cliente (01/12/2026, richiesta di
 * Wesley: «ogni giorno facciamo vedere le novità degli ultimi post nelle ultime 24 ore»).
 * Ogni mattina (pg_cron, CRON_SECRET) o a mano dal team: l'attore di Apify
 * (`memo23/skool-posts-with-comments-scraper`, tab community, gli stessi cookie delle lezioni) legge i post
 * pubblicati da ieri; si tengono quelli delle ultime 24 ore con titolo, inizio del testo, autore e link.
 * I post più vecchi di 7 giorni si cancellano. Se l'attore o i cookie non vanno: Telegram urgente.
 * Risposta { ok, letti, nuovi }.
 */
import { APIFY_SKOOL_ACTOR, APIFY_TOKEN, SKOOL_COMMUNITY_URL, SKOOL_COOKIES } from "../_shared/config.ts";
import { gestisciErrore, json, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { notifyTelegram } from "../_shared/telegram.ts";
import { logError } from "../_shared/log.ts";

const ORE = 24;
const GIORNI_TENUTI = 7;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
function primo(o: Record<string, unknown>, chiavi: string[]): unknown {
  for (const k of chiavi) {
    const v = k.split(".").reduce<unknown>((x, p) => (x && typeof x === "object" ? (x as Record<string, unknown>)[p] : undefined), o);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}
function data(v: unknown): Date | null {
  if (typeof v === "number") return new Date(v > 1e12 ? v : v * 1000);
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

interface Post {
  post_id: string;
  titolo: string;
  anteprima: string | null;
  autore: string | null;
  categoria: string | null;
  url: string;
  pubblicato_il: string;
  commenti: number | null;
  mi_piace: number | null;
}

/**
 * Forma di un post dell'attore (verificata il 01/12/2026): `id`, `name` (lo slug del link), `metadata.title`,
 * `metadata.content`, `user.firstName`/`lastName`, `createdAt`. Niente contatori di commenti o «mi piace».
 */
function daItem(raw: unknown): Post | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const quando = data(primo(o, ["createdAt", "metadata.createdAt"]));
  const titolo = str(primo(o, ["metadata.title", "title"]));
  const id = str(o.id);
  const slug = str(o.name);
  const url = slug ? `${SKOOL_COMMUNITY_URL.replace(/\/$/, "")}/${slug}` : "";
  if (!quando || !titolo || !id || !/^https:\/\/www\.skool\.com\//i.test(url)) return null;
  const testo = str(primo(o, ["metadata.content", "content"]))
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`~]/g, "")
    .replace(/\s+/g, " ");
  const nome = [str(primo(o, ["user.firstName"])), str(primo(o, ["user.lastName"]))].filter(Boolean).join(" ") || str(primo(o, ["user.name"]));
  return {
    post_id: id.slice(0, 200),
    titolo: titolo.slice(0, 300),
    anteprima: testo ? testo.slice(0, 280) : null,
    autore: nome ? nome.slice(0, 120) : null,
    categoria: null,
    url: url.slice(0, 500),
    pubblicato_il: quando.toISOString(),
    commenti: null,
    mi_piace: null,
  };
}

async function avviso(testo: string): Promise<void> {
  await logError("skool-novita", testo, {}, { silent: true });
  await notifyTelegram(`🚨 URGENTE · Novità Skool\n${testo}`);
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const chi = await richiediCronOTeam(req);
    const admin = adminClient();
    await admin.from("skool_novita").delete().lt("pubblicato_il", new Date(Date.now() - GIORNI_TENUTI * 86_400_000).toISOString());

    let cookies: unknown;
    try {
      cookies = JSON.parse(SKOOL_COOKIES);
    } catch {
      cookies = null;
    }
    if (!APIFY_TOKEN || !Array.isArray(cookies) || cookies.length === 0) {
      await avviso("Mancano il token di Apify o i cookie di Skool (SKOOL_COOKIES): le novità non si possono leggere.");
      return json({ ok: false, letti: 0, nuovi: 0 });
    }

    const ieri = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    const endpoint = `https://api.apify.com/v2/acts/${APIFY_SKOOL_ACTOR}/run-sync-get-dataset-items?token=${encodeURIComponent(APIFY_TOKEN)}&timeout=115`;
    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startUrls: [{ url: SKOOL_COMMUNITY_URL }],
          tab: "community",
          itemStartDate: ieri,
          includeComments: false,
          includeMedia: false,
          maxItems: 60,
          cookies,
          proxy: { useApifyProxy: true },
        }),
        signal: AbortSignal.timeout(122_000),
      });
    } catch (err) {
      await avviso(`L'attore di Apify «${APIFY_SKOOL_ACTOR}» non risponde: ${String(err).slice(0, 200)}`);
      return json({ ok: false, letti: 0, nuovi: 0 });
    }
    if (!res.ok) {
      await avviso(`L'attore di Apify «${APIFY_SKOOL_ACTOR}» ha risposto ${res.status}: ${(await res.text().catch(() => "")).slice(0, 250)}. Controlla i cookie di Skool o l'attore.`);
      return json({ ok: false, letti: 0, nuovi: 0 });
    }
    const items = await res.json().catch(() => null);
    if (!Array.isArray(items)) {
      await avviso(`L'attore di Apify «${APIFY_SKOOL_ACTOR}» non ha restituito una lista di post.`);
      return json({ ok: false, letti: 0, nuovi: 0 });
    }

    const limite = Date.now() - ORE * 3_600_000;
    const post = items.map(daItem).filter((p): p is Post => !!p && Date.parse(p.pubblicato_il) >= limite);
    if (items.length > 0 && items.map(daItem).every((p) => p === null)) {
      // L'attore ha cambiato forma: si salva un esempio delle chiavi per sistemare la lettura.
      await logError("skool-novita", "Post non riconosciuti", { chiavi: Object.keys(items[0] as Record<string, unknown>).slice(0, 40) });
    }
    if (post.length) {
      const { error } = await admin.from("skool_novita").upsert(post, { onConflict: "post_id" });
      if (error) throw error;
    }
    // Al team (lancio a mano) si mostrano anche i nomi dei campi del primo post: servono se l'attore cambia forma.
    const chiavi = chi !== "cron" && items[0] && typeof items[0] === "object" ? Object.keys(items[0] as Record<string, unknown>).slice(0, 40) : undefined;
    return json({ ok: true, letti: items.length, nuovi: post.length, chiavi });
  } catch (err) {
    return gestisciErrore(err);
  }
});
