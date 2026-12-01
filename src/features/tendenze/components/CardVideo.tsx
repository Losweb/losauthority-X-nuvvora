import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Heart, Play, Sparkles } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { indirizzoLettore, numeroBreve, spuntoVideo, type VideoTendenza } from "../types";

interface CardVideoProps {
  video: VideoTendenza;
  /** Apre il lettore ufficiale dentro la pagina (`LettoreVideo`). */
  onGuarda: (video: VideoTendenza) => void;
  /** Cliente: «Rifallo per il tuo mestiere» porta in Idea Script. */
  conRifai?: boolean;
  /** Gestionale: azioni del team in fondo alla scheda. */
  azioni?: ReactNode;
  className?: string;
}

/**
 * Un video della settimana: in alto il riquadro che apre il lettore ufficiale nella pagina, sotto
 * l'idea spiegata da Aura. Niente copertine copiate (01/12/2026): l'immagine la mostra il lettore.
 */
export function CardVideo({ video, onGuarda, conRifai = false, azioni, className }: CardVideoProps) {
  const src = indirizzoLettore(video);
  const likes = numeroBreve(video.mi_piace);
  const viste = numeroBreve(video.visualizzazioni);
  return (
    <article className={cn("grid content-start gap-3 rounded-2xl border bg-card p-3", video.nascosto && "opacity-55", className)}>
      {src ? (
        <div className="grid gap-1.5">
          {video.origine === "wesley" ? (
            <span className="justify-self-start rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">Scelto da Wesley</span>
          ) : null}
          {/* L'anteprima ufficiale della piattaforma: si preme play e parte qui (niente copie, 01/12/2026). */}
          <iframe
            src={src}
            title={`Video di @${video.autore ?? ""}`}
            className="mx-auto h-[560px] w-full max-w-[400px] rounded-xl border bg-muted"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            loading="lazy"
            scrolling="no"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
      <button
        type="button"
        onClick={() => onGuarda(video)}
        className={cn(
          "group relative grid aspect-[16/10] place-items-center overflow-hidden rounded-xl text-white",
          video.piattaforma === "instagram" ? "bg-gradient-to-br from-[#833ab4] via-[#e1306c] to-[#f77737]" : "bg-gradient-to-br from-neutral-900 to-neutral-700",
        )}
        aria-label={`Guarda il video di ${video.autore ?? "questo profilo"}`}
      >
        <span className="grid size-12 place-items-center rounded-full bg-white/95 text-black shadow transition-transform group-hover:scale-105">
          <Play className="size-5 translate-x-px" aria-hidden />
        </span>
        <span className="absolute top-2 left-2 rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-medium">{video.piattaforma === "instagram" ? "Instagram" : "TikTok"}</span>
        {video.origine === "wesley" ? (
          <span className="absolute top-2 right-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-black">Scelto da Wesley</span>
        ) : null}
        <span className="absolute right-2 bottom-2 left-2 flex items-center justify-between gap-2 text-[12px]">
          <span className="truncate">@{video.autore ?? "?"}</span>
          {likes ? (
            <span className="flex shrink-0 items-center gap-1">
              <Heart className="size-3.5 fill-current" aria-hidden />
              {likes}
            </span>
          ) : null}
        </span>
      </button>
      )}
      <div className="grid gap-2 px-1">
        <p className="text-[12px] text-muted-foreground">
          {[video.mestiere, likes ? `${likes} mi piace` : null, viste ? `${viste} visualizzazioni` : null].filter(Boolean).join(" · ")}
        </p>
        {video.estero ? <p className="text-[12px] font-medium text-primary">Video straniero: prendi l'idea, non le parole.</p> : null}
        {video.gancio ? <h3 className="text-[16px] leading-snug font-semibold">{video.gancio}</h3> : null}
        {video.perche_funziona ? (
          <p className="text-[13.5px] leading-relaxed">
            <span className="font-semibold">Perché funziona: </span>
            {video.perche_funziona}
          </p>
        ) : null}
        {video.come_rifarlo ? (
          <p className="text-[13.5px] leading-relaxed">
            <span className="font-semibold">Come lo rifai: </span>
            {video.come_rifarlo}
          </p>
        ) : null}
      </div>
      {conRifai ? (
        <Button variant="outline" size="sm" className="mt-auto justify-self-start" nativeButton={false} render={<Link to={`/area/crea-idee?spunto=${encodeURIComponent(spuntoVideo(video))}`} />}>
          <Sparkles aria-hidden />
          Rifallo per il tuo mestiere
        </Button>
      ) : null}
      {azioni ? <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t pt-2">{azioni}</div> : null}
    </article>
  );
}
