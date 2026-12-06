/**
 * La revisione di un video (05/12/2026). Wesley: «creare un artefatto per vedere il video e poter cambiare da lì
 * l'editing o lo stile, così da personalizzare e migliorare le proprie logiche dello stile, che si salveranno solo sul
 * mio sito»; poi, scelta la pagina sul PC del cliente (`los revisione`): «una volta editato il video e soddisfatto il
 * cliente potrà caricarlo nel mio store… noi prendiamo i cambi e salviamo le logiche apprese per il suo stile così
 * diventa migliore al prossimo editing».
 *
 * Il video resta sul PC: qui arrivano solo il piano, la richiesta a parole e, alla fine, il video finito se il cliente
 * lo carica. Il metodo non esce: tornano battute validate e regole scritte dal modello (controllo anti-fuga).
 *
 *   ritocca        { stile, progetto, piano, da, a, richiesta, avatar } → { piano_id, stato: "in_corso" }
 *                  il regista rifà SOLO le battute da `da` ad `a` (indici); risultato con `stato` (come il piano)
 *   impara         { stile, progetto, ritocchi: [piano_id] } → { proposta_id, regole: [{ testo, perche }], solo_questo }
 *   impara_salva   { proposta_id, scelte: [indici] } → { versione, regole }   nuova versione del documento dello stile
 *   video_carica   { stile, progetto, titolo, durata, dimensione, ritocchi?, regole? } → { video_id, carica: { video, copertina } }
 *   video_caricato { video_id } → { stato: "pronto" }
 *   dal sito: video_elenco → { video: [...] } · video_elimina { video_id }
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";
import { ANTHROPIC_MODEL, streamAnthropicText } from "../_shared/anthropic.ts";
import { estraiOggetto } from "../_shared/json.ts";
import { inSottofondo } from "../_shared/fondamenta-cliente.ts";
import { ultimo, type Documento } from "./documenti.ts";
import { risolviStile, system } from "./regista.ts";
import { formaRetention, leggiParole, paroleInTesto, testiRetention, validaRetention } from "./retention.ts";
import { fughe, impronta } from "./fuga.ts";
import { ritoccaMondo } from "./mondo3d.ts";

const MODELLO = Deno.env.get("LOS_EDITORS_MODEL") || "claude-opus-5-5";
const PROGETTO = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BUCKET = "los-editors";
const MAX_VIDEO = 60;
const MAX_BYTE = 83_886_080;

type Conf = Awaited<ReturnType<typeof risolviStile>>;
type Obj = Record<string, unknown>;

const testo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const progettoDi = (v: unknown) => {
  const p = testo(v, 120);
  if (!PROGETTO.test(p)) throw new HttpError(400, "progetto: solo minuscole, numeri e trattini");
  return p;
};

async function metodo(admin: SupabaseClient, slugs: string[]): Promise<Documento[]> {
  const docs: Documento[] = [];
  for (const slug of slugs) {
    const d = await ultimo(admin, slug);
    if (!d || d.tipo !== "segreto") throw new HttpError(409, `Manca il documento ${slug}.`);
    docs.push(d);
  }
  return docs;
}

/** Le foto già nel piano diventano «FOTO: <file>» nel campo genera: il regista le può tenere o spostare, la CLI le ritrova. */
function conFoto(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(conFoto);
  if (!v || typeof v !== "object") return v;
  const o = { ...(v as Obj) };
  for (const k of Object.keys(o)) o[k] = conFoto(o[k]);
  if (typeof o.src === "string") {
    if (o.src && "genera" in o) o.genera = `FOTO: ${o.src}`;
    delete o.src;
  }
  if ("avatar" in o && typeof o.avatar === "string") delete o.avatar;
  return o;
}

// ---------------------------------------------------------------------------- ritocca
export async function ritocca(admin: SupabaseClient, utente: string, b: Obj) {
  const stile = testo(b.stile, 61);
  const progetto = progettoDi(b.progetto);
  const conf = await risolviStile(admin, utente, stile);
  if (conf.motore === "mondo3d") return await ritoccaMondo(admin, utente, b, stile, progetto, conf);
  if (conf.motore !== "retention") throw new HttpError(400, "La revisione è per i video (stili a motore retention o mondo 3D).");
  const piano = (b.piano && typeof b.piano === "object" ? b.piano : null) as Obj | null;
  if (!piano || JSON.stringify(piano).length > 400_000) throw new HttpError(400, "piano mancante o troppo grande");
  const battute = Array.isArray(piano.battute) ? (piano.battute as Obj[]) : [];
  const durata = Number(piano.durata);
  if (battute.length < 2 || battute.length > 80 || !Number.isFinite(durata) || durata < 5 || durata > 300) throw new HttpError(400, "piano: battute o durata non valide");
  const da = Number(b.da), a = Number(b.a);
  if (!Number.isInteger(da) || !Number.isInteger(a) || da < 0 || a < da || a >= battute.length || a - da > 11) throw new HttpError(400, "da/a: le battute da rifare (indici, al massimo 12 di fila)");
  const richiesta = testo(b.richiesta, 1000);
  if (richiesta.length < 3) throw new HttpError(400, "richiesta: scrivi cosa cambiare");
  const parole = leggiParole((piano.sottotitoli as Obj | undefined)?.parole ?? b.parole);
  const avatar = b.avatar === true;
  // le richieste già fatte e tenute su questo video (dalla CLI): valgono ancora, il tratto nuovo non le deve disfare
  const storia = (Array.isArray(b.storia) ? b.storia : []).map((x) => testo(x, 400)).filter(Boolean).slice(-12);
  const docs = await metodo(admin, conf.segreti);
  const A = Number(battute[da].a), B = Number(battute[a].b);
  const prima = battute.slice(da, a + 1);

  const { data: riga, error } = await admin.from("los_piani")
    .insert({ cliente_id: utente, stile, progetto, ingresso: { tipo: "ritocco", da, a, tempo: [A, B], richiesta, prima: conFoto(prima) }, documenti: docs.map((d) => ({ slug: d.slug, versione: d.versione })), modello: MODELLO })
    .select("id").single();
  if (error || !riga) throw new Error(`los_piani insert: ${error?.message}`);
  const pianoId = (riga as { id: string }).id;
  inSottofondo(lavoroRitocco(admin, utente, pianoId, { piano, battute, durata, da, a, A, B, richiesta, storia, parole, avatar, docs, conf }));
  return { piano_id: pianoId, stato: "in_corso" };
}

type Lavoro = { piano: Obj; battute: Obj[]; durata: number; da: number; a: number; A: number; B: number; richiesta: string; storia: string[]; parole: ReturnType<typeof leggiParole>; avatar: boolean; docs: Documento[]; conf: Conf };

async function lavoroRitocco(admin: SupabaseClient, utente: string, pianoId: string, l: Lavoro) {
  try {
    const conTitolo = (l.conf.aspetto?.titolo as { mostra?: boolean } | undefined)?.mostra !== false && !!l.piano.titolo;
    const regia = (l.conf.aspetto as { regia?: boolean; deriva?: boolean } | undefined)?.regia === true || (l.conf.aspetto as { deriva?: boolean } | undefined)?.deriva === true;
    const sys = system(`Sei il «regista» di Los-editors, lo strumento di montaggio di Wesley Caicedo. Hai già fatto il piano di questo video nello stile «${l.conf.nome}»; chi monta lo guarda e ti chiede di cambiare un tratto. Rifai solo quel tratto, applicando il METODO.`, l.docs);
    const set = impronta(l.docs.map((d) => d.testo));
    const elenco = l.battute.map((x, i) => `[${i}]${i >= l.da && i <= l.a ? " ← DA RIFARE" : ""} ${JSON.stringify(conFoto(x))}`).join("\n");
    // le parole del tratto con i secondi dall'inizio del tratto: i tempi interni delle battute (da, a, dal) si contano così
    const nelTratto = l.parole.filter((p) => p.s >= l.A - 0.05 && p.s < l.B).map((p) => `${(p.s - l.A).toFixed(2)} ${p.t}`).join(" · ");
    const base = `<parole>
${paroleInTesto(l.parole)}
</parole>

IL PIANO DI ADESSO (tutte le battute, numerate):
${elenco}

${l.storia.length ? `LE RICHIESTE DI PRIMA su questo video (già fatte: valgono ancora, non disfarle):
${l.storia.map((x) => `- ${x}`).join("\n")}

` : ""}LA RICHIESTA DI CHI MONTA ADESSO sulle battute da [${l.da}] a [${l.a}] (da ${l.A} s a ${l.B} s), con parole sue:
«${l.richiesta}»

COSA FAI
- Rifai SOLO il tratto da ${l.A} s a ${l.B} s: la prima battuta nuova parte a ${l.A}, l'ultima finisce a ${l.B}. Le altre battute restano come sono: lega il tratto a quella prima e a quella dopo (passaggi, scene, set).
- Segui la richiesta alla lettera dove è chiara; dove è vaga («più dinamico», «troppo testo») scegli tu come farlo dentro lo stile. Se tocca il ritmo puoi dividere o unire battute nel tratto.
- I tempi: "a"/"b" di una battuta sono secondi del video; "da"/"a" di un elemento sono secondi dall'inizio della SUA battuta; i "dal" dentro un elemento (cambi, righe, voci) sono secondi dall'entrata dell'elemento (dal suo "da", o dall'inizio della battuta se non ha "da"). Le parole dette nel tratto, con i secondi da ${l.A} s: ${nelTratto}
- Ciò che è scritto o mostrato per una parola entra quando la voce la dice (al massimo un attimo prima), mai dopo: «più lento», «tieni di più» si ottengono con meno cambi o battute più lunghe, non spostando i testi dopo la voce.
- Le foto che ci sono già hanno nel campo "genera" il testo «FOTO: <file>»: per tenerne o spostarne una, copia quel testo così com'è. Per una foto nuova scrivi in "genera" cosa deve vedersi.
- Stile, permessi e regole sono quelli di sempre: valgono anche qui.

Il catalogo degli elementi e dei fondi è qui sotto; per questo ritocco la risposta è SOLO:
{"battute":[ …le battute nuove del tratto, nella stessa forma… ], "suoni":[ …facoltativo, solo dentro il tratto… ], "cambiato":"<una frase semplice: cosa hai cambiato>"}

${formaRetention(l.durata, l.avatar, conTitolo, l.conf.permessi, regia)}`;
    let correzione = "";
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? `${base}\n\nLa versione precedente non andava: ${correzione}\nRifai il tratto.` : base,
        maxTokens: 8000,
        tag: "los-editors:ritocco",
        utente,
        model: MODELLO,
        effort: "medium",
        timeoutMs: 240_000,
        riserva: { model: ANTHROPIC_MODEL },
      });
      const r = risposta ? (estraiOggetto(risposta) as Obj | null) : null;
      const nuove = (Array.isArray(r?.battute) ? (r!.battute as Obj[]) : [])
        .filter((x) => x && typeof x === "object" && Number(x.a) >= l.A - 0.05 && Number(x.a) < l.B - 0.15)
        .sort((x, y) => Number(x.a) - Number(y.a));
      if (!nuove.length) { correzione = "nessuna battuta nel tratto da rifare."; continue; }
      nuove[0] = { ...nuove[0], a: l.A };
      // il piano intero passa dalla validazione di sempre (durate, permessi, regia); del risultato si tengono le battute del tratto
      const intero = { titolo: l.piano.titolo, battute: [...l.battute.slice(0, l.da), ...nuove, ...l.battute.slice(l.a + 1)], suoni: r?.suoni };
      const { piano: valido, errori } = validaRetention(intero, l.durata, l.avatar, conTitolo, l.conf.permessi, regia);
      if (!valido) { correzione = errori.join("; "); continue; }
      const tratto = (valido.battute as Obj[]).filter((x) => Number(x.a) >= l.A - 0.01 && Number(x.a) < l.B - 0.01);
      const suoni = Array.isArray(r?.suoni) ? ((valido.suoni as Obj[] | undefined) ?? []).filter((s) => Number(s.t) >= l.A && Number(s.t) < l.B) : null;
      const cambiato = testo(r?.cambiato, 300);
      if (fughe([...testiRetention({ battute: tratto }), cambiato], set).length) { correzione = "contiene frasi copiate dal metodo: scrivi tutto con parole tue."; continue; }
      await admin.from("los_piani").update({ piano: { battute: tratto, suoni, cambiato, da: l.da, a: l.a, tempo: [l.A, l.B] }, stato: "pronto" }).eq("id", pianoId);
      return;
    }
    await admin.from("los_piani").update({ stato: "errore", errore: `ritocco non valido: ${correzione}`.slice(0, 480) }).eq("id", pianoId);
  } catch (e) {
    await admin.from("los_piani").update({ stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).eq("id", pianoId);
  }
}

// ---------------------------------------------------------------------------- impara
/** Lo stile del cliente su cui si possono scrivere regole: solo i SUOI (mai quelli di Wesley o di altri). */
async function stileProprio(admin: SupabaseClient, utente: string, stile: string) {
  const { data, error } = await admin.from("los_stili").select("slug, nome, documento").eq("slug", stile).eq("cliente_id", utente).maybeSingle();
  if (error) throw new Error(`los_stili: ${error.message}`);
  const r = data as { slug: string; nome: string; documento: string | null } | null;
  if (!r?.documento) throw new HttpError(400, "Le regole si salvano solo negli stili tuoi (quelli creati da un tuo video).");
  return r as { slug: string; nome: string; documento: string };
}

type Ritocco = { id: string; ingresso: { richiesta?: string; prima?: unknown; tempo?: number[] }; piano: { battute?: unknown; cambiato?: string } | null };

export async function impara(admin: SupabaseClient, utente: string, b: Obj) {
  const stile = testo(b.stile, 61);
  const progetto = progettoDi(b.progetto);
  const st = await stileProprio(admin, utente, stile);
  const ids = (Array.isArray(b.ritocchi) ? b.ritocchi : []).filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 30);
  if (!ids.length) throw new HttpError(400, "ritocchi: nessun cambio da cui imparare");
  const { data, error } = await admin.from("los_piani").select("id, ingresso, piano").in("id", ids).eq("cliente_id", utente).eq("stato", "pronto").is("imparato_il", null);
  if (error) throw new Error(`los_piani: ${error.message}`);
  const righe = ((data ?? []) as Ritocco[]).filter((r) => (r.ingresso as { tipo?: string }).tipo === "ritocco");
  if (!righe.length) throw new HttpError(404, "Nessun cambio nuovo da trasformare in regole.");
  const docs = await metodo(admin, ["analista/stile", st.documento]);
  const set = impronta((await metodo(admin, ["logica", "analista/stile"])).map((d) => d.testo));
  const cambi = righe.map((r, i) => `CAMBIO ${i + 1} (${r.ingresso.tempo?.join("–")} s)
richiesta: «${r.ingresso.richiesta ?? ""}»
prima: ${JSON.stringify(r.ingresso.prima ?? [])}
dopo: ${JSON.stringify(r.piano?.battute ?? [])}
cosa è cambiato: ${r.piano?.cambiato ?? ""}`).join("\n\n");
  const risposta = await streamAnthropicText({
    system: system(`Sei l'«analista» di Los-editors. Il documento «${st.documento}» è lo stile di UN cliente, nato da un suo video; il cliente ha appena rivisto un video fatto in questo stile e ha chiesto dei cambi. Capisci cosa vuole davvero e trasformalo in regole del SUO stile, perché il prossimo video esca già giusto.`, docs),
    user: `PROGETTO: ${progetto}

${cambi}

Per ogni cambio decidi: è un gusto che vale per tutti i suoi prossimi video in questo stile (regola), o vale solo per questo video (per esempio perché dipende da cosa si dice in quel punto)?
- Scrivi al massimo 5 regole. Ognuna è una frase sola, concreta, che il regista può seguire («quando…, …»), con parole tue e semplici: le legge anche il cliente, quindi niente nomi tecnici del piano né apici (non «\`pannello\`», «\`parola\`», «\`sopra\`», ma «la scheda in alto», «la parola grande», «la riga piccola sopra»). Niente regole che lo stile dice già; se un cambio contraddice lo stile, la regola dice cosa vale da ora.
- Unisci i cambi che dicono la stessa cosa.
- "perche": in poche parole da quale cambio viene, detto al cliente («hai chiesto meno testo sulle schede»).
Rispondi SOLO con JSON: {"regole":[{"testo":"…","perche":"…"}],"solo_questo":["<cambio che vale solo per questo video, in poche parole>"]}`,
    maxTokens: 2500,
    tag: "los-editors:impara",
    utente,
    model: MODELLO,
    effort: "medium",
    timeoutMs: 120_000,
    riserva: { model: ANTHROPIC_MODEL },
  });
  const j = (risposta ? estraiOggetto(risposta) : null) as { regole?: unknown; solo_questo?: unknown } | null;
  if (!j) throw new HttpError(502, "L'analista non ha risposto in modo leggibile. Riprova.");
  const regole = (Array.isArray(j.regole) ? j.regole : [])
    .map((x) => ({ testo: testo((x as Obj)?.testo, 300), perche: testo((x as Obj)?.perche, 200) }))
    .filter((x) => x.testo.length >= 8 && fughe([x.testo, x.perche], set).length === 0)
    .slice(0, 5);
  const soloQuesto = (Array.isArray(j.solo_questo) ? j.solo_questo : []).map((x) => testo(x, 200)).filter(Boolean).slice(0, 8);
  // la proposta resta sul sito: il cliente sceglie quali regole tenere, il testo non lo può riscrivere
  const { data: p, error: e2 } = await admin.from("los_piani")
    .insert({ cliente_id: utente, stile, progetto, ingresso: { tipo: "impara", ritocchi: righe.map((r) => r.id) }, piano: { regole, solo_questo: soloQuesto }, stato: "pronto", documenti: docs.map((d) => ({ slug: d.slug, versione: d.versione })), modello: MODELLO })
    .select("id").single();
  if (e2 || !p) throw new Error(`los_piani insert: ${e2?.message}`);
  return { proposta_id: (p as { id: string }).id, regole, solo_questo: soloQuesto };
}

export async function imparaSalva(admin: SupabaseClient, utente: string, b: Obj) {
  const id = testo(b.proposta_id, 36);
  if (!UUID.test(id)) throw new HttpError(400, "proposta_id mancante");
  const { data, error } = await admin.from("los_piani").select("stile, progetto, ingresso, piano, imparato_il").eq("id", id).eq("cliente_id", utente).maybeSingle();
  if (error) throw new Error(`los_piani: ${error.message}`);
  const r = data as { stile: string; progetto: string; ingresso: { tipo?: string; ritocchi?: string[] }; piano: { regole?: { testo: string }[] } | null; imparato_il: string | null } | null;
  if (!r || r.ingresso.tipo !== "impara") throw new HttpError(404, "Proposta non trovata.");
  if (r.imparato_il) throw new HttpError(409, "Queste regole sono già salvate.");
  const tutte = r.piano?.regole ?? [];
  const scelte = [...new Set((Array.isArray(b.scelte) ? b.scelte : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < tutte.length))];
  if (!scelte.length) throw new HttpError(400, "scelte: almeno una regola");
  const st = await stileProprio(admin, utente, r.stile);
  const doc = await ultimo(admin, st.documento);
  if (!doc) throw new HttpError(409, "Manca il documento dello stile.");
  const oggi = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  const TITOLO = "## Regole imparate dalle revisioni";
  const righe = scelte.map((i) => `- ${tutte[i].testo} (${oggi}, revisione di «${r.progetto}»)`).join("\n");
  const nuovo = doc.testo.includes(TITOLO)
    ? `${doc.testo.trimEnd()}\n${righe}\n`
    : `${doc.testo.trimEnd()}\n\n${TITOLO}\nIl cliente le ha chieste rivedendo i suoi video: valgono sopra le indicazioni qui sopra quando le contraddicono.\n${righe}\n`;
  const { error: e2 } = await admin.from("los_documenti").insert({ slug: doc.slug, versione: doc.versione + 1, tipo: "segreto", titolo: doc.titolo, testo: nuovo, creato_da: utente });
  if (e2) throw new Error(`los_documenti insert: ${e2.message}`);
  const ora = new Date().toISOString();
  await admin.from("los_piani").update({ imparato_il: ora }).eq("id", id);
  if (r.ingresso.ritocchi?.length) await admin.from("los_piani").update({ imparato_il: ora }).in("id", r.ingresso.ritocchi).eq("cliente_id", utente);
  return { versione: doc.versione + 1, regole: scelte.map((i) => tutte[i].testo) };
}

// ---------------------------------------------------------------------------- i miei video
export async function videoCarica(admin: SupabaseClient, utente: string, b: Obj) {
  const stile = testo(b.stile, 61);
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(stile)) throw new HttpError(400, "stile non valido");
  const progetto = progettoDi(b.progetto);
  const titolo = testo(b.titolo, 120) || progetto;
  const durata = Number(b.durata), dimensione = Number(b.dimensione);
  if (!Number.isFinite(durata) || durata <= 0 || durata > 600) throw new HttpError(400, "durata non valida");
  if (!Number.isInteger(dimensione) || dimensione <= 0 || dimensione > MAX_BYTE) throw new HttpError(400, "Il video supera 80 MB: rifallo in 1080p con meno bitrate.");
  const { count } = await admin.from("los_video").select("id", { count: "exact", head: true }).eq("cliente_id", utente);
  if ((count ?? 0) >= MAX_VIDEO) throw new HttpError(429, `Hai già ${MAX_VIDEO} video: eliminane qualcuno dalla pagina Los-editors.`);
  const id = crypto.randomUUID();
  const percorso = `video/${utente}/${id}.mp4`, copertina = `video/${utente}/${id}.jpg`;
  const intero = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const { error } = await admin.from("los_video").insert({ id, cliente_id: utente, stile, progetto, titolo, durata: Math.round(durata * 100) / 100, dimensione, percorso, copertina, ritocchi: intero(b.ritocchi, 500), regole: intero(b.regole, 100) });
  if (error) throw new Error(`los_video insert: ${error.message}`);
  const st = admin.storage.from(BUCKET);
  const [v, c] = await Promise.all([st.createSignedUploadUrl(percorso), st.createSignedUploadUrl(copertina)]);
  if (v.error || c.error || !v.data || !c.data) throw new Error(`link di caricamento: ${(v.error ?? c.error)?.message}`);
  return { video_id: id, carica: { video: v.data.signedUrl, copertina: c.data.signedUrl } };
}

export async function videoCaricato(admin: SupabaseClient, utente: string, b: Obj) {
  const id = testo(b.video_id, 36);
  if (!UUID.test(id)) throw new HttpError(400, "video_id mancante");
  const { data } = await admin.storage.from(BUCKET).list(`video/${utente}`, { search: id });
  if (!(data ?? []).some((f) => f.name === `${id}.mp4`)) throw new HttpError(409, "Il video non è ancora arrivato: ricaricalo.");
  const { error } = await admin.from("los_video").update({ stato: "pronto" }).eq("id", id).eq("cliente_id", utente);
  if (error) throw new Error(`los_video: ${error.message}`);
  return { stato: "pronto" };
}

export async function videoElenco(admin: SupabaseClient, utente: string) {
  const { data, error } = await admin.from("los_video").select("id, stile, progetto, titolo, durata, dimensione, percorso, copertina, ritocchi, regole, created_at").eq("cliente_id", utente).eq("stato", "pronto").order("created_at", { ascending: false });
  if (error) throw new Error(`los_video: ${error.message}`);
  const righe = (data ?? []) as { percorso: string; copertina: string | null }[];
  if (!righe.length) return { video: [] };
  const percorsi = righe.flatMap((r) => [r.percorso, r.copertina ?? r.percorso]);
  const { data: firmati } = await admin.storage.from(BUCKET).createSignedUrls(percorsi, 3 * 3600);
  const url = new Map((firmati ?? []).map((f) => [f.path, f.signedUrl]));
  const { data: nomi } = await admin.from("los_stili").select("slug, nome").in("slug", [...new Set((data ?? []).map((r) => (r as { stile: string }).stile))]);
  const nome = new Map(((nomi ?? []) as { slug: string; nome: string }[]).map((s) => [s.slug, s.nome]));
  return {
    video: (data ?? []).map((r) => {
      const x = r as Obj & { percorso: string; copertina: string | null; stile: string };
      const { percorso, copertina, ...resto } = x;
      return { ...resto, nome_stile: nome.get(x.stile) ?? x.stile, url: url.get(percorso) ?? null, copertina_url: copertina ? url.get(copertina) ?? null : null };
    }),
  };
}

export async function videoElimina(admin: SupabaseClient, utente: string, b: Obj) {
  const id = testo(b.video_id, 36);
  if (!UUID.test(id)) throw new HttpError(400, "video_id mancante");
  const { data } = await admin.from("los_video").select("percorso, copertina").eq("id", id).eq("cliente_id", utente).maybeSingle();
  if (!data) throw new HttpError(404, "Video non trovato.");
  const r = data as { percorso: string; copertina: string | null };
  await admin.storage.from(BUCKET).remove([r.percorso, ...(r.copertina ? [r.copertina] : [])]).catch(() => {});
  await admin.from("los_video").delete().eq("id", id).eq("cliente_id", utente);
  return { eliminato: id };
}
