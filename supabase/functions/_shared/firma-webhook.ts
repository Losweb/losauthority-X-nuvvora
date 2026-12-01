/**
 * Verifica della firma «Standard Webhooks», quella che usa Fathom (developers.fathom.ai/webhooks):
 *   header webhook-id, webhook-timestamp (secondi), webhook-signature ("v1,<base64> v1,<base64> …")
 *   firma = Base64( HMAC-SHA256( chiave, `${id}.${timestamp}.${corpo grezzo}` ) )
 *   chiave = il secret `whsec_…` senza prefisso, decodificato da Base64.
 * Timestamp accettato entro 5 minuti (niente richieste vecchie rimandate). Confronto a tempo costante.
 */
const TOLLERANZA_SEC = 5 * 60;

export interface HeaderFirma {
  id: string | null;
  timestamp: string | null;
  firma: string | null;
}

function daBase64(s: string): Uint8Array | null {
  try {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function uguali(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function firmaWebhookValida(
  secret: string,
  h: HeaderFirma,
  corpo: string,
  adessoSec: number = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!secret || !h.id || !h.timestamp || !h.firma) return false;
  if (!/^\d{1,12}$/.test(h.timestamp)) return false;
  if (Math.abs(adessoSec - Number(h.timestamp)) > TOLLERANZA_SEC) return false;

  const chiave = daBase64(secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret);
  if (!chiave || chiave.length === 0) return false;
  const cryptoKey = await crypto.subtle.importKey("raw", chiave, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const attesa = new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(`${h.id}.${h.timestamp}.${corpo}`)),
  );

  // Possono esserci più firme (es. durante una rotazione del secret): basta che una coincida.
  let valida = false;
  for (const voce of h.firma.split(" ")) {
    const [versione, valore] = voce.split(",", 2);
    if (versione !== "v1" || !valore) continue;
    const ricevuta = daBase64(valore);
    if (ricevuta && uguali(ricevuta, attesa)) valida = true;
  }
  return valida;
}
