/**
 * Stile «retention» per il regista di Los-editors (04/12/2026, Wesley: «voglio che creiamo già la possibilità di usare
 * quello stile con le logiche inserite, così da testare e usare con un video dal pc del cliente»).
 * Entra: le parole del montato con i tempi. Esce: il piano creativo (battute, fondi, elementi, titolo, parole chiave),
 * che la CLI `los` completa con le parti tecniche (file della voce, presenter, parole) e Remotion disegna con la
 * composizione `Retention-Piano` del repository los-video (src/retention/piano.ts = lo stesso schema).
 * I clip il regista non li ha: per ognuno scrive `cerca` (cosa deve mostrare), il Claude del cliente li trova dopo.
 */
import { HttpError } from "../_shared/http.ts";

export type Parola = { t: string; s: number; e: number };

const ELEMENTI = [
  "contatore", "carte", "freccia", "views", "profilo", "sagome", "icone", "scheda", "segui", "notifiche", "episodi",
  "variabili", "campioni", "scontrino", "risposta", "celebrita", "prima_dopo", "direct", "mazzo", "pillola", "oggetto",
] as const;
const FONDI = ["clip", "sfondo", "girato", "girato_con_video", "diviso", "pieno"] as const;
const FORME = ["clessidra", "pera", "mela", "rettangolo", "triangolo"];
const ICONE = ["palette", "giacca", "vestito"];
const SEGNI = ["commento", "stella", "persona"];

/** Le parole dell'ingresso: [{t, s, e}] con tempi in secondi; al massimo 4000 parole e 300 s. */
export function leggiParole(v: unknown): Parola[] {
  if (!Array.isArray(v) || v.length < 5 || v.length > 4000) throw new HttpError(400, "parole: da 5 a 4000 parole [{t, s, e}]");
  const out: Parola[] = [];
  for (const p of v) {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const t = typeof o.t === "string" ? o.t.trim().slice(0, 40) : "";
    const s = Number(o.s), e = Number(o.e);
    if (!t || !Number.isFinite(s) || !Number.isFinite(e) || s < 0 || e < s || e > 300) continue;
    out.push({ t, s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100 });
  }
  if (out.length < 5) throw new HttpError(400, "parole: servono almeno 5 parole valide con i tempi");
  return out;
}

/** Le parole nel prompt: una riga per frase, col secondo d'inizio di ogni parola. */
export function paroleInTesto(parole: Parola[]): string {
  const righe: string[] = [];
  let riga: string[] = [];
  for (const p of parole) {
    riga.push(`[${p.s.toFixed(2)}] ${p.t}`);
    if (/[.!?]$/.test(p.t) || riga.length >= 14) {
      righe.push(riga.join(" "));
      riga = [];
    }
  }
  if (riga.length) righe.push(riga.join(" "));
  return righe.join("\n");
}

export function formaRetention(durata: number, avatar: boolean, conTitolo = true): string {
  return `DURATA DEL VIDEO: ${durata.toFixed(2)} s. ${avatar ? "C'È il girato/avatar di chi parla (puoi usare girato, girato_con_video e ritaglio)." : "NON c'è girato né avatar: solo voce. Non usare girato, girato_con_video né ritaglio."}

Rispondi SOLO con un oggetto JSON (niente testo prima o dopo, niente commenti) con questa forma:
{
  "titolo": ${conTitolo ? '{ "riga1": "<argomento, MAIUSCOLO, max 18 caratteri>", "riga2": "<max 32 caratteri, minuscolo>", "fino": <secondi, 2–3> }' : "null (questo stile non ha il titolo d'apertura: i sottotitoli partono da subito)"},
  "chiave": ["<radici delle parole chiave dei sottotitoli, minuscolo, 15–30>"],
  "correzioni": { "<parola trascritta male, minuscolo>": "<giusta>" },
  "sfondo": { "cerca": "<il clip da usare sfocato dietro gli elementi quando non c'è un clip del momento>" },
  "battute": [
    { "a": <secondi>, "b": <secondi>, "perche": "<perché questa immagine, max 100 caratteri>",
      "fondo": <FONDO>, "elementi": [<ELEMENTO>…], "sopra": [<ELEMENTO>…] }
  ],
  "ritaglio": [ { "a": <s>, "b": <s>, "modo": "basso", "entra": <true|false> } ],
  "colpi": [<secondi del ri-aggancio>]
}

FONDO (uno):
- {"tipo":"clip","cerca":"<cosa deve vedersi, preciso>","zoom":[1,1.06],"oy":<0–1 facoltativo>,"sfoca":<facoltativo 14–18>,"scuro":<facoltativo 0.35–0.55>,"frusta":<true|false, di base true>}
- {"tipo":"sfondo"}
- {"tipo":"girato","zoom":<facoltativo, 1.18 sul colpo>,"dal_basso":<facoltativo true>}
- {"tipo":"girato_con_video","video":[{"cerca":"…"},{"cerca":"…"},{"cerca":"…"}]}
- {"tipo":"diviso","sopra":{"cerca":"…PRIMA"},"sotto":{"cerca":"…DOPO"},"etichette":["PRIMA","DOPO"]}
- {"tipo":"pieno","colore":"#rrggbb"}  (fondo di un solo colore, solo i sottotitoli e gli elementi: per una rottura o una frase da far pesare, se lo stile lo prevede)

ELEMENTO (tutti accettano "da" e "a": secondi dall'inizio della battuta in cui entra ed esce; senza, per tutta la battuta):
- {"tipo":"contatore","n":1,"di":3,"entra":<true solo la prima volta>}
- {"tipo":"carte","stati":["ok"|"su"|"?", …]}
- {"tipo":"freccia","testo":"<1–2 parole>"}
- {"tipo":"views","testo":"<es. 1,2 mln>","dal":<s>}
- {"tipo":"profilo","foto":"","nome":"<nome.utente>","follower":[<da, in migliaia>,<a>],"post":"<n>","seguiti":"<n>"}
- {"tipo":"segui"}
- {"tipo":"scheda","clip":{"cerca":"…"}}
- {"tipo":"notifiche","titolo":"<max 32>","sotto":"<max 32>","quante":3}
- {"tipo":"episodi","copertine":["","",""],"prezzo":"<facoltativo>","segni":<facoltativo ["commento","stella","persona"]>,"primo":1}
- {"tipo":"variabili","titolo":"<max 24>","righe":[["<VOCE>","<valore>"],…],"dal":[<s>,…]}
- {"tipo":"campioni","colori":["#rrggbb",…],"giusto":<indice>}
- {"tipo":"scontrino","voci":[["<voce>",<prezzo>],…],"budget":<n>,"dal":<s>}
- {"tipo":"risposta","utente":"<nome.utente>","testo":"<max 60>"}
- {"tipo":"celebrita","foto":"","etichetta":"<max 18>"}
- {"tipo":"prima_dopo","foto":""}
- {"tipo":"direct","messaggi":[["<utente>","<messaggio max 36>"],…]}
- {"tipo":"mazzo","carte":["<mestiere>",…,"<il mestiere del video, ultimo>"]}
- {"tipo":"pillola","handle":"@<handle>","avatar":""}
- {"tipo":"oggetto","genera":"<l'oggetto o la scena da generare, preciso, con il materiale e la luce dello stile>","dimensione":<0.35–0.9 della larghezza>,"posizione":"centro"|"alto"}  (immagine generata e ritagliata con ombra morbida: oggetti isolati, simboli concreti, illustrazioni; costa 1 credito, usala solo se lo stile la prevede)
- {"tipo":"sagome","forme":[${FORME.map((f) => `"${f}"`).join(",")}]}
- {"tipo":"icone","icone":[${ICONE.map((f) => `"${f}"`).join(",")}],"dal":[<s>,<s>,<s>]}

Regole di forma: le battute coprono tutto il video senza buchi né sovrapposizioni (la prima da 0, l'ultima fino a ${durata.toFixed(2)}), in ordine; i tempi a 0,01 s presi dalle parole; "foto", "copertine", "avatar" e "src" degli oggetti restano stringhe vuote (le mette dopo chi monta); "cerca" in italiano, concreto, come per cercarlo su TikTok. Se non conosci un numero vero (follower, visualizzazioni), non usare l'elemento che lo richiede o metti un numero plausibile solo se la frase lo dice.`;
}

// ---------------------------------------------------------------------------- validazione
const num = (v: unknown, min: number, max: number): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : undefined;
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const togliVuoti = <T extends Record<string, unknown>>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as T;

function clip(v: unknown): Record<string, unknown> | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const cerca = str(o.cerca, 220);
  if (!cerca) return null;
  const z = Array.isArray(o.zoom) && o.zoom.length === 2 ? [num(o.zoom[0], 1, 1.6) ?? 1, num(o.zoom[1], 1, 1.6) ?? 1.06] : undefined;
  return togliVuoti({
    cerca, zoom: z, ox: num(o.ox, 0, 1), oy: num(o.oy, 0, 1), sfoca: num(o.sfoca, 0, 30), scuro: num(o.scuro, 0, 0.8),
    frusta: typeof o.frusta === "boolean" ? o.frusta : undefined, velocita: num(o.velocita, 0.3, 3),
  });
}

function fondo(v: unknown, avatar: boolean): Record<string, unknown> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tipo = FONDI.includes(o.tipo as (typeof FONDI)[number]) ? (o.tipo as string) : "sfondo";
  if (tipo === "clip") { const c = clip(o); return c ? { tipo, ...c } : { tipo: "sfondo" }; }
  if (tipo === "girato") return avatar ? togliVuoti({ tipo, zoom: num(o.zoom, 1, 1.3), dal_basso: o.dal_basso === true ? true : undefined }) : { tipo: "sfondo" };
  if (tipo === "girato_con_video") {
    const video = (Array.isArray(o.video) ? o.video : []).map(clip).filter(Boolean).slice(0, 3);
    return avatar && video.length ? { tipo, video } : { tipo: "sfondo" };
  }
  if (tipo === "diviso") {
    const sopra = clip(o.sopra), sotto = clip(o.sotto);
    if (!sopra || !sotto) return { tipo: "sfondo" };
    const et = Array.isArray(o.etichette) ? o.etichette.map((x) => str(x, 14)) : [];
    return togliVuoti({ tipo, sopra, sotto, etichette: et.length === 2 && et[0] && et[1] ? et : undefined });
  }
  if (tipo === "pieno") {
    const colore = typeof o.colore === "string" && /^#[0-9a-fA-F]{6}$/.test(o.colore) ? o.colore : "#000000";
    return { tipo, colore };
  }
  return { tipo: "sfondo" };
}

function elemento(v: unknown, d: number): Record<string, unknown> | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tipo = o.tipo as string;
  if (!ELEMENTI.includes(tipo as (typeof ELEMENTI)[number])) return null;
  const base = togliVuoti({ tipo, da: num(o.da, 0, d), a: num(o.a, 0, d) });
  const coppie = (x: unknown, max: number, lk: number, lv: number) =>
    (Array.isArray(x) ? x : []).slice(0, max).map((r) => (Array.isArray(r) ? [str(r[0], lk), str(r[1], lv)] : null)).filter((r): r is string[] => !!r && !!r[0] && !!r[1]);
  const dals = (x: unknown, max: number) => (Array.isArray(x) ? x : []).slice(0, max).map((n) => num(n, 0, d) ?? 0);
  switch (tipo) {
    case "contatore": { const n = num(o.n, 1, 9) ?? 1; return { ...base, n: Math.round(n), di: Math.round(num(o.di, 1, 9) ?? 3), ...(o.entra === true ? { entra: true } : {}) }; }
    case "carte": { const st = (Array.isArray(o.stati) ? o.stati : []).map((x) => (x === "ok" || x === "su" ? x : "?")).slice(0, 5); return st.length ? { ...base, stati: st } : null; }
    case "freccia": { const t = str(o.testo, 20); return t ? { ...base, testo: t } : null; }
    case "views": { const t = str(o.testo, 16); return t ? togliVuoti({ ...base, testo: t, dal: num(o.dal, 0, d) }) : null; }
    case "profilo": {
      const f = Array.isArray(o.follower) ? [num(o.follower[0], 0, 99999) ?? 0, num(o.follower[1], 0, 99999) ?? 0] : [1, 2];
      return { ...base, foto: "", nome: str(o.nome, 30) || "profilo", follower: f, post: str(o.post, 8) || "0", seguiti: str(o.seguiti, 8) || "0" };
    }
    case "segui": return base;
    case "scheda": { const c = clip(o.clip); return c ? { ...base, clip: c } : null; }
    case "notifiche": { const t = str(o.titolo, 36); return t ? { ...base, titolo: t, sotto: str(o.sotto, 36), quante: Math.round(num(o.quante, 1, 4) ?? 3) } : null; }
    case "episodi": {
      const segni = Array.isArray(o.segni) ? o.segni.map((x) => (SEGNI.includes(x as string) ? x : "commento")).slice(0, 3) : undefined;
      return togliVuoti({ ...base, copertine: ["", "", ""], prezzo: str(o.prezzo, 10) || undefined, segni: segni?.length === 3 ? segni : undefined, primo: Math.round(num(o.primo, 1, 20) ?? 1) });
    }
    case "variabili": { const r = coppie(o.righe, 4, 14, 22); return r.length ? { ...base, titolo: str(o.titolo, 24), righe: r, dal: dals(o.dal, r.length) } : null; }
    case "campioni": {
      const c = (Array.isArray(o.colori) ? o.colori : []).filter((x) => typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x)).slice(0, 4);
      return c.length ? togliVuoti({ ...base, colori: c, giusto: o.giusto === undefined ? undefined : Math.round(num(o.giusto, 0, c.length - 1) ?? 0) }) : null;
    }
    case "scontrino": {
      const voci = (Array.isArray(o.voci) ? o.voci : []).slice(0, 6).map((r) => (Array.isArray(r) ? [str(r[0], 14), Math.round(num(r[1], 0, 99999) ?? 0)] : null)).filter((r): r is [string, number] => !!r && !!r[0]);
      return voci.length ? togliVuoti({ ...base, voci, budget: Math.round(num(o.budget, 0, 999999) ?? 0), dal: num(o.dal, 0, d) }) : null;
    }
    case "risposta": { const t = str(o.testo, 70); return t ? { ...base, utente: str(o.utente, 24) || "utente", testo: t } : null; }
    case "celebrita": { const e = str(o.etichetta, 20); return e ? { ...base, foto: "", etichetta: e } : null; }
    case "prima_dopo": return { ...base, foto: "" };
    case "direct": { const m = coppie(o.messaggi, 4, 18, 40); return m.length ? { ...base, messaggi: m } : null; }
    case "mazzo": { const c = (Array.isArray(o.carte) ? o.carte : []).map((x) => str(x, 20)).filter(Boolean).slice(0, 4); return c.length >= 2 ? { ...base, carte: c } : null; }
    case "oggetto": {
      const g = str(o.genera, 300);
      return g ? togliVuoti({ ...base, src: "", genera: g, dimensione: num(o.dimensione, 0.3, 0.95), posizione: o.posizione === "alto" ? "alto" : undefined }) : null;
    }
    case "pillola": { const h = str(o.handle, 30); return h ? { ...base, handle: h, avatar: "" } : null; }
    case "sagome": { const f = (Array.isArray(o.forme) ? o.forme : []).filter((x) => FORME.includes(x as string)).slice(0, 5); return f.length ? { ...base, forme: f } : null; }
    case "icone": { const ic = (Array.isArray(o.icone) ? o.icone : []).filter((x) => ICONE.includes(x as string)).slice(0, 3); return ic.length ? { ...base, icone: ic, dal: dals(o.dal, ic.length) } : null; }
  }
  return null;
}

/** Il piano creativo ripulito: battute ordinate e contigue da 0 a `durata`, solo tipi e campi noti. */
export function validaRetention(grezzo: unknown, durata: number, avatar: boolean, conTitolo = true): { piano: Record<string, unknown> | null; errori: string[] } {
  const errori: string[] = [];
  const o = (grezzo && typeof grezzo === "object" ? grezzo : null) as Record<string, unknown> | null;
  if (!o) return { piano: null, errori: ["la risposta non è un JSON leggibile"] };
  const battuteIn = Array.isArray(o.battute) ? o.battute : [];
  if (battuteIn.length < 6) errori.push(`troppe poche battute (${battuteIn.length}): servono cambi ogni 2–3 s`);
  if (battuteIn.length > 80) errori.push("troppe battute (oltre 80)");
  type B = { a: number; b: number; perche?: string; fondo: Record<string, unknown>; elementi: Record<string, unknown>[]; sopra: Record<string, unknown>[] };
  let battute: B[] = battuteIn
    .map((x) => {
      const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const a = num(r.a, 0, durata), b = num(r.b, 0, durata);
      if (a === undefined || b === undefined || b - a < 0.2) return null;
      return { a, b, perche: str(r.perche, 120) || undefined, fondo: fondo(r.fondo, avatar), elementi: [], sopra: [], _el: r.elementi, _so: r.sopra } as B & { _el: unknown; _so: unknown };
    })
    .filter((x): x is B & { _el: unknown; _so: unknown } => !!x)
    .sort((x, y) => x.a - y.a)
    .map((x) => {
      const ext = x as B & { _el: unknown; _so: unknown };
      const d = ext.b - ext.a;
      const el = (Array.isArray(ext._el) ? ext._el : []).map((e) => elemento(e, d)).filter((e): e is Record<string, unknown> => !!e).slice(0, 6);
      const so = (Array.isArray(ext._so) ? ext._so : []).map((e) => elemento(e, d)).filter((e): e is Record<string, unknown> => !!e).slice(0, 2);
      return togliVuoti({ a: ext.a, b: ext.b, perche: ext.perche, fondo: ext.fondo, elementi: el.length ? el : undefined, sopra: so.length ? so : undefined }) as unknown as B;
    });
  if (!battute.length) return { piano: null, errori: [...errori, "nessuna battuta valida"] };
  // contigue: la prima da 0, ogni battuta fino all'inizio della successiva, l'ultima fino alla durata
  battute = battute.filter((x, i, arr) => i === 0 || x.a > arr[i - 1].a + 0.15);
  battute[0].a = 0;
  for (let i = 0; i < battute.length - 1; i++) battute[i].b = battute[i + 1].a;
  battute[battute.length - 1].b = Math.round(durata * 100) / 100;
  if (battute.some((x) => x.b - x.a > 6)) errori.push("una battuta dura più di 6 s: dividila sulle parole");

  const t = (o.titolo && typeof o.titolo === "object" ? o.titolo : {}) as Record<string, unknown>;
  const riga1 = str(t.riga1, 22).toUpperCase();
  if (!riga1 && conTitolo) errori.push("manca il titolo d'apertura (riga1)");
  const chiave = (Array.isArray(o.chiave) ? o.chiave : []).map((x) => str(x, 24).toLowerCase().replace(/[^a-zàèéìòù0-9]/g, "")).filter((x) => x.length >= 3).slice(0, 40);
  const correzioni: Record<string, string> = {};
  if (o.correzioni && typeof o.correzioni === "object") {
    for (const [k, v] of Object.entries(o.correzioni as Record<string, unknown>).slice(0, 30)) {
      const kk = str(k, 30).toLowerCase(), vv = str(v, 30);
      if (kk && vv) correzioni[kk] = vv;
    }
  }
  const sfondo = clip(o.sfondo) ?? { cerca: "il mestiere del video in azione, inquadratura larga" };
  const ritaglio = avatar
    ? (Array.isArray(o.ritaglio) ? o.ritaglio : []).map((r) => {
      const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
      const a = num(x.a, 0, durata), b = num(x.b, 0, durata);
      return a !== undefined && b !== undefined && b > a ? togliVuoti({ a, b, modo: "basso", entra: x.entra === true ? true : undefined }) : null;
    }).filter(Boolean).slice(0, 20)
    : [];
  const colpi = (Array.isArray(o.colpi) ? o.colpi : []).map((c) => num(c, 0, durata)).filter((c): c is number => c !== undefined).slice(0, 3);

  if (errori.length) return { piano: null, errori };
  return {
    piano: togliVuoti({
      titolo: riga1 && conTitolo ? togliVuoti({ riga1, riga2: str(t.riga2, 36) || undefined, fino: num(t.fino, 1, 4) ?? 2.5 }) : undefined,
      chiave, correzioni, sfondo, battute, ritaglio: ritaglio.length ? ritaglio : undefined, colpi: colpi.length ? colpi : undefined,
    }),
    errori: [],
  };
}

/** I testi scritti dal regista, per il controllo anti-fuga. */
export function testiRetention(piano: Record<string, unknown>): string[] {
  const out: string[] = [];
  const giro = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(giro);
    else if (v && typeof v === "object") Object.values(v).forEach(giro);
  };
  giro({ ...piano, chiave: undefined });
  return out.filter((x) => x.split(/\s+/).length >= 8);
}
