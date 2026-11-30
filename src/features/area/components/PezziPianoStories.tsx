import { useState, type FormEvent, type ReactNode } from "react";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";

/** Il riquadro centrale degli stati senza piano (prima l'avatar, crea, errore, Aura scrive). */
export function Riquadro({ titolo, testo, children, sfera = true }: { titolo: string; testo: string; children: ReactNode; sfera?: boolean }) {
  return (
    <section className="grid w-full max-w-[680px] gap-5 rounded-2xl border bg-card/70 p-6 md:p-8">
      <div className="flex items-start gap-4">
        {sfera ? <AuraSfera dimensione={56} conNome={false} /> : null}
        <div className="grid gap-2">
          <h2 className="text-[22px] leading-tight font-bold">{titolo}</h2>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{testo}</p>
        </div>
      </div>
      <div className="border-t pt-5">{children}</div>
    </section>
  );
}

/** «Cosa vuoi cambiare?»: la richiesta ad Aura su un piano già scritto. */
export function CampoCambia({ onInvia, esempio = "Es. meno video parlati, il giovedì parla del prezzo, togli la sequenza del venerdì" }: { onInvia: (t: string) => void; esempio?: string }) {
  const [testo, setTesto] = useState("");
  function invia(e: FormEvent) {
    e.preventDefault();
    if (testo.trim().length >= 3) onInvia(testo.trim());
  }
  return (
    <form onSubmit={invia} className="grid gap-3">
      <label htmlFor="richiesta-cambia" className="pr-8 text-[15px] font-semibold">
        Cosa vuoi cambiare?
      </label>
      <Textarea id="richiesta-cambia" autoFocus rows={3} maxLength={1500} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder={esempio} />
      <Button type="submit" className="justify-self-start" disabled={testo.trim().length < 3}>
        Chiedi ad Aura
      </Button>
    </form>
  );
}

