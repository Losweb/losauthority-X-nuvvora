import { useState } from "react";
import { Link } from "react-router-dom";
import { Lock, Plug } from "lucide-react";
import { AnalisiRecenti, CardStile, CreaStileDaVideo, IMieiVideo, type StileLos, useCollegamentoLosEditors, useLosEditorsAperto, useStiliLos } from "@/features/los-editors";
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
 * Dal 05/12/2026 una sola sezione «Stili editing» (Wesley: «chiamali "Stili editing"») divisa per categoria
 * («Personaggio» / «Solo voce», `los_stili.categoria`, filtri a pillola): galleria di anteprime 9:16 affiancate con «Usa stile», la scheda
 * completa si apre al clic; «Crea da un video» apre il modulo in una finestra.
 * «I miei stili» (04/12/2026, Wesley: «la capacità di creare lo stile grazie a un video caricato… l'utente lo carica dal
 * sistema»): il cliente carica il video qui (`CreaStileDaVideo`), il sito fa l'analisi e lo stile diventa una riga di
 * `los_stili` con il suo `cliente_id`.
 * «I miei video» (05/12/2026, Wesley: «una volta editato il video e soddisfatto il cliente potrà caricarlo nel mio
 * store»): i video finiti caricati dalla revisione sul PC (`los revisione`), sopra gli stili.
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
  const tutti = stili.data ?? [];
  const [filtro, setFiltro] = useState<StileLos["categoria"] | "tutti">("tutti");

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

      <IMieiVideo />

      <section className="grid gap-5" aria-labelledby="titolo-stili">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1">
            <h2 id="titolo-stili" className="font-sans text-xl font-bold">
              Stili editing
            </h2>
            <p className="max-w-prose text-[14px] text-muted-foreground">
              Tocca un video per vedere lo stile; con «Usa stile» copi la richiesta per il tuo Claude.
            </p>
          </div>
          <CreaStileDaVideo />
        </div>
        <AnalisiRecenti />
        {stili.isLoading ? (
          <SkeletonBlocco altezza="h-96" />
        ) : stili.isError ? (
          <ErroreCaricamento messaggio="Non è stato possibile leggere gli stili." />
        ) : (stili.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Ancora nessuno stile disponibile.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per categoria">
              {FILTRI.map((f) => {
                const quanti = f.chiave === "tutti" ? tutti.length : tutti.filter((st) => st.categoria === f.chiave).length;
                if (f.chiave !== "tutti" && !quanti) return null;
                const attivo = filtro === f.chiave;
                return (
                  <button
                    key={f.chiave}
                    type="button"
                    onClick={() => setFiltro(f.chiave)}
                    aria-pressed={attivo}
                    title={f.sotto}
                    className={`rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${attivo ? "border-foreground bg-foreground text-background" : "border-line bg-card text-muted-foreground hover:text-foreground"}`}
                  >
                    {f.titolo} <span className="opacity-60">{quanti}</span>
                  </button>
                );
              })}
            </div>
            <GrigliaStili stili={filtro === "tutti" ? tutti : tutti.filter((st) => st.categoria === filtro)} />
          </>
        )}
      </section>
    </>
  );
}

const FILTRI: { chiave: StileLos["categoria"] | "tutti"; titolo: string; sotto: string }[] = [
  { chiave: "tutti", titolo: "Tutti", sotto: "tutti gli stili" },
  { chiave: "personaggio", titolo: "Personaggio", sotto: "chi parla compare nel video" },
  { chiave: "solo_voce", titolo: "Solo voce", sotto: "tutto grafica sopra la tua voce" },
];

/** La galleria degli stili: l'anteprima di ognuno col nome e «Usa stile»; il clic sull'anteprima apre la scheda completa. */
function GrigliaStili({ stili }: { stili: StileLos[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
      {stili.map((st) => (
        <CardStile key={st.slug} stile={st} />
      ))}
    </div>
  );
}
