import { useEffect, useState, type KeyboardEvent } from "react";
import { ArrowUp, Mic, Palette, Pencil, Square, X } from "lucide-react";
import { useDettatura } from "@/shared/hooks/useDettatura";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import type { Stile } from "../types";
import { MenuPiu } from "./MenuPiu";
import { MenuStili } from "./MenuStili";

interface ComposerAuraProps {
  inAttesa: boolean;
  onInvia: (testo: string) => void;
  /** Tasto stop al posto di «Invia» mentre Aura lavora: senza, durante l'attesa resta «Invia» disabilitato. */
  onFerma?: () => void;
  /** Testo da inserire dall'esterno (spunti). */
  suggerito?: string;
  onSuggeritoUsato?: () => void;
  /** Stili pronti del cliente: si richiamano scrivendo "/". */
  stili?: Stile[];
  stileScelto?: Stile | null;
  onStileChange?: (stile: Stile | null) => void;
  /** La matita di Idea Script: l'idea su cui si sta lavorando, es. «Idea 3 · Il guinzaglio» (etichetta sopra la barra; dal 05/12/2026 resta accesa finché il cliente non la chiude). */
  inModifica?: string | null;
  onAnnullaModifica?: () => void;
  /** Testo guida del campo quando è vuoto (default: quello di Crea idee). */
  placeholder?: string;
  /** Non più usato (29/11/2026): la barra non ha più la sfera di Aura. Resta per non toccare le pagine. */
  auraViva?: boolean;
  /** Mette il cursore nel campo appena compare (solo con il mouse: sul telefono non apre la tastiera). */
  focusAllApertura?: boolean;
  className?: string;
}

const PLACEHOLDER_IDEE = "Di cosa parla il tuo video?";

/**
 * Il contenitore del composer nelle pagine chat (Crea idee, Wesley Coach). Da md la pagina ha altezza
 * fissa e il composer sta in fondo da solo; sul telefono scorre la pagina e il composer resta incollato
 * al fondo dello schermo, con lo sfondo che sfuma sopra i messaggi che gli passano dietro.
 */
export const BARRA_COMPOSER =
  "sticky bottom-0 z-10 shrink-0 bg-linear-to-t from-background from-70% to-transparent pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:z-auto md:bg-none md:pb-0";

/** La X delle chip: sul touch l'area di tocco arriva a 36px senza cambiare l'altezza della chip. */
const X_CHIP =
  "rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:-my-[11px] pointer-coarse:-mr-1 pointer-coarse:p-[11px]";

const MAX = 4000;

/** "/" all'inizio, senza a capo → il testo dopo la barra è la ricerca tra gli stili. */
function queryComando(testo: string): string | null {
  if (!testo.startsWith("/") || testo.includes("\n")) return null;
  return testo.slice(1).trim().toLowerCase();
}

/**
 * Il campo per scrivere ad Aura: UNA sola barra come su Claude (29/11/2026, Wesley: «troppo testo nella
 * barra della chat, guarda Claude: solo una barra»). A sinistra «+» (MenuPiu: lo stile), al centro il testo
 * che cresce mentre si scrive, a destra microfono e invio (o stop mentre Aura risponde). Niente scritte di
 * aiuto: Invio manda, Shift+Invio va a capo, "/" richiama uno stile come prima. Lo stile scelto compare
 * come etichetta sopra la barra. La sfera di Aura non sta più qui: Aura compare nei messaggi e mentre pensa.
 */
export function ComposerAura({
  inAttesa,
  onInvia,
  onFerma,
  suggerito,
  onSuggeritoUsato,
  stili = [],
  stileScelto = null,
  onStileChange,
  inModifica = null,
  onAnnullaModifica,
  placeholder = PLACEHOLDER_IDEE,
  focusAllApertura = false,
  className,
}: ComposerAuraProps) {
  useEffect(() => {
    if (focusAllApertura && window.matchMedia("(pointer: fine)").matches) document.getElementById("composer-aura")?.focus({ preventScroll: true });
  }, [focusAllApertura]);
  const [testo, setTesto] = useState("");
  const [attiva, setAttiva] = useState(0);
  // Come su Claude: finché il testo sta in una riga è tutto in una barra; quando va a capo il testo prende
  // tutta la larghezza sopra e i tasti scendono sotto. Torna a una riga quando il campo si svuota.
  const [aCapoScelto, setACapo] = useState(false);
  const aCapo = aCapoScelto && testo.length > 0;
  const dettatura = useDettatura((t) => {
    setTesto(t.slice(0, MAX));
    if (t.length > 40) setACapo(true);
  });
  const fermaDettatura = dettatura.ferma;

  // Quando Aura comincia a rispondere la dettatura si ferma.
  useEffect(() => {
    if (inAttesa) fermaDettatura();
  }, [inAttesa, fermaDettatura]);

  // Il testo suggerito entra nel campo durante il render; il genitore si avvisa dopo (mai mentre si disegna).
  if (suggerito && testo !== suggerito) setTesto(suggerito);
  useEffect(() => {
    if (suggerito) onSuggeritoUsato?.();
  }, [suggerito, onSuggeritoUsato]);

  const query = onStileChange ? queryComando(testo) : null;
  const pronti = stili.filter((s) => s.stato === "pronta");
  const voci = query === null ? [] : pronti.filter((s) => `${s.titolo} ${s.descrizione ?? ""}`.toLowerCase().includes(query));
  const menuAperto = query !== null;
  const indiceAttivo = Math.min(attiva, Math.max(voci.length - 1, 0));
  const testoGuida = inAttesa
    ? "Aura sta pensando…"
    : inModifica
      ? "Cosa cambio o cosa vuoi sapere di questo script?"
      : stileScelto
        ? "Di cosa parla il video?"
        : placeholder;

  function scegli(s: Stile) {
    onStileChange?.(s);
    setTesto("");
    setAttiva(0);
  }

  function invia() {
    const t = testo.trim();
    if (t.length < 3 || inAttesa || menuAperto) return;
    dettatura.ferma();
    onInvia(t);
    setTesto("");
    setACapo(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (menuAperto) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setAttiva((i) => Math.min(i + 1, Math.max(voci.length - 1, 0)));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setAttiva((i) => Math.max(i - 1, 0));
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (voci[indiceAttivo]) scegli(voci[indiceAttivo]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setTesto("");
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      invia();
    }
  }

  return (
    // grid-cols-[minmax(0,1fr)]: la barra non si allarga mai oltre lo spazio che ha (il testo guida è su una riga).
    <div className={cn("relative grid grid-cols-[minmax(0,1fr)] gap-2", className)}>
      {menuAperto ? (
        <MenuStili voci={voci} query={query ?? ""} attiva={indiceAttivo} onScegli={scegli} onPassaSopra={setAttiva} nessunoStile={pronti.length === 0} />
      ) : null}

      {inModifica ? (
        <span className="inline-flex h-8 max-w-full items-center gap-2 justify-self-start rounded-full border border-line bg-card py-0 pr-1 pl-3 text-[13px] font-medium text-foreground">
          <Pencil className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">
            <span className="text-muted-foreground">Lavoriamo su · </span>
            {inModifica}
          </span>
          <button type="button" aria-label="Smetti di lavorare su questa idea" disabled={inAttesa} onClick={() => onAnnullaModifica?.()} className={X_CHIP}>
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ) : null}

      {stileScelto && !inModifica ? (
        <span className="inline-flex h-8 max-w-full items-center gap-2 justify-self-start rounded-full border border-line bg-card py-0 pr-1 pl-3 text-[13px] font-medium text-foreground">
          <Palette className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">
            <span className="text-muted-foreground">Stile · </span>
            {stileScelto.titolo}
          </span>
          <button type="button" aria-label="Togli lo stile" disabled={inAttesa} onClick={() => onStileChange?.(null)} className={X_CHIP}>
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ) : null}

      <div className={cn("flex items-end gap-1.5 rounded-[26px] border border-line bg-surface-input p-1.5 shadow-xs focus-within:ring-2 focus-within:ring-ring/30", aCapo && "flex-wrap rounded-2xl")}>
        {onStileChange ? <MenuPiu stili={pronti} stileScelto={stileScelto} onScegli={(st) => onStileChange(st)} disabilitato={inAttesa} /> : null}
        {aCapo ? <span className="flex-1" aria-hidden /> : null}
        <label className="sr-only" htmlFor="composer-aura">
          Scrivi ad Aura
        </label>
        <textarea
          id="composer-aura"
          value={testo}
          maxLength={MAX}
          disabled={inAttesa}
          onChange={(e) => {
            setTesto(e.target.value);
            setAttiva(0);
            const v = e.target.value;
            setACapo(v ? aCapoScelto || v.includes("\n") || e.target.scrollHeight > 52 : false);
          }}
          onKeyDown={onKeyDown}
          rows={1}
          role={menuAperto ? "combobox" : undefined}
          aria-expanded={menuAperto || undefined}
          aria-controls={menuAperto ? "menu-stili" : undefined}
          placeholder={testoGuida}
          className={cn(
            "field-sizing-content max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60 md:text-sm md:leading-6 pointer-coarse:min-h-11 pointer-coarse:py-2.5",
            !onStileChange && "pl-2.5",
            aCapo && "order-first basis-full px-2.5",
          )}
        />
        {dettatura.supportata ? (
          <Button
            size="icon"
            variant={dettatura.attiva ? "default" : "ghost"}
            aria-label={dettatura.attiva ? "Smetti di dettare" : "Detta il messaggio"}
            title={dettatura.attiva ? "Smetti di dettare" : "Detta il messaggio"}
            aria-pressed={dettatura.attiva}
            disabled={inAttesa}
            className={cn("rounded-full", dettatura.attiva ? "animate-pulse" : "text-muted-foreground")}
            onClick={() => (dettatura.attiva ? dettatura.ferma() : dettatura.avvia(testo))}
          >
            <Mic aria-hidden />
          </Button>
        ) : null}
        {inAttesa && onFerma ? (
          <Button size="icon" className="rounded-full" aria-label="Ferma Aura" title="Ferma Aura" onClick={onFerma}>
            <Square className="fill-current" aria-hidden />
          </Button>
        ) : (
          <Button size="icon" className="rounded-full" aria-label="Invia ad Aura" disabled={inAttesa || menuAperto || testo.trim().length < 3} onClick={invia}>
            <ArrowUp aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
