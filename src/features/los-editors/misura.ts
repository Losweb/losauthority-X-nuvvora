/**
 * Misura di un video di riferimento NEL BROWSER (Los-editors, «stile da un video», 04/12/2026; Wesley: «il lavoro di
 * analisi deve essere fatto direttamente dal nostro sistema… l'utente lo carica dal sistema»). Niente sul computer del
 * cliente: la pagina riproduce il video senza audio a velocità 2, guarda ogni fotogramma (requestVideoFrameCallback) e ne
 * ricava quello che a Gemini sfugge, cioè il ritmo misurato:
 *   - i tagli: differenza tra fotogrammi rimpiccioliti (pixel + istogramma dei colori) con soglia fissa per i cambi netti
 *     e relativa per i jump cut, solo se cambia gran parte del quadro (stesso metodo di `analisi_rif.py` di los-video);
 *   - i fogli di fotogrammi con il tempo: uno per inquadratura e uno ogni 0,5 s del primo minuto (li guarda l'analista);
 *   - la copertina (il fotogramma a 1 s).
 * Le dissolvenze: nessun picco tra fotogrammi vicini, ma i colori a mezzo secondo di distanza cambiano molto.
 * Velocità 1 per i video fino a 90 s (si leggono tutti i fotogrammi), 2 per quelli più lunghi.
 */

import { Palette, W_MOV, grigio, leggiTesti, movimenti, type Campione, type FotoOcr, type Movimento, type Testo } from "./misura-avanzata";

export const MAX_SECONDI = 180;
/** Fotogrammi fitti (ogni 0,2 s) fino a 90 s: si vedono i movimenti, non solo le pose (05/12/2026). */
const FITTI_FINO = 90;

export type Misure = {
  inquadrature: number; durata: number; dur_media: number; dur_mediana: number; tagli_al_minuto: number;
  sotto_1s: number; sopra_10s: number; fotogrammi_letti: number; inquadrature_elenco: [number, number][];
  /** misure dell'ingegneria inversa (05/12/2026): movimenti della camera, colori veri, scritte lette con l'OCR */
  movimenti?: Movimento[]; palette?: { hex: string; quota: number }[]; testi?: Testo[]; passo_fogli?: number;
};
export type Misura = { durata: number; larghezza: number; altezza: number; misure: Misure; fogli: Blob[]; copertina: Blob };

type VideoConFrame = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
};

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const mediana = (v: number[]) => { if (!v.length) return 0; const o = [...v].sort((a, b) => a - b); const m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
const tondo = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

function caricaVideo(file: File): Promise<HTMLVideoElement> {
  return new Promise((ok, ko) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    const timer = window.setTimeout(() => ko(new Error("Il browser non riesce ad aprire questo video: esportalo in MP4 (H.264) e riprova.")), 20_000);
    v.onloadeddata = () => { window.clearTimeout(timer); ok(v); };
    v.onerror = () => { window.clearTimeout(timer); ko(new Error("Il browser non riesce a leggere questo video: esportalo in MP4 (H.264) e riprova.")); };
    // nella pagina (fuori vista): un video staccato dalla pagina a volte non dà più fotogrammi
    v.style.cssText = "position:fixed;left:-10000px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(v);
    v.src = URL.createObjectURL(file);
  });
}

async function jpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.82, 0.65, 0.5]) {
    const b = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", q));
    if (b && (b.size < 3_300_000 || q === 0.5)) return b;
  }
  throw new Error("Immagine non creata");
}

/** Un foglio a griglia: ogni cella un fotogramma con il tempo sotto. */
async function foglio(celle: { im: ImageBitmap; etichetta: string }[], col: number): Promise<Blob> {
  const w = celle[0].im.width, h = celle[0].im.height, lab = 24, g = 4;
  const righe = Math.ceil(celle.length / col);
  const c = document.createElement("canvas");
  c.width = col * w + (col + 1) * g;
  c.height = righe * (h + lab) + (righe + 1) * g;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#141414";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.font = "17px Arial, sans-serif";
  ctx.fillStyle = "#ffe678";
  celle.forEach((x, i) => {
    const px = g + (i % col) * (w + g), py = g + Math.floor(i / col) * (h + lab + g);
    ctx.drawImage(x.im, px, py, w, h);
    ctx.fillText(x.etichetta, px + 4, py + h + 18);
  });
  return jpeg(c);
}

export async function misuraVideo(file: File, progresso: (p: number) => void): Promise<Misura> {
  const v = (await caricaVideo(file)) as VideoConFrame;
  try {
    const W = v.videoWidth, H = v.videoHeight, durata = v.duration;
    if (!W || !H || !Number.isFinite(durata)) throw new Error("Il video non ha immagini leggibili.");
    if (!v.requestVideoFrameCallback) throw new Error("Usa Chrome, Edge o Safari aggiornati per misurare il video.");
    const fino = Math.min(durata, MAX_SECONDI);
    const velocita = fino <= 90 ? 1 : 2;
    const orizzontale = W >= H;

    // per i tagli: 64 px di larghezza bastano (griglia 8×5 per sapere quanta parte del quadro cambia)
    const sw = 64, sh = Math.max(8, Math.round((64 * H) / W));
    const piccolo = document.createElement("canvas");
    piccolo.width = sw; piccolo.height = sh;
    const pctx = piccolo.getContext("2d", { willReadFrequently: true })!;
    const passoMini = fino <= FITTI_FINO ? 0.2 : 0.5;
    const tw = orizzontale ? (passoMini < 0.5 ? 256 : 320) : passoMini < 0.5 ? 144 : 180, th = Math.round((tw * H) / W / 2) * 2;
    // movimento: grigio a 48 px ogni 0,2 s; palette ogni 0,5 s; una foto per l'OCR ogni 0,5 s (540 px, JPEG)
    const hMov = Math.max(8, Math.round((W_MOV * H) / W));
    const cMov = document.createElement("canvas"); cMov.width = W_MOV; cMov.height = hMov;
    const ctxMov = cMov.getContext("2d", { willReadFrequently: true })!;
    const campioni: Campione[] = []; const palette = new Palette(); const fotoOcr: Promise<FotoOcr>[] = [];
    const wOcr = orizzontale ? 960 : 540, hOcr = Math.round((wOcr * H) / W / 2) * 2;
    const inJpeg = async (bm: ImageBitmap, t: number): Promise<FotoOcr> => {
      const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      c.getContext("2d")!.drawImage(bm, 0, 0); bm.close();
      const blob = await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("foto OCR"))), "image/jpeg", 0.88));
      return { t, blob, w: c.width, h: c.height };
    };

    const tempi: number[] = [], s: number[] = [], quota: number[] = [], storiaH: Float32Array[] = [];
    const miniature = new Map<number, Promise<ImageBitmap>>();
    let prev: Uint8ClampedArray | null = null, hprev: Float32Array | null = null;
    let copertina: Promise<ImageBitmap> | null = null;

    const istogramma = (d: Uint8ClampedArray) => {
      const h = new Float32Array(48); const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) { h[d[i] >> 4]++; h[16 + (d[i + 1] >> 4)]++; h[32 + (d[i + 2] >> 4)]++; }
      for (let i = 0; i < 48; i++) h[i] /= n;
      return h;
    };

    await new Promise<void>((ok, ko) => {
      let finito = false;
      // Pagina nascosta: il browser smette di dare fotogrammi ma il video andrebbe avanti, lasciando buchi nella misura.
      // Quindi si ferma il video quando la pagina si nasconde e lo si fa ripartire quando torna visibile (controllo ogni 0,5 s).
      const guardia = window.setInterval(() => {
        if (finito) return;
        if (document.hidden) { if (!v.paused) v.pause(); return; }
        if (v.ended || v.currentTime >= fino) { chiudi(); return; }
        if (v.paused) v.play().catch(() => {});
      }, 500);
      const chiudi = () => { if (!finito) { finito = true; window.clearInterval(guardia); v.pause(); ok(); } };
      v.onended = chiudi;
      v.onerror = () => { window.clearInterval(guardia); ko(new Error("Il video si è interrotto durante la misura.")); };
      const passo = (_: number, meta: { mediaTime: number }) => {
        const t = meta.mediaTime;
        if (finito) return;
        if (t > fino) { chiudi(); return; }
        pctx.drawImage(v, 0, 0, sw, sh);
        const d = pctx.getImageData(0, 0, sw, sh).data;
        const hist = istogramma(d);
        if (prev && hprev) {
          let tot = 0; const celle = new Float32Array(40), conta = new Float32Array(40);
          for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
            const i = (y * sw + x) * 4;
            const dif = (Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2])) / 765;
            tot += dif;
            const c = Math.min(4, Math.floor((y * 5) / sh)) * 8 + Math.min(7, Math.floor((x * 8) / sw));
            celle[c] += dif; conta[c]++;
          }
          let hd = 0; for (let i = 0; i < 48; i++) hd += Math.abs(hist[i] - hprev[i]);
          s.push(tot / (sw * sh) + (0.5 * hd) / 6);
          let cambiate = 0; for (let c = 0; c < 40; c++) if (conta[c] && celle[c] / conta[c] > 0.06) cambiate++;
          quota.push(cambiate / 40);
        } else { s.push(0); quota.push(0); }
        tempi.push(t); storiaH.push(hist);
        prev = new Uint8ClampedArray(d); hprev = hist;
        if (!campioni.length || t - campioni[campioni.length - 1].t >= 0.195) {
          ctxMov.drawImage(v, 0, 0, W_MOV, hMov);
          campioni.push({ t, g: grigio(ctxMov.getImageData(0, 0, W_MOV, hMov).data) });
        }
        const k5 = Math.floor(t / 0.5);
        if (fotoOcr.length <= k5 && fotoOcr.length < 360) {
          palette.aggiungi(d);
          fotoOcr.push(createImageBitmap(v, { resizeWidth: wOcr, resizeHeight: hOcr }).then((bm) => inJpeg(bm, Math.round(t * 10) / 10)));
        }
        // una miniatura ogni 0,2 s fino a 90 s (0,5 s oltre) per i fogli, e la copertina a 1 s
        const k = Math.floor(t / passoMini);
        if (!miniature.has(k)) miniature.set(k, createImageBitmap(v, { resizeWidth: tw, resizeHeight: th }));
        if (!copertina && t >= Math.min(1, fino / 2)) copertina = createImageBitmap(v, orizzontale ? { resizeHeight: 540, resizeWidth: Math.round((540 * W) / H) } : { resizeWidth: 540, resizeHeight: Math.round((540 * H) / W) });
        progresso(Math.min(1, t / fino) * 0.72);
        v.requestVideoFrameCallback!(passo);
      };
      v.requestVideoFrameCallback!(passo);
      v.playbackRate = velocita;
      v.play().catch(ko);
    });

    // misura arrivata in fondo? Se no (pagina nascosta, video fermato) meglio fermarsi che mandare misure sbagliate
    if (!tempi.length || tempi[tempi.length - 1] < fino - 1.5 || tempi.length < fino * 8)
      throw new Error(`La misura si è interrotta (${tempi.length} fotogrammi, fino a ${tempi.length ? tempi[tempi.length - 1].toFixed(1) : 0} s di ${fino.toFixed(1)}): tieni la pagina aperta e in primo piano finché la barra arriva in fondo, poi riprova.`);

    // tagli = picchi isolati che cambiano gran parte del quadro (il movimento continuo dà picchi in fila e non conta)
    const n = s.length;
    const inizi: number[] = [0];
    for (let i = 1; i < n; i++) {
      const nxt = i + 1 < n ? s[i + 1] : 0;
      const med = i > 1 ? mediana(s.slice(Math.max(1, i - 10), i)) : 0;
      if (tempi[i] - tempi[inizi[inizi.length - 1]] >= 0.12 && quota[i] >= 0.4 &&
        ((s[i] > 0.3 && s[i] > 1.6 * nxt) || (s[i] > 0.035 && s[i] > 5 * med && s[i] > 3 * nxt))) inizi.push(i);
    }
    // dissolvenze: i colori a 0,5 s di distanza cambiano molto senza un picco netto; si segnano a metà, lontano dai tagli
    const g = new Array<number>(n).fill(0);
    let k0 = 0;
    for (let i = 0; i < n; i++) {
      while (k0 < i && tempi[i] - tempi[k0] > 0.5) k0++;
      if (tempi[i] - tempi[k0] >= 0.4) { let x = 0; for (let j = 0; j < 48; j++) x += Math.abs(storiaH[i][j] - storiaH[k0][j]); g[i] = x / 6; }
    }
    const diss: number[] = [];
    for (let i = 0; i < n; i++) {
      if (g[i] <= 0.3) continue;
      let massimo = true;
      for (let j = i - 1; j >= 0 && tempi[i] - tempi[j] <= 0.5; j--) if (g[j] > g[i]) massimo = false;
      for (let j = i + 1; j < n && tempi[j] - tempi[i] <= 0.5; j++) if (g[j] > g[i]) massimo = false;
      const t = tempi[i] - 0.25;
      if (massimo && [...inizi.map((x) => tempi[x]), ...diss].every((c) => Math.abs(t - c) > 0.65)) diss.push(t);
    }
    const da = [...inizi.map((i) => (i === 0 ? 0 : tempi[i])), ...diss.filter((t) => t > 0.3)].sort((a, b) => a - b);
    const fineReale = tempi.length ? tempi[tempi.length - 1] : fino;
    const inq = da.map((t0, k) => ({ da: tondo(t0), dur: tondo((k + 1 < da.length ? da[k + 1] : fineReale) - t0) }));
    const durs = inq.map((x) => x.dur);
    // ingegneria inversa: movimenti della camera (i tagli li spezzano), colori veri, scritte (OCR)
    const tagliT = da.filter((t) => t > 0.05);
    const mov = movimenti(campioni, hMov, tagliT);
    const ocr = await leggiTesti(await Promise.all(fotoOcr), (p) => progresso(0.72 + 0.28 * p)).catch((e) => { console.warn("OCR", e); return { testi: [] as Testo[], ritagli: null }; });
    const misure: Misure = {
      inquadrature: inq.length, durata: tondo(fineReale, 1), dur_media: tondo(durs.reduce((a, b) => a + b, 0) / Math.max(1, durs.length)),
      dur_mediana: tondo(mediana(durs)), tagli_al_minuto: tondo(inq.length / (Math.max(fineReale, 1) / 60), 1),
      sotto_1s: durs.filter((x) => x < 1).length, sopra_10s: durs.filter((x) => x > 10).length, fotogrammi_letti: n,
      inquadrature_elenco: inq.slice(0, 220).map((x) => [x.da, x.dur]),
      movimenti: mov.movimenti, palette: palette.risultato(8), testi: ocr.testi, passo_fogli: passoMini,
    };

    // fogli: uno per inquadratura (miniatura a +0,25 s dall'inizio) e ogni 0,5 s del primo minuto
    const min = async (t: number) => {
      const chiavi = [...miniature.keys()];
      const k = chiavi.reduce((best, c) => (Math.abs(c * passoMini - t) < Math.abs(best * passoMini - t) ? c : best), chiavi[0]);
      return miniature.get(k)!;
    };
    const col = orizzontale ? 5 : 8, perInq = col * 6;
    const fogli: Blob[] = [];
    const celleInq = await Promise.all(inq.map(async (x, i) => ({ im: await min(Math.min(x.da + 0.25, x.da + x.dur / 2)), etichetta: `#${i + 1} ${mmss(x.da)} (${x.dur.toFixed(1)}s)` })));
    for (let i = 0; i < celleInq.length && fogli.length < 4; i += perInq) fogli.push(await foglio(celleInq.slice(i, i + perInq), col));
    const colS = orizzontale ? 6 : 10, perS = colS * 6;
    // fogli fitti: ogni 0,2 s fino a 90 s (si vede come si muove ogni cosa), al massimo 9; poi il foglio dei testi grandi
    const strisce = await Promise.all([...miniature.keys()].filter((k) => k * passoMini < FITTI_FINO).sort((a, b) => a - b).map(async (k) => ({ im: await miniature.get(k)!, etichetta: mmss(k * passoMini) })));
    for (let i = 0; i < strisce.length && fogli.length < 13; i += perS) fogli.push(await foglio(strisce.slice(i, i + perS), colS));
    if (ocr.ritagli) fogli.push(ocr.ritagli);

    const cop = await (copertina ?? min(0));
    const cc = document.createElement("canvas");
    cc.width = cop.width; cc.height = cop.height;
    cc.getContext("2d")!.drawImage(cop, 0, 0);
    const blobCop = await jpeg(cc);
    for (const p of miniature.values()) p.then((b) => b.close()).catch(() => {});
    return { durata, larghezza: W, altezza: H, misure, fogli, copertina: blobCop };
  } finally {
    URL.revokeObjectURL(v.src);
    v.removeAttribute("src");
    v.load();
    v.remove();
  }
}
