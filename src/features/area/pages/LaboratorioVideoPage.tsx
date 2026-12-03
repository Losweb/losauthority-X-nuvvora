import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth";
import {
  AggiungiVideoDialog,
  BoxLogica,
  daRiga,
  DettaglioVideoDialog,
  RigaVideo,
  useEliminaVideo,
  useLaboratorioAperto,
  useLogicaLaboratorio,
  useRiprovaVideo,
  useSimulazioneLaboratorio,
  useVideoLaboratorio,
  type EsitoVideo,
  type VideoLaboratorio,
} from "@/features/laboratorio";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";

type Filtro = "tutti" | EsitoVideo;
const FILTRI: Array<{ id: Filtro; etichetta: string }> = [
  { id: "tutti", etichetta: "Tutti" },
  { id: "ha_funzionato", etichetta: "Hanno funzionato" },
  { id: "da_migliorare", etichetta: "Da migliorare" },
];

/**
 * /area/laboratorio-video → «Laboratorio video» (03/12/2026): il cliente porta i suoi reel pubblicati, quelli
 * che hanno funzionato e quelli da migliorare, con la curva di retention; Aura li guarda (audio e fotogrammi
 * estratti nel browser) e scrive dove la gente è uscita e come correggerlo. Con 2+ video analizzati, «La tua logica».
 */
export default function LaboratorioVideoPage() {
  const { aperto, caricamento } = useLaboratorioAperto();
  if (caricamento) return <SkeletonBlocco altezza="h-64" />;
  return aperto ? <LaboratorioAperto /> : <LaboratorioChiuso />;
}

/** Per ora il Laboratorio è aperto solo a «Wesley ME» (useLaboratorioAperto): gli altri vedono cosa arriverà, senza azioni. */
function LaboratorioChiuso() {
  return (
    <div className="mx-auto grid w-full max-w-[860px] grid-cols-[minmax(0,1fr)] gap-5">
      <PageHeader className="mb-0" titolo="Laboratorio video" />
      <section className="grid justify-items-start gap-2 rounded-lg border border-line bg-card px-6 py-8">
        <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
          <Lock className="size-[18px]" aria-hidden />
        </span>
        <h3 className="mt-1 text-xl font-bold">Laboratorio video arriva presto</h3>
        <p className="max-w-lg text-[15px] leading-relaxed text-muted-foreground">
          Carichi un video e la sua curva di retention: Aura ti dice dove le persone escono, perché, e cosa cambiare. Con i video che funzionano costruisce la tua logica.
        </p>
      </section>
    </div>
  );
}

function LaboratorioAperto() {
  const { utente } = useAuth();
  const { sim, passo } = useSimulazioneLaboratorio();
  const clienteId = sim ? "" : (utente?.id ?? "");
  const video = useVideoLaboratorio(clienteId || undefined);
  const lista: VideoLaboratorio[] = sim ? sim.righe.map(daRiga) : (video.data ?? []);
  const pronti = lista.filter((v) => v.stato === "pronta").length;
  const logica = useLogicaLaboratorio(clienteId || undefined, pronti);
  const riprova = useRiprovaVideo(clienteId);
  const elimina = useEliminaVideo(clienteId);
  const [filtro, setFiltro] = useState<Filtro>("tutti");
  // In simulazione `&passo=N` apre subito il popup a quel passo.
  const [aggiungi, setAggiungi] = useState(() => passo !== null);
  const [apertoId, setApertoId] = useState<string | null>(null);

  if (!utente && !sim) return null;
  const aperto = lista.find((v) => v.id === apertoId) ?? null;
  const visibili = filtro === "tutti" ? lista : lista.filter((v) => v.esito === filtro);
  const caricando = !sim && video.isLoading;
  const vuota = !caricando && !video.isError && lista.length === 0;

  function rifai(v: VideoLaboratorio) {
    if (sim) return void toast("Simulazione: niente rete.");
    riprova.mutate(v.id);
  }
  function togli(v: VideoLaboratorio) {
    setApertoId(null);
    if (sim) return void toast("Simulazione: niente è stato eliminato.");
    elimina.mutate(v.id);
  }

  return (
    <div className="mx-auto grid w-full max-w-[860px] grid-cols-[minmax(0,1fr)] gap-5">
      <PageHeader
        className="mb-0"
        occhiello={sim ? "Simulazione" : undefined}
        titolo="Laboratorio video"
        sottotitolo="I tuoi reel pubblicati con la curva di retention: Aura ti dice perché hanno tenuto o dove la gente è uscita."
        azioni={
          vuota ? null : (
            <Button onClick={() => setAggiungi(true)}>
              <Plus aria-hidden /> Aggiungi video
            </Button>
          )
        }
      />

      {caricando ? <SkeletonBlocco altezza="h-64" /> : null}
      {!sim && video.isError ? <ErroreCaricamento /> : null}

      {vuota ? (
        <div className="grid justify-items-center gap-3 rounded-lg border border-dashed border-border-strong bg-card/60 px-6 py-12 text-center">
          <p className="display text-xl">Porta qui il tuo primo video</p>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">Un reel che ha funzionato o uno da migliorare, con la sua curva di retention: Aura ti dice cosa tenere e cosa cambiare.</p>
          <Button className="mt-1" onClick={() => setAggiungi(true)}>
            <Plus aria-hidden /> Aggiungi video
          </Button>
        </div>
      ) : null}

      {lista.length > 0 ? (
        <>
          <BoxLogica logica={sim ? sim.logica : (logica.data ?? null)} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra i video">
            {FILTRI.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  filtro === f.id ? "border-foreground bg-muted text-foreground" : "border-line bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {f.etichetta}
              </button>
            ))}
          </div>
          {visibili.length > 0 ? (
            <ul className="grid gap-2">
              {visibili.map((v) => (
                <RigaVideo key={v.id} video={v} occupato={riprova.isPending} onApri={(x) => setApertoId(x.id)} onRiprova={rifai} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nessun video in questo gruppo.</p>
          )}
        </>
      ) : null}

      <AggiungiVideoDialog open={aggiungi} onOpenChange={setAggiungi} clienteId={clienteId} simulazione={!!sim} passoIniziale={passo ?? 0} />
      <DettaglioVideoDialog video={aperto} occupato={riprova.isPending} onChiudi={() => setApertoId(null)} onRiprova={rifai} onElimina={togli} />
    </div>
  );
}
