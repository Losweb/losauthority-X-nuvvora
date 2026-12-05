import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Film, Play, Wand2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { logDev } from "@/shared/utils/errors";
import type { StileLos } from "../hooks/useLosEditors";
import { BloccoDaCopiare } from "./BloccoDaCopiare";

/**
 * Uno stile di Los-editors nella galleria (05/12/2026, Wesley: «la presentazione deve essere solo la scheda con il video
 * in anteprima o la versione leggera e un tasto "usa stile"; se clicchi sul video in anteprima ti si apre la sua scheda
 * al centro dello schermo con tutte le info»).
 * - In pagina: l'anteprima (video corto e muto, in loop) col nome e «Usa stile», che copia la richiesta da dare al
 *   proprio Claude Code.
 * - Clic sull'anteprima: la scheda completa al centro (cosa fa, formato e durata, cosa serve, la richiesta da copiare).
 * Il metodo dello stile non è qui: resta sul sito e lo applica il regista.
 */
export function CardStile({ stile }: { stile: StileLos }) {
  const [aperta, setAperta] = useState(false);
  const richiesta = `${stile.richiesta}[il testo o la cartella del video]`;

  async function usaStile() {
    try {
      await navigator.clipboard.writeText(richiesta);
      toast.success("Richiesta copiata", {
        description: "Incollala nel tuo Claude Code e al posto delle parentesi metti il testo o la cartella del video.",
      });
    } catch (error) {
      logDev(error);
      setAperta(true);
      toast.error("Copia non riuscita", { description: "Copia la richiesta dalla scheda." });
    }
  }

  return (
    <article className="grid content-start gap-3">
      <button
        type="button"
        onClick={() => setAperta(true)}
        className="group relative overflow-hidden rounded-lg border border-line bg-black shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Apri la scheda dello stile ${stile.nome}`}
      >
        <Anteprima stile={stile} />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2.5 text-left text-[13px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Vedi la scheda
        </span>
      </button>
      <div className="grid gap-2">
        <div className="grid gap-0.5">
          <h3 className="truncate font-sans text-[15px] leading-tight font-bold" title={stile.nome}>{stile.nome}</h3>
          <p className="truncate text-[12px] text-muted-foreground">
            {[stile.categoria === "solo_voce" ? "Solo voce" : "Personaggio", stile.proprio ? "Da un tuo video" : null, stile.stato === "in_prova" ? "In prova" : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button type="button" size="sm" className="w-full" onClick={() => void usaStile()}>
          <Wand2 aria-hidden /> Usa stile
        </Button>
      </div>

      <Dialog open={aperta} onOpenChange={setAperta}>
        <DialogContent className="sm:max-w-[760px] sm:p-0">
          <div className="grid gap-0 sm:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
            <div className="hidden overflow-hidden bg-black sm:block sm:rounded-l-xl">
              <Anteprima stile={stile} riempi />
            </div>
            <div className="grid min-w-0 content-start gap-4 sm:p-6">
              <div className="grid gap-1.5">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <DialogTitle className="font-sans text-xl font-bold">{stile.nome}</DialogTitle>
                  {stile.proprio ? (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">Da un tuo video</span>
                  ) : null}
                  {stile.stato === "in_prova" ? (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">In prova</span>
                  ) : null}
                </div>
                <p className="text-[13px] text-muted-foreground">
                  Formato {stile.formato}
                  {stile.durata ? ` · ${stile.durata}` : ""}
                </p>
              </div>
              <DialogDescription className="text-[15px] leading-relaxed text-foreground">{stile.descrizione}</DialogDescription>
              {stile.serve.length ? (
                <div className="grid gap-1.5">
                  <p className="text-sm font-medium">Cosa serve</p>
                  <ul className="grid gap-1 text-[14px] leading-snug text-muted-foreground">
                    {stile.serve.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="grid gap-1.5">
                <p className="text-sm font-medium">Da chiedere al tuo Claude</p>
                <BloccoDaCopiare testo={richiesta} etichetta="Usa stile" />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}

/**
 * Il riquadro 9:16 (o 16:9): l'anteprima muta se c'è, se no la copertina o il segnaposto. `riempi` = nella scheda
 * prende tutta l'altezza della colonna (il video è tagliato ai lati invece di lasciare il nero sotto).
 */
function Anteprima({ stile, riempi = false }: { stile: StileLos; riempi?: boolean }) {
  const verticale = stile.formato === "9:16";
  return (
    <div className={`grid w-full place-items-center ${riempi ? "h-full min-h-[420px]" : verticale ? "aspect-[9/16]" : "aspect-video"}`}>
      {stile.anteprimaUrl ? (
        <VideoAnteprima src={stile.anteprimaUrl} poster={stile.copertinaUrl} nome={stile.nome} />
      ) : stile.copertinaUrl ? (
        <img src={stile.copertinaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="grid justify-items-center gap-2 text-sm text-white/60">
          {stile.videoUrl ? <Play className="size-6" aria-hidden /> : <Film className="size-6" aria-hidden />}
          Anteprima in arrivo
        </span>
      )}
    </div>
  );
}

/**
 * L'anteprima dello stile (05/12/2026, Wesley: «solo video senza audio e nemmeno tutto il video, ma per far capire lo
 * stile… così riduciamo il peso»): ~15 s, 540p, muta e in loop. Parte quando entra nello schermo e si ferma quando esce,
 * così non scarica e non consuma finché non si vede. Con «riduci movimento» del sistema resta ferma sulla copertina.
 */
function VideoAnteprima({ src, poster, nome }: { src: string; poster: string | null; nome: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const ridotto = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const v = ref.current;
    if (!v || ridotto) return;
    const oss = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) void v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.3 },
    );
    oss.observe(v);
    return () => oss.disconnect();
  }, [ridotto]);
  return (
    <video
      ref={ref}
      src={src}
      poster={poster ?? undefined}
      muted
      loop
      playsInline
      preload={ridotto ? "none" : "metadata"}
      className="h-full w-full object-cover"
      aria-label={`Anteprima dello stile ${nome}, senza audio`}
    />
  );
}
