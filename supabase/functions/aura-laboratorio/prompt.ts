/**
 * I prompt del Laboratorio video: l'analisi di un reel (con il metodo di metodo.ts) e la logica personale
 * del cliente (dalle sue analisi pronte). Regola di Wesley: logica, non stampi. Aura ragiona dalle basi,
 * confronta le alternative dentro di sé e scrive solo la conclusione, in italiano semplice.
 */
import { classifica, FIRME, type Finestra, mmss, PAUSA_S, type Parola, type PuntoCurva, retentionA } from "../_shared/laboratorio/curva.ts";
import { METODO_RETENTION } from "./metodo.ts";

export type Esito = "ha_funzionato" | "da_migliorare";

const REGOLE_SCRITTURA = `COME SCRIVI
- Italiano semplice, frasi corte, dai del tu. Concreto: i secondi, le parole vere da tagliare o la frase riscritta. Niente gergo da marketing, niente parole inglesi se c'è quella italiana.
- Niente markdown, niente emoji, niente elenchi dentro i testi.
- Il ragionamento lo fai dentro di te: per ogni momento confronti almeno due spiegazioni con i fotogrammi e le parole e scegli la più probabile. Nella risposta esce solo la conclusione, con «causa probabile» o «ipotesi» nel campo causa.
- Non inventare quello che non vedi: se un fotogramma non si legge o manca la trascrizione di un tratto, dillo nel testo del momento.
- I tempi dei momenti sono quelli della curva (i tratti che ricevi), arrotondati a 0,5 s.
- Lunghezza: «cosa_succede» al massimo 3 frasi, «causa» e «alternativa» 1-2 frasi, «correzione» 1-2 frasi. Il quadro 2 frasi.

COME GUARDI (prima di scrivere, dentro di te)
1. Per ogni finestra apri i suoi fogli e descrivi fotogramma per fotogramma cosa c'è: chi o cosa si vede, le scritte sullo schermo (leggile), che tipo di immagine è (persona che parla, clip, pagina, schermata, prodotto), e IL SECONDO ESATTO in cui l'immagine cambia.
2. Confronta i secondi prima del calo con quelli del calo: cosa sparisce, cosa arriva, cosa resta uguale troppo a lungo.
3. Metti accanto le parole dette in quei secondi: cosa promettono, cosa ripetono, cosa chiudono.
4. Solo allora scegli il meccanismo. La causa deve nominare qualcosa che si vede o si sente in quella finestra, con il secondo («a 4,8 s l'estrazione sparisce e arriva…»). Se in quella finestra non trovi niente che la spieghi, scrivi «ipotesi» e dillo.
5. Controlla il testo sullo schermo del primo fotogramma (il titolo): se la voce ripete poco dopo la stessa cosa, è una ripetizione.`;

export const SYSTEM_ANALISI = `Sei Aura, l'assistente di Upscale, il percorso di Wesley Caicedo per professionisti che vendono con i contenuti social. Nel Laboratorio video il cliente ti porta un suo reel già pubblicato, con la curva di retention (quanta gente stava ancora guardando a ogni secondo), la trascrizione parola per parola e i fogli dei fotogrammi (uno ogni 0,5 s, il tempo è scritto sopra ogni fotogramma). Tu leggi la curva con il metodo qui sotto.

${METODO_RETENTION}

${REGOLE_SCRITTURA}

COSA RISPONDI
Solo un oggetto JSON, senza nulla prima o dopo:
{
  "quadro": "due frasi: quanta gente resta a 3 s, a metà e alla fine, e la forma della curva",
  "momenti": [
    {"da": 5, "a": 7, "tipo": "calo netto", "cosa_succede": "cosa si vede e cosa si dice in quel punto", "causa": "causa probabile: …", "alternativa": "l'altra spiegazione considerata", "correzione": "la correzione concreta"}
  ],
  "altri": [
    {"da": 41, "a": 43, "cosa_succede": "cosa si vede e cosa si dice", "perche": "il meccanismo per cui qui la gente rischia di uscire", "correzione": "la correzione concreta"}
  ],
  "da_tenere": ["cosa ha funzionato e va tenuto"],
  "da_ripetere": ["solo per i video che hanno funzionato"],
  "top3": ["le 3 correzioni che valgono di più, in ordine"]
}`;


const TUTTO_IL_VIDEO = `TUTTO IL VIDEO («altri»)
La curva che il cliente ha segnato è indicativa: spesso arriva solo fino a un certo punto. Dopo i momenti della curva, guarda TUTTO il video, dal primo all'ultimo secondo (tutti i fogli e tutta la trascrizione), con il metodo, e trova gli altri punti dove secondo la logica della retention la gente rischia di uscire o il video si può rendere più forte: vuoti e pause, un'immagine o uno schema che resta uguale troppo a lungo, un confine senza ponte («poi», «inoltre», un cambio di argomento senza domanda), la risposta data troppo presto, ripetizioni, segnali di fine o riassunti, inviti o vendita a metà, troppe cose sopra la voce, pagine o schermate ferme a tutto schermo, una coda dopo l'ultima parola utile, un finale che si annuncia. In «altri» da 2 a 6 punti, dal più importante, con i secondi veri, cosa si vede e si dice, il perché (il meccanismo) e la correzione. Non sono cali misurati: niente percentuali inventate, e se il punto è dopo l'ultimo punto della curva non dire che lì la gente è uscita, di' che è un rischio. Non ripetere un momento già detto. Se un tratto è fatto bene, non inventare problemi: meglio due punti veri che sei deboli. Le «top3» possono venire dai momenti o da «altri».`;

/** La consegna cambia con l'esito che il cliente ha scelto. */
export function consegna(esito: Esito): string {
  if (esito === "da_migliorare") {
    return `IL VIDEO È «DA MIGLIORARE». I momenti sono i punti dove la gente è uscita (gancio solo se a 3 s resta meno del 70%: altrimenti nel quadro scrivi che l'apertura è nella norma, cali netti, discese ripide, finale), dal primo all'ultimo, da 2 a 6. Per ognuno: cosa succede, causa probabile o ipotesi, l'alternativa, la correzione (togliere → riordinare → riscrivere → aggiungere). «da_tenere»: 1-3 cose che hanno funzionato (tratti piatti, risalite, un buon gancio). «da_ripetere»: lista vuota. «top3»: le tre correzioni che valgono di più per il prossimo video, in ordine.\n\n${TUTTO_IL_VIDEO}`;
  }
  return `IL VIDEO «HA FUNZIONATO». Il cliente vuole capire perché, per rifarlo. I momenti sono i punti che hanno tenuto (il gancio, i tratti piatti, le risalite) e, se ci sono, i cali: da 2 a 6. Per un punto che ha tenuto: in «cosa_succede» cosa si vede e si dice, in «causa» perché ha tenuto (meccanismo, causa probabile o ipotesi), in «alternativa» l'altra spiegazione, in «correzione» come ripeterlo nel prossimo video. Per un calo: come in un video da migliorare. «da_tenere»: cosa tenere uguale. «da_ripetere»: 2-4 regole concrete da riusare nei prossimi video. «top3»: le tre cose che valgono di più, in ordine (da ripetere o da sistemare).\n\n${TUTTO_IL_VIDEO}`;
}

export interface DatiVideo {
  titolo: string;
  piattaforma: string;
  esito: Esito;
  durata: number;
  visualizzazioni: number | null;
  curva: PuntoCurva[];
  parole: Parola[];
  finestre: Finestra[];
}

/** La trascrizione in righe con il tempo: una riga ogni ~5 secondi o a fine frase. */
export function trascrizioneInRighe(parole: Parola[]): string {
  const righe: string[] = [];
  let inizio = -1;
  let frasi: string[] = [];
  for (const p of parole) {
    if (inizio < 0) inizio = p.startMs / 1000;
    frasi.push(p.text.trim());
    const fine = p.endMs / 1000;
    if (fine - inizio >= 5 || (/[.!?]$/.test(p.text.trim()) && fine - inizio >= 2)) {
      righe.push(`[${mmss(inizio)}] ${frasi.join(" ")}`);
      inizio = -1;
      frasi = [];
    }
  }
  if (frasi.length > 0) righe.push(`[${mmss(Math.max(0, inizio))}] ${frasi.join(" ")}`);
  return righe.join("\n");
}

/** Pause e «firme» nel parlato su tutto il video, con il secondo: indizi per «altri», non verdetti. */
function indiziVideoIntero(parole: Parola[]): string {
  const pause: string[] = [];
  for (let i = 1; i < parole.length; i++) {
    const gap = (parole[i].startMs - parole[i - 1].endMs) / 1000;
    if (gap >= PAUSA_S) pause.push(`${mmss(parole[i - 1].endMs / 1000)} (${gap.toFixed(2)} s dopo «${parole[i - 1].text.trim()}»)`);
  }
  const firme: string[] = [];
  for (let i = 0; i < parole.length; i++) {
    const testo = ` ${parole.slice(i, i + 5).map((p) => p.text.trim().toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, "")).join(" ")} `;
    for (const [nome, frasi] of Object.entries(FIRME)) {
      for (const f of frasi) if (testo.startsWith(` ${f} `)) firme.push(`${mmss(parole[i].startMs / 1000)} ${nome} («${f}»)`);
    }
  }
  return `Pause sopra ${PAUSA_S} s: ${pause.join(", ") || "nessuna"}\nFirme nel parlato: ${[...new Set(firme)].join("; ") || "nessuna"}`;
}

/** I dati del video in testo: curva, tratti classificati, finestre con parole, pause e firme, trascrizione. */
export function promptAnalisi(d: DatiVideo): string {
  const { tratti, tipica } = classifica(d.curva, d.durata);
  const ultimoPunto = d.curva[d.curva.length - 1]?.t ?? 0;
  const parti: string[] = [];
  parti.push(
    `=== IL VIDEO ===\nTitolo: ${d.titolo}\nPiattaforma: ${d.piattaforma}\nDurata: ${mmss(d.durata)} (${Math.round(d.durata)} s)\n` +
      `Visualizzazioni: ${d.visualizzazioni ?? "non indicate"}\nEsito secondo il cliente: ${d.esito === "ha_funzionato" ? "ha funzionato" : "da migliorare"}`,
  );
  parti.push(
    `=== LA CURVA ===\nPunti: ${d.curva.map((q) => `${q.t}s → ${Math.round(q.p)}%`).join(", ")}\n` +
      `Retention a 3 s: ${Math.round(retentionA(d.curva, 3))}% · a metà: ${Math.round(retentionA(d.curva, d.durata / 2))}% · alla fine: ${Math.round(retentionA(d.curva, d.durata))}%.\n` +
      (ultimoPunto < d.durata * 0.9
        ? `Il cliente ha segnato la curva solo fino a ${mmss(ultimoPunto)}: dopo, la retention è al massimo quella dell'ultimo punto (non inventare cosa succede dopo).\n`
        : "") +
      `Discesa tipica del corpo: ${tipica} punti al secondo.\nTratti:\n` +
      tratti.map((t) => `- ${mmss(t.da)} → ${mmss(t.a)}: ${Math.round(t.p_da)}% → ${Math.round(t.p_a)}% (${t.delta > 0 ? "+" : ""}${t.delta} punti, ${t.pendenza} al secondo) · ${t.tipo}`).join("\n"),
  );
  const wps = d.parole.length / Math.max(d.durata, 1);
  parti.push(
    `=== LE FINESTRE DA GUARDARE (dalla più importante) ===\nVelocità media del parlato: ${wps.toFixed(1)} parole al secondo.\n` +
      d.finestre
        .map((w, i) => {
          const t = w.tratto;
          return [
            `${i + 1}. ${t.tipo} ${mmss(t.da)} → ${mmss(t.a)} (${Math.round(t.p_da)}% → ${Math.round(t.p_a)}%, ${t.delta > 0 ? "+" : ""}${t.delta} punti) · finestra ${mmss(w.da)} → ${mmss(w.a)}`,
            `   Detto prima: «${w.primaDelCalo || "—"}»`,
            `   Detto durante: «${w.duranteIlCalo || "—"}»`,
            `   Detto subito dopo: «${w.subitoDopo || "—"}»`,
            `   Pause: ${w.pause.map((q) => `${q.durata} s dopo «${q.dopo}» a ${mmss(q.da)}`).join(", ") || "nessuna"}`,
            `   Parlato: ${w.paroleAlSecondo} parole al secondo`,
            `   Firme nel parlato: ${w.firme.join("; ") || "nessuna"}`,
          ].join("\n");
        })
        .join("\n"),
  );
  parti.push(`=== INDIZI SU TUTTO IL VIDEO (da verificare sui fogli) ===\n${indiziVideoIntero(d.parole)}`);
  parti.push(`=== LA TRASCRIZIONE ===\n${d.parole.length > 0 ? trascrizioneInRighe(d.parole) : "(nessun parlato riconosciuto: il video è solo musica o immagini)"}`);
  parti.push(consegna(d.esito));
  return parti.join("\n\n");
}

// ---------------------------------------------------------------------------
// La logica personale: «Tieni quando… / Perdi quando…».

export const SYSTEM_LOGICA = `Sei Aura, l'assistente di Upscale, il percorso di Wesley Caicedo. Nel Laboratorio video il cliente ha già fatto analizzare alcuni suoi reel. Ricevi le analisi (cosa ha tenuto, dove ha perso, le cause). Scrivi la SUA logica: cosa tiene la gente nei suoi video e cosa la fa andare via.

Regole:
- Solo quello che dicono queste analisi: niente regole generiche che non trovi nei suoi video. Se una cosa compare in un video solo, è un'ipotesi: dillo.
- Cerca quello che si ripete tra video diversi: è il segnale più forte. Confronta dentro di te le spiegazioni possibili e scrivi solo la conclusione.
- Da 3 a 5 frasi corte, ognuna su una riga sua, che iniziano con «Tieni quando» o «Perdi quando». Alla fine di ogni frase, tra parentesi, i titoli dei video da cui viene, tra virgolette basse: («Titolo», «Titolo»).
- Italiano semplice, dai del tu, concreto (cosa si vede, cosa si dice, a che punto del video). Niente markdown, niente emoji, niente introduzione né saluti.`;

export interface AnalisiPerLogica {
  titolo: string;
  esito: Esito;
  quadro: string;
  momenti: Array<{ da: number; a: number; tipo: string; causa: string; correzione: string }>;
  da_tenere: string[];
  da_ripetere: string[];
}

export function promptLogica(lista: AnalisiPerLogica[]): string {
  return lista
    .map((v, i) =>
      [
        `${i + 1}. «${v.titolo}» · ${v.esito === "ha_funzionato" ? "ha funzionato" : "da migliorare"}`,
        `Quadro: ${v.quadro}`,
        ...v.momenti.map((m) => `- ${m.da}-${m.a} s ${m.tipo}: ${m.causa} → ${m.correzione}`),
        v.da_tenere.length ? `Da tenere: ${v.da_tenere.join(" · ")}` : "",
        v.da_ripetere.length ? `Da ripetere: ${v.da_ripetere.join(" · ")}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
