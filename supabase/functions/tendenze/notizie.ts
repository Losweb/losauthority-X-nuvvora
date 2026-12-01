/**
 * Le notizie della settimana da cui Aura sceglie gli argomenti leva. Fonti gratuite, senza Apify:
 *  - Google Trends Italia e Stati Uniti (ricerche in crescita, con le notizie collegate)
 *  - Google News Italia (prima pagina, spettacolo, sport, economia, tecnologia) e Google News in inglese
 *    (mondo, spettacolo, sport, tecnologia)
 *  - le pagine di Wikipedia più lette negli ultimi 7 giorni, in italiano e in inglese (cosa interessa
 *    davvero alla gente: dal 01/12/2026, Wesley vuole le notizie «di interesse vero», anche internazionali)
 * Ogni fonte può fallire da sola: si va avanti con le altre e si dice quali mancano.
 */

/** Un elemento che Aura può citare: il numero è il suo riferimento nella risposta. */
export interface Notizia {
  fonte: string;
  titolo: string;
  url: string;
  sorgente: string | null;
  dettaglio: string | null;
}

const AGENTE = "LosAuthorityTendenze/1.0 (gestionale; contatto via sito)";

async function scarica(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": AGENTE, accept: "*/*" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function pulisci(t: string): string {
  return t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
const tag = (xml: string, nome: string): string | null => {
  const m = new RegExp(`<${nome}[^>]*>([\\s\\S]*?)</${nome}>`, "i").exec(xml);
  return m ? pulisci(m[1]) : null;
};
const item = (xml: string): string[] => xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
const https = (u: string | null): string | null => (u && /^https:\/\//i.test(u) ? u : null);

async function googleTrends(paese: "IT" | "US"): Promise<Notizia[]> {
  const xml = await scarica(`https://trends.google.com/trending/rss?geo=${paese}`);
  return item(xml).slice(0, paese === "IT" ? 25 : 15).flatMap((i) => {
    const titolo = tag(i, "title");
    const url = https(tag(i, "ht:news_item_url")) ?? https(tag(i, "link"));
    if (!titolo || !url) return [];
    const traffico = tag(i, "ht:approx_traffic");
    const notizia = tag(i, "ht:news_item_title");
    return [{
      fonte: `Google Trends ${paese === "IT" ? "Italia" : "USA"}`,
      titolo,
      url,
      sorgente: tag(i, "ht:news_item_source"),
      dettaglio: [traffico ? `${traffico} ricerche` : null, notizia].filter(Boolean).join(" · ") || null,
    }];
  });
}

const SEZIONI: [string, string][] = [
  ["Prima pagina", "https://news.google.com/rss?hl=it&gl=IT&ceid=IT:it"],
  ["Spettacolo", "https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=it&gl=IT&ceid=IT:it"],
  ["Sport", "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=it&gl=IT&ceid=IT:it"],
  ["Economia", "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=it&gl=IT&ceid=IT:it"],
  ["Tecnologia", "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=it&gl=IT&ceid=IT:it"],
  ["World (EN)", "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en"],
  ["Entertainment (EN)", "https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-US&gl=US&ceid=US:en"],
  ["Sports (EN)", "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en"],
  ["Technology (EN)", "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en"],
];

async function googleNews(sezione: string, url: string): Promise<Notizia[]> {
  const xml = await scarica(url);
  return item(xml).slice(0, 12).flatMap((i) => {
    const titolo = tag(i, "title");
    const link = https(tag(i, "link"));
    if (!titolo || !link) return [];
    return [{ fonte: `Google News · ${sezione}`, titolo, url: link, sorgente: tag(i, "source"), dettaglio: tag(i, "pubDate") }];
  });
}

const ESCLUSE = /^(Pagina_principale|Main_Page|Speciale:|Special:|Wikipedia:|File:|Aiuto:|Help:|Portale:|Portal:|Categoria:|Category:|Template:|Deaths_in_|Morti_nel_|-$)/;

async function wikipedia(lingua: "it" | "en"): Promise<Notizia[]> {
  const somme = new Map<string, number>();
  const oggi = new Date();
  for (let g = 1; g <= 7; g++) {
    const d = new Date(oggi.getTime() - g * 86_400_000);
    const [a, m, gg] = [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")];
    try {
      const j = JSON.parse(await scarica(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${lingua}.wikipedia/all-access/${a}/${m}/${gg}`)) as {
        items?: { articles?: { article: string; views: number }[] }[];
      };
      for (const art of j.items?.[0]?.articles ?? []) {
        if (ESCLUSE.test(art.article)) continue;
        somme.set(art.article, (somme.get(art.article) ?? 0) + art.views);
      }
    } catch {
      /* un giorno mancante non ferma gli altri */
    }
  }
  if (somme.size === 0) throw new Error("nessun giorno letto");
  return [...somme.entries()]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 35)
    .map(([art, viste]) => ({
      fonte: lingua === "it" ? "Wikipedia italiana (più lette della settimana)" : "Wikipedia inglese (più lette della settimana)",
      titolo: art.replace(/_/g, " "),
      url: `https://${lingua}.wikipedia.org/wiki/${encodeURIComponent(art)}`,
      sorgente: "Wikipedia",
      dettaglio: `${viste.toLocaleString("it-IT")} visite in 7 giorni`,
    }));
}

/** Tutte le notizie, numerate, e le fonti che non hanno risposto. */
export async function leggiNotizie(): Promise<{ notizie: Notizia[]; mancanti: string[] }> {
  const lavori: [string, Promise<Notizia[]>][] = [
    ["Google Trends Italia", googleTrends("IT")],
    ["Google Trends USA", googleTrends("US")],
    ...SEZIONI.map(([s, u]) => [`Google News · ${s}`, googleNews(s, u)] as [string, Promise<Notizia[]>]),
    ["Wikipedia italiana", wikipedia("it")],
    ["Wikipedia inglese", wikipedia("en")],
  ];
  const esiti = await Promise.allSettled(lavori.map(([, p]) => p));
  const notizie: Notizia[] = [];
  const mancanti: string[] = [];
  const visti = new Set<string>();
  esiti.forEach((e, i) => {
    if (e.status === "rejected") {
      mancanti.push(`${lavori[i][0]} (${String(e.reason).slice(0, 80)})`);
      return;
    }
    for (const n of e.value) {
      const chiave = n.titolo.toLowerCase();
      if (visti.has(chiave)) continue;
      visti.add(chiave);
      notizie.push(n);
    }
  });
  return { notizie, mancanti };
}
