import { Link } from "react-router-dom";
import { Lock, Plug } from "lucide-react";
import { BloccoDaCopiare, CardStile, RICHIESTA_STILE_DA_VIDEO, useCollegamentoLosEditors, useLosEditorsAperto, useStiliLos } from "@/features/los-editors";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { buttonVariants } from "@/shared/components/ui/button";
import { formatDate } from "@/shared/utils/formatDate";

const SOTTOTITOLO = "Il tuo Claude Code collegato al sito: monta i video sul tuo computer con il metodo di Wesley e gestisce il tuo Workflow e le tue storie.";

/**
 * /area/los-editors → «Los-editors» (beta, 03/12/2026). Dal 04/12/2026 è la pagina degli Stili (Wesley: «per ora crea solo
 * la pagina stili e metti lo stile retention»): tabella `los_stili`, esempi nel bucket privato `los-editors`. Il
 * collegamento del proprio Claude Code (CLI `los` con le istruzioni) sta in «Collega Claude» (`/area/claude`, menu
 * dell'account), al posto del connettore MCP per chi ha Los-editors aperto (Wesley: «la sezione rimane, ma il
 * collegamento ora al posto di essere MCP sarà CLI con istruzioni»). Per ora aperto solo a «Wesley ME».
 * «I miei stili» (04/12/2026, Wesley: «la capacità di creare lo stile grazie a un video caricato»): gli stili creati dal
 * proprio Claude con `los stile da-video` (righe di `los_stili` con il proprio `cliente_id`).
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
  const collegamento = useCollegamentoLosEditors(true);
  const stili = useStiliLos(true);
  const diWesley = (stili.data ?? []).filter((s) => !s.proprio);
  const miei = (stili.data ?? []).filter((s) => s.proprio);

  return (
    <>
      {collegamento.isLoading ? null : collegamento.data ? (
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

      <section className="grid gap-4" aria-labelledby="titolo-stili">
        <div className="grid gap-1">
          <h2 id="titolo-stili" className="font-sans text-xl font-bold">
            Stili
          </h2>
          <p className="max-w-prose text-[14px] text-muted-foreground">
            Scegli lo stile, copia la richiesta e dalla al tuo Claude con il testo o la cartella del video: il piano lo fa il regista di Los-editors, il montaggio il tuo computer.
          </p>
        </div>
        {stili.isLoading ? (
          <SkeletonBlocco altezza="h-96" />
        ) : stili.isError ? (
          <ErroreCaricamento messaggio="Non è stato possibile leggere gli stili." />
        ) : diWesley.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ancora nessuno stile disponibile.</p>
        ) : (
          diWesley.map((st) => <CardStile key={st.slug} stile={st} />)
        )}
      </section>

      <section className="grid gap-4" aria-labelledby="titolo-miei-stili">
        <div className="grid gap-1">
          <h2 id="titolo-miei-stili" className="font-sans text-xl font-bold">
            I miei stili
          </h2>
          <p className="max-w-prose text-[14px] text-muted-foreground">
            Hai un video montato come piace a te? Dallo al tuo Claude: Los-editors lo guarda, misura il ritmo e ne fa uno stile tuo, con i suoi colori, font e sottotitoli. Poi lo usi come gli altri stili.
          </p>
        </div>
        <div className="grid gap-1.5 rounded-lg border border-line bg-card p-5 shadow-xs">
          <p className="text-sm font-medium">Crea uno stile da un video</p>
          <BloccoDaCopiare testo={`${RICHIESTA_STILE_DA_VIDEO}[il file o il link]`} etichetta="Copia richiesta" />
          <p className="text-[13px] text-muted-foreground">Meglio un reel intero tra 20 e 90 secondi. Ci vogliono 5–10 minuti.</p>
        </div>
        {stili.isLoading || stili.isError ? null : miei.map((st) => <CardStile key={st.slug} stile={st} />)}
      </section>
    </>
  );
}
