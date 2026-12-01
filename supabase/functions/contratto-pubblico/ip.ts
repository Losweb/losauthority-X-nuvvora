/**
 * L'IP del firmatario, per le prove della firma (contratti.firma_ip).
 * Prima si prendeva il PRIMO valore di x-forwarded-for, che è quello che manda il browser:
 * chiunque poteva scriverci un IP a piacere (audit 01/12/2026). Ora, in ordine:
 *   1) cf-connecting-ip: lo scrive Cloudflare (davanti a Supabase) e sovrascrive quello del client;
 *   2) l'ULTIMO valore di x-forwarded-for: lo aggiunge il proxy, i valori del client restano a sinistra;
 *   3) x-real-ip.
 * Solo valori che hanno la forma di un indirizzo IP; altrimenti null.
 */
const FORMA_IP = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?::\d{1,3}(?:\.\d{1,3}){3})?)$/i;

function ipValido(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  return s.length <= 45 && FORMA_IP.test(s) ? s : null;
}

export function ipDellaRichiesta(headers: Headers): string | null {
  const daCloudflare = ipValido(headers.get("cf-connecting-ip"));
  if (daCloudflare) return daCloudflare;
  const catena = (headers.get("x-forwarded-for") ?? "").split(",");
  const ultimo = ipValido(catena[catena.length - 1]);
  if (ultimo) return ultimo;
  return ipValido(headers.get("x-real-ip"));
}
