import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { logDev } from "@/shared/utils/errors";

/** Un testo su più righe (le istruzioni per Claude) con il bottone «Copia» in alto. */
export function BloccoDaCopiare({ testo, etichetta = "Copia" }: { testo: string; etichetta?: string }) {
  const [copiato, setCopiato] = useState(false);
  async function copia() {
    try {
      await navigator.clipboard.writeText(testo);
      setCopiato(true);
      setTimeout(() => setCopiato(false), 1500);
    } catch (error) {
      logDev(error);
      toast.error("Copia non riuscita", { description: "Seleziona il testo e copialo a mano." });
    }
  }
  return (
    <div className="grid gap-2">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => void copia()} aria-label={copiato ? "Copiato" : etichetta}>
          {copiato ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copiato ? "Copiato" : etichetta}
        </Button>
      </div>
      <pre className="max-h-80 overflow-auto rounded-md border border-input bg-muted/50 p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap">{testo}</pre>
    </div>
  );
}
