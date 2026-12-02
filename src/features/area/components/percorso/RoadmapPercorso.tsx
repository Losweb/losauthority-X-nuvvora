import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Check, ChevronDown, Flag, PlayCircle, Target } from "lucide-react";
import { paginaArea } from "@area/pagine.ts";
import { cn } from "@/lib/utils";
import {
  avanzamentoFase,
  faseDelCalendario,
  type FaseRoadmap,
  meseDelProgramma,
  posizioneData,
  type Roadmap,
  type StatoFase,
  statiFasi,
  type TappaRoadmap,
} from "../../roadmap";

const mese = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });
const conAnno = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric" });
const d = (iso: string) => new Date(`${iso}T12:00:00`);
const periodo = (f: FaseRoadmap) => `${mese.format(d(f.dal))} – ${mese.format(d(f.al))}`;

/**
 * La pagina Percorso come roadmap (03/12/2026, Wesley: «Aura crei il percorso in base alla chiamata 1:1 e ai suoi
 * obiettivi, e faccia una road map»): in alto la meta con le parole dell'onboarding, poi la linea del programma
 * con le fasi e il segno di oggi, poi le fasi una sotto l'altra con il risultato da raggiungere e le tappe della
 * chiamata (si aprono sui compiti). Se il calendario è più avanti del lavoro, lo si dice.
 */
/** `onSpunta`: per spuntare i compiti veri (senza, la roadmap è solo da leggere, come nella simulazione). */
type Spunta = (id: string, fatto: boolean) => void;

export function RoadmapPercorso({ roadmap, oggi = new Date(), onSpunta }: { roadmap: Roadmap; oggi?: Date; onSpunta?: Spunta }) {
  const stati = statiFasi(roadmap);
  const ora = stati.indexOf("ora");
  const calendario = faseDelCalendario(roadmap, oggi);
  const indietro = ora !== -1 && calendario > ora;
  const { mese: m, mesi } = meseDelProgramma(roadmap, oggi);

  return (
    // minmax(0,1fr): la colonna non si allarga oltre lo schermo (sul telefono usciva a destra).
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Meta roadmap={roadmap} mese={m} mesi={mesi} />
      <LineaFasi roadmap={roadmap} stati={stati} oggi={oggi} />
      {indietro ? (
        <p className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[14px] leading-snug">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
          <span>
            Secondo il calendario saresti già nella fase {calendario + 1}, «{roadmap.fasi[calendario].titolo}», ma la fase {ora + 1} non è finita.
            Parti da qui sotto: una tappa alla volta.
          </span>
        </p>
      ) : null}
      <ol className="grid gap-4">
        {roadmap.fasi.map((f, i) => (
          <li key={f.titolo}>
            <SchedaFase fase={f} numero={i + 1} stato={stati[i]} onSpunta={onSpunta} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Meta({ roadmap, mese: m, mesi }: { roadmap: Roadmap; mese: number; mesi: number }) {
  return (
    <section className="grid gap-3 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6" aria-label="La tua meta">
      <p className="flex items-center gap-2 text-[12px] font-semibold tracking-wide uppercase opacity-80">
        <Target className="size-4" aria-hidden /> La tua meta · {conAnno.format(d(roadmap.fine))}
      </p>
      <p className="font-display text-[22px] leading-snug sm:text-[26px]">{roadmap.meta}</p>
      <p className="text-[13.5px] leading-snug opacity-80">
        L'hai scritto tu all'inizio: «{roadmap.metaOnboarding}»
      </p>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-primary-foreground/15 pt-3 text-[13px] opacity-90">
        {roadmap.partenza ? <span>{roadmap.partenza}</span> : null}
        {roadmap.daEvitare ? <span>Da evitare: {roadmap.daEvitare}</span> : null}
        <span className="font-semibold">
          Mese {m} di {mesi}
        </span>
      </div>
    </section>
  );
}

/** Il programma su una linea: un tratto per fase, lungo quanto dura, e il segno di oggi. */
function LineaFasi({ roadmap, stati, oggi }: { roadmap: Roadmap; stati: StatoFase[]; oggi: Date }) {
  const qui = posizioneData(roadmap, oggi);
  return (
    <section aria-label="Le fasi del programma" className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <div className="relative pt-7">
        <span className="absolute top-0 -translate-x-1/2 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-background" style={{ left: `clamp(1.5rem, ${qui}%, calc(100% - 1.5rem))` }}>
          Oggi
        </span>
        <span aria-hidden className="absolute top-5 bottom-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${qui}%` }} />
        <div className="flex h-3 gap-1">
          {roadmap.fasi.map((f, i) => {
            const quota = (posizioneData(roadmap, d(f.al)) - posizioneData(roadmap, d(f.dal))) || 1;
            return (
              <span
                key={f.titolo}
                style={{ flexGrow: quota }}
                className={cn(
                  "basis-0 rounded-full",
                  stati[i] === "fatta" && "bg-status-active",
                  stati[i] === "ora" && "bg-primary",
                  stati[i] === "dopo" && (f.daDefinire ? "border border-dashed border-line-strong bg-transparent" : "bg-muted"),
                )}
              />
            );
          })}
        </div>
      </div>
      <ol className="flex gap-1">
        {roadmap.fasi.map((f, i) => {
          const quota = (posizioneData(roadmap, d(f.al)) - posizioneData(roadmap, d(f.dal))) || 1;
          return (
            <li key={f.titolo} style={{ flexGrow: quota }} className="min-w-0 basis-0 leading-tight">
              <span className={cn("block truncate text-[11.5px] font-semibold sm:text-[12.5px]", stati[i] === "dopo" && "text-muted-foreground")}>
                {i + 1}. {f.titolo}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">{periodo(f)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function SchedaFase({ fase, numero, stato, onSpunta }: { fase: FaseRoadmap; numero: number; stato: StatoFase; onSpunta?: Spunta }) {
  const av = avanzamentoFase(fase);
  return (
    <article className={cn("grid gap-4 rounded-2xl border bg-card p-5", stato === "ora" && "border-primary/50 shadow-md", stato === "dopo" && "opacity-90")}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-bold",
              stato === "fatta" && "bg-status-active text-white",
              stato === "ora" && "bg-primary text-primary-foreground",
              stato === "dopo" && "border-2 border-line-strong text-muted-foreground",
            )}
          >
            {stato === "fatta" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : numero}
          </span>
          <div className="grid min-w-0 gap-0.5">
            <h3 className="text-[17px] leading-snug font-bold">
              Fase {numero} · {fase.titolo}
            </h3>
            <p className="text-[13px] text-muted-foreground">{periodo(fase)}</p>
          </div>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
            stato === "fatta" && "bg-status-active/15 text-status-active",
            stato === "ora" && "bg-primary text-primary-foreground",
            stato === "dopo" && "bg-muted text-muted-foreground",
          )}
        >
          {stato === "fatta" ? "Fatta" : stato === "ora" ? "Adesso" : "Dopo"}
        </span>
      </header>

      <div className="grid gap-1 rounded-xl bg-muted/60 px-4 py-3">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
          <Flag className="size-3.5" aria-hidden /> Alla fine della fase
        </p>
        <p className="text-[15px] leading-snug font-semibold">{fase.risultato}</p>
        <p className="text-[13px] leading-snug text-muted-foreground">{fase.perche}</p>
      </div>

      {fase.daDefinire ? (
        <p className="text-[14px] text-muted-foreground">Le tappe di questa fase le decidete nella prossima chiamata con Wesley.</p>
      ) : (
        <div className="grid gap-2">
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {av.tappeFatte} di {av.tappe} tappe · {av.compitiFatti} di {av.compiti} compiti
          </p>
          <ul className="grid gap-2">
            {fase.tappe.map((t, i) => (
              <li key={t.id ?? t.titolo}>
                <Tappa tappa={t} onSpunta={onSpunta} apertaAllInizio={stato === "ora" && i === fase.tappe.findIndex((x) => !x.compiti.every((c) => c.fatto))} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

function Tappa({ tappa, apertaAllInizio, onSpunta }: { tappa: TappaRoadmap; apertaAllInizio: boolean; onSpunta?: Spunta }) {
  const [aperta, setAperta] = useState(apertaAllInizio);
  const fatti = tappa.compiti.filter((c) => c.fatto).length;
  const finita = tappa.compiti.length > 0 && fatti === tappa.compiti.length;
  return (
    <div className="rounded-xl border">
      <button type="button" onClick={() => setAperta((v) => !v)} aria-expanded={aperta} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", finita ? "border-status-active bg-status-active text-white" : "border-line-strong")}>
          {finita ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
        </span>
        <span className="min-w-0 flex-1 text-[14.5px] leading-snug font-semibold">{tappa.titolo}</span>
        <span className="shrink-0 text-[12.5px] text-muted-foreground tabular-nums">
          {fatti}/{tappa.compiti.length}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", aperta && "rotate-180")} aria-hidden />
      </button>
      {aperta ? (
        <ul className="grid gap-2.5 border-t px-4 py-3">
          {tappa.compiti.map((c) => {
            const pagina = paginaArea(c.pagina);
            return (
              <li key={c.id ?? c.testo} className="flex items-start gap-2.5">
                {onSpunta && c.id ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={c.fatto}
                    aria-label={c.fatto ? "Segna come da fare" : "Segna come fatto"}
                    onClick={() => onSpunta(c.id!, !c.fatto)}
                    className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded border transition-colors", c.fatto ? "border-status-active bg-status-active text-white" : "border-line-strong hover:border-primary")}
                  >
                    {c.fatto ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
                  </button>
                ) : (
                  <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border", c.fatto ? "border-status-active bg-status-active text-white" : "border-line-strong")}>
                    {c.fatto ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
                  </span>
                )}
                <span className="grid min-w-0 gap-1.5">
                  <span className={cn("text-[14px] leading-snug", c.fatto && "text-muted-foreground line-through")}>{c.testo}</span>
                  {pagina || c.lezione || c.linkSkool ? (
                    <span className="flex flex-wrap gap-1.5">
                      {pagina ? (
                        <Link to={pagina.percorso} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[12px] font-medium text-primary hover:bg-primary/15">
                          Fallo qui: {pagina.titolo} <ArrowRight className="size-3" aria-hidden />
                        </Link>
                      ) : null}
                      {c.linkSkool ? (
                        <a href={c.linkSkool} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[12px] text-muted-foreground hover:text-foreground">
                          <PlayCircle className="size-3" aria-hidden /> Lezione su Skool
                        </a>
                      ) : c.lezione ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[12px] text-muted-foreground">
                          <PlayCircle className="size-3" aria-hidden /> Lezione su Skool
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
