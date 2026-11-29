import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { usePortaOggiNelCalendario, type MessaggioOggi } from "../hooks/useStorieOggi";

/** Un set della chat «Storie per oggi» va nel calendario: si sceglie il giorno (di solito oggi). */
export function PortaOggiDialog({ clienteId, messaggio, onChiudi, onFatto }: { clienteId: string; messaggio: MessaggioOggi | null; onChiudi: () => void; onFatto: () => void }) {
  const porta = usePortaOggiNelCalendario(clienteId);
  const [data, setData] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(data);

  return (
    <Dialog open={!!messaggio} onOpenChange={(v) => (v ? null : onChiudi())}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Porta nel calendario</DialogTitle>
          <DialogDescription>
            {messaggio?.giorno ? `«${messaggio.giorno.titolo}», ${messaggio.giorno.storie.length} storie,` : "Le storie"} vanno nel calendario delle stories, nel giorno che scegli.
          </DialogDescription>
        </DialogHeader>
        <label className="grid gap-1.5 text-[13px] font-semibold">
          Il giorno
          <Input type="date" value={data} onChange={(e) => setData(e.target.value)} className="w-fit font-normal" />
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={onChiudi}>
            Annulla
          </Button>
          <Button
            disabled={!messaggio || !valida || porta.isPending}
            onClick={() => {
              if (messaggio && valida) porta.mutate({ messaggio, data }, { onSuccess: onFatto });
            }}
          >
            {porta.isPending ? "Un attimo…" : "Porta nel calendario"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
