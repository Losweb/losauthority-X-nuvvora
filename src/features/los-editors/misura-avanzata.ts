/**
 * Le misure che fanno dell'analisi un'ingegneria inversa (Los-editors, 05/12/2026; Wesley: «le capacità dell'analista a
 * fare ingegneria inversa, così da copiare esattamente lo stile»). Tutto nel browser, gratis, mentre il video viene letto:
 *   - MOVIMENTO della camera: ogni 0,2 s si cerca lo spostamento (dx, dy) e lo zoom che fanno combaciare il quadro con
 *     quello di prima (fotogrammi in grigio larghi 48 px); poi si riassumono i tratti in movimenti con tempi e ampiezza
 *     («6,6–7,0 s: la camera scende di 820 px»). I tagli non contano;
 *   - PALETTE: i colori veri dai pixel, con la percentuale;
 *   - TESTI con l'OCR (tesseract.js): ogni scritta con il secondo di comparsa, quando è completa (si costruisce parola per
 *     parola?), posizione e altezza in pixel su 1080×1920; più un foglio con i ritagli dei testi grandi per il font.
 */

// ---------------------------------------------------------------- movimento
export const W_MOV = 48;
export type Campione = { t: number; g: Uint8Array };
export type Passo = { t: number; vx: number; vy: number; zoom: number; resto: number };
export type Movimento = { da: number; a: number; tipo: string; ampiezza: string; velocita: string };

/** Grigio a 48 px di larghezza da un'immagine RGBA della stessa misura. */
export function grigio(d: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(d.length / 4);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
  return g;
}

/** Lo spostamento e lo zoom (per secondo, in px di uno schermo 1080 di larghezza) tra due campioni vicini.
 * Due passi: una ricerca ampia su un'immagine dimezzata (fino a ±8 px = ±360 px su 1080 in 0,2 s, zoom 0,8–1,25: le
 * panoramiche veloci e le spinte forti), poi la rifinitura a piena misura attorno al migliore. */
function stima(a: Campione, b: Campione, h: number): Passo {
  const meta = (g: Uint8Array, w: number, hh: number) => {
    const w2 = w >> 1, h2 = hh >> 1, o = new Uint8Array(w2 * h2);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = 2 * y * w + 2 * x; o[y * w2 + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) >> 2; }
    return o;
  };
  const sadSu = (A: Uint8Array, B: Uint8Array, w: number, hh: number, m: number, dx: number, dy: number, z: number) => {
    const cx = w / 2, cy = hh / 2; let s = 0, n = 0;
    for (let y = m; y < hh - m; y++) for (let x = m; x < w - m; x++) {
      const sx = Math.round((x - cx) / z + cx - dx), sy = Math.round((y - cy) / z + cy - dy);
      if (sx < 0 || sy < 0 || sx >= w || sy >= hh) continue;
      s += Math.abs(B[y * w + x] - A[sy * w + sx]); n++;
    }
    // poche coppie confrontabili = spostamento non credibile
    return n > ((w - 2 * m) * (hh - 2 * m)) * 0.35 ? s / n : 999;
  };
  const w = W_MOV, w2 = w >> 1, h2 = h >> 1;
  const A2 = meta(a.g, w, h), B2 = meta(b.g, w, h);
  const base = sadSu(a.g, b.g, w, h, 4, 0, 0, 1);
  let c = { dx: 0, dy: 0, z: 1, v: sadSu(A2, B2, w2, h2, 2, 0, 0, 1) };
  for (const z of [0.8, 0.87, 0.93, 1, 1.07, 1.15, 1.25]) for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
    const v = sadSu(A2, B2, w2, h2, 2, dx, dy, z);
    if (v < c.v * 0.97) c = { dx, dy, z, v };
  }
  let best = { dx: c.dx * 2, dy: c.dy * 2, z: c.z, v: sadSu(a.g, b.g, w, h, 4, c.dx * 2, c.dy * 2, c.z) };
  for (let dz = -0.03; dz <= 0.031; dz += 0.015) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const z = c.z + dz, X = c.dx * 2 + dx, Y = c.dy * 2 + dy;
    const v = sadSu(a.g, b.g, w, h, 4, X, Y, z);
    if (v < best.v) best = { dx: X, dy: Y, z, v };
  }
  const dt = Math.max(0.05, b.t - a.t), px = 1080 / w;
  // se muovere non migliora quasi niente, è fermo (o è cambiato il contenuto, non la camera)
  if (best.v > base * 0.85 || (best.dx === 0 && best.dy === 0 && Math.abs(best.z - 1) < 0.01)) return { t: b.t, vx: 0, vy: 0, zoom: 0, resto: Math.round(base) };
  return { t: b.t, vx: Math.round((best.dx * px) / dt), vy: Math.round((best.dy * px) / dt), zoom: Math.round(((best.z - 1) / dt) * 100) / 100, resto: Math.round(best.v) };
}

/** I movimenti della camera: tratti consecutivi con la stessa direzione dominante (i tagli spezzano). */
export function movimenti(campioni: Campione[], h: number, tagli: number[]): { passi: Passo[]; movimenti: Movimento[] } {
  const passi: Passo[] = [];
  for (let i = 1; i < campioni.length; i++) {
    const a = campioni[i - 1], b = campioni[i];
    if (tagli.some((t) => t > a.t && t <= b.t + 0.02)) { passi.push({ t: b.t, vx: 0, vy: 0, zoom: 0, resto: -1 }); continue; }
    passi.push(stima(a, b, h));
  }
  // il contenuto sale (vy < 0) = la camera scende; il contenuto va a sinistra (vx < 0) = la camera va a destra
  const tipo = (p: Passo) => {
    if (p.resto < 0) return "taglio";
    const z = Math.abs(p.zoom), v = Math.hypot(p.vx, p.vy);
    if (z >= 0.12 && z * 900 > v) return p.zoom > 0 ? "zoom avanti" : "zoom indietro";
    if (v < 70) return "ferma";
    if (Math.abs(p.vy) >= Math.abs(p.vx)) return p.vy < 0 ? "scende" : "sale";
    return p.vx < 0 ? "va a destra" : "va a sinistra";
  };
  const out: Movimento[] = [];
  let cur: { tipo: string; da: number; a: number; px: number; z: number; vmax: number } | null = null;
  const chiudi = () => {
    if (cur && cur.tipo !== "ferma" && cur.tipo !== "taglio" && cur.a - cur.da >= 0.2) {
      const dur = cur.a - cur.da;
      out.push({ da: Math.round(cur.da * 10) / 10, a: Math.round(cur.a * 10) / 10, tipo: cur.tipo,
        ampiezza: cur.tipo.startsWith("zoom") ? `${Math.round(cur.z * 100)}%` : `${Math.round(cur.px)} px`,
        velocita: dur < 0.5 ? "veloce" : dur < 1.5 ? "media" : "lenta (deriva)" });
    }
    cur = null;
  };
  for (const p of passi) {
    const k = tipo(p), dt = 0.2;
    if (cur && cur.tipo === k) { cur.a = p.t; cur.px += Math.hypot(p.vx, p.vy) * dt; cur.z += Math.abs(p.zoom) * dt; cur.vmax = Math.max(cur.vmax, Math.hypot(p.vx, p.vy)); }
    else { chiudi(); cur = { tipo: k, da: p.t - dt, a: p.t, px: Math.hypot(p.vx, p.vy) * dt, z: Math.abs(p.zoom) * dt, vmax: Math.hypot(p.vx, p.vy) }; }
  }
  chiudi();
  return { passi, movimenti: out.slice(0, 120) };
}

// ---------------------------------------------------------------- palette
export class Palette {
  private conta = new Float64Array(4096);
  private tot = 0;
  aggiungi(d: Uint8ClampedArray) {
    for (let i = 0; i < d.length; i += 4) { this.conta[((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4)]++; this.tot++; }
  }
  /** I colori principali (#hex) con la percentuale dei pixel; i vicini si sommano. */
  risultato(max = 8): { hex: string; quota: number }[] {
    const idx = [...this.conta.keys()].sort((a, b) => this.conta[b] - this.conta[a]);
    const out: { r: number; g: number; b: number; n: number }[] = [];
    for (const k of idx) {
      if (!this.conta[k] || out.length >= max) break;
      const r = ((k >> 8) << 4) + 8, g = (((k >> 4) & 15) << 4) + 8, b = ((k & 15) << 4) + 8;
      const vicino = out.find((c) => Math.abs(c.r - r) + Math.abs(c.g - g) + Math.abs(c.b - b) < 48);
      if (vicino) vicino.n += this.conta[k]; else out.push({ r, g, b, n: this.conta[k] });
    }
    const hex = (v: number) => Math.min(255, v).toString(16).padStart(2, "0");
    return out.map((c) => ({ hex: `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`.toUpperCase(), quota: Math.round((c.n / Math.max(1, this.tot)) * 1000) / 10 }));
  }
}

// ---------------------------------------------------------------- testi (OCR)
export type FotoOcr = { t: number; blob: Blob; w: number; h: number };
export type Testo = { testo: string; compare: number; completo: number; sparisce: number; x: number; y: number; h: number; larghezza: number; costruito: boolean };

type Riga = { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } };
const norma = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/** Legge le scritte dei fotogrammi (uno ogni 0,5 s) e le raccoglie per riga, con i tempi. */
export async function leggiTesti(foto: FotoOcr[], progresso: (p: number) => void): Promise<{ testi: Testo[]; ritagli: Blob | null }> {
  if (!foto.length) return { testi: [], ritagli: null };
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ita", "eng"]);
  type Voce = Testo & { chiave: string; parole: Set<string>; foto: FotoOcr; box: Riga["bbox"] };
  const voci = new Map<string, Voce>();
  try {
    for (const [i, f] of foto.entries()) {
      const r = await worker.recognize(f.blob, {}, { blocks: true });
      const righe: Riga[] = [];
      for (const b of (r.data as { blocks?: { paragraphs?: { lines?: Riga[] }[] }[] }).blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) righe.push(l);
      const k = 1080 / f.w;
      for (const l of righe) {
        const t = norma(l.text);
        // righe sporche (pezzi di immagine letti come lettere): poche lettere vere, nessuna parola di 3+ lettere, altezza assurda
        const grezza = l.text.replace(/\s/g, "");
        const lettere = (grezza.match(/[A-Za-zÀ-ÿ0-9]/g) ?? []).length;
        const parole = t.split(" ").filter((w) => w.length >= 3).length;
        if (l.confidence < 60 || lettere < 4 || lettere / Math.max(1, grezza.length) < 0.75 || !parole) continue;
        const y = Math.round(((l.bbox.y0 + l.bbox.y1) / 2) * k), h = Math.round((l.bbox.y1 - l.bbox.y0) * k);
        if (h > 420) continue;
        // la stessa riga nello stesso posto: stessa voce (una riga che si allunga parola per parola resta la stessa)
        const gia = [...voci.values()].find((v) => Math.abs(v.y - y) < 60 && f.t - v.sparisce < 1.2 && (t.startsWith(v.chiave.slice(0, 6)) || v.chiave.startsWith(t.slice(0, 6))));
        if (gia) {
          gia.sparisce = f.t;
          if (t.length > gia.chiave.length) { gia.chiave = t; gia.testo = l.text.trim(); gia.completo = f.t; gia.costruito = true; gia.larghezza = Math.round((l.bbox.x1 - l.bbox.x0) * k); gia.foto = f; gia.box = l.bbox; }
          if (h > gia.h) gia.h = h;
        } else {
          voci.set(`${t}@${f.t}`, { chiave: t, testo: l.text.trim(), compare: f.t, completo: f.t, sparisce: f.t, x: Math.round(l.bbox.x0 * k), y, h, larghezza: Math.round((l.bbox.x1 - l.bbox.x0) * k), costruito: false, parole: new Set(t.split(" ")), foto: f, box: l.bbox });
        }
      }
      progresso((i + 1) / foto.length);
    }
  } finally {
    await worker.terminate();
  }
  const elenco = [...voci.values()].sort((a, b) => a.compare - b.compare);
  const testi: Testo[] = elenco.slice(0, 180).map(({ testo, compare, completo, sparisce, x, y, h, larghezza, costruito }) => ({ testo: testo.slice(0, 80), compare, completo, sparisce, x, y, h, larghezza, costruito }));
  // i ritagli dei testi più grandi (diversi tra loro) in un foglio: l'analista ci riconosce il font
  const grandi = elenco.filter((v, i, a) => a.findIndex((w) => w.chiave === v.chiave) === i).sort((a, b) => b.h - a.h).slice(0, 12);
  // il foglio dei ritagli è un di più: se non si riesce a farlo, i testi letti restano
  const ritagli = grandi.length ? await foglioRitagli(grandi).catch(() => null) : null;
  return { testi, ritagli };
}

async function foglioRitagli(voci: { testo: string; h: number; compare: number; foto: FotoOcr; box: Riga["bbox"] }[]): Promise<Blob> {
  const W = 1500, alt = 150, g = 10, lab = 26;
  const c = document.createElement("canvas");
  c.width = W; c.height = voci.length * (alt + lab + g) + g;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#141414"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.font = "19px Arial, sans-serif";
  for (const [i, v] of voci.entries()) {
    const im = await createImageBitmap(v.foto.blob);
    const m = 6, sx = Math.max(0, v.box.x0 - m), sy = Math.max(0, v.box.y0 - m), sw = Math.min(im.width - sx, v.box.x1 - v.box.x0 + 2 * m), sh = Math.min(im.height - sy, v.box.y1 - v.box.y0 + 2 * m);
    const scala = Math.min(alt / sh, (W - 2 * g) / sw);
    const y = g + i * (alt + lab + g);
    ctx.drawImage(im, sx, sy, sw, sh, g, y, sw * scala, sh * scala);
    ctx.fillStyle = "#ffe678";
    ctx.fillText(`${v.compare.toFixed(1)} s · alto ${v.h} px · «${v.testo.slice(0, 60)}»`, g, y + alt + 20);
    im.close();
  }
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("foglio dei testi"))), "image/jpeg", 0.85));
}
