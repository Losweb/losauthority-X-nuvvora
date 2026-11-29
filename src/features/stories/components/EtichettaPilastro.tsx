import { NOME_PILASTRO, type Pilastro } from "@stories-forma/forma";
import { cn } from "@/lib/utils";
import { COLORE_PILASTRO } from "../pilastri";

/** Il pilastro di una storia o di un set: pallino del suo colore e nome (29/11/2026). */
export function EtichettaPilastro({ pilastro, prefisso, className }: { pilastro: Pilastro; prefisso?: string; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full border bg-card px-2 py-px text-[11.5px] font-semibold", className)}>
      <span className={cn("size-2 rounded-full", COLORE_PILASTRO[pilastro])} aria-hidden />
      {prefisso ? `${prefisso} ` : ""}
      {NOME_PILASTRO[pilastro]}
    </span>
  );
}
