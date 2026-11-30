/**
 * Quello che Aura legge del cliente per le storie (piano della settimana e storie di oggi), già in
 * testo per il prompt: onboarding, avatar, offerta, posizionamento e il piano più recente.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { leggiMateriale, nomeCliente, renderScheda } from "../_shared/materiale.ts";
import { pulisciPiano } from "../_shared/stories/forma.ts";
import { avatarDi, renderAvatar } from "../aura-offerta/avatar.ts";
import { scriptDelCliente } from "../aura-idee/fondamenta.ts";

export const riga = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export interface RigaOfferta {
  frase: string | null;
  scheda: Record<string, unknown> | null;
}

export async function offertaDi(admin: SupabaseClient, clienteId: string): Promise<RigaOfferta | null> {
  const { data } = await admin.from("offerta").select("frase, scheda").eq("cliente_id", clienteId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as RigaOfferta | null) ?? null;
}

/** L'offerta per il prompt: la frase e le parti che servono alle storie (promessa, prove, garanzia, scarsità, freni). */
function renderOfferta(o: RigaOfferta): string {
  const s = o.scheda ?? {};
  const utili = Object.fromEntries(
    ["gradini", "promessa", "presentazione", "bonus", "garanzia", "scarsita", "arrivo", "centro", "come_fanno_tutti", "freni", "dipende_da_te", "dipende_dal_cliente"].filter((k) => k in s).map((k) => [k, s[k]]),
  );
  return [o.frase ? `Frase dell'offerta: ${o.frase}` : "", JSON.stringify(utili)].filter(Boolean).join("\n").slice(0, 12000);
}

async function posizionamentoDi(admin: SupabaseClient, clienteId: string): Promise<string> {
  const { data } = await admin.from("posizionamento").select("contenuto, stato").eq("cliente_id", clienteId).maybeSingle();
  const r = data as { contenuto: Record<string, unknown>; stato: string } | null;
  if (!r || r.stato !== "pronto") return "(non ancora scritto)";
  const { chi_sei, perche_tu, come_lo_dimostri } = r.contenuto;
  return JSON.stringify({ chi_sei, perche_tu, come_lo_dimostri }).slice(0, 4000);
}

/**
 * Le ultime settimane (fino a 4), in breve: promessa, regalo, l'arco scelto e i titoli dei giorni.
 * Servono a non rifare la stessa settimana (29/11/2026: tre piani di fila avevano lo stesso scheletro).
 */
async function pianoPrecedente(admin: SupabaseClient, clienteId: string, escludi?: string): Promise<string | undefined> {
  const { data } = await admin.from("piano_stories").select("id, contenuto, created_at").eq("cliente_id", clienteId).eq("stato", "pronto").order("created_at", { ascending: false }).limit(5);
  const righe = ((data ?? []) as { id: string; contenuto: unknown; created_at: string }[]).filter((r) => r.id !== escludi).slice(0, 4);
  if (!righe.length) return undefined;
  return righe
    .map((r) => {
      const p = pulisciPiano(r.contenuto);
      return JSON.stringify({ creato_il: r.created_at.slice(0, 10), promessa: p.promessa, regalo: p.regalo?.parola, arco: p.strategia?.arco, giorni: (p.giorni ?? []).map((g) => `${g.giorno}: ${g.titolo}${g.storie.some((s) => s.parola || s.sondaggio) ? " (richiesta)" : ""}`) });
    })
    .join("\n");
}

/** Tutto quello che Aura legge del cliente, già in testo per il prompt. */
export async function datiCliente(admin: SupabaseClient, clienteId: string, escludiPiano?: string) {
  const [o, materiale, nome, avatar, posizionamento, precedente, voce] = await Promise.all([
    offertaDi(admin, clienteId),
    leggiMateriale(admin, clienteId).catch(() => null),
    nomeCliente(admin, clienteId),
    avatarDi(admin, clienteId),
    posizionamentoDi(admin, clienteId),
    pianoPrecedente(admin, clienteId, escludiPiano),
    // La sua voce (30/11/2026, Wesley: storie «da venditore, linguaggio poco autentico»): gli script dei suoi video.
    scriptDelCliente(admin, clienteId).catch(() => null),
  ]);
  return { nome, onboarding: renderScheda(materiale), avatar: renderAvatar(avatar), offerta: o ? renderOfferta(o) : "(nessuna)", posizionamento, precedente, voce: voce ?? undefined };
}


/** Raccoglie le righe marcate «vera» di un documento (avatar o offerta), con la sezione da cui vengono. */
export function righeVere(v: unknown, sezione = "", fuori: string[] = []): string[] {
  if (Array.isArray(v)) {
    v.forEach((x) => righeVere(x, sezione, fuori));
    return fuori;
  }
  if (!v || typeof v !== "object") return fuori;
  const o = v as Record<string, unknown>;
  if (o.o === "vera") {
    const testo = ["nome", "prezzo", "t", "a", "b", "contiene", "persona", "frase"]
      .map((k) => (typeof o[k] === "string" ? (o[k] as string).trim() : ""))
      .filter(Boolean)
      .join(" · ");
    if (testo) fuori.push(`- [${sezione || "scheda"}] ${testo.slice(0, 400)}`);
  }
  for (const [k, x] of Object.entries(o)) if (x && typeof x === "object") righeVere(x, sezione ? `${sezione.split(".")[0]}.${k}` : k, fuori);
  return fuori;
}

/**
 * I fatti VERI del cliente in un elenco corto (29/11/2026, storie di oggi): le frasi vere dell'avatar,
 * i pezzi veri dell'offerta, i casi veri. Sono le uniche cose che Aura può dire come vere; il resto
 * va tra parentesi quadre. Stanno già dentro avatar e offerta, ma in un elenco a parte il modello li usa.
 */
export async function fattiVeri(admin: SupabaseClient, clienteId: string): Promise<string> {
  const [{ data: schede }, { data: offerta }] = await Promise.all([
    admin.from("avatar_scheda").select("principale, contenuto").eq("cliente_id", clienteId).order("principale", { ascending: false }).order("ordine"),
    admin.from("offerta").select("scheda").eq("cliente_id", clienteId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const righe: string[] = [];
  for (const s of (schede ?? []) as { principale: boolean; contenuto: Record<string, unknown> }[]) {
    const nome = typeof (s.contenuto?.nome as { t?: unknown })?.t === "string" ? (s.contenuto.nome as { t: string }).t : "avatar";
    righe.push(...righeVere(s.contenuto, "").map((r) => r.replace(/^- \[/, `- [avatar ${nome}${s.principale ? " (principale)" : ""} · `)));
  }
  righe.push(...righeVere((offerta as { scheda?: unknown } | null)?.scheda ?? null, "").map((r) => r.replace(/^- \[/, "- [offerta · ")));
  return righe.length ? righe.slice(0, 40).join("\n").slice(0, 6000) : "(nessun fatto marcato vero: usa i segnaposto)";
}
