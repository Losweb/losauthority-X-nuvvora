import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Clapperboard, GalleryHorizontalEnd, Plus, Rows3 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { usePosizionamento } from "@/features/posizionamento";
import { CalendarioStories, SchedaStoriesDialog, useAggiornaGiornoStories, useCalendarioStories } from "@/features/stories";
import { primoNome } from "@/features/scheda";
import {
  CalendarioContenuti,
  ContenutoDialog,
  mappaTipologie,
  TabellaContenuti,
  useContenuti,
  useRipianificaContenuto,
  useSpostaContenuto,
  useTipologie,
  type Contenuto,
  type ContenutoPredefiniti,
} from "@/features/contenuti";
import { AvvisoSenzaAvatar } from "../components/percorso/AvvisoSenzaAvatar";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

type Vista = "tabella" | "calendario";
/** Cosa mostra il Calendario: i video (come sempre) o le stories (29/11/2026). Sta nell'indirizzo: `?tipo=stories`. */
type Tipo = "video" | "stories";

const SUGGERIMENTO: Record<Vista, string> = {
  tabella: "Tocca un video per aprirlo, cambia la fase dalla riga.",
  calendario: "Tocca un giorno per aggiungere uno script o un video, trascina una card per spostarla.",
};

interface StatoDialog {
  open: boolean;
  /** null → nuova idea. */
  contenuto: Contenuto | null;
  /** Giorno e fase scelti dal calendario per una nuova idea. */
  predefiniti?: ContenutoPredefiniti;
}

/**
 * /area/workflow → il Calendario. Di base i video del cliente (calendario per data prevista o tabella
 * per fase); con il tasto «Stories» il calendario delle stories, che arrivano dal Piano Stories.
 */
export default function WorkflowPage() {
  const { utente } = useAuth();
  const clienteId = utente?.id ?? "";
  const contenuti = useContenuti(utente?.id);
  // Le tipologie (predefinite + proprie) servono a card, calendario e popup; qui si leggono una volta sola.
  const tipologie = useTipologie();
  const mappa = useMemo(() => mappaTipologie(tipologie.data), [tipologie.data]);
  const sposta = useSpostaContenuto(clienteId);
  const ripianifica = useRipianificaContenuto(clienteId);
  // Il calendario è la prima vista: si pianifica per giorno (richiesta dell'utente, 20/11/2026).
  const [vista, setVista] = useState<Vista>("calendario");
  const [dialog, setDialog] = useState<StatoDialog>({ open: false, contenuto: null });
  const [parametri, setParametri] = useSearchParams();
  const tipo: Tipo = parametri.get("tipo") === "stories" ? "stories" : "video";
  const stories = useCalendarioStories(utente?.id);
  const spostaStories = useAggiornaGiornoStories(clienteId);
  const posizionamento = usePosizionamento(utente?.id);
  const [storiesAperte, setStoriesAperte] = useState<string | null>(null);

  if (!utente) return null;
  const nome = primoNome(utente.nombre);
  const totale = contenuti.data?.length ?? 0;
  const pubblicati = contenuti.data?.filter((c) => c.stato === "pubblicato").length ?? 0;
  const conteggio =
    totale > 0
      ? `${totale} ${totale === 1 ? "contenuto" : "contenuti"} · ${pubblicati} ${pubblicati === 1 ? "pubblicato" : "pubblicati"}.`
      : "Le idee dei tuoi video, dalla scrittura alla pubblicazione.";
  const nStories = stories.data?.length ?? 0;
  const sottotitolo =
    tipo === "stories"
      ? nStories > 0
        ? `${nStories} ${nStories === 1 ? "giorno" : "giorni"} di stories. Tocca un giorno per aprirlo, trascinalo per spostarlo.`
        : "Le stories della settimana, giorno per giorno."
      : `${conteggio} ${SUGGERIMENTO[vista]}`;
  const handle = posizionamento.data?.contenuto.profilo?.utente || nome?.toLowerCase() || "il_tuo_profilo";
  const cambiaTipo = (t: Tipo) => setParametri(t === "stories" ? { tipo: "stories" } : {}, { replace: true });
  const apri = (c: Contenuto) => setDialog({ open: true, contenuto: c });
  const nuovo = (predefiniti?: ContenutoPredefiniti) => setDialog({ open: true, contenuto: null, predefiniti });

  return (
    <div className="grid gap-2">
      <PageHeader
        occhiello={`Il tuo percorso${nome ? ` · ${nome}` : ""}`}
        titolo="Calendario"
        sottotitolo={sottotitolo}
        azioni={
          <>
            <Tabs value={tipo} onValueChange={(v) => cambiaTipo(v === "stories" ? "stories" : "video")}>
              <TabsList aria-label="Cosa vedi nel calendario" className="pointer-coarse:min-h-[42px]">
                <TabsTrigger value="video" className="pointer-coarse:min-h-9">
                  <Clapperboard aria-hidden /> Video
                </TabsTrigger>
                <TabsTrigger value="stories" className="pointer-coarse:min-h-9">
                  <GalleryHorizontalEnd aria-hidden /> Stories
                </TabsTrigger>
              </TabsList>
            </Tabs>
            {tipo === "stories" ? (
              <Link to="/area/piano-stories" className={buttonVariants({ size: "sm", variant: "outline" })}>
                Piano Stories <ArrowRight aria-hidden />
              </Link>
            ) : null}
            {tipo === "video" ? (
              <>
                <Tabs value={vista} onValueChange={(v) => setVista(v === "tabella" ? "tabella" : "calendario")}>
                  {/* Su touch il segmented control cresce: le due voci arrivano a 36 px. */}
                  <TabsList aria-label="Vista" className="pointer-coarse:min-h-[42px]">
                    <TabsTrigger value="calendario" className="pointer-coarse:min-h-9">
                      <CalendarDays aria-hidden /> Calendario
                    </TabsTrigger>
                    <TabsTrigger value="tabella" className="pointer-coarse:min-h-9">
                      <Rows3 aria-hidden /> Tabella
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <Button size="sm" onClick={() => nuovo()}>
                  <Plus aria-hidden />
                  Nuova idea
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <AvvisoSenzaAvatar clienteId={utente.id} />

      {tipo === "stories" ? (
        <>
          {stories.isLoading ? <SkeletonBlocco altezza="h-64" /> : null}
          {stories.isError ? <ErroreCaricamento /> : null}
          {stories.data ? <CalendarioStories giorni={stories.data} onApri={(g) => setStoriesAperte(g.id)} onSposta={(id, data) => spostaStories.mutate({ id, data })} /> : null}
          <SchedaStoriesDialog clienteId={clienteId} giorno={stories.data?.find((g) => g.id === storiesAperte) ?? null} utente={handle} onChiudi={() => setStoriesAperte(null)} />
        </>
      ) : null}

      {tipo === "video" && contenuti.isLoading ? <SkeletonBlocco altezza="h-64" /> : null}
      {tipo === "video" && contenuti.isError ? <ErroreCaricamento /> : null}
      {tipo === "video" && contenuti.data && vista === "tabella" ? (
        <TabellaContenuti contenuti={contenuti.data} tipologie={mappa} onApri={apri} onSposta={(id, stato) => sposta.mutate({ id, stato })} onNuovo={nuovo} />
      ) : null}
      {tipo === "video" && contenuti.data && vista === "calendario" ? (
        <CalendarioContenuti
          contenuti={contenuti.data}
          tipologie={tipologie.data ?? []}
          onApri={apri}
          onRipianifica={(id, data) => ripianifica.mutate({ id, pubblicazione_prevista: data })}
          onNuovo={(data, stato) => nuovo({ pubblicazione_prevista: data, stato })}
        />
      ) : null}

      <ContenutoDialog
        clienteId={clienteId}
        open={dialog.open}
        contenuto={dialog.contenuto}
        predefiniti={dialog.predefiniti}
        tipologie={tipologie.data ?? []}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </div>
  );
}
