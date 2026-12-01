import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { SkeletonRighe } from "@/shared/components/layout/StatoCaricamento";
import { useEliminaMestiere, useMestieri, useSalvaMestiere } from "../hooks/useTendenze";
import type { Mestiere } from "../types";

/** «#avvocato, avvocato penalista» → ["avvocato", "avvocato penalista"] (max 4, separate da virgola). */
function leggiParole(testo: string): string[] {
  return Array.from(new Set(testo.split(",").map((p) => p.replace(/#/g, "").replace(/\s+/g, " ").trim().toLowerCase()).filter(Boolean))).slice(0, 4);
}

/** I mestieri da cercare su Instagram con le loro parole (italiane e straniere). */
export function MestieriDialog({ aperto, onChiudi }: { aperto: boolean; onChiudi: () => void }) {
  const { data, isLoading } = useMestieri();
  return (
    <Dialog open={aperto} onOpenChange={(v) => (v ? null : onChiudi())}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Mestieri da cercare</DialogTitle>
          <DialogDescription>
            Ogni sabato si cercano su Instagram i reel con queste parole e si prendono i più virali: quelli con più «mi piace» dell'ultima settimana, e se
            non bastano dell'ultimo mese. 5 italiani e 10 stranieri. Più parole separate da virgola (max 4): ogni parola è una ricerca, meglio poche e
            precise.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? <SkeletonRighe righe={5} /> : null}
        <div className="hidden grid-cols-[9rem_1fr_1fr_auto_auto] gap-2 px-2 text-[12px] text-muted-foreground sm:grid">
          <span>Mestiere</span>
          <span>Parole italiane</span>
          <span>Parole straniere</span>
        </div>
        <div className="grid gap-2">
          {(data ?? []).map((m) => (
            <RigaMestiere key={`${m.id}-${m.updated_at}`} mestiere={m} />
          ))}
        </div>
        <NuovoMestiere ordine={((data ?? []).at(-1)?.ordine ?? 0) + 10} />
      </DialogContent>
    </Dialog>
  );
}

function RigaMestiere({ mestiere }: { mestiere: Mestiere }) {
  const salva = useSalvaMestiere();
  const elimina = useEliminaMestiere();
  const [nome, setNome] = useState(mestiere.nome);
  const [italiane, setItaliane] = useState(mestiere.hashtag.join(", "));
  const [estere, setEstere] = useState(mestiere.parole_estere.join(", "));
  const salvaSeCambiato = () => {
    const hashtag = leggiParole(italiane);
    const parole_estere = leggiParole(estere);
    if (nome.trim().length < 2 || hashtag.length + parole_estere.length === 0) {
      setNome(mestiere.nome);
      setItaliane(mestiere.hashtag.join(", "));
      setEstere(mestiere.parole_estere.join(", "));
      return;
    }
    if (nome.trim() === mestiere.nome && hashtag.join(",") === mestiere.hashtag.join(",") && parole_estere.join(",") === mestiere.parole_estere.join(",")) return;
    salva.mutate({ id: mestiere.id, nome: nome.trim(), hashtag, parole_estere, attivo: mestiere.attivo });
  };
  return (
    <div className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-2 rounded-lg border p-2 sm:grid-cols-[9rem_1fr_1fr_auto_auto]">
      <Input aria-label="Mestiere" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} onBlur={salvaSeCambiato} className="col-span-4 sm:col-span-1" />
      <Input aria-label={`Parole italiane per ${mestiere.nome}`} placeholder="Italiane" value={italiane} onChange={(e) => setItaliane(e.target.value)} onBlur={salvaSeCambiato} />
      <Input aria-label={`Parole straniere per ${mestiere.nome}`} placeholder="Straniere" value={estere} onChange={(e) => setEstere(e.target.value)} onBlur={salvaSeCambiato} />
      <Switch
        checked={mestiere.attivo}
        aria-label={mestiere.attivo ? `Non cercare più ${mestiere.nome}` : `Cerca ${mestiere.nome}`}
        onCheckedChange={(attivo) => salva.mutate({ id: mestiere.id, nome: mestiere.nome, hashtag: mestiere.hashtag, parole_estere: mestiere.parole_estere, attivo })}
      />
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Elimina ${mestiere.nome}`} onClick={() => elimina.mutate(mestiere.id)}>
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}

function NuovoMestiere({ ordine }: { ordine: number }) {
  const salva = useSalvaMestiere();
  const [nome, setNome] = useState("");
  const [italiane, setItaliane] = useState("");
  const [estere, setEstere] = useState("");
  const pronto = nome.trim().length >= 2 && leggiParole(italiane).length + leggiParole(estere).length > 0;
  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (!pronto) return;
    salva.mutate(
      { nome: nome.trim(), hashtag: leggiParole(italiane), parole_estere: leggiParole(estere), attivo: true, ordine },
      { onSuccess: () => (setNome(""), setItaliane(""), setEstere("")) },
    );
  };
  return (
    <form onSubmit={invia} className="grid grid-cols-2 gap-2 border-t pt-3 sm:grid-cols-[9rem_1fr_1fr_auto]">
      <Input aria-label="Nuovo mestiere" placeholder="Es. Veterinario" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} className="col-span-2 sm:col-span-1" />
      <Input aria-label="Parole italiane del nuovo mestiere" placeholder="veterinario" value={italiane} onChange={(e) => setItaliane(e.target.value)} />
      <Input aria-label="Parole straniere del nuovo mestiere" placeholder="veterinarian" value={estere} onChange={(e) => setEstere(e.target.value)} />
      <Button type="submit" className="col-span-2 sm:col-span-1" disabled={salva.isPending || !pronto}>
        <Plus aria-hidden />
        Aggiungi
      </Button>
    </form>
  );
}
