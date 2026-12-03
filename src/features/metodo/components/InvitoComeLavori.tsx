import { ArrowRight, MessagesSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { usePezziMetodo } from "../hooks/useMetodo";
import { LINK_COME_LAVORI } from "../types";

/**
 * Dentro la fase Offerta: la porta verso «Spiegami come lavori». Dice quanti pezzi ha già la banca,
 * così il cliente capisce che è una cosa che cresce e che Aura usa.
 */
export function InvitoComeLavori({ clienteId }: { clienteId: string }) {
  const pezzi = usePezziMetodo(clienteId);
  const n = pezzi.data?.length ?? 0;
  return (
    <Link to={LINK_COME_LAVORI} className="flex items-center gap-3.5 rounded-2xl border border-foreground/25 bg-card p-4 transition-colors hover:bg-surface-hover">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground">
        <MessagesSquare className="size-5" aria-hidden />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-[15px] leading-tight font-semibold text-foreground">Spiegami come lavori</span>
        <span className="text-[13px] leading-snug text-muted-foreground">
          {n === 0
            ? "Racconta ad Aura il tuo metodo, o carica un documento: i tuoi video useranno i tuoi passi veri."
            : `${n} ${n === 1 ? "pezzo" : "pezzi"} nella tua banca del metodo. Aggiungine altri quando vuoi.`}
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
