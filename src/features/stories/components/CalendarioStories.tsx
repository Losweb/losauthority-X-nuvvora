import { useMemo, useState, type DragEvent } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { it } from "date-fns/locale";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { ETICHETTA_STATO_STORIA, type GiornoCalendarioStories, type StatoStoria } from "../calendario";

const LUNEDI = { weekStartsOn: 1 } as const;
const ISO = "yyyy-MM-dd";
/** Il pallino dello stato: grigio da girare, ocra pronta, salvia pubblicata (gli stessi toni del calendario dei video). */
const PUNTO: Record<StatoStoria, string> = { da_fare: "bg-muted-foreground/60", pronta: "bg-status-expiring", pubblicata: "bg-status-active" };

/** Le storie di un giorno dentro il calendario: titolo, quante sono e per chi, lo stato. Si trascina e si apre. */
function ChipStories({ g, onApri, trascinabile = true }: { g: GiornoCalendarioStories; onApri: (g: GiornoCalendarioStories) => void; trascinabile?: boolean }) {
  function handleDragStart(e: DragEvent<HTMLButtonElement>) {
    e.dataTransfer.setData("text/plain", g.id);
    e.dataTransfer.effectAllowed = "move";
  }
  return (
    <button
      type="button"
      draggable={trascinabile}
      onDragStart={handleDragStart}
      onClick={() => onApri(g)}
      title={`${g.titolo} · ${ETICHETTA_STATO_STORIA[g.stato]}`}
      className={cn(
        "grid w-full min-w-0 grid-cols-[minmax(0,1fr)] justify-items-start gap-1 rounded-lg bg-muted px-2 py-1.5 text-left transition-[filter] hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:brightness-110",
        trascinabile && "cursor-grab active:cursor-grabbing",
        g.stato === "pubblicata" && "opacity-70",
      )}
    >
      <span className="block w-full truncate text-[13px] leading-snug font-semibold">{g.titolo}</span>
      <span className="block w-full truncate text-[12px] text-muted-foreground">
        {g.storie.length} {g.storie.length === 1 ? "storia" : "storie"}
        {g.per ? ` · per ${g.per}` : ""}
      </span>
      <span className="inline-flex h-5 max-w-full items-center gap-1.5 rounded-full bg-background/70 px-2 text-[12px] leading-none font-medium">
        <span className={cn("inline-block size-2 shrink-0 rounded-full", PUNTO[g.stato])} aria-hidden />
        <span className="truncate">{ETICHETTA_STATO_STORIA[g.stato]}</span>
      </span>
    </button>
  );
}

interface CalendarioStoriesProps {
  giorni: GiornoCalendarioStories[];
  onApri: (g: GiornoCalendarioStories) => void;
  /** Nuova data ("YYYY-MM-DD") dopo un trascinamento. */
  onSposta: (id: string, data: string) => void;
}

/**
 * Il calendario delle stories (29/11/2026): vista mensile come quella dei video, con le storie
 * di ogni giorno in una card che si apre e si trascina su un altro giorno. Sul telefono, l'elenco
 * dei giorni del mese che hanno storie. Le storie arrivano dal Piano Stories.
 */
export function CalendarioStories({ giorni, onApri, onSposta }: CalendarioStoriesProps) {
  const [mese, setMese] = useState(() => startOfMonth(giorni.length ? parseISO(giorni.find((g) => g.data >= format(new Date(), ISO))?.data ?? giorni[giorni.length - 1].data) : new Date()));
  const [sopra, setSopra] = useState<string | null>(null);

  const celle = useMemo(() => eachDayOfInterval({ start: startOfWeek(mese, LUNEDI), end: endOfWeek(endOfMonth(mese), LUNEDI) }), [mese]);
  const perGiorno = useMemo(() => {
    const mappa = new Map<string, GiornoCalendarioStories[]>();
    for (const g of giorni) mappa.set(g.data, [...(mappa.get(g.data) ?? []), g]);
    return mappa;
  }, [giorni]);
  const delMese = useMemo(() => giorni.filter((g) => isSameMonth(parseISO(g.data), mese)), [giorni, mese]);

  function rilascia(e: DragEvent<HTMLElement>, data: string) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    const attuale = giorni.find((g) => g.id === id);
    if (attuale && attuale.data !== data) onSposta(id, data);
    setSopra(null);
  }

  if (giorni.length === 0) {
    return (
      <section className="grid max-w-[680px] gap-4 rounded-2xl border bg-card/70 p-6 md:p-8">
        <div className="grid gap-2">
          <h3 className="text-[20px] leading-tight font-bold">Ancora nessuna storia nel calendario</h3>
          <p className="text-[15px] leading-relaxed text-muted-foreground">Le storie arrivano dal Piano Stories: quando un piano ti convince, premi «Porta nel calendario» e scegli la settimana. Qui le ritrovi giorno per giorno.</p>
        </div>
        <Link to="/area/piano-stories" className={cn(buttonVariants({ size: "lg" }), "justify-self-start")}>
          Vai al Piano Stories <ArrowRight aria-hidden />
        </Link>
      </section>
    );
  }

  return (
    <section aria-label="Calendario delle stories" className="grid gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-2xl font-semibold capitalize">{format(mese, "LLLL yyyy", { locale: it })}</h3>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={() => setMese(startOfMonth(new Date()))}>
            Oggi
          </Button>
          <Button size="icon" variant="outline" aria-label="Mese precedente" onClick={() => setMese((m) => addMonths(m, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <Button size="icon" variant="outline" aria-label="Mese successivo" onClick={() => setMese((m) => addMonths(m, 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </header>

      {/* Telefono: i giorni del mese che hanno storie, uno sotto l'altro. La data si cambia dalla scheda. */}
      <div className="grid gap-3 md:hidden">
        {delMese.length === 0 ? <p className="text-[14px] text-muted-foreground">Nessuna storia in questo mese.</p> : null}
        {delMese.map((g) => (
          <div key={g.id} className="grid gap-1">
            <p className="text-[12px] font-semibold text-muted-foreground capitalize">{format(parseISO(g.data), "EEEE d MMMM", { locale: it })}</p>
            <ChipStories g={g} onApri={onApri} trascinabile={false} />
          </div>
        ))}
      </div>

      <div className="hidden md:block md:overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border">
          {celle.slice(0, 7).map((g) => (
            <div key={g.toISOString()} className="eyebrow bg-muted px-2 py-1.5 text-center text-[12px]">
              {format(g, "EEE", { locale: it })}
            </div>
          ))}
          {celle.map((g) => {
            const chiave = format(g, ISO);
            const nelMese = isSameMonth(g, mese);
            const lista = perGiorno.get(chiave) ?? [];
            return (
              <div
                key={chiave}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (sopra !== chiave) setSopra(chiave);
                }}
                onDragLeave={() => setSopra((s) => (s === chiave ? null : s))}
                onDrop={(e) => rilascia(e, chiave)}
                className={cn("flex min-h-28 flex-col gap-1 p-1.5 transition-colors", nelMese ? "bg-card" : "bg-muted/40 text-muted-foreground", sopra === chiave && "bg-sidebar-accent")}
              >
                <span className={cn("figure self-end text-[12px] leading-none", isToday(g) && "rounded-full bg-primary px-1.5 py-1 text-primary-foreground")}>{format(g, "d")}</span>
                {lista.map((x) => (
                  <ChipStories key={x.id} g={x} onApri={onApri} />
                ))}
                {sopra === chiave && lista.length === 0 ? <p className="rounded-md border border-dashed border-primary/50 px-1 py-2 text-center text-xs text-muted-foreground">Rilascia qui</p> : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
