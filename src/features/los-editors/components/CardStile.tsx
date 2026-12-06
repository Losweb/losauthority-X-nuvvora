import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { brandUsabile, useBrand } from "@/features/brand";
import { Switch } from "@/shared/components/ui/switch";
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
type Formato = "9:16" | "4:5" | "1:1" | "16:9";
const FORMATI: { v: Formato; nome: string; w: number; h: number }[] = [
  { v: "9:16", nome: "Reel, TikTok, Shorts", w: 9, h: 16 },
  { v: "4:5", nome: "Post Instagram", w: 4, h: 5 },
  { v: "1:1", nome: "Quadrato", w: 1, h: 1 },
  { v: "16:9", nome: "YouTube orizzontale", w: 16, h: 9 },
];

export function CardStile({ stile }: { stile: StileLos }) {
  const [aperta, setAperta] = useState(false);
  // «Usa il tuo kit brand» (05/12/2026): la scelta resta per questo stile su questo computer
  const { utente } = useAuth();
  const brand = useBrand(utente?.id);
  const haBrand = brandUsabile(brand.data);
  const chiave = `los-brand:${stile.slug}`;
  const [conBrand, setConBrand] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(chiave) === "1");
  const usaBrand = conBrand && haBrand;
  const cambiaBrand = (v: boolean) => { setConBrand(v); try { window.localStorage.setItem(chiave, v ? "1" : "0"); } catch { /* niente */ } };
  // formato del video (05/12/2026, Wesley: «una finestrella per selezionare il formato… poi lo stile si adatta»)
  const chiaveFormato = `los-formato:${stile.slug}`;
  const [formato, setFormato] = useState<Formato>(() => {
    const v = typeof window !== "undefined" ? window.localStorage.getItem(chiaveFormato) : null;
    return FORMATI.some((f) => f.v === v) ? (v as Formato) : "9:16";
  });
  const cambiaFormato = (v: Formato) => { setFormato(v); try { window.localStorage.setItem(chiaveFormato, v); } catch { /* niente */ } };
  const richiesta = `${stile.richiesta}[il testo o la cartella del video]${usaBrand ? " — con il mio kit brand" : ""}${formato !== "9:16" ? ` — formato ${formato}` : ""}`;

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
            {/* l'anteprima resta in 9:16 (Wesley, 05/12/2026): sta in alto nella colonna, su un fondo neutro */}
            <div className="hidden bg-muted/60 p-4 sm:block sm:rounded-l-xl">
              <div className="sticky top-0 overflow-hidden rounded-lg bg-black shadow-sm">
                <Anteprima stile={stile} />
              </div>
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
              <div className="grid gap-2 rounded-md border border-line px-3 py-2.5">
                <p className="text-sm font-medium" id={`formato-${stile.slug}`}>Formato</p>
                <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-labelledby={`formato-${stile.slug}`}>
                  {FORMATI.map((f) => {
                    const on = formato === f.v;
                    const k = 26 / Math.max(f.w, f.h);
                    return (
                      <button key={f.v} type="button" role="radio" aria-checked={on} title={f.nome} onClick={() => cambiaFormato(f.v)}
                        className={`grid justify-items-center gap-1.5 rounded-md border px-1 py-2 text-[12px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? "border-foreground bg-foreground text-background" : "border-line text-muted-foreground hover:text-foreground"}`}>
                        <span className="grid h-7 place-items-center" aria-hidden>
                          <span className={`block rounded-[3px] border-2 ${on ? "border-background" : "border-current"}`} style={{ width: f.w * k, height: f.h * k }} />
                        </span>
                        {f.v}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[12px] text-muted-foreground">{FORMATI.find((f) => f.v === formato)?.nome}: lo stile si adatta (scritte, scheda e immagini si ridispongono).</p>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-md border border-line px-3 py-2.5">
                <div className="grid gap-0.5">
                  <label htmlFor={`brand-${stile.slug}`} className="text-sm font-medium">Usa il tuo kit brand</label>
                  <p className="text-[12.5px] leading-snug text-muted-foreground">
                    {haBrand
                      ? "Colori, font e profilo del tuo brand al posto di quelli dello stile: la struttura resta dello stile."
                      : <>Prima crea il tuo brand in <Link to="/area/cervello/brand" className="underline underline-offset-2">Fondamenta → Brand</Link>.</>}
                  </p>
                </div>
                <Switch id={`brand-${stile.slug}`} checked={usaBrand} disabled={!haBrand} onCheckedChange={cambiaBrand} />
              </div>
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
