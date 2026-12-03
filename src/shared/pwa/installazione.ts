/**
 * App installabile (PWA, 03/12/2026, Wesley: «aggiungiamo anche il tasto installa app»). Niente store: il sito si
 * aggiunge alla schermata Home dal browser. Chrome e Android mandano `beforeinstallprompt` (lo si tiene da parte per
 * il tasto, perché arriva prima che il tasto esista); Safari su iPhone no: lì si spiega a parole («Condividi →
 * Aggiungi alla schermata Home»). Importato in `main.tsx` per ascoltare l'evento dal primo istante.
 */
import { useSyncExternalStore } from "react";

interface EventoInstallazione extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let evento: EventoInstallazione | null = null;
let installata = false;
const ascoltatori = new Set<() => void>();
const avvisa = () => ascoltatori.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // niente banner automatico: l'installazione parte dal nostro tasto
    evento = e as EventoInstallazione;
    avvisa();
  });
  window.addEventListener("appinstalled", () => {
    installata = true;
    evento = null;
    avvisa();
  });
}

/** L'app è già aperta come app (dalla schermata Home), non nel browser. */
export function inModalitaApp(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export type Dispositivo = "iphone" | "android" | "computer";

export function dispositivo(): Dispositivo {
  const ua = navigator.userAgent;
  // iPadOS si presenta come Mac: lo si riconosce dal touch.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "computer";
}

/**
 * Il browser su iPhone/iPad: dalla versione 16.4 di iOS anche Chrome, Edge e Firefox sanno aggiungere un sito alla
 * schermata Home, ma il tasto Condividi è in un posto diverso da Safari (03/12/2026, Wesley: «e per quelli che usano
 * Chrome da iPhone?»).
 */
export type BrowserIphone = "safari" | "chrome" | "altro";

export function browserIphone(): BrowserIphone {
  const ua = navigator.userAgent;
  if (/CriOS/i.test(ua)) return "chrome";
  if (/FxiOS|EdgiOS|OPiOS|GSA\//i.test(ua)) return "altro";
  return "safari";
}

interface StatoInstallazione {
  /** Il browser permette di installare con un clic (Chrome, Edge, Android). */
  puoiConUnClic: boolean;
  installata: boolean;
}

let ultimo: StatoInstallazione = { puoiConUnClic: false, installata: false };
function leggi(): StatoInstallazione {
  const ora = { puoiConUnClic: evento !== null, installata: installata || inModalitaApp() };
  if (ora.puoiConUnClic !== ultimo.puoiConUnClic || ora.installata !== ultimo.installata) ultimo = ora;
  return ultimo;
}

export function useInstallazione(): StatoInstallazione & { installa: () => Promise<boolean> } {
  const stato = useSyncExternalStore(
    (f) => {
      ascoltatori.add(f);
      return () => ascoltatori.delete(f);
    },
    leggi,
    () => ultimo,
  );
  return {
    ...stato,
    /** Apre la finestra del browser «Installa app». true se il cliente ha accettato. */
    installa: async () => {
      if (!evento) return false;
      const e = evento;
      await e.prompt();
      const { outcome } = await e.userChoice;
      evento = null;
      avvisa();
      return outcome === "accepted";
    },
  };
}
