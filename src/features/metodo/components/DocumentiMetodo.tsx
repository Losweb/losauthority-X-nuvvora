import { useRef } from "react";
import { FileText, Loader2, RotateCcw, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { motivoDocumentoNonValido, useCaricaDocumento, useEliminaDocumento, useRileggiDocumento } from "../hooks/useMetodo";
import { MAX_DOCUMENTI, type DocumentoMetodo } from "../types";

interface DocumentiMetodoProps {
  clienteId: string;
  documenti: DocumentoMetodo[];
}

function statoTesto(d: DocumentoMetodo): string {
  if (d.stato === "da_leggere" || d.stato === "in_corso") return "Aura lo sta leggendo: può volerci un minuto o due.";
  if (d.stato === "letto") return d.pezzi_trovati > 0 ? `Letto: ${d.pezzi_trovati} ${d.pezzi_trovati === 1 ? "pezzo" : "pezzi"} nella banca.` : (d.errore ?? "Letto: niente di nuovo sul tuo modo di lavorare.");
  return d.errore ?? "Non sono riuscita a leggerlo.";
}

/**
 * «Hai già un documento?»: il cliente carica un PDF o un file di testo che spiega come lavora (una dispensa,
 * un programma, degli appunti) e Aura ne ricava i pezzi della banca. Il file resta nel suo spazio privato.
 */
export function DocumentiMetodo({ clienteId, documenti }: DocumentiMetodoProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const carica = useCaricaDocumento(clienteId);
  const rileggi = useRileggiDocumento();
  const elimina = useEliminaDocumento();
  const pieno = documenti.length >= MAX_DOCUMENTI;

  function scelto(file: File | undefined) {
    if (!file) return;
    const motivo = motivoDocumentoNonValido(file);
    if (motivo) {
      toast.error("Documento non caricato", { description: motivo });
      return;
    }
    carica.mutate(file);
  }

  return (
    <section aria-label="Documenti sul tuo metodo" className="grid gap-3 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid gap-0.5">
          <h2 className="text-[17px] leading-tight font-bold">Hai già un documento?</h2>
          <p className="text-[13px] text-muted-foreground">Una dispensa, un programma, degli appunti: caricalo in PDF o testo e Aura ne ricava i pezzi.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            scelto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button size="sm" variant="outline" disabled={carica.isPending || pieno} onClick={() => inputRef.current?.click()}>
          {carica.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Upload aria-hidden />}
          {carica.isPending ? "Aura sta leggendo…" : "Carica un documento"}
        </Button>
      </div>
      {pieno ? <p className="text-[13px] text-muted-foreground">Hai raggiunto i {MAX_DOCUMENTI} documenti: eliminane uno per caricarne un altro (i pezzi restano nella banca).</p> : null}

      {documenti.length > 0 ? (
        <ul className="grid gap-1.5 border-t pt-3">
          {documenti.map((d) => {
            const leggendo = d.stato === "da_leggere" || d.stato === "in_corso";
            const fallito = d.stato === "errore";
            return (
              <li key={d.id} className="flex items-start gap-2.5">
                {leggendo ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden /> : <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-foreground">{d.nome}</p>
                  <p className="text-[13px] text-muted-foreground">{statoTesto(d)}</p>
                </div>
                {fallito ? (
                  <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-foreground" aria-label="Rileggi il documento" title="Riprova" disabled={rileggi.isPending} onClick={() => rileggi.mutate(d.id)}>
                    <RotateCcw aria-hidden />
                  </Button>
                ) : null}
                <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-foreground" aria-label="Elimina il documento" title="Elimina il documento (i pezzi restano)" disabled={leggendo || elimina.isPending} onClick={() => elimina.mutate(d)}>
                  <X aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
