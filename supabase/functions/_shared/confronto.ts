/**
 * Confronto di segreti (token di webhook, chiavi condivise) a tempo costante: con `===`
 * il tempo di risposta dipende da quanti caratteri iniziali coincidono. Si confrontano gli
 * SHA-256 dei due testi, così anche la lunghezza diversa non si nota.
 */
export async function segretiUguali(ricevuto: string, atteso: string): Promise<boolean> {
  if (!atteso) return false;
  const codifica = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", codifica.encode(ricevuto)),
    crypto.subtle.digest("SHA-256", codifica.encode(atteso)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
