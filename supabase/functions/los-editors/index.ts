/**
 * los-editors — beta del «cervello online» di los-video (Wesley, 03/12/2026: «proviamo a fare una versione beta.
 * su wesleycaicedo.com solo ad uso di wesley me. si chiamerà Los-editors»). La chiama SOLO la CLI `los` del
 * repository los-video, con un token OAuth dell'app «Los-editors» (accesso in `accesso.ts`). Il PC fa il lavoro
 * pesante (render, trascrizione…); qui sta il metodo, che non esce mai: tornano solo piani e problemi.
 * verify_jwt: false perché l'accesso lo controlla `richiediLosEditors` (token OAuth + app ammessa + cliente aperto).
 *
 * Body (POST):
 *   { azione: "inizia" }                                  → { ok, nome, stili, documenti }  (elenco senza testo)
 *   { azione: "mestiere", slug }                          → { ok, slug, versione, titolo, testo }  solo tipo mestiere
 *   { azione: "pubblica", slug, tipo, titolo, testo }     → { ok, slug, versione, nuova }
 *   { azione: "piano", stile, progetto, testo, materiali? } → { ok, piano_id, piano, documenti }   (carosello)
 *   { azione: "piano", stile: "retention", progetto, parole: [{t,s,e}], durata, avatar?, nota? } → { ok, piano_id, stato: "in_corso" }
 *   { azione: "stato", piano_id }                        → { ok, stato, piano?, errore? }  (il piano retention si fa in sottofondo)
 *   { azione: "controlla", stile, piano, immagini: [{ nome, base64 }] } → { ok, problemi }
 * Limite: 60 chiamate al giorno tra piano e controlla (`los_uso`).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { HAS_ANTHROPIC } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { richiediLosEditors } from "./accesso.ts";
import { elenco, pubblica, ultimo } from "./documenti.ts";
import { controlla, faiPiano, statoPiano, STILI } from "./regista.ts";

const LIMITE_GIORNO = 60;
type Azione = "inizia" | "mestiere" | "documenti" | "pubblica" | "piano" | "stato" | "controlla";
const AZIONI: Azione[] = ["inizia", "mestiere", "documenti", "pubblica", "piano", "stato", "controlla"];

async function registra(admin: SupabaseClient, cliente: string, azione: Azione, ok: boolean, dettaglio?: string) {
  await admin.from("los_uso").insert({ cliente_id: cliente, azione, ok, dettaglio: dettaglio?.slice(0, 300) ?? null });
}

async function controllaLimite(admin: SupabaseClient, cliente: string) {
  const da = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error } = await admin.from("los_uso").select("id", { count: "exact", head: true }).eq("cliente_id", cliente).in("azione", ["piano", "controlla"]).gte("created_at", da);
  if (error) throw new Error(`los_uso: ${error.message}`);
  if ((count ?? 0) >= LIMITE_GIORNO) throw new HttpError(429, `Limite di ${LIMITE_GIORNO} piani e controlli in 24 ore raggiunto.`);
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const admin = adminClient();
  let cliente = "";
  let azione: Azione | null = null;
  try {
    if (req.method !== "POST") throw new HttpError(405, "Solo POST");
    const chi = await richiediLosEditors(req, admin);
    cliente = chi.id;
    const b = await leggiBody<Record<string, unknown>>(req);
    azione = AZIONI.includes(b.azione as Azione) ? (b.azione as Azione) : null;
    if (!azione) throw new HttpError(400, `azione: una tra ${AZIONI.join(", ")}`);

    let out: Record<string, unknown>;
    if (azione === "inizia" || azione === "documenti") {
      out = { nome: chi.nome, stili: Object.keys(STILI), documenti: await elenco(admin) };
    } else if (azione === "mestiere") {
      const d = typeof b.slug === "string" ? await ultimo(admin, b.slug) : null;
      if (!d || d.tipo !== "mestiere") throw new HttpError(404, "Documento non trovato o non consultabile.");
      out = { slug: d.slug, versione: d.versione, titolo: d.titolo, testo: d.testo };
    } else if (azione === "pubblica") {
      out = await pubblica(admin, cliente, b);
    } else if (azione === "stato") {
      out = await statoPiano(admin, cliente, b);
    } else {
      if (!HAS_ANTHROPIC) throw new HttpError(503, "Il regista non è configurato (manca la chiave Anthropic).");
      await controllaLimite(admin, cliente);
      out = azione === "piano" ? await faiPiano(admin, cliente, b) : await controlla(admin, cliente, b);
    }
    // Lo stato si chiede ogni pochi secondi mentre il piano si fa: non si registra (e `los_uso` non lo prevede).
    if (azione !== "stato") await registra(admin, cliente, azione, true, azione === "pubblica" ? String(out.slug ?? "") : undefined);
    return json({ ok: true, ...out });
  } catch (err) {
    if (cliente && azione && azione !== "stato") await registra(admin, cliente, azione, false, err instanceof Error ? err.message : "errore").catch(() => {});
    if (!(err instanceof HttpError)) await logError("los-editors", err, { azione }, { silent: true });
    return gestisciErrore(err);
  }
});
