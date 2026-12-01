/** JSON "sporco" dal modello: parsing tollerante e riparazione di un oggetto troncato. */

/** Parsa un JSON; null se non valido. */
export function leggiJson(testo: string): unknown | null {
  try {
    return JSON.parse(testo);
  } catch {
    return null;
  }
}

/** Il primo oggetto JSON in un testo (tra la prima { e l'ultima }), anche dentro un blocco di codice. */
export function estraiOggetto(testo: string): unknown | null {
  const a = testo.indexOf("{");
  const b = testo.lastIndexOf("}");
  if (a === -1 || b === -1 || b <= a) return null;
  const pezzo = testo.slice(a, b + 1);
  return leggiJson(pezzo) ?? riparaJson(pezzo);
}

/**
 * Oggetto troncato (il modello ha finito i token a metà): taglia all'ultima
 * virgola e chiude le graffe, finché non torna un JSON valido. null se non ce la fa.
 */
export function riparaJson(testo: string): unknown | null {
  let t = testo;
  for (let i = 0; i < 300; i++) {
    const virgola = t.lastIndexOf(",");
    if (virgola <= 0) return null;
    t = t.slice(0, virgola);
    const aperte = (t.match(/\{/g) ?? []).length - (t.match(/\}/g) ?? []).length;
    const quadre = (t.match(/\[/g) ?? []).length - (t.match(/\]/g) ?? []).length;
    const json = leggiJson(`${t}${"]".repeat(Math.max(quadre, 0))}${"}".repeat(Math.max(aperte, 0))}`);
    if (json && typeof json === "object") return json;
  }
  return null;
}

/**
 * Ripara gli errori tipici del JSON scritto dal modello: virgole prima di } o ], virgolette doppie
 * dentro un testo (una " che non apre né chiude una stringa si protegge con \"), a capo dentro le stringhe.
 */
export function riparaVirgolette(t: string): string {
  const senzaVirgole = t.replace(/,(\s*[}\]])/g, "$1");
  let fuori = "";
  let inStringa = false;
  for (let i = 0; i < senzaVirgole.length; i++) {
    const c = senzaVirgole[i];
    if (c === "\\" && inStringa) {
      fuori += c + (senzaVirgole[i + 1] ?? "");
      i++;
      continue;
    }
    if (c === '"') {
      if (!inStringa) {
        inStringa = true;
      } else {
        // Chiude la stringa solo se dopo viene , : } ] (o la fine): altrimenti è una virgoletta del testo.
        const dopo = senzaVirgole.slice(i + 1).match(/^\s*([,:}\]]|$)/);
        if (dopo) inStringa = false;
        else {
          fuori += '\\"';
          continue;
        }
      }
    } else if (inStringa && (c === "\n" || c === "\r")) {
      fuori += c === "\n" ? "\\n" : "";
      continue;
    }
    fuori += c;
  }
  return fuori;
}

/**
 * L'oggetto JSON di un blocco scritto dal modello (tra la prima { e l'ultima }): prima com'è, poi con
 * le virgolette riparate, poi anche chiuso se è troncato. `errore` = perché non si legge com'è
 * (con il pezzo intorno al punto rotto), per il log.
 */
export function leggiJsonModello(grezzo: string): { json: Record<string, unknown> | null; errore: string | null; riparato: boolean } {
  const a = grezzo.indexOf("{");
  const b = grezzo.lastIndexOf("}");
  if (a === -1) return { json: null, errore: "niente JSON", riparato: false };
  const pezzo = b > a ? grezzo.slice(a, b + 1) : grezzo.slice(a); // senza } = troncato: ci pensa riparaJson
  const oggetto = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  let errore: string;
  try {
    return { json: oggetto(JSON.parse(pezzo)), errore: null, riparato: false };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const pos = Number(msg.match(/position (\d+)/)?.[1]);
    errore = Number.isFinite(pos) ? `${msg} · …${pezzo.slice(Math.max(0, pos - 120), pos + 80)}…` : msg;
  }
  const sistemato = riparaVirgolette(pezzo);
  const json = oggetto(leggiJson(sistemato)) ?? oggetto(riparaJson(sistemato));
  return { json, errore, riparato: json !== null };
}
