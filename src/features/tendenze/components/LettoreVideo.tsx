import { ExternalLink } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { indirizzoLettore, type VideoTendenza } from "../types";

/**
 * Il lettore ufficiale della piattaforma dentro la pagina (01/12/2026, scelta di Wesley per restare in
 * regola): il video resta su Instagram/TikTok, non lo scarichiamo né lo copiamo. Se l'autore ha
 * disattivato l'incorporamento il lettore lo dice da sé e resta il link per aprirlo fuori.
 */

export function LettoreVideo({ video, onChiudi }: { video: VideoTendenza | null; onChiudi: () => void }) {
  const src = video ? indirizzoLettore(video) : null;
  return (
    <Dialog open={!!video} onOpenChange={(v) => (v ? null : onChiudi())}>
      <DialogContent className="max-h-[94vh] gap-3 overflow-y-auto p-3 sm:max-w-[440px]">
        <DialogHeader className="px-1">
          <DialogTitle className="text-[15px]">@{video?.autore ?? "video"}</DialogTitle>
          <DialogDescription className="text-[12.5px]">Il video appartiene al suo autore: usalo come ispirazione, non copiarlo.</DialogDescription>
        </DialogHeader>
        {video && src ? (
          <iframe
            key={video.id}
            src={src}
            title={`Video di @${video.autore ?? ""}`}
            className="h-[min(72vh,640px)] w-full rounded-lg border bg-muted"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : null}
        {video ? (
          <Button variant="outline" size="sm" className="justify-self-start" nativeButton={false} render={<a href={video.url} target="_blank" rel="noreferrer" />}>
            <ExternalLink aria-hidden />
            Apri su {video.piattaforma === "instagram" ? "Instagram" : "TikTok"}
          </Button>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
