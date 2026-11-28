import { useState } from "react";
import { esPdf, PDF_MAX_BYTES } from "@/features/fatture";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { euroContratto, oggiInItalia } from "@contratti/documento.ts";
import { useSegnaPagato } from "../../hooks/useContrattoAzioni";

/** «1.500,50» / «1500.5» → 1500.5; null se non è un importo valido (> 0, max due decimali). */
function leggiImporto(testo: string): number | null {
  const pulito = testo.replace(/[€\s]/g, "");
  // Con la virgola i punti sono migliaia (1.500,50); senza, «1.500» è migliaia e «1500.5» è un decimale.
  const normale = pulito.includes(",") ? pulito.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(pulito) ? pulito.replace(/\./g, "") : pulito;
  if (!/^\d+(\.\d{1,2})?$/.test(normale)) return null;
  const n = Number(normale);
  return n > 0 ? n : null;
}

/**
 * «Segna come pagato»: registra l'incasso e crea la scheda del cliente. Al cliente non parte nulla: gli accessi si aprono con «Attiva».
 * L'importo incassato parte dal prezzo del contratto e si corregge per sconti e offerte speciali: va sulla fattura, il contratto resta com'è.
 */
export function SegnaPagatoForm({ id, importo }: { id: string; importo: number }) {
  const oggi = oggiInItalia();
  const [pagatoIl, setPagatoIl] = useState(oggi);
  // La data della fattura segue quella del pagamento finché non la si cambia a mano (fattura fatta dopo).
  const [emessaIl, setEmessaIl] = useState<string | null>(null);
  const dataFattura = emessaIl ?? pagatoIl;
  const [importoTesto, setImportoTesto] = useState(euroContratto(importo));
  const incassato = leggiImporto(importoTesto);
  const diverso = incassato !== null && Math.round(incassato * 100) !== Math.round(importo * 100);
  const [pdf, setPdf] = useState<File | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [conferma, setConferma] = useState(false);
  const segna = useSegnaPagato(id);

  function scegliFile(file: File | null) {
    if (file && !esPdf(file)) return setErrore("Il file deve essere un PDF.");
    if (file && file.size > PDF_MAX_BYTES) return setErrore("Il PDF supera la dimensione massima.");
    setErrore(null);
    setPdf(file);
  }

  return (
    <div className="grid gap-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="pagato-importo">Importo incassato (€)</Label>
          <Input
            id="pagato-importo"
            inputMode="decimal"
            value={importoTesto}
            onChange={(e) => setImportoTesto(e.target.value)}
            aria-invalid={incassato === null}
            aria-describedby="pagato-importo-nota"
            required
          />
          <p id="pagato-importo-nota" className={incassato === null ? "text-xs text-status-churn" : "text-xs text-muted-foreground"}>
            {incassato === null
              ? "Scrivi un importo valido, ad esempio 1.500,00."
              : diverso
                ? `Contratto: ${euroContratto(importo)} € · differenza ${euroContratto(incassato - importo)} €`
                : "Cambialo se hai fatto uno sconto o un'offerta speciale."}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pagato-il">Pagato il</Label>
          <Input id="pagato-il" type="date" value={pagatoIl} max={oggi} onChange={(e) => setPagatoIl(e.target.value)} required />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="pagato-emessa">Fattura emessa il</Label>
          <Input id="pagato-emessa" type="date" value={dataFattura} max={oggi} onChange={(e) => setEmessaIl(e.target.value)} required aria-describedby="pagato-emessa-nota" />
          <p id="pagato-emessa-nota" className="text-xs text-muted-foreground">
            La data scritta sulla fattura, se è diversa dal pagamento.
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pagato-pdf">PDF della fattura (facoltativo)</Label>
          <Input id="pagato-pdf" type="file" accept="application/pdf,.pdf" onChange={(e) => scegliFile(e.target.files?.[0] ?? null)} />
        </div>
      </div>
      {errore ? (
        <p role="alert" className="text-sm text-status-churn">
          {errore}
        </p>
      ) : null}
      <div>
        <Button disabled={segna.isPending || !pagatoIl || !dataFattura || incassato === null} onClick={() => setConferma(true)}>
          {segna.isPending ? "Registro…" : "Segna come pagato"}
        </Button>
      </div>
      <AlertDialog open={conferma} onOpenChange={setConferma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confermi di aver incassato {euroContratto(incassato ?? importo)} €?</AlertDialogTitle>
            <AlertDialogDescription>
              {diverso ? `Il contratto è di ${euroContratto(importo)} €: la fattura incassata sarà di ${euroContratto(incassato ?? importo)} €. ` : null}
              Verranno creati la scheda del cliente e la fattura incassata. Al cliente non parte nessuna comunicazione.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => incassato !== null && segna.mutate({ pagato_il: pagatoIl, emessa_il: dataFattura, importo: incassato, pdf })}>Sì, è pagato</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
