import { useState } from "react";
import { Download, Film, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { formatDate } from "@/shared/utils/formatDate";
import { useEliminaVideoLos, useVideoLos, type VideoLos } from "../hooks/useVideoLos";

/**
 * «I miei video» (05/12/2026, Wesley: «una volta editato il video e soddisfatto il cliente potrà caricarlo nel mio
 * store»). Il cliente rivede il video sul suo PC con `los revisione` (il video resta lì) e, quando è soddisfatto,
 * «Carica nei miei video» lo mette qui in 1080p. Le regole imparate dai suoi cambi sono già nel suo stile.
 */
export function IMieiVideo() {
  const video = useVideoLos(true);
  return (
    <section className="grid gap-4" aria-labelledby="titolo-miei-video">
      <div className="grid gap-1">
        <h2 id="titolo-miei-video" className="font-sans text-xl font-bold">
          I miei video
        </h2>
        <p className="max-w-prose text-[14px] text-muted-foreground">
          I video che hai rivisto e caricato dalla revisione sul tuo computer. Le regole che hai salvato restano nel tuo stile per i prossimi.
        </p>
      </div>
      {video.isLoading ? (
        <SkeletonBlocco altezza="h-72" />
      ) : video.isError ? (
        <ErroreCaricamento messaggio="Non è stato possibile leggere i tuoi video." />
      ) : !video.data?.length ? (
        <div className="flex items-start gap-3 rounded-lg border border-dashed border-line px-5 py-5 text-[14px] text-muted-foreground">
          <Film className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="max-w-prose">
            Ancora nessun video. Chiedi al tuo Claude Code «apri la revisione del video»: sul tuo computer si apre la pagina con il video e le battute, cambi
            quello che vuoi a parole e alla fine premi «Carica nei miei video».
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
          {video.data.map((v) => (
            <CardVideo key={v.id} video={v} />
          ))}
        </div>
      )}
    </section>
  );
}

function CardVideo({ video }: { video: VideoLos }) {
  const [conferma, setConferma] = useState(false);
  const elimina = useEliminaVideoLos();
  const dettagli = [
    video.durata ? `${Math.round(video.durata)} s` : null,
    video.ritocchi ? `${video.ritocchi} ${video.ritocchi === 1 ? "cambio" : "cambi"}` : null,
    video.regole ? `${video.regole} ${video.regole === 1 ? "regola imparata" : "regole imparate"}` : null,
  ].filter(Boolean);

  return (
    <article className="grid content-start gap-2">
      <div className="overflow-hidden rounded-lg bg-muted shadow-xs">
        {video.url ? (
          <video src={video.url} poster={video.copertina_url ?? undefined} controls playsInline preload="none" className="aspect-[9/16] w-full bg-black object-cover" />
        ) : (
          <div className="grid aspect-[9/16] place-items-center text-muted-foreground">
            <Film className="size-6" aria-hidden />
          </div>
        )}
      </div>
      <div className="grid gap-0.5">
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{video.titolo}</h3>
        <p className="text-[12.5px] text-muted-foreground">
          {video.nome_stile} · {formatDate(video.created_at)}
        </p>
        {dettagli.length ? <p className="text-[12.5px] text-muted-foreground">{dettagli.join(" · ")}</p> : null}
      </div>
      <div className="flex items-center gap-1">
        {video.url ? (
          <a href={video.url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Download aria-hidden /> Apri
          </a>
        ) : null}
        <Button variant="ghost" size="sm" onClick={() => setConferma(true)} aria-label={`Elimina ${video.titolo}`}>
          <Trash2 aria-hidden />
        </Button>
      </div>

      <AlertDialog open={conferma} onOpenChange={setConferma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare «{video.titolo}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Il video sparisce dal sito e non si può recuperare. La copia sul tuo computer e le regole salvate nel tuo stile restano.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                elimina.mutate(video.id, {
                  onSuccess: () => toast.success("Video eliminato"),
                  onError: (e) => toast.error("Non eliminato", { description: e.message }),
                })
              }
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
