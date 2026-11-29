/**
 * Il cliente come lo vede Wesley Coach (29/11/2026, richiesta di Wesley «facciamo le cose
 * da fare subito; sistema i 2000 caratteri dell'onboarding»):
 *
 * 1. Il RIASSUNTO della scheda onboarding (`coach_riassunti`). Prima il coach leggeva solo
 *    i primi 2000 caratteri della scheda (che va da ~8.700 a 14.000): la metà finale, dove
 *    stanno obiettivi, blocchi e tempo, non arrivava mai. Il riassunto lo scrive UNA volta
 *    il modello piccolo e si riscrive solo quando la scheda cambia (`fonte_hash`). Finché non
 *    c'è, questa risposta legge la scheda intera e il riassunto si prepara in sottofondo.
 * 2. Le FONDAMENTA in breve: avatar principale (chi è, cosa gli manca, cosa dice) e offerta
 *    (frase, promessa, gradini): così gli esempi del coach sono sul lavoro vero del cliente.
 * 3. Il PUNTO DEL PERCORSO, con la stessa logica della pagina «Il tuo percorso»
 *    (`src/features/area/hooks/usePercorso.ts`): onboarding → avatar → offerta →
 *    posizionamento → primi contenuti → clienti. Serve alla regola di Wesley «prima le
 *    fondamenta»: chi chiede di formati senza avatar viene riportato lì.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { MODELLO_SCEGLI } from "./mappa.ts";

/** Sotto questa lunghezza la scheda entra intera: non vale una chiamata al modello. */
const SCHEDA_CORTA = 3500;
/** Quanto della scheda entra mentre il riassunto non c'è ancora. */
const SCHEDA_SENZA_RIASSUNTO = 9000;
const MAX_RIASSUNTO = 5500;

async function impronta(testo: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const SYSTEM_RIASSUNTO = `Riassumi la scheda di onboarding di un cliente per il suo coach (Wesley Coach, il coach di Wesley Caicedo che aiuta professionisti e creator a crescere e vendere con i social).

Scrivi in italiano, a punti brevi, al massimo 3000 caratteri. Copri, se ci sono:
- lavoro: cosa fa e cosa vende, prezzi, come lo consegna;
- clienti: chi sono, come arrivano oggi, quanti, casi di successo;
- social: se pubblica, dove, cosa, risultati, cosa lo blocca;
- tempo e risorse: ore disponibili, chi lo aiuta, strumenti;
- obiettivi: cosa vuole ottenere e entro quando, perché adesso;
- blocchi, paure e frustrazioni (con le sue parole tra virgolette quando sono forti);
- cosa ama e cosa non vuole fare.
Regole: solo quello che c'è scritto, niente consigli né interpretazioni; le frasi del cliente che dicono molto riportale tra «»; niente titoli markdown, solo righe che iniziano con «- ».`;

/**
 * Il testo della scheda per il prompt del coach: il riassunto se è aggiornato, altrimenti
 * la scheda (lunga) e — se serve — il lavoro da lanciare in sottofondo per scriverlo.
 */
export async function schedaPerCoach(
  admin: SupabaseClient,
  clienteId: string,
  scheda: string,
): Promise<{ testo: string; daPreparare: (() => Promise<void>) | null }> {
  const pulita = scheda.trim();
  if (pulita.length <= SCHEDA_CORTA) return { testo: pulita, daPreparare: null };
  const hash = await impronta(pulita);
  const { data } = await admin.from("coach_riassunti").select("riassunto, fonte_hash").eq("cliente_id", clienteId).maybeSingle();
  const r = data as { riassunto: string; fonte_hash: string } | null;
  if (r && r.fonte_hash === hash) return { testo: r.riassunto, daPreparare: null };
  const testo = pulita.length > SCHEDA_SENZA_RIASSUNTO ? `${pulita.slice(0, SCHEDA_SENZA_RIASSUNTO)}…` : pulita;
  return { testo, daPreparare: () => scriviRiassunto(admin, clienteId, pulita, hash) };
}

async function scriviRiassunto(admin: SupabaseClient, clienteId: string, scheda: string, hash: string): Promise<void> {
  const testo = await streamAnthropicText({
    system: SYSTEM_RIASSUNTO,
    user: `=== SCHEDA ONBOARDING ===\n${scheda}`,
    maxTokens: 2500,
    model: MODELLO_SCEGLI,
    tag: "aura-coach-riassunto",
    utente: clienteId,
    timeoutMs: 60_000,
  });
  const riassunto = (testo ?? "").trim();
  if (riassunto.length < 50) {
    await logError("aura-coach:riassunto", "Riassunto della scheda vuoto", { cliente: clienteId }, { silent: true });
    return;
  }
  const { error } = await admin.from("coach_riassunti").upsert(
    { cliente_id: clienteId, riassunto: riassunto.slice(0, MAX_RIASSUNTO), fonte_hash: hash, modello: MODELLO_SCEGLI },
    { onConflict: "cliente_id" },
  );
  if (error) await logError("aura-coach:riassunto", error, { cliente: clienteId }, { silent: true });
}

const json = (v: unknown, max: number) => {
  const t = typeof v === "string" ? v : JSON.stringify(v ?? "");
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

/** Le parti dell'avatar che servono al coach per fare esempi giusti (il resto è per Crea idee). */
const CAMPI_AVATAR = ["nome", "eta", "situazione", "cosa_manca", "dolori", "desideri", "obiezioni", "linguaggio"] as const;

interface StatoPercorso {
  avatar: boolean;
  offerta: boolean;
  posizionamento: boolean;
  contenuti: number;
  lead: number;
}

const CONTENUTI_PER_PARTIRE = 3;

/** La tappa di adesso, con le stesse soglie della pagina «Il tuo percorso». */
function tappaAdesso(s: StatoPercorso): string {
  if (!s.avatar) return "AVATAR (pagina Avatar): deve ancora decidere a chi parlano i suoi contenuti";
  if (!s.offerta) return "OFFERTA (pagina Offerta): ha l'avatar, deve costruire cosa vende e come lo presenta";
  if (!s.posizionamento) return "POSIZIONAMENTO (pagina Posizionamento): ha avatar e offerta, deve scrivere chi è nel suo mercato e il profilo";
  if (s.contenuti < CONTENUTI_PER_PARTIRE) return `PRIMI CONTENUTI (Crea idee e Calendario): ha le fondamenta, ha ${s.contenuti} video su ${CONTENUTI_PER_PARTIRE} nel calendario`;
  if (s.lead === 0) return "CLIENTI (pagina Clienti): pubblica, deve iniziare a segnare chi gli scrive e chi compra";
  return "TUTTE LE FONDAMENTA FATTE: pubblica e segna i clienti; ora conta il volume, leggere i segnali e vendere";
}

/**
 * Il blocco `=== FONDAMENTA DEL CLIENTE ===`: punto del percorso, avatar principale e offerta
 * in breve. Null solo se mancano anche i dati per il percorso.
 */
export async function fondamentaPerCoach(admin: SupabaseClient, clienteId: string): Promise<string | null> {
  const [mappa, schede, offerta, posizionamento, contenuti, lead] = await Promise.all([
    admin.from("avatar_mappa").select("passo, ponte, arrivo").eq("cliente_id", clienteId).maybeSingle(),
    admin.from("avatar_scheda").select("principale, partenza, contenuto").eq("cliente_id", clienteId).order("principale", { ascending: false }).order("ordine").limit(3),
    admin.from("offerta").select("frase, scheda, completa_fatta_il").eq("cliente_id", clienteId).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("posizionamento").select("stato").eq("cliente_id", clienteId).maybeSingle(),
    admin.from("contenuti").select("id", { count: "exact", head: true }).eq("cliente_id", clienteId),
    admin.from("crm_lead").select("id", { count: "exact", head: true }).eq("cliente_id", clienteId),
  ]);
  const m = mappa.data as { passo: string; ponte: unknown; arrivo: unknown } | null;
  const righe = (schede.data ?? []) as Array<{ principale: boolean; partenza: unknown; contenuto: Record<string, unknown> }>;
  const o = offerta.data as { frase: string | null; scheda: Record<string, unknown> | null; completa_fatta_il: string | null } | null;
  const stato: StatoPercorso = {
    avatar: m?.passo === "fatto" && righe.length > 0,
    offerta: !!o?.completa_fatta_il,
    posizionamento: (posizionamento.data as { stato: string } | null)?.stato === "pronto",
    contenuti: contenuti.count ?? 0,
    lead: lead.error ? 0 : (lead.count ?? 0),
  };

  const parti = [
    "=== FONDAMENTA DEL CLIENTE (il suo lavoro vero: usalo negli esempi) ===",
    `Tappa di adesso nel percorso: ${tappaAdesso(stato)}.`,
    `Fatte: avatar ${stato.avatar ? "sì" : "no"} · offerta ${stato.offerta ? "sì" : "no"} · posizionamento ${stato.posizionamento ? "sì" : "no"} · video nel calendario ${stato.contenuti} · persone segnate in Clienti ${stato.lead}.`,
  ];
  if (m) parti.push(`Cosa vende (ponte): ${json(m.ponte, 600)}\nDove porta chi compra (arrivo): ${json(m.arrivo, 600)}`);
  const [principale, ...altre] = righe;
  if (principale) {
    const c = principale.contenuto ?? {};
    const campi = CAMPI_AVATAR.filter((k) => c[k] != null).map((k) => `${k}: ${json(c[k], 700)}`);
    parti.push(`Avatar principale${stato.avatar ? "" : " (ancora in costruzione)"} — partenza: ${json(principale.partenza, 400)}\n${campi.join("\n")}`);
    for (const a of altre) parti.push(`Altro avatar: ${json(a.contenuto?.nome ?? "", 80)} · partenza ${json(a.partenza, 300)}`);
  }
  if (o && (o.frase || o.scheda)) {
    const s = o.scheda ?? {};
    const gradini = Array.isArray(s.gradini)
      ? (s.gradini as Array<Record<string, unknown>>).map((g) => `${json(g.nome ?? g.livello ?? "", 60)} ${json(g.prezzo ?? "", 40)}`).join(" · ")
      : "";
    parti.push(
      [
        `Offerta${stato.offerta ? "" : " (ancora in costruzione)"}:`,
        o.frase ? `Frase: ${o.frase}` : "",
        s.promessa != null ? `Promessa: ${json(s.promessa, 600)}` : "",
        gradini ? `Gradini: ${gradini}` : "",
      ].filter(Boolean).join("\n"),
    );
  }
  return parti.join("\n");
}
