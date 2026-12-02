/**
 * La roadmap del percorso (03/12/2026, Wesley: «voglio che Aura crei il percorso in base alla chiamata 1:1 e ai
 * suoi obiettivi, e che faccia una road map»). Decisioni di Wesley: la META viene dagli obiettivi
 * dell'onboarding, la STRADA (fasi, tappe, compiti) dalla chiamata; se in chiamata è cambiato qualcosa vince la
 * chiamata. Dopo la chiamata la roadmap sostituisce le 6 tappe fisse della pagina Percorso.
 * La scrive la Edge Function `aura-roadmap` nella tabella `roadmap` (migrazione 125); le tappe e i compiti sono
 * quelli veri di `compiti` (le spunte funzionano), la roadmap li raggruppa in fasi con le date.
 */

export interface CompitoRoadmap {
  /** Id in `compiti`: con l'id la spunta si può cambiare. */
  id?: string;
  testo: string;
  linkSkool?: string | null;
  fatto: boolean;
  /** Chiave di `_shared/area/pagine.ts` («Fallo qui»). */
  pagina?: string | null;
  lezione?: boolean;
}

export interface TappaRoadmap {
  id?: string;
  titolo: string;
  compiti: CompitoRoadmap[];
}

export interface FaseRoadmap {
  titolo: string;
  /** Date ISO (yyyy-mm-dd), dentro il programma. */
  dal: string;
  al: string;
  /** Cosa deve essere vero alla fine della fase: un risultato che si può controllare. */
  risultato: string;
  /** Perché questa fase viene adesso, in una frase. */
  perche: string;
  tappe: TappaRoadmap[];
  /** Fase che la chiamata non ha ancora riempito: si decide nella prossima call. */
  daDefinire?: boolean;
}

export interface Roadmap {
  /** La meta in una frase, con le parole del cliente. */
  meta: string;
  /** Da dove viene la meta: la frase dell'onboarding così com'è. */
  metaOnboarding: string;
  daEvitare?: string | null;
  /** Il numero da cui parte (es. «fatturato 1-3k al mese»). */
  partenza?: string | null;
  inizio: string;
  fine: string;
  fasi: FaseRoadmap[];
}

export type StatoFase = "fatta" | "ora" | "dopo";

const fatte = (t: TappaRoadmap) => t.compiti.length > 0 && t.compiti.every((c) => c.fatto);

export function avanzamentoFase(f: FaseRoadmap) {
  const compiti = f.tappe.flatMap((t) => t.compiti);
  return { tappeFatte: f.tappe.filter(fatte).length, tappe: f.tappe.length, compitiFatti: compiti.filter((c) => c.fatto).length, compiti: compiti.length };
}

/** La fase «di adesso» è la prima non finita (come le tappe del percorso); le fasi da definire non contano come finite. */
export function statiFasi(r: Roadmap): StatoFase[] {
  const finita = (f: FaseRoadmap) => !f.daDefinire && f.tappe.length > 0 && f.tappe.every(fatte);
  const ora = r.fasi.findIndex((f) => !finita(f));
  return r.fasi.map((_, i) => (ora === -1 || i < ora ? "fatta" : i === ora ? "ora" : "dopo"));
}

const giorno = (iso: string) => new Date(`${iso}T12:00:00`).getTime();

/** Dove cade una data sulla linea del programma, in percentuale (0-100). */
export function posizioneData(r: Roadmap, data: Date): number {
  const a = giorno(r.inizio);
  const b = giorno(r.fine);
  return Math.min(100, Math.max(0, ((data.getTime() - a) / (b - a)) * 100));
}

/** La fase in cui si dovrebbe essere oggi secondo il calendario (indice), -1 prima dell'inizio. */
export function faseDelCalendario(r: Roadmap, oggi: Date): number {
  const t = oggi.getTime();
  if (t < giorno(r.inizio)) return -1;
  const i = r.fasi.findIndex((f) => t <= giorno(f.al) + 86_400_000);
  return i === -1 ? r.fasi.length - 1 : i;
}

/** «mese 2 di 6». */
export function meseDelProgramma(r: Roadmap, oggi: Date): { mese: number; mesi: number } {
  const a = new Date(`${r.inizio}T12:00:00`);
  const b = new Date(`${r.fine}T12:00:00`);
  const mesi = Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth());
  const passati = (oggi.getFullYear() - a.getFullYear()) * 12 + oggi.getMonth() - a.getMonth() + (oggi.getDate() >= a.getDate() ? 1 : 0);
  return { mese: Math.min(mesi, Math.max(1, passati)), mesi };
}
