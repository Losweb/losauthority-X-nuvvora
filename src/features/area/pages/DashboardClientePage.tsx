import { useState } from "react";
import { ListChecks } from "lucide-react";
import { useAuth } from "@/features/auth";
import { eFatto, raggruppaTappe, useCompiti } from "@/features/clienti";
import { primoNome } from "@/features/scheda";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { NovitaSkool } from "../components/NovitaSkool";
import { LineaPercorso } from "../components/percorso/LineaPercorso";
import { ProssimaChiamata, TappaOra } from "../components/percorso/MappaPercorso";
import { LineaTempoPiano } from "../components/piano/LineaTempoPiano";
import { usePercorso } from "../hooks/usePercorso";

/**
 * /area/dashboard → «Dashboard» (01/12/2026, Wesley: «il tuo percorso diventa la Dashboard: il percorso
 * in una linea con i punti; con il tasto Piano d'azione si vede tutto quello che deve fare dalla
 * chiamata con Wesley, se c'è; sotto le novità su Skool»). Le tendenze hanno la loro pagina, `/area/tendenze`.
 */
export default function DashboardClientePage() {
  const { utente } = useAuth();
  const percorso = usePercorso(utente?.id);
  if (!utente) return null;
  const nome = primoNome(utente.nombre);
  const numeroOra = percorso.ora ? percorso.tappe.indexOf(percorso.ora) + 1 : 0;

  return (
    <div className="mx-auto grid w-full max-w-[760px] gap-7">
      <PageHeader
        className="mb-0"
        occhiello={nome ? `Ciao ${nome}` : undefined}
        titolo="Dashboard"
        sottotitolo={percorso.caricamento ? undefined : `Il tuo percorso: ${percorso.fatte} ${percorso.fatte === 1 ? "tappa fatta" : "tappe fatte"} su ${percorso.tappe.length}.`}
        azioni={<PianoAzione clienteId={utente.id} />}
      />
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
      <NovitaSkool />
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
