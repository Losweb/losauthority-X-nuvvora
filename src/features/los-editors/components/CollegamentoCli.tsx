import { useState, type ReactNode } from "react";
import { Check, Loader2, Plug, Unplug } from "lucide-react";
import { useScollega } from "@/features/claude/hooks/useCollegamentoClaude";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { formatDate } from "@/shared/utils/formatDate";
import { useCollegamentoLosEditors } from "../hooks/useLosEditors";
import { COSA_PUO_FARE_LOS, ISTRUZIONI_CLAUDE, LOS_EDITORS_CLIENT_ID } from "../testi";
import { BloccoDaCopiare } from "./BloccoDaCopiare";

export function Riquadro({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-lg border border-line bg-card p-5 shadow-xs">
      <h3 className="font-sans text-base font-semibold">{titolo}</h3>
      {children}
    </section>
  );
}

function Passo({ numero, children }: { numero: number; children: ReactNode }) {
  return (
    <li className="flex gap-3 text-[14px] leading-relaxed">
      <span className="figure mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{numero}</span>
      <div className="grid min-w-0 flex-1 gap-2">{children}</div>
    </li>
  );
}

/** Solo cosa può fare (03/12/2026, Wesley: «lascia cosa può fare e togli cosa non si può fare»). */
function CosaPuoFare() {
  return (
    <ul className="grid content-start gap-2">
      {COSA_PUO_FARE_LOS.map((v) => (
        <li key={v} className="flex gap-2 text-[14px] leading-snug">
          <Check className="mt-0.5 size-4 shrink-0 text-status-active" aria-hidden />
          Può {v}
        </li>
      ))}
    </ul>
  );
}

function PassiCollegamento() {
  return (
    <ol className="grid gap-4">
      <Passo numero={1}>
        <p>
          Apri <span className="font-medium">Claude Code</span> sul tuo computer, nella cartella del progetto <span className="font-medium">los-video</span>.
        </p>
      </Passo>
      <Passo numero={2}>
        <p>Copia queste istruzioni e incollale nella chat di Claude Code:</p>
        <BloccoDaCopiare testo={ISTRUZIONI_CLAUDE} etichetta="Copia le istruzioni" />
      </Passo>
      <Passo numero={3}>
        <p>
          Claude apre questo sito: sei già dentro con il tuo account, controlla che l'app sia <span className="font-medium">Los-editors</span> e premi{" "}
          <span className="font-medium">Consenti</span>. Questa pagina diventa «Collegato» da sola.
        </p>
      </Passo>
    </ol>
  );
}

/**
 * Il collegamento del proprio Claude Code con la CLI `los` (Los-editors, 03/12/2026): al posto del connettore MCP in
 * «Collega Claude» per chi ha Los-editors aperto. Senza collegamento: i passi e le istruzioni da incollare in Claude Code
 * (la pagina ricontrolla da sola finché non arriva il consenso). Con il collegamento: stato, «Scollega», istruzioni per un
 * altro computer (lì basta rifare `los login`: il consenso c'è già).
 */
export function CollegamentoCli() {
  const collegamento = useCollegamentoLosEditors(true);
  const scollega = useScollega();
  const [conferma, setConferma] = useState(false);

  if (collegamento.isLoading) return <SkeletonBlocco altezza="h-64" />;
  if (collegamento.isError) return <ErroreCaricamento messaggio="Non è stato possibile leggere il collegamento." />;

  if (!collegamento.data) {
    return (
      <>
        <Riquadro titolo="Collega il tuo Claude Code">
          <PassiCollegamento />
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground" role="status">
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> In attesa del collegamento…
          </p>
        </Riquadro>
        <Riquadro titolo="Cosa potrà fare il tuo Claude">
          <CosaPuoFare />
          <p className="text-[13px] leading-snug text-muted-foreground">
            Serve Claude Code sul tuo computer. Il collegamento passa dal tuo account: nessuna password da dare a Claude, e puoi toglierlo quando vuoi da qui.
          </p>
        </Riquadro>
      </>
    );
  }

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-card px-5 py-4 shadow-xs">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted">
            <Plug className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">Claude Code è collegato</p>
            <p className="text-[13px] text-muted-foreground">Dal {formatDate(collegamento.data.granted_at)}</p>
          </div>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => setConferma(true)}>
          <Unplug aria-hidden /> Scollega
        </Button>
      </section>

      <Riquadro titolo="Cosa può fare">
        <CosaPuoFare />
      </Riquadro>

      <details className="rounded-lg border border-line bg-card px-5 py-4 shadow-xs">
        <summary className="cursor-pointer text-[15px] font-semibold">Collegare un altro computer</summary>
        <div className="mt-3 grid gap-3">
          <p className="text-[13px] leading-snug text-muted-foreground">
            Su ogni computer Claude Code va collegato una volta. Il consenso c'è già: Claude lancia il login, si apre il sito e torna subito al terminale
            (se il sito chiede di entrare, entra con il tuo account).
          </p>
          <PassiCollegamento />
        </div>
      </details>

      <AlertDialog open={conferma} onOpenChange={setConferma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Scollegare Claude Code?</AlertDialogTitle>
            <AlertDialogDescription>
              Su nessun computer potrà più chiedere piani né toccare il Workflow e le storie. Per usarlo di nuovo ripeti il collegamento da questa pagina.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={scollega.isPending}>Annulla</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={scollega.isPending}
              onClick={() => scollega.mutate(LOS_EDITORS_CLIENT_ID, { onSuccess: () => setConferma(false) })}
            >
              {scollega.isPending ? "Scollego…" : "Scollega"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
