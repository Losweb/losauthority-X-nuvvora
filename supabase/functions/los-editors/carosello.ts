/**
 * Stile «carosello» (wesleylezione) per il regista e il revisore di Los-editors. Lo schema è quello di
 * `src/carosello/slide.tsx` del repository los-video (Slide: copertina | punto | flusso | cta).
 * Qui stanno solo forma e controlli: il METODO (come si pensa e si scrive un carosello di Wesley) è nel documento
 * segreto `stile/carosello` di `los_documenti` e non è mai in questo codice né nelle risposte.
 */

export type Cover = { src: string; viste?: string };
export type Slide =
  | { tipo: "copertina"; foto: string; titolo: string; posFoto?: string }
  | { tipo: "punto"; titolo: string; testo: string; voci?: string[]; copertine?: Cover[] }
  | { tipo: "flusso"; titolo: string; testo: string; copertine: Cover[] }
  | { tipo: "cta"; testo: string };
export type Carosello = { nome: string; slide: Slide[] };

export interface Materiali {
  foto: string[];
  copertine: Cover[];
}

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);

/** Materiali mandati dalla CLI: solo percorsi relativi del progetto (mai URL o percorsi assoluti). */
export function leggiMateriali(v: unknown): Materiali {
  const m = (v && typeof v === "object" ? v : {}) as { foto?: unknown; copertine?: unknown };
  const percorso = (p: unknown) => (typeof p === "string" && /^[\w\-./ ]{3,200}$/.test(p) && !p.startsWith("/") && !p.includes("..") ? p : null);
  const foto = (Array.isArray(m.foto) ? m.foto : []).map(percorso).filter((x): x is string => !!x).slice(0, 20);
  const copertine = (Array.isArray(m.copertine) ? m.copertine : [])
    .map((c) => {
      const o = (c && typeof c === "object" ? c : {}) as { src?: unknown; viste?: unknown };
      const src = percorso(o.src);
      if (!src) return null;
      const viste = str(o.viste, 20);
      return viste ? { src, viste } : { src };
    })
    .filter((x): x is Cover => !!x)
    .slice(0, 30);
  return { foto, copertine };
}

export const FORMA = `Rispondi SOLO con un oggetto JSON, senza testo prima o dopo:
{"nome": "<nome>", "slide": [ ... ]}
Ogni slide è uno di questi oggetti:
{"tipo":"copertina","foto":"<uno dei percorsi in FOTO>","titolo":"<frase>"}
{"tipo":"punto","titolo":"<titolo>","testo":"<paragrafo; \\n\\n per andare a capo>","voci":["<voce>", ...],"copertine":[{"src":"<percorso in COPERTINE>","viste":"<come in COPERTINE>"}]}
{"tipo":"flusso","titolo":"<titolo>","testo":"<paragrafo>","copertine":[{"src":"...","viste":"..."}, ...]}
{"tipo":"cta","testo":"<frase finale>"}
"voci" e "copertine" del tipo punto sono facoltativi. Usa SOLO i percorsi elencati in FOTO e COPERTINE, mai inventarne:
se FOTO è vuoto metti "foto":"" (la sceglie la persona dopo); se COPERTINE è vuoto non mettere copertine e non usare il tipo flusso.`;

/** Controlla e ripulisce il carosello del regista. Ritorna il carosello o l'elenco dei motivi per cui non va. */
export function validaCarosello(v: unknown, nome: string, mat: Materiali): { carosello: Carosello | null; errori: string[] } {
  const errori: string[] = [];
  const o = (v && typeof v === "object" ? v : {}) as { slide?: unknown };
  if (!Array.isArray(o.slide)) return { carosello: null, errori: ["manca slide[]"] };
  const fotoOk = new Set(mat.foto);
  const copOk = new Map(mat.copertine.map((c) => [c.src, c]));
  const copertine = (x: unknown): Cover[] =>
    (Array.isArray(x) ? x : [])
      .map((c) => copOk.get(String((c as { src?: unknown })?.src ?? "")))
      .filter((c): c is Cover => !!c)
      .slice(0, 3);

  const slide: Slide[] = [];
  o.slide.forEach((s: unknown, i: number) => {
    const r = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
    const n = i + 1;
    if (r.tipo === "copertina") {
      const titolo = str(r.titolo, 160);
      if (!titolo) return errori.push(`slide ${n}: titolo della copertina mancante o troppo lungo`);
      const foto = typeof r.foto === "string" && fotoOk.has(r.foto) ? r.foto : mat.foto[0] ?? "";
      slide.push({ tipo: "copertina", foto, titolo });
    } else if (r.tipo === "punto") {
      const titolo = str(r.titolo, 80), testo = str(r.testo, 420);
      if (!titolo || !testo) return errori.push(`slide ${n}: titolo o testo mancante o troppo lungo`);
      const voci = (Array.isArray(r.voci) ? r.voci : []).map((x) => str(x, 60)).filter((x): x is string => !!x).slice(0, 4);
      const cop = copertine(r.copertine);
      slide.push({ tipo: "punto", titolo, testo, ...(voci.length ? { voci } : {}), ...(cop.length ? { copertine: cop } : {}) });
    } else if (r.tipo === "flusso") {
      const titolo = str(r.titolo, 80), testo = str(r.testo, 420);
      const cop = copertine(r.copertine);
      if (!titolo || !testo) return errori.push(`slide ${n}: titolo o testo del flusso mancante o troppo lungo`);
      if (cop.length < 2) return errori.push(`slide ${n}: il flusso vuole almeno 2 copertine tra quelle date`);
      slide.push({ tipo: "flusso", titolo, testo, copertine: cop });
    } else if (r.tipo === "cta") {
      const testo = str(r.testo, 300);
      if (!testo) return errori.push(`slide ${n}: testo della CTA mancante o troppo lungo`);
      slide.push({ tipo: "cta", testo });
    } else {
      errori.push(`slide ${n}: tipo sconosciuto`);
    }
  });
  if (slide.length < 5 || slide.length > 9) errori.push(`servono da 5 a 9 slide (sono ${slide.length})`);
  if (slide[0]?.tipo !== "copertina") errori.push("la prima slide deve essere la copertina");
  if (slide[slide.length - 1]?.tipo !== "cta") errori.push("l'ultima slide deve essere la CTA");
  return { carosello: errori.length ? null : { nome, slide }, errori };
}

/** Tutti i testi di un oggetto (per il controllo anti-fuga). */
export function testiDi(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => testiDi(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => testiDi(x, out));
  return out;
}
