import { Link } from "react-router-dom";
import { ArrowRight, FileText, Layers, Star } from "lucide-react";
import { NOME_LAVORO, type Serie } from "@serie-forma/forma";
import { PensieroAura, linkCreaIdee } from "@/features/idee";
import { COLORE_PILASTRO } from "@/features/stories";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";

const FATICA: Record<Serie["fatica"], string> = { bassa: "Poca fatica", media: "Fatica media", alta: "Tanta fatica" };

export function EtichetteLavoro({ lavori }: { lavori: Serie["lavori"] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {lavori.map((l) => (
        <span key={l} className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[12px] font-medium">
          <span className={cn("size-2 rounded-full", COLORE_PILASTRO[l])} aria-hidden />
          {NOME_LAVORO[l]}
        </span>
      ))}
    </span>
  );
}

interface Props {
  s: Serie;
  /** Tra le serie da cui partire nel primo mese. */
  partenza: boolean;
  /** Aura sta scrivendo la scheda di QUESTA serie. */
  scrive: boolean;
  /** Aura sta scrivendo un'altra scheda (o crea uno stile): i tasti aspettano. */
  occupato: boolean;
  onScheda: () => void;
  onApri: () => void;
  onStile: () => void;
}

/**
 * Una serie del gruppo (30/11/2026): nome, il gioco, il lavoro (valore, connessione, vendita), cosa
 * pensa chi guarda. Poi i passi: «Scrivi la scheda» → «Apri la scheda» → «Usa come stile» → «Scrivi
 * una puntata» in Idea Script.
 */
export function CardSerie({ s, partenza, scrive, occupato, onScheda, onApri, onStile }: Props) {
  return (
    <article className={cn("grid content-start gap-3 rounded-2xl border bg-card p-4 md:p-5", partenza && "ring-2 ring-foreground/15")}>
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <EtichetteLavoro lavori={s.lavori} />
          {partenza ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[12px] font-medium text-background">
              <Star className="size-3" aria-hidden /> Primo mese
            </span>
          ) : null}
        </div>
        <h3 className="font-display text-[22px] leading-tight font-semibold">{s.nome}</h3>
      </header>
      <p className="text-[15px] leading-relaxed">{s.gioco}</p>
      {s.pensa ? <p className="border-l-2 pl-3 text-[14px] leading-snug text-muted-foreground italic">{s.pensa}</p> : null}
      <dl className="grid gap-1 text-[13px] text-muted-foreground">
        {s.a_chi ? (
          <div className="flex gap-1.5">
            <dt className="font-medium text-foreground">A chi parla:</dt>
            <dd>{s.a_chi}</dd>
          </div>
        ) : null}
        {s.dove ? (
          <div className="flex gap-1.5">
            <dt className="font-medium text-foreground">Si gira:</dt>
            <dd>{s.dove}</dd>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-x-3">
          {s.angolo ? <span>Angolo: {s.angolo}</span> : null}
          <span>{FATICA[s.fatica]}</span>
        </div>
      </dl>
      <div className="mt-1 flex flex-wrap gap-2 border-t pt-3">
        {scrive ? (
          <PensieroAura fasi={["Rileggo la serie e il tuo materiale", "Scelgo cosa resta fisso e cosa cambia", "Scrivo la scaletta e le prime puntate"]} stima="Circa un minuto." intervalloMs={18000} />
        ) : s.scheda ? (
          <>
            <Button size="sm" onClick={onApri}>
              <FileText aria-hidden /> Apri la scheda
            </Button>
            {s.stile_id ? (
              <Link to={linkCreaIdee(s.stile_id)} className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-[13px] font-medium hover:bg-surface pointer-coarse:h-10">
                Scrivi una puntata <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : (
              <Button size="sm" variant="outline" disabled={occupato} onClick={onStile}>
                <Layers aria-hidden /> Usa come stile
              </Button>
            )}
          </>
        ) : (
          <Button size="sm" variant="outline" disabled={occupato} onClick={onScheda}>
            <FileText aria-hidden /> Scrivi la scheda completa
          </Button>
        )}
      </div>
    </article>
  );
}
