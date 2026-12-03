import { useRef, useState, type ReactNode, type RefObject } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { classifica, eCalo, retentionA } from "@laboratorio-forma/curva";
import type { MomentoAnalisi } from "@laboratorio-forma/analisi";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatDateShort } from "@/shared/utils/formatDate";
import { durataBreve, eFermo, ETICHETTA_ESITO, ETICHETTA_PIATTAFORMA, type VideoLaboratorio } from "../types";
import { CopertinaVideo } from "./CopertinaVideo";
import { GraficoCurva, type ZonaGrafico } from "./GraficoCurva";

interface DettaglioVideoDialogProps {
  video: VideoLaboratorio | null;
  occupato: boolean;
  onChiudi: () => void;
  onRiprova: (v: VideoLaboratorio) => void;
  onElimina: (v: VideoLaboratorio) => void;
}

/** Punti persi nel momento (negativo = risalita). */
const persiIn = (v: VideoLaboratorio, m: MomentoAnalisi) => Math.round(retentionA(v.curva, m.da) - retentionA(v.curva, m.a));

/**
 * Verde (ha tenuto) o rosso (si è perso): nei video che hanno funzionato i momenti spiegano cosa ha tenuto, salvo i
 * cali; in quelli da migliorare sono uscite, salvo tratti piatti e risalite. Senza tipo decide la perdita al secondo.
 */
function eTenuto(m: MomentoAnalisi, persi: number, funzionato: boolean): boolean {
  const tipo = m.tipo.toLowerCase();
  if (/risalit|piatt/.test(tipo) || persi <= 0) return true;
  if (/calo|finale|discesa/.test(tipo)) return false;
  if (funzionato) return true;
  return persi / Math.max(m.a - m.da, 0.5) <= 0.5;
}

/** Maiuscola all'inizio e punto alla fine. */
const frase = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1).replace(/[.\s]+$/, "")}.`;
const sec = (s: number) => `${Number.isInteger(s) ? s : s.toFixed(1).replace(".", ",")}`;

function Blocco({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h4 className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{titolo}</h4>
      {children}
    </section>
  );
}

function Elenco({ voci, numerato = false }: { voci: string[]; numerato?: boolean }) {
  return (
    <ol className="grid gap-2 text-[15px] leading-relaxed">
      {voci.map((v, i) => (
        <li key={v} className="flex gap-3">
          {numerato ? (
            <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-[12px] font-semibold">{i + 1}</span>
          ) : (
            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
          )}
          <span>{v}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * La scheda di un video, al centro come le altre sezioni (Wesley, 3/12): in alto copertina e numeri come negli
 * insights di Instagram, poi la curva con i momenti, le carte dei momenti, cosa tenere e le 3 correzioni.
 */
export function DettaglioVideoDialog({ video, occupato, onChiudi, onRiprova, onElimina }: DettaglioVideoDialogProps) {
  const [conferma, setConferma] = useState(false);
  // All'apertura il fuoco va in cima alla scheda, non sul primo bottone (che è «Elimina video»).
  const inizio = useRef<HTMLDivElement>(null);
  return (
    <>
      <Dialog open={video !== null} onOpenChange={(v) => (v ? null : onChiudi())}>
        <DialogContent className="max-h-[92dvh] gap-0 p-0 pb-0 sm:max-h-[90dvh] sm:max-w-[760px] sm:pb-0" initialFocus={inizio}>
          {video ? <Dettaglio inizio={inizio} video={video} occupato={occupato} onRiprova={onRiprova} onElimina={() => setConferma(true)} /> : null}
        </DialogContent>
      </Dialog>
      <AlertDialog open={conferma} onOpenChange={setConferma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il video?</AlertDialogTitle>
            <AlertDialogDescription>«{video?.titolo}» sparisce dal Laboratorio con la sua analisi. Il video sul tuo computer resta dov'è.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (video) onElimina(video);
                setConferma(false);
              }}
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Un numero degli insights: etichetta piccola sopra, valore grande sotto. */
function Numero({ etichetta, valore }: { etichetta: string; valore: string }) {
  return (
    <div className="grid gap-0.5 rounded-lg bg-muted/60 px-3 py-2.5">
      <span className="text-[12px] text-muted-foreground">{etichetta}</span>
      <span className="text-[20px] leading-tight font-semibold tabular-nums">{valore}</span>
    </div>
  );
}

interface DettaglioProps {
  inizio: RefObject<HTMLDivElement>;
  video: VideoLaboratorio;
  occupato: boolean;
  onRiprova: (v: VideoLaboratorio) => void;
  onElimina: () => void;
}

function Dettaglio({ inizio, video: v, occupato, onRiprova, onElimina }: DettaglioProps) {
  const a = v.analisi;
  const funzionato = v.esito === "ha_funzionato";
  const inCorso = v.stato === "in_corso" && !eFermo(v);
  const daRifare = v.stato === "errore" || v.stato === "bozza" || eFermo(v);
  const fineCurva = v.curva[v.curva.length - 1]?.t ?? v.durata;
  const ultimo = v.curva[v.curva.length - 1];
  // I numeri degli insights: visualizzazioni, durata, quanti restano a 3 s e all'ultimo punto della curva.
  const numeri = [
    ...(v.visualizzazioni !== null ? [{ etichetta: "Visualizzazioni", valore: v.visualizzazioni.toLocaleString("it-IT") }] : []),
    { etichetta: "Durata", valore: durataBreve(v.durata) },
    { etichetta: "Restano a 3 s", valore: `${Math.round(retentionA(v.curva, 3))}%` },
    ...(ultimo && ultimo.t > 3
      ? [{ etichetta: ultimo.t >= v.durata * 0.95 ? "Restano alla fine" : `Restano a ${sec(ultimo.t)} s`, valore: `${Math.round(ultimo.p)}%` }]
      : []),
  ];
  // Le zone del grafico: i momenti di Aura; prima dell'analisi, i cali trovati dalla curva.
  const zone: ZonaGrafico[] = a
    ? a.momenti.map((m, i) => ({ da: m.da, a: m.a, numero: i + 1, tenuto: eTenuto(m, persiIn(v, m), funzionato) }))
    : classifica(v.curva, v.durata)
        .tratti.filter(eCalo)
        .map((t, i) => ({ da: t.da, a: t.a, numero: i + 1, tenuto: false }));

  return (
    <div ref={inizio} tabIndex={-1} className="grid gap-6 p-5 outline-none md:p-7">
      <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-start gap-4 pr-8 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
        <CopertinaVideo percorso={v.copertina} titolo={v.titolo} />
        <div className="grid min-w-0 gap-3">
          <div className="grid gap-1.5">
            <Badge variant={funzionato ? "active" : "churn"} className="w-fit">
              {ETICHETTA_ESITO[v.esito]}
            </Badge>
            <DialogTitle className="text-[22px] leading-tight font-bold sm:text-[26px]">{v.titolo}</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">
              {ETICHETTA_PIATTAFORMA[v.piattaforma]} · {formatDateShort(v.creato)}
            </DialogDescription>
          </div>
          <div className="grid grid-cols-2 gap-2 max-sm:hidden">
            {numeri.map((n) => (
              <Numero key={n.etichetta} {...n} />
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        {numeri.map((n) => (
          <Numero key={n.etichetta} {...n} />
        ))}
      </div>

      <div className="rounded-lg border border-line bg-card p-3">
        <GraficoCurva curva={v.curva} durata={v.durata} zone={zone} />
        {fineCurva < v.durata * 0.9 ? (
          <p className="px-2 pb-1 text-[12px] text-muted-foreground">
            Curva segnata fino a {sec(fineCurva)} s su {durataBreve(v.durata)}.
          </p>
        ) : null}
      </div>

      {inCorso ? (
        <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-4 py-3 text-sm" role="status">
          <AuraSfera dimensione={28} conNome={false} />
          Aura sta guardando il video. Ci mette uno o due minuti: questa pagina si aggiorna da sola.
        </div>
      ) : null}
      {daRifare ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-churn/30 bg-status-churn-soft/60 px-4 py-3 text-sm">
          <span className="text-status-churn">{v.errore ?? "L'analisi non è partita."}</span>
          <Button size="sm" variant="outline" disabled={occupato} onClick={() => onRiprova(v)}>
            <RotateCcw aria-hidden /> Riprova
          </Button>
        </div>
      ) : null}

      {a ? (
        <>
          <p className="text-[15px] leading-relaxed">{a.quadro}</p>
          <Blocco titolo={funzionato ? "Perché ha tenuto" : "Dove la gente è uscita"}>
            <ol className="grid gap-3">
              {a.momenti.map((m, i) => (
                <CartaMomento key={`${m.da}-${i}`} numero={i + 1} momento={m} persi={persiIn(v, m)} tenuto={eTenuto(m, persiIn(v, m), funzionato)} />
              ))}
            </ol>
          </Blocco>
          {a.altri.length ? (
            <Blocco titolo="Altri punti da migliorare">
              <p className="-mt-1 text-[13px] text-muted-foreground">Aura ha guardato tutto il video, anche dove non c'è la curva: qui non c'è un calo misurato, è un rischio.</p>
              <ol className="grid gap-3">
                {a.altri.map((x, i) => (
                  <li key={`${x.da}-${i}`} className="grid gap-2 rounded-lg border border-line bg-card p-4">
                    <span className="text-[14px] font-semibold">
                      {sec(x.da)}–{sec(x.a)} s
                    </span>
                    <p className="text-[15px] leading-relaxed">{x.cosa_succede}</p>
                    {x.perche ? <p className="text-[13px] leading-relaxed text-muted-foreground">{frase(x.perche)}</p> : null}
                    <p className="text-[14px] leading-relaxed font-medium text-success">→ {x.correzione}</p>
                  </li>
                ))}
              </ol>
            </Blocco>
          ) : null}
          {a.da_tenere.length ? (
            <Blocco titolo="Da tenere">
              <Elenco voci={a.da_tenere} />
            </Blocco>
          ) : null}
          {funzionato && a.da_ripetere.length ? (
            <Blocco titolo="Da ripetere">
              <Elenco voci={a.da_ripetere} />
            </Blocco>
          ) : null}
          {a.top3.length ? (
            <Blocco titolo={funzionato ? "Le 3 cose che valgono di più" : "Le 3 correzioni che valgono di più"}>
              <Elenco voci={a.top3} numerato />
            </Blocco>
          ) : null}
        </>
      ) : null}

      <div className="flex justify-start border-t border-line pt-4">
        <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={inCorso} onClick={onElimina}>
          <Trash2 aria-hidden /> Elimina video
        </Button>
      </div>
    </div>
  );
}

function CartaMomento({ numero, momento: m, persi, tenuto }: { numero: number; momento: MomentoAnalisi; persi: number; tenuto: boolean }) {
  return (
    <li className="grid gap-2 rounded-lg border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-background", tenuto ? "bg-status-active" : "bg-status-churn")}>{numero}</span>
        <span className="text-[14px] font-semibold">
          {sec(m.da)}–{sec(m.a)} s
        </span>
        <span className="text-[13px] text-muted-foreground">
          {persi > 1 ? `−${persi} punti` : persi < -1 ? `+${-persi} punti` : "tiene"}
          {m.tipo ? ` · ${m.tipo}` : ""}
        </span>
      </div>
      <p className="text-[15px] leading-relaxed">{m.cosa_succede}</p>
      {m.causa ? <p className="text-[13px] leading-relaxed text-muted-foreground">{frase(m.causa)}{m.alternativa ? ` Alternativa: ${m.alternativa.replace(/[.\s]+$/, "")}.` : ""}</p> : null}
      {m.correzione ? <p className="text-[14px] leading-relaxed font-medium text-success">→ {m.correzione}</p> : null}
    </li>
  );
}
