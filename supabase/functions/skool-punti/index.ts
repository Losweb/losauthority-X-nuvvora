/**
 * skool-punti — punti e livello Skool di ogni membro, per la barra dei premi nella dashboard del cliente
 * (02/12/2026, Wesley: «sul profilo di ogni utente nella dashboard può vedere il proprio punteggio e una barra di
 * quanto gli manca ai premi che ci sono a livello 5-6-7»; il legame «tramite nome o tramite mail»).
 * Ogni mattina (pg_cron, CRON_SECRET) o a mano dal team: l'attore di Apify `memo23/skool-members-scraper` legge la
 * lista membri della community con gli stessi `SKOOL_COOKIES` delle novità. Ci mette ~4 minuti (più del tempo di
 * una funzione), quindi si lavora in due tempi: una chiamata avvia la run, una delle successive la salva.
 * Per ogni membro Skool dà `metadata.spData` = {pts, lv, pcl, pnl} (punti, livello, punti d'ingresso del livello,
 * punti del prossimo) e, all'admin, l'email con cui è entrato (`member.metadata.mbme` / `member.inviteEmail`).
 * Abbinamento al cliente: prima l'email (di `user_roles`), poi nome e cognome se l'abbinamento è unico da tutte e
 * due le parti. Gli abbinamenti `manuale` non si toccano. Chi non è più nella community si cancella.
 * Attore o cookie che non vanno → Telegram urgente. Risposta { ok, stato: avviata | in_corso | salvata | aggiornata, … }.
 */
import { SKOOL_COMMUNITY_URL, SKOOL_COOKIES } from "../_shared/config.ts";
import { apifyFetch, CHIAVI_APIFY, HAS_APIFY } from "../_shared/apify.ts";
import { gestisciErrore, HttpError, json, preflight } from "../_shared/http.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { notifyTelegram } from "../_shared/telegram.ts";
import { logError } from "../_shared/log.ts";

const ATTORE = Deno.env.get("APIFY_SKOOL_MEMBRI_ACTOR") || "memo23~skool-members-scraper";
/** Tetto di spesa per run (0,02 $ di avvio + ~0,0035 $ a membro). */
const SPESA_MAX_USD = 1;
/** Ogni quanti giorni il cron rilegge i punti (il team può sempre farlo a mano). */
const GIORNI_TRA_LETTURE = 3;
/** L'attore fa ~120 pagine per 40 membri (~4 minuti). */
const TIMEOUT_RUN_S = 900;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const intero = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};
function oggetto(v: unknown): Record<string, unknown> | null {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  if (typeof v === "string" && v.trim().startsWith("{")) {
    try {
      return oggetto(JSON.parse(v));
    } catch {
      return null;
    }
  }
  return null;
}
function prendi(o: Record<string, unknown>, percorso: string): unknown {
  return percorso.split(".").reduce<unknown>((x, p) => (x && typeof x === "object" ? (x as Record<string, unknown>)[p] : undefined), o);
}
function primo(o: Record<string, unknown>, percorsi: string[]): unknown {
  for (const p of percorsi) {
    const v = prendi(o, p);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

/** «Maria Grazia Rossi» / «rossi maria-grazia» → «grazia maria rossi» (parole ordinate, senza accenti). */
export function chiaveNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .sort()
    .join(" ");
}
const chiaveEmail = (e: string): string => e.trim().toLowerCase();
const senzaAlias = (e: string): string => chiaveEmail(e).replace(/\+[^@]*@/, "@");

interface Membro {
  skool_user_id: string;
  nome: string;
  slug: string | null;
  email: string | null;
  punti: number;
  livello: number;
  punti_livello: number | null;
  punti_prossimo: number | null;
}

/**
 * Un membro dall'item dell'attore. Forma attesa = l'utente della pagina membri di Skool (verificata il 02/12/2026
 * nel browser): `id`, `name` (slug), `firstName`, `lastName`, `metadata.spData` (stringa JSON), `member.metadata.mbme`.
 * Si accettano anche forme già «appiattite» (points/level) e l'utente annidato in `user`.
 */
export function daItem(raw: unknown): Membro | null {
  const base = oggetto(raw);
  if (!base) return null;
  const o = oggetto(base.user) && !base.firstName ? { ...oggetto(base.user)!, member: base.member ?? prendi(base, "user.member") } : base;
  const id = str(primo(o, ["id", "userId", "user_id"])).toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(id)) return null;
  const sp = oggetto(primo(o, ["metadata.spData", "spData"])) ?? {};
  const punti = intero(sp.pts ?? primo(o, ["points", "pts", "totalPoints"]));
  const livello = intero(sp.lv ?? primo(o, ["level", "lv"]));
  if (punti === null || livello === null || livello < 1 || livello > 9) return null;
  const nome = [str(o.firstName), str(o.lastName)].filter(Boolean).join(" ") || str(primo(o, ["fullName", "displayName"]));
  if (!nome) return null;
  const email = str(primo(o, ["member.metadata.mbme", "member.inviteEmail", "email", "inviteEmail"]));
  const slug = str(primo(o, ["name", "slug", "username"]));
  return {
    skool_user_id: id,
    nome: nome.slice(0, 160),
    slug: slug ? slug.slice(0, 120) : null,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? chiaveEmail(email).slice(0, 254) : null,
    punti,
    livello,
    punti_livello: intero(sp.pcl),
    punti_prossimo: livello < 9 ? intero(sp.pnl) : null,
  };
}

interface Cliente {
  id: string;
  email: string | null;
  nombre: string | null;
}
type Abbinamento = { cliente_id: string; abbinato_con: "email" | "nome" | "manuale" } | null;

/** Email prima, poi nome e cognome se unico da tutte e due le parti. I manuali restano. */
export function abbina(membri: Membro[], clienti: Cliente[], manuali: Map<string, string>): Map<string, Abbinamento> {
  const esito = new Map<string, Abbinamento>();
  const presi = new Set<string>(manuali.values());
  for (const [skoolId, clienteId] of manuali) esito.set(skoolId, { cliente_id: clienteId, abbinato_con: "manuale" });

  // L'email com'è e, se non c'è, senza «+qualcosa» (mario+me@x.it = mario@x.it: è la stessa casella).
  const perEmail = new Map<string, string>();
  const perBase = new Map<string, string | null>();
  for (const c of clienti) {
    if (!c.email) continue;
    perEmail.set(chiaveEmail(c.email), c.id);
    const b = senzaAlias(c.email);
    perBase.set(b, perBase.has(b) && perBase.get(b) !== c.id ? null : c.id); // due clienti con la stessa base: nessuno
  }
  for (const m of membri) {
    if (esito.has(m.skool_user_id) || !m.email) continue;
    const id = perEmail.get(m.email) ?? perBase.get(senzaAlias(m.email)) ?? undefined;
    if (id && !presi.has(id)) {
      esito.set(m.skool_user_id, { cliente_id: id, abbinato_con: "email" });
      presi.add(id);
    }
  }

  const conta = <T,>(lista: T[], chiave: (x: T) => string) => {
    const mappa = new Map<string, T[]>();
    for (const x of lista) {
      const k = chiave(x);
      if (!k || !k.includes(" ")) continue; // solo nome + cognome: un nome da solo è troppo vago
      mappa.set(k, [...(mappa.get(k) ?? []), x]);
    }
    return mappa;
  };
  const membriLiberi = conta(membri.filter((m) => !esito.has(m.skool_user_id)), (m) => chiaveNome(m.nome));
  const clientiLiberi = conta(clienti.filter((c) => !presi.has(c.id)), (c) => chiaveNome(c.nombre ?? ""));
  for (const [k, ms] of membriLiberi) {
    const cs = clientiLiberi.get(k);
    if (ms.length === 1 && cs?.length === 1) {
      esito.set(ms[0].skool_user_id, { cliente_id: cs[0].id, abbinato_con: "nome" });
      presi.add(cs[0].id);
    }
  }
  for (const m of membri) if (!esito.has(m.skool_user_id)) esito.set(m.skool_user_id, null);
  return esito;
}

async function avviso(testo: string): Promise<void> {
  await logError("skool-punti", testo, {}, { silent: true });
  await notifyTelegram(`🚨 URGENTE · Punti Skool\n${testo}`);
}

const APIFY = "https://api.apify.com/v2";
const apify = (percorso: string, init?: RequestInit, chiave?: string) =>
  apifyFetch(`${APIFY}${percorso}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(30_000),
  }, chiave);

interface RunApify {
  id: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  defaultDatasetId: string;
}

/** L'ultima run dell'attore su questo account (null se mai lanciata). */
async function ultimaRun(): Promise<RunApify | null> {
  // Con la chiave di riserva le run stanno su due account: vale la più recente delle due.
  let ultima: RunApify | null = null;
  let errore = "";
  for (const chiave of CHIAVI_APIFY) {
    const res = await apify(`/acts/${ATTORE}/runs/last`, undefined, chiave);
    if (res.status === 404) continue;
    if (!res.ok) {
      errore = `Apify runs/last ${res.status}`;
      continue;
    }
    const run = ((await res.json()) as { data?: RunApify }).data ?? null;
    if (run && (!ultima || Date.parse(run.startedAt) > Date.parse(ultima.startedAt))) ultima = run;
  }
  if (!ultima && errore) throw new Error(errore);
  return ultima;
}

/** Avvia la lettura della lista membri (l'attore impiega ~4 minuti: si raccoglie al giro dopo). */
async function avviaRun(cookies: unknown[]): Promise<string> {
  const pagina = `${SKOOL_COMMUNITY_URL.replace(/\/$/, "")}/-/members`;
  const res = await apify(`/acts/${ATTORE}/runs?timeout=${TIMEOUT_RUN_S}&maxTotalChargeUsd=${SPESA_MAX_USD}`, {
    method: "POST",
    body: JSON.stringify({
      startUrls: [pagina],
      includeAdminUsers: true,
      includeProfileDetails: false,
      includeContactsFromWebsite: false,
      alphabetSearchRefinement: false,
      maxItems: 2000,
      cookies,
      proxy: { useApifyProxy: true },
    }),
  });
  if (!res.ok) throw new Error(`l'attore «${ATTORE}» non parte (${res.status}): ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const corpo = (await res.json()) as { data?: { id?: string } };
  return corpo.data?.id ?? "";
}

/** Legge il dataset della run, abbina e salva. */
async function salva(admin: SupabaseClient, run: RunApify, chi: "cron" | "team") {
  const res = await apify(`/datasets/${run.defaultDatasetId}/items?clean=true&format=json`);
  if (!res.ok) throw new Error(`dataset Apify ${res.status}`);
  const items = (await res.json().catch(() => null)) as unknown[] | null;
  if (!Array.isArray(items)) throw new Error("dataset Apify non leggibile");
  const inizio = run.finishedAt ?? new Date().toISOString();

  // Un membro compare più volte (ricerche sovrapposte dell'attore): si tiene l'ultimo.
  const perId = new Map<string, Membro>();
  for (const i of items) {
    const m = daItem(i);
    if (m) perId.set(m.skool_user_id, m);
  }
  const membri = [...perId.values()];
  if (membri.length === 0) {
    const chiavi = items[0] && typeof items[0] === "object" ? Object.keys(items[0] as Record<string, unknown>).slice(0, 40) : [];
    await avviso(
      items.length === 0
        ? "Nessun membro letto: probabilmente i cookie di Skool (SKOOL_COOKIES) sono scaduti."
        : `Membri non riconosciuti (${items.length} letti): l'attore ha cambiato forma. Campi del primo: ${chiavi.join(", ")}`,
    );
    // Si segna lo stesso la lettura, così il giro dopo non riprova sulla stessa run.
    await admin.from("skool_punti").update({ letto_il: inizio }).neq("skool_user_id", "");
    return { ok: false as const, stato: "vuota", letti: items.length };
  }

  const [{ data: ruoli, error: e1 }, { data: manualiRighe, error: e2 }, { count: primaTotale }] = await Promise.all([
    admin.from("user_roles").select("id, email, nombre").eq("rol", "cliente"),
    admin.from("skool_punti").select("skool_user_id, cliente_id").eq("abbinato_con", "manuale"),
    admin.from("skool_punti").select("skool_user_id", { count: "exact", head: true }),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;
  const manuali = new Map<string, string>();
  for (const r of manualiRighe ?? []) if (r.cliente_id) manuali.set(r.skool_user_id, r.cliente_id);
  const abbinamenti = abbina(membri, (ruoli ?? []) as Cliente[], manuali);

  const righe = membri.map((m) => {
    const a = abbinamenti.get(m.skool_user_id) ?? null;
    return { ...m, cliente_id: a?.cliente_id ?? null, abbinato_con: a?.abbinato_con ?? null, letto_il: inizio };
  });
  // Prima si liberano i clienti che oggi vanno a un altro membro (l'indice è unico su cliente_id).
  const clientiDiOggi = righe.flatMap((r) => (r.cliente_id ? [r.cliente_id] : []));
  if (clientiDiOggi.length) {
    const { error } = await admin
      .from("skool_punti")
      .update({ cliente_id: null, abbinato_con: null })
      .in("cliente_id", clientiDiOggi)
      .neq("abbinato_con", "manuale");
    if (error) throw error;
  }
  const { error: e3 } = await admin.from("skool_punti").upsert(righe, { onConflict: "skool_user_id" });
  if (e3) throw e3;
  // Chi non c'è più nella community si cancella, ma solo se la lettura sembra completa (almeno l'80 % di prima).
  if (membri.length >= 0.8 * (primaTotale ?? 0)) {
    const { error } = await admin.from("skool_punti").delete().lt("letto_il", inizio);
    if (error) throw error;
  }

  const trovati = new Set(clientiDiOggi);
  return {
    ok: true as const,
    stato: "salvata",
    letti: items.length,
    salvati: righe.length,
    abbinati: clientiDiOggi.length,
    // Al team: i clienti che non hanno trovato il loro membro Skool.
    senza_membro: chi === "team" ? (ruoli ?? []).filter((c) => !trovati.has(c.id)).map((c) => c.nombre || c.email || c.id) : undefined,
  };
}

/**
 * Ogni chiamata fa il passo che serve:
 *  - run in corso → «in_corso»;
 *  - run finita bene e non ancora salvata → si salva;
 *  - run fallita e non ancora segnalata → avviso; poi si può ripartire;
 *  - altrimenti, se non è partita una run negli ultimi GIORNI_TRA_LETTURE giorni (contando dalle 05:00 UTC di oggi, così
 *    una lettura a mano la sera non fa saltare il giro del mattino) o lo chiede il team → si avvia una run nuova.
 *    Ogni 3 giorni dal 03/12/2026 (Wesley: «facciamo ogni 3 giorni così dividiamo i costi»): ~0,15-0,20 $ a lettura.
 * Il cron gira ogni 10 minuti dalle 06:00 alle 06:50 UTC: il primo giro avvia, uno dei successivi salva.
 */
Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const chi = (await richiediCronOTeam(req)) === "cron" ? "cron" : "team";
    const admin = adminClient();

    let cookies: unknown;
    try {
      cookies = JSON.parse(SKOOL_COOKIES);
    } catch {
      cookies = null;
    }
    if (!HAS_APIFY || !Array.isArray(cookies) || cookies.length === 0) {
      await avviso("Mancano il token di Apify o i cookie di Skool (SKOOL_COOKIES): i punti non si possono leggere.");
      return json({ ok: false, error: "Mancano il token di Apify o i cookie di Skool." });
    }

    const { data: ultimaLettura } = await admin.from("skool_punti").select("letto_il").order("letto_il", { ascending: false }).limit(1).maybeSingle();
    const lettoIl = ultimaLettura?.letto_il ? Date.parse(ultimaLettura.letto_il) : 0;
    const run = await ultimaRun();

    if (run && (run.status === "READY" || run.status === "RUNNING")) return json({ ok: true, stato: "in_corso" });
    const finita = run?.finishedAt ? Date.parse(run.finishedAt) : 0;
    if (run && run.status === "SUCCEEDED" && finita > lettoIl) return json(await salva(admin, run, chi));
    if (run && run.status !== "SUCCEEDED" && finita > lettoIl && chi === "cron") {
      // Una run andata male si segnala una volta sola: si segna la lettura come fatta a quell'ora.
      await avviso(`La lettura dei membri non è riuscita (run ${run.id}, ${run.status}). Riprovo domani mattina, oppure premi «Aggiorna i punti» nella pagina Lezioni.`);
      await admin.from("skool_punti").update({ letto_il: run.finishedAt }).neq("skool_user_id", "");
    }

    const partita = run ? Date.parse(run.startedAt) : 0;
    const oggi = new Date();
    const inizioGiro = Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth(), oggi.getUTCDate(), 5, 0) - (GIORNI_TRA_LETTURE - 1) * 86_400_000;
    if (chi === "team" || partita < inizioGiro) {
      const id = await avviaRun(cookies);
      return json({ ok: true, stato: "avviata", run: id });
    }
    return json({ ok: true, stato: "aggiornata" });
  } catch (err) {
    if (err instanceof Error && !(err instanceof HttpError)) await avviso(err.message.slice(0, 300));
    return gestisciErrore(err);
  }
});
