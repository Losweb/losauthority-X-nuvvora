/**
 * aura-roadmap — la roadmap del percorso del cliente (03/12/2026, Wesley: «Aura crei il percorso in base alla
 * chiamata 1:1 e ai suoi obiettivi, e faccia una road map»; «serve sia il piano d'azione sia l'onboarding»).
 * La meta dagli obiettivi dell'onboarding, le fasi dalle tappe del piano d'azione della chiamata (`compiti`).
 *   · `{}` (cron ogni 15 min, team): i clienti con onboarding inviato e piano d'azione di Aura che non hanno la
 *     roadmap o per cui sono cambiati obiettivi o tappe (`fonte_hash`); al massimo 2 per giro.
 *   · `{ cliente_id, rigenera?: true }` (team): quel cliente adesso; con `rigenera` anche se non è cambiato niente.
 * Senza onboarding inviato non si fa: il cliente vede prima l'onboarding (GatePercorso).
 * Risposta { ok, fatte: [{cliente, stato}] }.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { leggiJsonModello } from "../_shared/json.ts";
import { logError } from "../_shared/log.ts";
import { type DatiRoadmap, promptRoadmap, SYSTEM_ROADMAP } from "./prompt.ts";

const MAX_PER_GIRO = 2;
const MAX_TENTATIVI = 3;
const FERMA_DOPO_MS = 10 * 60_000;
const MODELLO = Deno.env.get("ROADMAP_MODEL") || "claude-opus-5-5";

interface Tappa {
  id: string;
  testo: string;
  ordine: number;
  figli: Array<{ testo: string; stato: string; ordine: number }>;
}

interface Fase {
  titolo: string;
  dal: string;
  al: string;
  risultato: string;
  perche: string;
  tappe: string[];
  da_definire: boolean;
}

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const isoData = (d: Date) => d.toISOString().slice(0, 10);
const giorno = (iso: string) => new Date(`${iso}T12:00:00Z`);
const piuGiorni = (iso: string, n: number) => isoData(new Date(giorno(iso).getTime() + n * 86_400_000));

async function sha(testo: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** I markdown link di Fathom («[testo](url)») → testo, e niente righe vuote doppie. */
function pulisciRiassunto(t: string | null): string | null {
  if (!t) return null;
  return t.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000) || null;
}

interface Contesto {
  dati: DatiRoadmap;
  tappe: Tappa[];
  hash: string;
  metaOnboarding: string;
}

/** Tutto quello che serve per un cliente; null se manca l'onboarding inviato o il piano d'azione. */
async function leggiContesto(admin: SupabaseClient, clienteId: string): Promise<Contesto | null> {
  const [ob, cli, ruolo, compiti, call] = await Promise.all([
    admin.from("data_onboarding").select("stato, obiettivo_6_mesi, competenza_obiettivo, da_evitare, perche_ora, fatturato_fascia").eq("id", clienteId).maybeSingle(),
    admin.from("clienti").select("data_inizio, data_fine").eq("id", clienteId).maybeSingle(),
    admin.from("user_roles").select("nombre").eq("id", clienteId).maybeSingle(),
    admin.from("compiti").select("id, padre_id, testo, stato, ordine, origine").eq("cliente_id", clienteId).order("ordine"),
    admin.from("chiamate").select("riassunto, registrata_il, created_at").eq("cliente_id", clienteId).eq("piano_stato", "pronto").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  for (const r of [ob, cli, ruolo, compiti, call]) if (r.error) throw r.error;
  const o = ob.data as Record<string, string | null> | null;
  if (!o || o.stato !== "inviato" || !o.obiettivo_6_mesi?.trim()) return null;
  const righe = (compiti.data ?? []) as Array<{ id: string; padre_id: string | null; testo: string; stato: string; ordine: number; origine: string }>;
  const padri = righe.filter((r) => !r.padre_id);
  if (!padri.some((r) => r.origine === "aura")) return null;
  const tappe: Tappa[] = padri.map((p) => ({
    id: p.id,
    testo: p.testo,
    ordine: p.ordine,
    figli: righe.filter((r) => r.padre_id === p.id).map((r) => ({ testo: r.testo, stato: r.stato, ordine: r.ordine })),
  }));

  // Le date del programma: quelle del contratto; senza, dalla chiamata (o da oggi) per 6 mesi.
  const c = cli.data as { data_inizio: string | null; data_fine: string | null } | null;
  const ch = call.data as { riassunto: string | null; registrata_il: string | null; created_at: string } | null;
  const inizio = c?.data_inizio ?? (ch ? (ch.registrata_il ?? ch.created_at).slice(0, 10) : isoData(new Date()));
  let fine = c?.data_fine ?? null;
  if (!fine || fine <= inizio) {
    const f = giorno(inizio);
    f.setUTCMonth(f.getUTCMonth() + 6);
    fine = isoData(f);
  }

  const dati: DatiRoadmap = {
    nome: (ruolo.data as { nombre: string | null } | null)?.nombre ?? "Cliente",
    obiettivo6Mesi: o.obiettivo_6_mesi.trim(),
    competenza: o.competenza_obiettivo?.trim() || null,
    daEvitare: o.da_evitare?.trim() || null,
    percheOra: o.perche_ora?.trim() || null,
    fatturato: o.fatturato_fascia?.trim() || null,
    inizio,
    fine,
    oggi: isoData(new Date()),
    riassuntoCall: pulisciRiassunto(ch?.riassunto ?? null),
    tappe: tappe.map((t) => ({ titolo: t.testo, compiti: t.figli.map((f) => f.testo), fatti: t.figli.filter((f) => f.stato === "fatto").length })),
  };
  // L'impronta: obiettivi, date e tappe (non le spunte: spuntare un compito non deve riscrivere la roadmap).
  const hash = await sha(JSON.stringify([dati.obiettivo6Mesi, dati.competenza, dati.daEvitare, dati.percheOra, inizio, fine, tappe.map((t) => [t.id, t.testo])]));
  return { dati, tappe, hash, metaOnboarding: dati.obiettivo6Mesi };
}

/**
 * Dalla risposta di Aura alle fasi: date dentro il programma e una dopo l'altra senza buchi, ogni tappa in una
 * sola fase e nell'ordine; una tappa dimenticata va nella fase della tappa prima (o nella prima fase).
 */
export function fasiDaRisposta(grezzo: unknown, tappe: Tappa[], inizio: string, fine: string): Fase[] | null {
  if (!Array.isArray(grezzo)) return null;
  const fasi: Fase[] = [];
  const usate = new Set<number>();
  for (const f of grezzo) {
    if (!f || typeof f !== "object") continue;
    const o = f as Record<string, unknown>;
    const titolo = str(o.titolo, 60);
    const risultato = str(o.risultato, 300);
    if (!titolo || !risultato) continue;
    const numeri: number[] = [];
    for (const v of Array.isArray(o.tappe) ? o.tappe : []) {
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isInteger(n) || n < 1 || n > tappe.length || usate.has(n)) continue;
      usate.add(n);
      numeri.push(n);
    }
    fasi.push({
      titolo,
      dal: typeof o.dal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.dal) ? o.dal : "",
      al: typeof o.al === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.al) ? o.al : "",
      risultato,
      perche: str(o.perche, 300) ?? "",
      tappe: numeri.sort((a, b) => a - b).map(String),
      da_definire: o.da_definire === true && numeri.length === 0,
    });
  }
  const conTappe = fasi.filter((f) => f.tappe.length > 0);
  if (conTappe.length === 0 || fasi.length > 6) return null;
  // Tappe dimenticate: nella fase della tappa precedente.
  for (let n = 1; n <= tappe.length; n++) {
    if (usate.has(n)) continue;
    const casa = [...fasi].reverse().find((f) => f.tappe.some((t) => Number(t) < n)) ?? conTappe[0];
    casa.tappe.push(String(n));
    casa.tappe.sort((a, b) => Number(a) - Number(b));
    usate.add(n);
  }
  // Date: dentro il programma, crescenti, contigue (la prima parte dall'inizio, l'ultima finisce alla fine).
  let dal = inizio;
  fasi.forEach((f, i) => {
    f.dal = dal;
    const ultimo = i === fasi.length - 1;
    let al = f.al && f.al > dal && f.al < fine ? f.al : "";
    if (ultimo) al = fine;
    if (!al) {
      // Senza una data buona: il tempo che resta diviso per le fasi che restano.
      const resto = (giorno(fine).getTime() - giorno(dal).getTime()) / 86_400_000;
      al = piuGiorni(dal, Math.max(7, Math.floor(resto / (fasi.length - i))) - 1);
    }
    f.al = al;
    dal = piuGiorni(al, 1);
  });
  // Da numeri a id delle tappe vere.
  for (const f of fasi) f.tappe = f.tappe.map((n) => tappe[Number(n) - 1].id);
  return fasi;
}

async function genera(admin: SupabaseClient, clienteId: string, ctx: Contesto): Promise<{ stato: "pronta" | "errore"; errore?: string }> {
  const testo = await streamAnthropicText({
    system: SYSTEM_ROADMAP,
    user: promptRoadmap(ctx.dati),
    maxTokens: 4000,
    model: MODELLO,
    effort: "medium",
    riserva: { model: ANTHROPIC_MODEL },
    tag: "aura-roadmap",
    utente: clienteId,
    timeoutMs: 120_000,
  });
  if (!testo) return { stato: "errore", errore: "Aura non ha risposto." };
  const blocco = /<dati>([\s\S]*?)(<\/dati>|$)/.exec(testo)?.[1] ?? testo;
  const { json: dati, errore } = leggiJsonModello(blocco);
  const fasi = dati ? fasiDaRisposta(dati.fasi, ctx.tappe, ctx.dati.inizio, ctx.dati.fine) : null;
  if (!dati || !fasi) {
    await logError("aura-roadmap:risposta", "Roadmap non leggibile", { cliente: clienteId, errore, fine: testo.slice(-300) }, { silent: true });
    return { stato: "errore", errore: "La risposta di Aura non si legge." };
  }
  const { error } = await admin
    .from("roadmap")
    .update({
      stato: "pronta",
      meta: str(dati.meta, 400) ?? ctx.metaOnboarding.slice(0, 400),
      meta_onboarding: ctx.metaOnboarding.slice(0, 2000),
      da_evitare: str(dati.da_evitare, 400),
      partenza: str(dati.partenza, 300),
      inizio: ctx.dati.inizio,
      fine: ctx.dati.fine,
      fasi,
      fonte_hash: ctx.hash,
      errore: null,
      tentativi: 0,
      modello: MODELLO,
      generata_il: new Date().toISOString(),
    })
    .eq("cliente_id", clienteId);
  if (error) throw error;
  return { stato: "pronta" };
}

/** Prende in carico un cliente (una riga `in_corso`): con cron e team insieme lo lavora uno solo. */
async function prendi(admin: SupabaseClient, clienteId: string, forza: boolean): Promise<boolean> {
  const { data: riga } = await admin.from("roadmap").select("stato, avviata_il, tentativi").eq("cliente_id", clienteId).maybeSingle();
  const r = riga as { stato: string; avviata_il: string | null; tentativi: number } | null;
  const adesso = new Date().toISOString();
  if (!r) {
    const { error } = await admin.from("roadmap").insert({ cliente_id: clienteId, stato: "in_corso", avviata_il: adesso, tentativi: 1 });
    return !error;
  }
  const ferma = r.stato === "in_corso" && r.avviata_il && Date.now() - Date.parse(r.avviata_il) > FERMA_DOPO_MS;
  if (r.stato === "in_corso" && !ferma && !forza) return false;
  if (!forza && r.tentativi >= MAX_TENTATIVI && r.stato === "errore") return false;
  const { error } = await admin
    .from("roadmap")
    .update({ stato: "in_corso", avviata_il: adesso, tentativi: Math.min(20, (forza ? 0 : r.tentativi) + 1) })
    .eq("cliente_id", clienteId);
  return !error;
}

async function lavora(admin: SupabaseClient, clienteId: string, rigenera: boolean) {
  const ctx = await leggiContesto(admin, clienteId);
  if (!ctx) return { cliente: clienteId, stato: "manca_onboarding_o_piano" };
  const { data: att } = await admin.from("roadmap").select("stato, fonte_hash, tentativi").eq("cliente_id", clienteId).maybeSingle();
  const a = att as { stato: string; fonte_hash: string | null; tentativi: number } | null;
  if (!rigenera && a?.stato === "pronta" && a.fonte_hash === ctx.hash) return { cliente: clienteId, stato: "invariata" };
  if (!rigenera && a?.stato === "errore" && a.fonte_hash === ctx.hash && a.tentativi >= MAX_TENTATIVI) return { cliente: clienteId, stato: "errore_fermo" };
  if (!(await prendi(admin, clienteId, rigenera))) return { cliente: clienteId, stato: "gia_in_corso" };
  try {
    const esito = await genera(admin, clienteId, ctx);
    if (esito.stato === "errore") await admin.from("roadmap").update({ stato: "errore", errore: esito.errore, fonte_hash: ctx.hash }).eq("cliente_id", clienteId);
    return { cliente: clienteId, stato: esito.stato };
  } catch (err) {
    await logError("aura-roadmap", err, { cliente: clienteId }, { silent: true });
    await admin.from("roadmap").update({ stato: "errore", errore: "Errore interno.", fonte_hash: ctx.hash }).eq("cliente_id", clienteId);
    return { cliente: clienteId, stato: "errore" };
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    await richiediCronOTeam(req);
    if (!HAS_ANTHROPIC) return json({ ok: false, error: "Aura non è configurata." });
    const admin = adminClient();
    const body = await leggiBody<{ cliente_id?: unknown; rigenera?: unknown }>(req);
    if (typeof body.cliente_id === "string") {
      return json({ ok: true, fatte: [await lavora(admin, body.cliente_id, body.rigenera === true)] });
    }
    // Il giro: i clienti con una tappa scritta da Aura (il piano d'azione della chiamata).
    const { data: conPiano, error } = await admin.from("compiti").select("cliente_id").is("padre_id", null).eq("origine", "aura");
    if (error) throw error;
    const clienti = [...new Set((conPiano ?? []).map((r) => r.cliente_id as string))];
    const fatte: Array<{ cliente: string; stato: string }> = [];
    let generate = 0;
    for (const id of clienti) {
      if (generate >= MAX_PER_GIRO) break;
      const esito = await lavora(admin, id, false);
      fatte.push(esito);
      if (esito.stato === "pronta" || esito.stato === "errore") generate++;
    }
    return json({ ok: true, fatte });
  } catch (err) {
    return gestisciErrore(err);
  }
});
