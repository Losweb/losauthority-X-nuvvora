/**
 * Fotogrammi del reel, NEL BROWSER: il video non lascia il computer del cliente. Un fotogramma ogni
 * 0,5 s a 270×480 (3/12: a 180×320 Aura non leggeva le scritte sullo schermo), dieci per foglio (un foglio = 5 secondi), ognuno col suo tempo scritto sopra
 * («0:07.5»), JPEG ~0,75. Aura riceve solo i fogli che le servono (primi 10 s e finestre dei cali).
 */
import { FOTOGRAMMI_FOGLIO, PASSO_FOTOGRAMMI, SECONDI_FOGLIO, mmss } from "@laboratorio-forma/curva";

export const LARGO_FOTOGRAMMA = 270;
export const ALTO_FOTOGRAMMA = 480;
export const ETICHETTA_FOTOGRAMMA = 34;
export const COLONNE_FOGLIO = 5;
const LARGO = LARGO_FOTOGRAMMA;
const ALTO = ALTO_FOTOGRAMMA;
const ETICHETTA = ETICHETTA_FOTOGRAMMA;
const COLONNE = COLONNE_FOGLIO;
const RIGHE = FOTOGRAMMI_FOGLIO / COLONNE;
const QUALITA = 0.75;

/** Un <video> pronto a cercare i fotogrammi (muto, senza mostrarlo). */
async function apriVideo(file: File): Promise<{ video: HTMLVideoElement; chiudi: () => void }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  const chiudi = () => {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  };
  try {
    await new Promise<void>((ok, ko) => {
      video.onloadeddata = () => ok();
      video.onerror = () => ko(new Error("video non leggibile"));
    });
  } catch (e) {
    chiudi();
    throw e;
  }
  return { video, chiudi };
}

/** La durata del file in secondi, o null se il browser non la sa leggere. */
export async function leggiDurata(file: File): Promise<number | null> {
  try {
    const { video, chiudi } = await apriVideo(file);
    const d = video.duration;
    chiudi();
    return Number.isFinite(d) && d > 0 ? Math.round(d * 100) / 100 : null;
  } catch {
    return null;
  }
}

function cerca(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((ok) => {
    const fatto = () => {
      clearTimeout(attesa);
      video.removeEventListener("seeked", fatto);
      ok();
    };
    // Se il browser non risponde, si va avanti con il fotogramma che c'è.
    const attesa = setTimeout(fatto, 3000);
    video.addEventListener("seeked", fatto);
    video.currentTime = t;
  });
}

/** Il fotogramma dentro la casella, intero (i video orizzontali hanno le bande sopra e sotto). */
function disegna(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number) {
  const vw = video.videoWidth || LARGO;
  const vh = video.videoHeight || ALTO;
  const scala = Math.min(LARGO / vw, ALTO / vh);
  const w = vw * scala;
  const h = vh * scala;
  ctx.drawImage(video, x + (LARGO - w) / 2, y + (ALTO - h) / 2, w, h);
}

function inBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("foglio non creato"))), "image/jpeg", QUALITA));
}

/**
 * Tutti i fogli del video, in ordine (foglio k = secondi da 5k a 5k + 4,5).
 * `onAvanzamento(fatti, totale)` a ogni foglio.
 */
export async function estraiFogli(file: File, durata: number, onAvanzamento: (fatti: number, totale: number) => void): Promise<Blob[]> {
  const { video, chiudi } = await apriVideo(file);
  try {
    const fine = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : durata;
    const totale = Math.max(1, Math.ceil(fine / SECONDI_FOGLIO));
    const canvas = document.createElement("canvas");
    canvas.width = LARGO * COLONNE;
    canvas.height = (ALTO + ETICHETTA) * RIGHE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas non disponibile");
    const fogli: Blob[] = [];
    for (let k = 0; k < totale; k++) {
      ctx.fillStyle = "#111";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < FOTOGRAMMI_FOGLIO; i++) {
        const t = k * SECONDI_FOGLIO + i * PASSO_FOTOGRAMMI;
        if (t >= fine) break;
        const x = (i % COLONNE) * LARGO;
        const y = Math.floor(i / COLONNE) * (ALTO + ETICHETTA);
        await cerca(video, Math.min(t, Math.max(0, fine - 0.05)));
        disegna(ctx, video, x, y + ETICHETTA);
        ctx.fillStyle = "#fff";
        ctx.font = "600 22px Inter, system-ui, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(mmss(t), x + 8, y + ETICHETTA / 2);
      }
      fogli.push(await inBlob(canvas));
      onAvanzamento(k + 1, totale);
    }
    return fogli;
  } finally {
    chiudi();
  }
}

/** Nome del foglio nel bucket: `foglio-007.jpg` (aura-laboratorio legge l'indice dal nome). */
export const nomeFoglio = (k: number) => `foglio-${String(k).padStart(3, "0")}.jpg`;
