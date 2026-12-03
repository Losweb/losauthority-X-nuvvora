/**
 * aura-metodo — «Spiegami come lavori», dentro la fase Offerta (03/12/2026). Il cliente racconta ad Aura come
 * lavora (in chat, anche a voce) oppure carica un documento: Aura ne ricava i pezzi della banca del metodo
 * (`metodo_pezzi`, vedi `_shared/metodo/banca.ts`), che poi `aura-idee` usa per scrivere i suoi video.
 * Body:
 *   { azione: "inizia" }               → primo messaggio di Aura (se la conversazione è vuota). { ok, messaggio_id }
 *   { messaggio }                      → un turno dell'intervista. { ok, messaggio_id, risposta, pezzi }
 *   { riprova_messaggio_id }           → rifà una risposta finita in errore.
 *   { azione: "ferma" }                → tasto stop: le risposte in corso diventano «Fermata». { ok }
 *   { azione: "documento", documento_id } → legge un documento caricato nel bucket `metodo` (PDF o testo) e
 *                                           ne salva i pezzi. { ok, pezzi, nota }
 * La riga di Aura nasce 'in_corso' e finisce 'completato' o 'errore'. Rate limit: aura_help_allowed(user, 60, 3600, 'metodo').
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { nomeCliente } from "../_shared/materiale.ts";
import { bloccoPosizionamento } from "../_shared/posizionamento/blocco.ts";
import { bloccoFondamenta } from "../aura-idee/fondamenta.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { estraiPezzi, leggiBanca, renderBanca, salvaPezzi } from "../_shared/metodo/banca.ts";
import { APERTURA, costruisciPrompt, type Storico, SYSTEM_DOCUMENTO, SYSTEM_INTERVISTA } from "./prompt.ts";

type Body = { azione?: unknown; messaggio?: unknown; riprova_messaggio_id?: unknown; documento_id?: unknown };

const MAX_MESSAGGIO = 6000;
const MAX_STORICO = 14;
const MAX_TESTO_DOCUMENTO = 150_000;
const MSG_ERRORE_AURA = "Aura non riesce a rispondere in questo momento. Riprova tra poco.";

async function nuovaRigaAura(admin: SupabaseClient, clienteId: string): Promise<string> {
  const { data, error } = await admin.from("metodo_messaggi").insert({ cliente_id: clienteId, ruolo: "aura", stato: "in_corso", modello: ANTHROPIC_MODEL }).select("id").single();
  if (error || !data) throw error ?? new Error("messaggio aura non creato");
  return (data as { id: string }).id;
}

/** Un turno di Aura sulla riga `auraId` già creata 'in_corso'. */
async function turno(admin: SupabaseClient, clienteId: string, auraId: string, escludi: string[], messaggio: string, signal?: AbortSignal) {
  const [nome, fondamenta, posizionamento, banca, storico] = await Promise.all([
    nomeCliente(admin, clienteId),
    bloccoFondamenta(admin, clienteId).catch(() => null),
    bloccoPosizionamento(admin, clienteId),
    leggiBanca(admin, clienteId),
    admin.from("metodo_messaggi").select("ruolo, contenuto").eq("cliente_id", clienteId).not("id", "in", `(${escludi.join(",")})`).eq("stato", "completato").order("created_at", { ascending: false }).limit(MAX_STORICO),
  ]);
  const testo = await streamAnthropicText({
    system: SYSTEM_INTERVISTA,
    user: costruisciPrompt({ nome, fondamenta, posizionamento, banca: renderBanca(banca, true), storico: ((storico.data ?? []) as Storico[]).reverse(), messaggio }),
    maxTokens: 4000,
    effort: "medium",
    tag: "aura-metodo",
    utente: clienteId,
    signal,
    timeoutMs: 120_000,
  });
  if (!testo && signal?.aborted) {
    await admin.from("metodo_messaggi").update({ stato: "errore", errore: "Fermata" }).eq("id", auraId);
    throw new HttpError(499, "Fermata dal cliente.");
  }
  if (!testo) {
    await admin.from("metodo_messaggi").update({ stato: "errore", errore: "Nessuna risposta dal modello" }).eq("id", auraId);
    await logError("aura-metodo:anthropic", "Nessuna risposta da Aura", { user: clienteId }, { silent: true });
    throw new HttpError(503, MSG_ERRORE_AURA);
  }
  // Stop esplicito: la riga non è più in corso, la risposta si scarta e la banca non si tocca.
  const { data: ancora } = await admin.from("metodo_messaggi").select("stato").eq("id", auraId).maybeSingle();
  if ((ancora as { stato: string } | null)?.stato !== "in_corso") throw new HttpError(499, "Fermata dal cliente.");
  const { testo: risposta, pezzi } = estraiPezzi(testo);
  const scritti = await salvaPezzi(admin, clienteId, pezzi, "chat");
  const contenuto = risposta || "Ho segnato tutto nella tua banca qui accanto.";
  const { error } = await admin.from("metodo_messaggi").update({ stato: "completato", contenuto, errore: null }).eq("id", auraId);
  if (error) throw error;
  return { messaggio_id: auraId, risposta: contenuto, pezzi: scritti };
}

function base64(bytes: Uint8Array): string {
  let s = "";
  const passo = 0x8000;
  for (let i = 0; i < bytes.length; i += passo) s += String.fromCharCode(...bytes.subarray(i, i + passo));
  return btoa(s);
}

/** Legge un documento del cliente e salva i pezzi. Lo stato del documento racconta come è andata. */
async function leggiDocumento(admin: SupabaseClient, clienteId: string, documentoId: string) {
  const { data: riga } = await admin.from("metodo_documenti").select("id, nome, storage_path, stato").eq("id", documentoId).eq("cliente_id", clienteId).maybeSingle();
  if (!riga) throw new HttpError(404, "Documento non trovato.");
  const d = riga as { id: string; nome: string; storage_path: string; stato: string };
  if (d.stato === "in_corso") throw new HttpError(409, "Aura sta già leggendo questo documento.");
  // Solo file nella cartella del cliente (c'è anche il vincolo in tabella).
  if (!d.storage_path.startsWith(`${clienteId}/`) || d.storage_path.includes("..")) throw new HttpError(403, "Documento non valido.");
  const chiudi = (stato: string, extra: Record<string, unknown> = {}) => admin.from("metodo_documenti").update({ stato, ...extra }).eq("id", d.id);
  await chiudi("in_corso", { errore: null });
  try {
    const ext = d.storage_path.slice(d.storage_path.lastIndexOf(".") + 1).toLowerCase();
    const { data: blob, error } = await admin.storage.from("metodo").download(d.storage_path);
    if (error || !blob) throw error ?? new Error("file assente");
    let contenuto: Array<Record<string, unknown>>;
    if (ext === "pdf") {
      contenuto = [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64(new Uint8Array(await blob.arrayBuffer())) }, title: d.nome }];
    } else if (ext === "txt" || ext === "md") {
      const testo = (await blob.text()).slice(0, MAX_TESTO_DOCUMENTO);
      if (testo.trim().length < 20) {
        await chiudi("non_leggibile", { errore: "Il file è vuoto." });
        return { pezzi: 0, nota: "Il file è vuoto." };
      }
      contenuto = [{ type: "text", text: `=== DOCUMENTO: ${d.nome} ===\n${testo}` }];
    } else {
      await chiudi("non_leggibile", { errore: "Leggo solo PDF e file di testo: salvalo in PDF e ricaricalo." });
      return { pezzi: 0, nota: "Leggo solo PDF e file di testo." };
    }
    const banca = renderBanca(await leggiBanca(admin, clienteId), true);
    const testo = await streamAnthropicText({
      system: SYSTEM_DOCUMENTO,
      user: [...contenuto, { type: "text", text: `${banca ?? "=== IL METODO DEL CLIENTE ===\n(la banca è ancora vuota)"}\n\nLeggi il documento «${d.nome}» e scrivi i pezzi nuovi.` }],
      maxTokens: 9000,
      effort: "low",
      tag: "aura-metodo:documento",
      utente: clienteId,
      timeoutMs: 130_000,
    });
    if (!testo) throw new Error("nessuna risposta dal modello");
    const { testo: nota, pezzi } = estraiPezzi(testo);
    const scritti = await salvaPezzi(admin, clienteId, pezzi.map((p) => ({ ...p, sostituisce: null })), "documento", d.id);
    await chiudi("letto", { pezzi_trovati: scritti, errore: scritti === 0 ? (nota || "Non ho trovato niente sul tuo modo di lavorare.").slice(0, 500) : null });
    return { pezzi: scritti, nota: nota.slice(0, 500) };
  } catch (e) {
    await logError("aura-metodo:documento", e, { user: clienteId, documento: d.id }, { silent: true });
    await chiudi("errore", { errore: "Non sono riuscita a leggerlo. Riprova, o caricalo come PDF più leggero." });
    throw new HttpError(503, "Aura non è riuscita a leggere il documento. Riprova tra poco.");
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "«Spiegami come lavori» è riservato ai clienti.");
    const body = await leggiBody<Body>(req);
    const admin = adminClient();

    if (body.azione === "ferma") {
      await admin.from("metodo_messaggi").update({ stato: "errore", errore: "Fermata" }).eq("cliente_id", c.id).eq("ruolo", "aura").eq("stato", "in_corso");
      return json({ ok: true });
    }

    // Crediti del mese (_shared/crediti.ts): a credito finito Aura si ferma, prima di ogni altra cosa.
    await controllaCrediti(admin, c, "aura-metodo");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 60, p_window_secs: 3600, p_scope: "metodo" });
    if (errLimite) await logError("aura-metodo:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai scritto molto in poco tempo: riprova tra un'ora.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");

    if (body.azione === "documento") {
      if (typeof body.documento_id !== "string" || !body.documento_id) throw new HttpError(400, "Documento mancante.");
      return json({ ok: true, ...(await leggiDocumento(admin, c.id, body.documento_id)) });
    }

    if (body.azione === "inizia") {
      const { count } = await admin.from("metodo_messaggi").select("id", { count: "exact", head: true }).eq("cliente_id", c.id);
      if ((count ?? 0) > 0) return json({ ok: true, messaggio_id: null });
      const auraId = await nuovaRigaAura(admin, c.id);
      return json({ ok: true, ...(await turno(admin, c.id, auraId, [auraId], APERTURA, req.signal)) });
    }

    if (typeof body.riprova_messaggio_id === "string" && body.riprova_messaggio_id) {
      const { data: aura } = await admin.from("metodo_messaggi").select("id, created_at").eq("id", body.riprova_messaggio_id).eq("cliente_id", c.id).eq("ruolo", "aura").maybeSingle();
      if (!aura) throw new HttpError(404, "Messaggio non trovato.");
      const a = aura as { id: string; created_at: string };
      const { data: prec } = await admin.from("metodo_messaggi").select("id, contenuto").eq("cliente_id", c.id).eq("ruolo", "cliente").lt("created_at", a.created_at).order("created_at", { ascending: false }).limit(1).maybeSingle();
      await admin.from("metodo_messaggi").update({ stato: "in_corso", errore: null, contenuto: "" }).eq("id", a.id);
      const p = prec as { id: string; contenuto: string } | null;
      return json({ ok: true, ...(await turno(admin, c.id, a.id, p ? [a.id, p.id] : [a.id], p?.contenuto ?? APERTURA, req.signal)) });
    }

    const messaggio = typeof body.messaggio === "string" ? body.messaggio.trim().slice(0, MAX_MESSAGGIO) : "";
    if (messaggio.length < 2) throw new HttpError(400, "Scrivi una risposta ad Aura.");
    const { data: mio, error: e1 } = await admin.from("metodo_messaggi").insert({ cliente_id: c.id, ruolo: "cliente", contenuto: messaggio }).select("id").single();
    if (e1 || !mio) throw e1 ?? new Error("messaggio cliente non creato");
    const auraId = await nuovaRigaAura(admin, c.id);
    return json({ ok: true, ...(await turno(admin, c.id, auraId, [auraId, (mio as { id: string }).id], messaggio, req.signal)) });
  } catch (err) {
    return gestisciErrore(err);
  }
});
