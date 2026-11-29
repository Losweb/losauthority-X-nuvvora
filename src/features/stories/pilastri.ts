import { useEffect, useState } from "react";
import { MIX_INIZIO, PILASTRI, pulisciMix, type MixPilastri, type Pilastro } from "@stories-forma/forma";

/**
 * I tre pilastri nella pagina (29/11/2026, regola di Wesley: valore, connessione, vendita).
 * Colori fissi: sono un dato (come le tipologie del Calendario) e devono restare uguali ovunque.
 */
export const COLORE_PILASTRO: Record<Pilastro, string> = {
  valore: "bg-sky-500",
  connessione: "bg-amber-400",
  vendita: "bg-emerald-500",
};

/** Le due partenze proposte da Wesley. */
export const PRESET_MIX: { etichetta: string; dettaglio: string; mix: MixPilastri }[] = [
  { etichetta: "Sto iniziando", dettaglio: "più valore", mix: MIX_INIZIO },
  { etichetta: "Voglio vendere", dettaglio: "avviato o in lancio", mix: { valore: 40, connessione: 20, vendita: 40 } },
];

export const stessoMix = (a: MixPilastri, b: MixPilastri) => PILASTRI.every((p) => a[p] === b[p]);

/** Cambia un pilastro di ±10 tenendo la somma a 100: prende o restituisce dagli altri due. */
export function cambiaMix(m: MixPilastri, p: Pilastro, delta: 10 | -10): MixPilastri {
  if (m[p] + delta < 0 || m[p] + delta > 100) return m;
  const altri = PILASTRI.filter((x) => x !== p);
  // Si prende dal più grande degli altri; si restituisce al valore (o, se è lui, alla connessione).
  const da = delta > 0 ? altri.filter((x) => m[x] >= 10).sort((a, b) => m[b] - m[a])[0] : p === "valore" ? "connessione" : "valore";
  if (!da) return m;
  return { ...m, [p]: m[p] + delta, [da]: m[da] - delta };
}

const chiave = (clienteId: string) => `losauthority:stories:mix:${clienteId}`;

/** Il mix scelto dal cliente, ricordato su questo dispositivo (di partenza 70/20/10). */
export function useMixStorie(clienteId: string | undefined): [MixPilastri, (m: MixPilastri) => void] {
  const [mix, setMix] = useState<MixPilastri>(() => {
    if (!clienteId) return MIX_INIZIO;
    try {
      return pulisciMix(JSON.parse(localStorage.getItem(chiave(clienteId)) ?? "null")) ?? MIX_INIZIO;
    } catch {
      return MIX_INIZIO;
    }
  });
  useEffect(() => {
    if (!clienteId) return;
    try {
      localStorage.setItem(chiave(clienteId), JSON.stringify(mix));
    } catch {
      // senza localStorage il mix vale solo per questa visita
    }
  }, [clienteId, mix]);
  return [mix, setMix];
}
