import { useState } from "react";
import { Check, ChevronsUpDown, GalleryHorizontalEnd, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { cn } from "@/lib/utils";
import type { RigaPiano } from "../hooks/usePianoStories";
import { nomePiano, quandoPiano } from "../nomePiano";

/** Sotto il nome: la promessa; la data solo se il nome è stato scelto (se no c'è già nel nome). */
function sottotitolo(p: RigaPiano, piani: RigaPiano[]) {
  const promessa = p.contenuto.promessa ?? "";
  if (!p.nome?.trim()) return promessa || quandoPiano(p, piani);
  return [quandoPiano(p, piani), promessa].filter(Boolean).join(" · ");
}

interface Props {
  /** I piani pronti, il più recente per primo. */
  piani: RigaPiano[];
  apertoId: string;
  /** Aura sta scrivendo: niente rinomina, elimina o nuova settimana. */
  bloccato: boolean;
  onApri: (id: string) => void;
  onRinomina: (p: RigaPiano) => void;
  onElimina: (p: RigaPiano) => void;
  onNuova: () => void;
}

/**
 * Le settimane del cliente (29/11/2026, pedido de Wesley: «tre puntini con Rinomina ed Elimina, e un
 * elenco che regga quando i piani sono tanti»). A schermo c'è solo la settimana aperta; al clic si
 * apre l'elenco di tutte, una riga ciascuna con nome, data e promessa, e il suo menu «⋯».
 */
export function ScegliSettimana({ piani, apertoId, bloccato, onApri, onRinomina, onElimina, onNuova }: Props) {
  const [aperto, setAperto] = useState(false);
  const corrente = piani.find((p) => p.id === apertoId) ?? piani[0];
  if (!corrente) return null;

  const chiudiE = (fai: () => void) => () => {
    setAperto(false);
    fai();
  };

  return (
    <Popover open={aperto} onOpenChange={setAperto}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="flex w-full max-w-[560px] items-center gap-3 rounded-xl border bg-card/70 px-4 py-2.5 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          />
        }
      >
        <GalleryHorizontalEnd className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
          <span className="text-[12px] text-muted-foreground">{piani.length > 1 ? `Le tue settimane · ${piani.length}` : "La tua settimana"}</span>
          <span className="truncate text-[15px] font-semibold">{nomePiano(corrente, piani)}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] gap-0 p-0">
        <p className="px-4 pt-3 pb-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Le tue settimane</p>
        <ul className="grid max-h-[min(60vh,26rem)] gap-0.5 overflow-y-auto px-1.5 pb-1.5">
          {piani.map((p) => {
            const attivo = p.id === corrente.id;
            const nome = nomePiano(p, piani);
            return (
              <li key={p.id} className={cn("flex items-center gap-1 rounded-lg pr-1", attivo ? "bg-muted" : "hover:bg-muted/60")}>
                <button type="button" aria-current={attivo ? "true" : undefined} className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-0.5 rounded-lg px-2.5 py-2 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" onClick={chiudiE(() => onApri(p.id))}>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[14px] font-semibold">{nome}</span>
                    {attivo ? <Check className="size-3.5 shrink-0" aria-label="aperta" /> : null}
                  </span>
                  <span className="truncate text-[12.5px] text-muted-foreground">{sottotitolo(p, piani)}</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Azioni per ${nome}`} disabled={bloccato} className="text-muted-foreground" />}>
                    <MoreHorizontal aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-40">
                    <DropdownMenuItem className="gap-2 py-2" onClick={chiudiE(() => onRinomina(p))}>
                      <Pencil aria-hidden /> Rinomina
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" className="gap-2 py-2" onClick={chiudiE(() => onElimina(p))}>
                      <Trash2 aria-hidden /> Elimina
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
        <div className="grid gap-1 border-t p-1.5">
          <Button variant="ghost" className="justify-start" disabled={bloccato} onClick={chiudiE(onNuova)}>
            <Plus aria-hidden /> Nuova settimana
          </Button>
          <p className="px-2.5 pb-1.5 text-[12px] text-muted-foreground">Restano le ultime 12 settimane: quando ne crei una in più, la più vecchia si cancella.</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
