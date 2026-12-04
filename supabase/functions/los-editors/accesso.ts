/**
 * Chi può usare Los-editors (03/12/2026). La regola generale del sito (`chiamante()` in `_shared/supabase.ts`) rifiuta
 * i token delle app collegate in TUTTE le funzioni, e resta così: questa funzione ha il suo controllo, che fa il
 * contrario e accetta SOLO un token OAuth (claim `client_id`) di un'app ammessa in `private.los_editors_app`, per un
 * cliente aperto (`private.los_editors_aperto`, oggi solo «Wesley ME»). Una sessione normale del sito non basta:
 * Los-editors si usa solo dalla CLI `los`, dopo `los login`.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";
import { chiamante } from "../_shared/supabase.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

export interface UtenteLos {
  id: string;
  nome: string;
  clientId: string;
}

function claimsDi(token: string): Record<string, unknown> | null {
  try {
    const parte = token.split(".")[1] ?? "";
    return JSON.parse(atob(parte.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parte.length / 4) * 4, "=")));
  } catch {
    return null;
  }
}

export async function richiediLosEditors(req: Request, admin: SupabaseClient): Promise<UtenteLos> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.toLowerCase().startsWith("bearer ")) throw new HttpError(401, "Manca il login: lancia `los login`.");
  const token = auth.slice(7).trim();

  // Firma e scadenza le controlla Supabase Auth (getUser), non questa funzione.
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Sessione scaduta o non valida: rilancia `los login`.");

  const clientId = claimsDi(token)?.client_id;
  if (typeof clientId !== "string" || !clientId) throw new HttpError(403, "Los-editors si usa solo dalla CLI `los` (fai `los login`).");

  const { data: ammesso, error: errAcc } = await admin.rpc("los_editors_accesso", { p_cliente: data.user.id, p_client_id: clientId });
  if (errAcc) throw new Error(`los_editors_accesso: ${errAcc.message}`);
  if (ammesso !== true) throw new HttpError(403, `Accesso non abilitato per questo account o per questa app (client_id ${clientId}).`);

  const { data: ruolo } = await admin.from("user_roles").select("nombre").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id, nome: (ruolo as { nombre?: string } | null)?.nombre ?? "", clientId };
}

/**
 * Dalla PAGINA del sito (sessione normale, niente app collegate): solo le azioni della sezione Los-editors che il
 * cliente fa a mano, oggi «stile da un video» (Wesley, 04/12/2026: «l'utente lo carica dal sistema»). Stesso
 * interruttore di Los-editors (`account_personale`, come `private.los_editors_aperto`).
 */
export async function richiediSito(req: Request, admin: SupabaseClient): Promise<UtenteLos> {
  const c = await chiamante(req);
  if (!c) throw new HttpError(401, "Accedi al sito per usare Los-editors.");
  const { data, error } = await admin.from("clienti").select("account_personale").eq("id", c.id).maybeSingle();
  if (error) throw new Error(`clienti: ${error.message}`);
  if ((data as { account_personale?: boolean } | null)?.account_personale !== true) throw new HttpError(403, "Los-editors non è ancora aperto per questo account.");
  return { id: c.id, nome: c.nombre, clientId: "sito" };
}
