import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, Check, ChevronDown, History, MessageSquareQuote, Pencil, RotateCcw, X } from "lucide-react";
import { TIPOLOGIE_CONTENUTO, type TipologiaContenuto } from "@/features/contenuti";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { differenze, quotaCambiata } from "../differenze";
import { ETICHETTA_STATO_IDEA, eStatoIdea, type Idea } from "../types";
import { BottoneCopia } from "./BottoneCopia";

const BORDO_TIPOLOGIA: Record<TipologiaContenuto, string> = {
  ispirare: "border-l-status-expiring",
  intrattenere: "border-l-status-expiring",
  insegnare: "border-l-status-expiring",
  connessione: "border-l-muted-foreground/60",
  vendita: "border-l-status-active",
  content_series: "border-l-foreground",
};

function eTipologia(v: string | null): v is TipologiaContenuto {
  return v !== null && v in TIPOLOGIE_CONTENUTO;
}

/** Per confrontare hook e inizio dello script senza badare a virgolette, spazi e maiuscole. */
const normalizza = (t: string) =>
  t
    .toLowerCase()
    .replace(/[“”"«»'’.,!?…:;–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * L'hook è «la prima frase pronta da dire»: quasi sempre lo script comincia proprio con quella.
 * Si mostra a parte solo quando nello script non c'è, così la card non ripete la stessa frase due volte.
 */
function hookDaMostrare(idea: Idea): string | null {
  if (!idea.hook) return null;
  if (!idea.script) return idea.hook;
  return normalizza(idea.script).startsWith(normalizza(idea.hook)) ? null : idea.hook;
}

interface CardIdeaProps {
  idea: Idea;
  indice?: number;
  onSalva: (idea: Idea) => void;
  onScarta: (idea: Idea) => void;
  onWorkflow: (idea: Idea) => void;
  /** La matita: «modifica questo script con Aura» prima di portarlo nel Workflow. Senza, il tasto non c'è. */
  onModifica?: (idea: Idea) => void;
  /** Questa è l'idea che il cliente sta modificando adesso (la matita resta accesa). */
  inModifica?: boolean;
  occupato?: boolean;
  /** Il numero con cui Aura e il cliente la chiamano nella conversazione («Idea 3»). */
  numero?: number;
  /** Le versioni di prima (dalla più recente), quando Aura l'ha cambiata. */
  versioni?: Idea[];
  /**
   * Appena cambiata: lo script si apre intero, già nella versione nuova (Wesley, 05/12/2026: «non voglio vedere cosa
   * hai cambiato, ma già il risultato»). Le differenze si vedono solo con «Cosa è cambiato».
   */
  appenaCambiata?: boolean;
  /** «Rimetti questa» su una versione di prima. */
  onRipristina?: (versione: Idea) => void;
  /** Il cliente ha selezionato una frase dello script e vuole chiedere ad Aura proprio di quella. */
  onCita?: (idea: Idea, frase: string) => void;
}

/**
 * Una proposta di Aura: striscia colorata per tipologia, lo script in primo piano. In alto il tipo
 * e le icone (copia, matita, salva, scarta), in basso a destra «Porta nel Workflow».
 */
export function CardIdea({
  idea,
  indice = 0,
  onSalva,
  onScarta,
  onWorkflow,
  onModifica,
  inModifica = false,
  occupato = false,
  numero,
  versioni = [],
  appenaCambiata = false,
  onRipristina,
  onCita,
}: CardIdeaProps) {
  const [mostraCambi, setMostraCambi] = useState(false);
  const [aperta, setAperta] = useState(appenaCambiata);
  const [storiaAperta, setStoriaAperta] = useState(false);
  // Una modifica nuova (anche sulla stessa card già a schermo) riapre lo script intero, pulito (durante il render, niente effetti).
  const firma = appenaCambiata ? versioni.length : null;
  const [firmaVista, setFirmaVista] = useState(firma);
  if (firma !== firmaVista) {
    setFirmaVista(firma);
    if (firma !== null) {
      setMostraCambi(false);
      setAperta(true);
    }
  }
  const precedente = versioni[0] ?? null;
  const cambi = mostraCambi && precedente?.script && idea.script ? differenze(precedente.script, idea.script) : null;
  const riscritto = cambi ? quotaCambiata(cambi) > 0.5 : false;
  const tipologia = eTipologia(idea.tipologia) ? TIPOLOGIE_CONTENUTO[idea.tipologia] : null;
  const stato = eStatoIdea(idea.stato) ? idea.stato : "proposta";
  const scartata = stato === "scartata";
  const hook = hookDaMostrare(idea);
  const daCopiare = [hook, idea.script ?? (hook ? null : idea.hook)].filter(Boolean).join("\n\n");

  return (
    <article
      style={{ animationDelay: `${indice * 120}ms` }}
      aria-label={idea.titolo}
      className={cn(
        "grid gap-3 rounded-2xl border border-l-4 bg-card p-5 shadow-xs transition-[opacity,box-shadow] animate-in fade-in slide-in-from-bottom-3 fill-mode-both duration-500 motion-reduce:animate-none hover:shadow-sm",
        eTipologia(idea.tipologia) ? BORDO_TIPOLOGIA[idea.tipologia] : "border-l-border",
        scartata && "opacity-50",
        inModifica && "ring-2 ring-ring/40",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {numero ? <span className="figure text-[12px] font-medium text-muted-foreground">Idea {numero}</span> : null}
          {tipologia ? <Badge variant={tipologia.tono}>{tipologia.label}</Badge> : null}
          {stato !== "proposta" ? (
            <Badge variant={stato === "usata" ? "active" : "outline"} dot={stato === "usata"}>
              {ETICHETTA_STATO_IDEA[stato]}
            </Badge>
          ) : null}
        </div>
        <div className="-my-1 flex shrink-0 items-center gap-0.5">
          {daCopiare ? <BottoneCopia testo={daCopiare} etichetta="Copia lo script" dimensione="icon-sm" /> : null}
          {onModifica && idea.script && (stato === "proposta" || stato === "salvata") ? (
            <BottoneIcona etichetta="Modifica lo script con Aura" occupato={occupato} attivo={inModifica} onClick={() => onModifica(idea)}>
              <Pencil aria-hidden />
            </BottoneIcona>
          ) : null}
          {stato === "proposta" ? (
            <BottoneIcona etichetta="Salva l'idea" occupato={occupato} onClick={() => onSalva(idea)}>
              <Bookmark aria-hidden />
            </BottoneIcona>
          ) : null}
          {!scartata && stato !== "usata" ? (
            <BottoneIcona etichetta="Scarta idea" occupato={occupato} onClick={() => onScarta(idea)}>
              <X aria-hidden />
            </BottoneIcona>
          ) : null}
        </div>
      </div>

      {/* Lo script, in nero pieno: è la cosa da leggere. Selezionando una frase compare «Chiedi ad Aura». */}
      <ScriptCitabile attivo={!!onCita && !scartata} onCita={(frase) => onCita?.(idea, frase)}>
        {hook ? <p className="text-[15px] leading-relaxed font-medium text-foreground">{hook}</p> : null}
        {idea.script ? (
          <p className={cn("text-[15px] leading-relaxed whitespace-pre-wrap text-foreground", !aperta && "line-clamp-6")}>
            {cambi
              ? cambi.map((p, i) =>
                  p.tipo === "uguale" ? (
                    <span key={i}>{p.testo}</span>
                  ) : p.tipo === "nuovo" ? (
                    <mark key={i} className="rounded-[3px] bg-status-active-soft text-foreground [box-decoration-break:clone]">
                      {p.testo}
                    </mark>
                  ) : riscritto ? null : (
                    <span key={i}>
                      <del className="text-muted-foreground decoration-1">{p.testo.trimEnd()}</del>
                      {cambi[i + 1]?.tipo === "nuovo" ? " " : (p.testo.match(/\s+$/)?.[0] ?? null)}
                    </span>
                  ),
                )
              : idea.script}
          </p>
        ) : null}
      </ScriptCitabile>

      {precedente ? (
        <div className="grid gap-2 border-t border-border-faint pt-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <span className="figure text-muted-foreground">Versione {versioni.length + 1}</span>
            {precedente.script && idea.script ? (
              <button type="button" onClick={() => setMostraCambi((v) => !v)} aria-pressed={mostraCambi} className={LINK_PICCOLO}>
                {mostraCambi ? "Nascondi cosa è cambiato" : "Cosa è cambiato"}
              </button>
            ) : null}
            <button type="button" onClick={() => setStoriaAperta((v) => !v)} aria-expanded={storiaAperta} className={LINK_PICCOLO}>
              <History className="size-3.5" aria-hidden />
              {versioni.length === 1 ? "Versione precedente" : `Versioni precedenti (${versioni.length})`}
            </button>
          </div>
          {storiaAperta ? (
            <ol className="grid gap-2">
              {versioni.map((v, i) => (
                <li key={v.id} className="grid gap-2 rounded-xl border border-border-faint bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="figure text-[12px] font-medium text-muted-foreground">Versione {versioni.length - i}</span>
                    <div className="flex items-center gap-1">
                      <BottoneCopia testo={[v.hook && v.script && !v.script.startsWith(v.hook) ? v.hook : null, v.script ?? v.hook].filter(Boolean).join("\n\n")} etichetta="Copia questa versione" />
                      {onRipristina && stato !== "usata" ? (
                        <Button size="xs" variant="outline" disabled={occupato} onClick={() => onRipristina(v)}>
                          <RotateCcw aria-hidden /> Rimetti questa
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-muted-foreground">{v.script ?? v.hook}</p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {idea.script ? (
          <button
            type="button"
            onClick={() => setAperta((v) => !v)}
            className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline pointer-coarse:-my-2.5 pointer-coarse:py-2.5"
          >
            {aperta ? "Riduci" : "Leggi tutto lo script"}
            <ChevronDown className={cn("size-3.5 transition-transform", aperta && "rotate-180")} aria-hidden />
          </button>
        ) : (
          <span />
        )}
        {scartata ? null : stato === "usata" ? (
          <Button size="sm" variant="outline" render={<Link to="/area/workflow" />}>
            <Check aria-hidden /> Apri il Workflow
          </Button>
        ) : (
          <Button size="sm" disabled={occupato} onClick={() => onWorkflow(idea)}>
            Porta nel Workflow <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </article>
  );
}

const LINK_PICCOLO =
  "inline-flex items-center gap-1 font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline pointer-coarse:-my-2 pointer-coarse:py-2";

/**
 * Lo script con «Chiedi ad Aura» sulla frase selezionata (05/12/2026): come citare un pezzo a Claude. Il tasto
 * compare sopra la selezione; il clic la manda nel campo di Aura tra «» con la matita su questa idea.
 */
function ScriptCitabile({ attivo, onCita, children }: { attivo: boolean; onCita: (frase: string) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scelta, setScelta] = useState<{ frase: string; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!attivo) return;
    function guarda() {
      const sel = window.getSelection();
      const box = ref.current;
      if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !box) return setScelta(null);
      const range = sel.getRangeAt(0);
      if (!box.contains(range.commonAncestorContainer)) return setScelta(null);
      const frase = sel.toString().replace(/\s+/g, " ").trim();
      if (frase.length < 3) return setScelta(null);
      const r = range.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      setScelta({ frase: frase.slice(0, 600), x: Math.min(Math.max(r.left - b.left + r.width / 2, 70), b.width - 70), y: r.top - b.top });
    }
    document.addEventListener("selectionchange", guarda);
    return () => document.removeEventListener("selectionchange", guarda);
  }, [attivo]);
  function cita() {
    if (!scelta) return;
    onCita(scelta.frase);
    window.getSelection()?.removeAllRanges();
    setScelta(null);
  }
  return (
    <div ref={ref} className="relative grid gap-2">
      {children}
      {scelta ? (
        <Button
          size="xs"
          className="absolute z-10 -translate-x-1/2 -translate-y-full shadow-md"
          style={{ left: scelta.x, top: scelta.y - 6 }}
          // Si agisce già alla pressione: al rilascio la selezione (e con lei il tasto) potrebbe essere sparita.
          // onClick resta per la tastiera (detail = 0).
          onPointerDown={(e) => {
            e.preventDefault();
            cita();
          }}
          onClick={(e) => {
            if (e.detail === 0) cita();
          }}
        >
          <MessageSquareQuote aria-hidden /> Chiedi ad Aura
        </Button>
      ) : null}
    </div>
  );
}

function BottoneIcona({ etichetta, occupato, attivo = false, onClick, children }: { etichetta: string; occupato: boolean; attivo?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button size="icon-sm" variant="ghost" className={cn("text-muted-foreground hover:text-foreground", attivo && "bg-muted text-foreground")} aria-label={etichetta} aria-pressed={attivo || undefined} title={etichetta} disabled={occupato} onClick={onClick}>
      {children}
    </Button>
  );
}
