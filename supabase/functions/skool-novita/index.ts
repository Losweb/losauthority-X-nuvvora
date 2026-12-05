/**
 * skool-novita — le novità della community Skool per la dashboard del cliente (01/12/2026, richiesta di
 * Wesley: «ogni giorno facciamo vedere le novità degli ultimi post nelle ultime 24 ore»).
 * Ogni mattina (pg_cron, CRON_SECRET) o a mano dal team: l'attore di Apify
 * (`memo23/skool-posts-with-comments-scraper`, tab community, gli stessi cookie delle lezioni) legge i post
 * pubblicati da ieri (alla prima lettura dalla settimana prima); si salvano quelli degli ultimi 7 giorni con
 * titolo, inizio del testo, autore, categoria (es. «Wins», letta dalla pagina della community) e link.
 * I post più vecchi di 7 giorni si cancellano. Se l'attore o i cookie non vanno: Telegram urgente.
 * Risposta { ok, letti, nuovi }.
 */
import { APIFY_SKOOL_ACTOR, SKOOL_COMMUNITY_URL, SKOOL_COOKIES } from "../_shared/config.ts";
import { apifyFetch, HAS_APIFY } from "../_shared/apify.ts";
import { gestisciErrore, json, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { notifyTelegram } from "../_shared/telegram.ts";
import { logError } from "../_shared/log.ts";

const GIORNI_TENUTI = 7;
/** Le «wins» restano di più: la sezione non deve restare vuota nelle settimane tranquille. */
const GIORNI_WINS = 30;

/**
 * Le categorie della community (lette il 01/12/2026 dalla pagina di Skool nel Chrome di Wesley): dal server
 * la pagina non si legge (protezione di Skool), quindi si tengono qui. Una categoria nuova senza nome
 * resta senza etichetta finché non si aggiunge.
 */
const CATEGORIE_NOTE: Record<string, string> = {
  "07f9e0531f0540ff84e0f8a9a1b4b637": "💡| Trends & Novità",
  "50b8fa0f3bfa4d1aa10e1ae4bc439cce": "🙋‍♂️| Fai le tue domande",
  "97a06e3af42e4106be4353d6518162a9": "💬Chat generale",
  "b467feced8ae4d66b206d31ab05571b5": "📹| Revisione dei contenuti",
  "b9f65c2379414896850966423458170a": "👋| Presentati qui!",
  "fb4422b1087e4ad395e4e9bbe207657b": "🏆| le tue Wins!",
  "ff970719932746899bd4b904c59efae9": "📢Annunci",
};

/** «🏆| le tue Wins! » → «Le tue Wins!» */
function pulisciCategoria(nome: string): string {
  const t = nome.replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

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
function daItem(raw: unknown, categorie: Map<string, string>): Post | null {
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
    categoria: pulisciCategoria(categorie.get(str(o.labelId)) ?? CATEGORIE_NOTE[str(o.labelId)] ?? "").slice(0, 80) || null,
    url: url.slice(0, 500),
    pubblicato_il: quando.toISOString(),
    commenti: null,
    mi_piace: null,
  };
}

/**
 * I nomi delle categorie della community (es. «Wins»): i post hanno solo `labelId`. Si leggono dalla
 * pagina della community (dati Next.js), con gli stessi cookie. Se non riesce, mappa vuota.
 */
async function leggiCategorie(cookies: unknown[]): Promise<Map<string, string>> {
  const mappa = new Map<string, string>();
  try {
    const cookie = cookies
      .flatMap((c) => (c && typeof c === "object" && typeof (c as { name?: unknown }).name === "string" ? [`${(c as { name: string }).name}=${(c as { value?: string }).value ?? ""}`] : []))
      .join("; ");
    const res = await fetch(SKOOL_COMMUNITY_URL, { headers: { cookie, "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36" }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return mappa;
    const html = await res.text();
    const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
    if (!m) return mappa;
    const visita = (x: unknown, profondita: number): void => {
      if (!x || typeof x !== "object" || profondita > 12) return;
      if (Array.isArray(x)) {
        for (const y of x) visita(y, profondita + 1);
        return;
      }
      const o = x as Record<string, unknown>;
      const meta = o.metadata as Record<string, unknown> | undefined;
      const nome = typeof meta?.displayName === "string" ? meta.displayName : null;
      if (typeof o.id === "string" && nome && /^[0-9a-f]{32}$/.test(o.id)) mappa.set(o.id, nome);
      for (const v of Object.values(o)) visita(v, profondita + 1);
    };
    visita(JSON.parse(m[1]), 0);
  } catch {
    /* senza nomi delle categorie si va avanti lo stesso */
  }
  return mappa;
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
    // Si cancellano i post più vecchi di 7 giorni, le wins dopo 30.
    await admin.from("skool_novita").delete().lt("pubblicato_il", new Date(Date.now() - GIORNI_TENUTI * 86_400_000).toISOString()).not("categoria", "ilike", "%wins%");
    await admin.from("skool_novita").delete().lt("pubblicato_il", new Date(Date.now() - GIORNI_WINS * 86_400_000).toISOString());

    let cookies: unknown;
    try {
      cookies = JSON.parse(SKOOL_COOKIES);
    } catch {
      cookies = null;
    }
    if (!HAS_APIFY || !Array.isArray(cookies) || cookies.length === 0) {
      await avviso("Mancano il token di Apify o i cookie di Skool (SKOOL_COOKIES): le novità non si possono leggere.");
      return json({ ok: false, letti: 0, nuovi: 0 });
    }

    // Si tengono 7 giorni (le «wins» della settimana): alla prima lettura si prende la settimana intera.
    const { count: presenti } = await admin.from("skool_novita").select("id", { count: "exact", head: true });
    const ieri = new Date(Date.now() - (presenti ? 2 : GIORNI_WINS) * 86_400_000).toISOString().slice(0, 10);
    const categorie = await leggiCategorie(cookies as unknown[]);
    const endpoint = `https://api.apify.com/v2/acts/${APIFY_SKOOL_ACTOR}/run-sync-get-dataset-items?timeout=115`;
    let res: Response;
    try {
      res = await apifyFetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startUrls: [{ url: SKOOL_COMMUNITY_URL }],
          tab: "community",
          itemStartDate: ieri,
          includeComments: false,
          includeMedia: false,
          maxItems: 120,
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

    // Si salvano i post degli ultimi 7 giorni: la dashboard mostra quelli delle ultime 24 ore e le wins della settimana.
    const limite = Date.now() - GIORNI_TENUTI * 86_400_000;
    const limiteWins = Date.now() - GIORNI_WINS * 86_400_000;
    const post = items
      .map((i) => daItem(i, categorie))
      .filter((p): p is Post => !!p && Date.parse(p.pubblicato_il) >= (/wins/i.test(p.categoria ?? "") ? limiteWins : limite));
    if (items.length > 0 && items.map((i) => daItem(i, categorie)).every((p) => p === null)) {
      // L'attore ha cambiato forma: si salva un esempio delle chiavi per sistemare la lettura.
      await logError("skool-novita", "Post non riconosciuti", { chiavi: Object.keys(items[0] as Record<string, unknown>).slice(0, 40) });
    }
    if (post.length) {
      const { error } = await admin.from("skool_novita").upsert(post, { onConflict: "post_id" });
      if (error) throw error;
    }
    // Al team (lancio a mano) si mostrano anche i nomi dei campi del primo post: servono se l'attore cambia forma.
    const chiavi = chi !== "cron" && items[0] && typeof items[0] === "object" ? Object.keys(items[0] as Record<string, unknown>).slice(0, 40) : undefined;
    return json({ ok: true, letti: items.length, nuovi: post.length, categorie: [...categorie.values()], chiavi });
  } catch (err) {
    return gestisciErrore(err);
  }
});
