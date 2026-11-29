import { useState, type FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import type { RigaPiano } from "../hooks/usePianoStories";

interface Props {
  piano: RigaPiano | null;
  /** Il nome che torna se il campo resta vuoto («Settimana del …»). */
  predefinito: string;
  onChiudi: () => void;
  onSalva: (nome: string | null) => void;
}

/** Il nome di un piano. Vuoto = torna «Settimana del …». */
export function RinominaPianoDialog({ piano, predefinito, onChiudi, onSalva }: Props) {
  return (
    <Dialog open={!!piano} onOpenChange={(v) => (v ? null : onChiudi())}>
      <DialogContent className="sm:max-w-md">{piano ? <Modulo key={piano.id} iniziale={piano.nome ?? ""} predefinito={predefinito} onChiudi={onChiudi} onSalva={onSalva} /> : null}</DialogContent>
    </Dialog>
  );
}

function Modulo({ iniziale, predefinito, onChiudi, onSalva }: Omit<Props, "piano"> & { iniziale: string }) {
  const [testo, setTesto] = useState(iniziale);
  const salva = (e: FormEvent) => {
    e.preventDefault();
    onSalva(testo.trim() ? testo.trim().slice(0, 80) : null);
  };
  return (
    <form onSubmit={salva} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Rinomina la settimana</DialogTitle>
        <DialogDescription>Un nome che ti ricorda di cosa parla. Se lo lasci vuoto torna «{predefinito}».</DialogDescription>
      </DialogHeader>
      <Input autoFocus aria-label="Nome della settimana" maxLength={80} value={testo} placeholder={predefinito} onChange={(e) => setTesto(e.target.value)} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onChiudi}>
          Annulla
        </Button>
        <Button type="submit">Salva</Button>
      </DialogFooter>
    </form>
  );
}
