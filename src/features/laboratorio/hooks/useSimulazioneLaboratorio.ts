import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { LogicaLaboratorio, RigaLaboratorio } from "../types";

/**
 * Simulazione del Laboratorio, solo in sviluppo (03/12/2026, come `simulazione-roadmap`): `?simulazione=1` legge
 * `src/dev/simulazione-laboratorio.ts`, file solo locale (escluso da git) con tre video finti. Niente rete, niente
 * database. `&passo=1|2|3` apre il popup «Aggiungi video» a quel passo; `&chiuso=1` mostra la pagina chiusa (useLaboratorioAperto). In produzione il glob è vuoto.
 */
const SIMULAZIONI = import.meta.env.DEV ? import.meta.glob<SimulazioneLaboratorio>("../../../dev/simulazione-laboratorio.ts") : {};

export interface SimulazioneLaboratorio {
  righe: RigaLaboratorio[];
  logica: LogicaLaboratorio | null;
}

export function useSimulazioneLaboratorio(): { sim: SimulazioneLaboratorio | null; passo: number | null } {
  const [params] = useSearchParams();
  const [sim, setSim] = useState<SimulazioneLaboratorio | null>(null);
  const attiva = params.has("simulazione");
  useEffect(() => {
    const carica = Object.values(SIMULAZIONI)[0];
    if (attiva && carica) void carica().then(setSim);
  }, [attiva]);
  const passo = Number(params.get("passo"));
  return { sim: attiva ? sim : null, passo: attiva && passo >= 1 && passo <= 3 ? passo - 1 : null };
}
