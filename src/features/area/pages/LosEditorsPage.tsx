import { Link } from "react-router-dom";
import { Lock, Plug } from "lucide-react";
import { useAuth } from "@/features/auth";
import { ESEMPI_LOS, Riquadro, useCollegamentoLosEditors, useLosEditorsAperto, usePianiLosEditors } from "@/features/los-editors";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco, SkeletonRighe } from "@/shared/components/layout/StatoCaricamento";
import { buttonVariants } from "@/shared/components/ui/button";
import { formatDate } from "@/shared/utils/formatDate";

const SOTTOTITOLO = "Il tuo Claude Code collegato al sito: monta i video sul tuo computer con il metodo di Wesley e gestisce il tuo Workflow e le tue storie.";

/**
 * /area/los-editors → «Los-editors» (beta, 03/12/2026). La sezione dei lavori: esempi di richieste e ultimi piani. Il
 * collegamento del proprio Claude Code (CLI `los` con le istruzioni) sta in «Collega Claude» (`/area/claude`, menu
 * dell'account), al posto del connettore MCP per chi ha Los-editors aperto (Wesley: «la sezione rimane, ma il
 * collegamento ora al posto di essere MCP sarà CLI con istruzioni»). Per ora aperto solo a «Wesley ME».
 */
export default function LosEditorsPage() {
  const { aperto, caricamento } = useLosEditorsAperto();
  if (caricamento) return <SkeletonBlocco altezza="h-64" />;
  return (
    <div className="mx-auto grid w-full max-w-[860px] grid-cols-[minmax(0,1fr)] gap-5">
      <PageHeader className="mb-0" titolo="Los-editors" sottotitolo={aperto ? SOTTOTITOLO : undefined} />
      {aperto ? <LosEditorsAperto /> : <LosEditorsChiuso />}
    </div>
  );
}

function LosEditorsChiuso() {
  return (
    <section className="grid justify-items-start gap-2 rounded-lg border border-line bg-card px-6 py-8">
      <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
        <Lock className="size-[18px]" aria-hidden />
      </span>
      <h3 className="mt-1 text-xl font-bold">Los-editors arriva presto</h3>
      <p className="max-w-lg text-[15px] leading-relaxed text-muted-foreground">
        Colleghi il tuo Claude Code: monta i video sul tuo computer con il metodo di Wesley e gestisce il tuo Workflow e le tue storie.
      </p>
    </section>
  );
}

function LosEditorsAperto() {
  const { utente } = useAuth();
  const collegamento = useCollegamentoLosEditors(true);
  const piani = usePianiLosEditors(utente?.id);

  if (collegamento.isLoading) return <SkeletonBlocco altezza="h-48" />;
  if (collegamento.isError) return <ErroreCaricamento messaggio="Non è stato possibile leggere il collegamento." />;

  return (
    <>
      {collegamento.data ? (
        <p className="flex flex-wrap items-center gap-2 text-[14px] text-muted-foreground">
          <Plug className="size-4" aria-hidden /> Claude Code è collegato dal {formatDate(collegamento.data.granted_at)} ·
          <Link to="/area/claude" className="underline underline-offset-2 hover:text-foreground">
            gestisci
          </Link>
        </p>
      ) : (
        <section className="grid justify-items-start gap-3 rounded-lg border border-line bg-card px-6 py-6 shadow-xs">
          <h3 className="text-lg font-bold">Prima collega il tuo Claude Code</h3>
          <p className="max-w-lg text-[15px] leading-relaxed text-muted-foreground">
            In «Collega Claude» trovi le istruzioni da incollare nel tuo Claude Code: le copi, lui si collega e tu premi «Consenti». Si fa una volta per computer.
          </p>
          <Link to="/area/claude" className={buttonVariants()}>
            <Plug aria-hidden /> Collega Claude
          </Link>
        </section>
      )}

      <Riquadro titolo="Cosa chiedere al tuo Claude">
        <ul className="grid gap-2">
          {ESEMPI_LOS.map((e) => (
            <li key={e} className="rounded-md bg-muted px-3 py-2 text-[13px] leading-snug">
              {e}
            </li>
          ))}
        </ul>
      </Riquadro>

      <Riquadro titolo="Ultimi lavori">
        {piani.isLoading ? (
          <SkeletonRighe righe={3} />
        ) : piani.isError ? (
          <ErroreCaricamento messaggio="Non è stato possibile leggere i lavori." />
        ) : (piani.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Ancora nessun lavoro: chiedi al tuo Claude il primo carosello.</p>
        ) : (
          <ul className="grid gap-2">
            {(piani.data ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-[14px]">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{p.progetto}</span> <span className="text-muted-foreground">· {p.stile}</span>
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {p.stato === "pronto" ? "Pronto" : p.stato === "errore" ? "Non riuscito" : "In corso"} · {formatDate(p.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Riquadro>
    </>
  );
}
