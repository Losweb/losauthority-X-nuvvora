import { useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { useEliminaPezzo } from "../hooks/useMetodo";
import { eTipoPezzo, ORIGINE_PEZZO, TIPI_PEZZO, TIPO_PEZZO, type PezzoMetodo, type TipoPezzo } from "../types";
import { PezzoDialog } from "./PezzoDialog";

interface BancaMetodoProps {
  clienteId: string;
  pezzi: PezzoMetodo[];
}

/**
 * La banca del metodo: i pezzi raggruppati per tipo. Ogni pezzo si corregge (matita) o si elimina (X, con
 * conferma sullo stesso tasto); «Aggiungi un pezzo» per scriverne uno a mano. I tipi vuoti non si mostrano.
 */
export function BancaMetodo({ clienteId, pezzi }: BancaMetodoProps) {
  const elimina = useEliminaPezzo();
  const [inModifica, setInModifica] = useState<PezzoMetodo | null>(null);
  const [nuovo, setNuovo] = useState<TipoPezzo | null>(null);
  const [daEliminare, setDaEliminare] = useState<string | null>(null);
  const gruppi = TIPI_PEZZO.map((tipo) => ({ tipo, righe: pezzi.filter((p) => p.tipo === tipo) })).filter((g) => g.righe.length > 0);
  const altri = pezzi.filter((p) => !eTipoPezzo(p.tipo));

  return (
    <section aria-label="La tua banca del metodo" className="grid gap-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid gap-0.5">
          <h2 className="text-[17px] leading-tight font-bold">La tua banca</h2>
          <p className="text-[13px] text-muted-foreground">
            {pezzi.length === 0 ? "Qui compaiono i pezzi del tuo metodo man mano che li racconti." : `${pezzi.length} ${pezzi.length === 1 ? "pezzo" : "pezzi"}. Aura li usa per scrivere i tuoi video.`}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setNuovo("passo")}>
          <Plus aria-hidden /> Aggiungi un pezzo
        </Button>
      </div>

      {gruppi.map((g) => (
        <div key={g.tipo} className="grid gap-1.5 border-t pt-3.5">
          <h3 className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{TIPO_PEZZO[g.tipo].titolo}</h3>
          <ul className="grid gap-1">
            {g.righe.map((p) => (
              <li key={p.id} className="group flex items-start gap-2 rounded-lg px-2 py-1.5 -mx-2 hover:bg-surface-hover">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">{p.testo}</p>
                  <p className="text-[12px] text-muted-foreground">{ORIGINE_PEZZO[p.origine] ?? p.origine}</p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                  {daEliminare === p.id ? (
                    <Button size="sm" variant="destructive" disabled={elimina.isPending} onClick={() => elimina.mutate(p.id, { onSettled: () => setDaEliminare(null) })} onBlur={() => setDaEliminare(null)}>
                      Elimina?
                    </Button>
                  ) : (
                    <>
                      <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-foreground" aria-label="Correggi il pezzo" title="Correggi" onClick={() => setInModifica(p)}>
                        <Pencil aria-hidden />
                      </Button>
                      <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-foreground" aria-label="Elimina il pezzo" title="Elimina" onClick={() => setDaEliminare(p.id)}>
                        <X aria-hidden />
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {altri.length > 0 ? <p className="text-[13px] text-muted-foreground">{altri.length} pezzi di un tipo che questa pagina non conosce ancora.</p> : null}

      {inModifica ? <PezzoDialog clienteId={clienteId} pezzo={inModifica} onClose={() => setInModifica(null)} /> : null}
      {nuovo ? <PezzoDialog clienteId={clienteId} pezzo={null} tipoIniziale={nuovo} onClose={() => setNuovo(null)} /> : null}
    </section>
  );
}
