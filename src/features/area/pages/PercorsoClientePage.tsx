import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ListChecks, Sparkles } from "lucide-react";
import { useAuth } from "@/features/auth";
import { eFatto, raggruppaTappe, useCambiaStatoCompito, useCompiti } from "@/features/clienti";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { LineaPercorso } from "../components/percorso/LineaPercorso";
import { RoadmapPercorso } from "../components/percorso/RoadmapPercorso";
import type { Roadmap } from "../roadmap";
import { ProssimaChiamata, TappaOra } from "../components/percorso/MappaPercorso";
import { LineaTempoPiano } from "../components/piano/LineaTempoPiano";
import { usePercorso } from "../hooks/usePercorso";
import { useRoadmap } from "../hooks/useRoadmap";

/**
 * Simulazione della roadmap, solo in sviluppo (03/12/2026): `/area/percorso?simulazione=1` legge
 * `src/dev/simulazione-roadmap.ts`, file solo locale (escluso da git) con la roadmap scritta a mano da dati veri.
 * In produzione il glob è vuoto e la pagina resta quella di sempre.
 */
const SIMULAZIONI = import.meta.env.DEV ? import.meta.glob<Simulazione>("../../../dev/simulazione-roadmap.ts") : {};

interface Simulazione {
  roadmap: Roadmap;
  nome: string;
  sottotitolo: string;
}

function useSimulazione(): Simulazione | null {
  const [params] = useSearchParams();
  const [sim, setSim] = useState<Simulazione | null>(null);
  const attiva = params.has("simulazione");
  useEffect(() => {
    const carica = Object.values(SIMULAZIONI)[0];
    if (attiva && carica) void carica().then(setSim);
  }, [attiva]);
  return attiva ? sim : null;
}

/**
 * /area/percorso → «Il tuo percorso» (02/12/2026, Wesley: «io separerei il percorso dal dashboard»): il percorso
 * in una linea con i punti, la tappa di adesso, la prossima chiamata e il tasto Piano d'azione (tutto quello che
 * c'è da fare dalla chiamata con Wesley, se c'è). Fino al 02/12/2026 stava in cima alla Dashboard.
 */
export default function PercorsoClientePage() {
  const { utente } = useAuth();
  const percorso = usePercorso(utente?.id);
  const simulazione = useSimulazione();
  const roadmap = useRoadmap(utente?.id);
  const spunta = useCambiaStatoCompito(utente?.id ?? "");
  if (!utente) return null;
  if (simulazione) {
    return (
      <div className="mx-auto grid w-full max-w-[760px] grid-cols-[minmax(0,1fr)] gap-7">
        <PageHeader className="mb-0" occhiello={`Simulazione · ${simulazione.nome}`} titolo="Il tuo percorso" sottotitolo={simulazione.sottotitolo} />
        <RoadmapPercorso roadmap={simulazione.roadmap} />
      </div>
    );
  }
  // Dopo la chiamata e l'onboarding il percorso è la roadmap scritta da Aura (03/12/2026).
  if (roadmap.roadmap) {
    return (
      <div className="mx-auto grid w-full max-w-[760px] grid-cols-[minmax(0,1fr)] gap-7">
        <PageHeader className="mb-0" titolo="Il tuo percorso" sottotitolo="La tua roadmap: dai tuoi obiettivi e dalla chiamata con Wesley." />
        <RoadmapPercorso roadmap={roadmap.roadmap} onSpunta={(id, fatto) => spunta.mutate({ id, stato: fatto ? "fatto" : "da_fare" })} />
        <ProssimaChiamata quando={percorso.prossimaCall} />
      </div>
    );
  }
  const numeroOra = percorso.ora ? percorso.tappe.indexOf(percorso.ora) + 1 : 0;

  return (
    <div className="mx-auto grid w-full max-w-[760px] gap-7">
      <PageHeader
        className="mb-0"
        titolo="Il tuo percorso"
        sottotitolo={percorso.caricamento ? undefined : `${percorso.fatte} ${percorso.fatte === 1 ? "tappa fatta" : "tappe fatte"} su ${percorso.tappe.length}.`}
        azioni={<PianoAzione clienteId={utente.id} />}
      />
      {roadmap.stato === "in_corso" ? (
        <p className="flex items-center gap-2.5 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-[14px]">
          <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
          Aura sta costruendo la tua roadmap dai tuoi obiettivi e dalla chiamata con Wesley: tra poco la trovi qui.
        </p>
      ) : null}
      {percorso.caricamento ? <SkeletonBlocco altezza="h-40" /> : null}
      {percorso.errore ? <ErroreCaricamento /> : null}
      {!percorso.caricamento && !percorso.errore ? (
        <section className="grid gap-5" aria-label="Il tuo percorso">
          <LineaPercorso tappe={percorso.tappe} />
          {percorso.ora ? (
            <TappaOra tappa={percorso.ora} numero={numeroOra} />
          ) : (
            <p className="rounded-2xl border bg-card p-5 text-[15px]">Hai fatto tutte le tappe. Da qui in avanti si lavora sui contenuti e sui clienti, una settimana alla volta.</p>
          )}
          <ProssimaChiamata quando={percorso.prossimaCall} />
        </section>
      ) : null}
    </div>
  );
}

/** «Piano d'azione»: tutto quello che c'è da fare dalla chiamata con Wesley. Il tasto c'è solo se il piano esiste. */
function PianoAzione({ clienteId }: { clienteId: string }) {
  const { data } = useCompiti(clienteId);
  const [aperto, setAperto] = useState(false);
  const tappe = raggruppaTappe(data ?? []);
  if (tappe.length === 0) return null;
  const fatte = tappe.filter(eFatto).length;
  return (
    <>
      <Button variant="outline" onClick={() => setAperto(true)}>
        <ListChecks aria-hidden />
        Piano d'azione · {fatte}/{tappe.length}
      </Button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Il tuo piano d'azione</DialogTitle>
            <DialogDescription>Tutto quello che c'è da fare, dalla chiamata con Wesley. Spunta le cose man mano che le fai.</DialogDescription>
          </DialogHeader>
          <LineaTempoPiano clienteId={clienteId} />
        </DialogContent>
      </Dialog>
    </>
  );
}
