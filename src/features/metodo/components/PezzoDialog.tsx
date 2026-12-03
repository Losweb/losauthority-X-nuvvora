import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useSalvaPezzo } from "../hooks/useMetodo";
import { pezzoSchema, type PezzoFormValues } from "../schema";
import { eTipoPezzo, TIPI_PEZZO, TIPO_PEZZO, type PezzoMetodo, type TipoPezzo } from "../types";

interface PezzoDialogProps {
  clienteId: string;
  /** Il pezzo da correggere; null = pezzo nuovo. */
  pezzo: PezzoMetodo | null;
  /** Il tipo proposto per un pezzo nuovo. */
  tipoIniziale?: TipoPezzo;
  onClose: () => void;
}

/** Aggiungere o correggere a mano un pezzo della banca: il tipo e il testo, con le parole del cliente. */
export function PezzoDialog({ clienteId, pezzo, tipoIniziale = "passo", onClose }: PezzoDialogProps) {
  const salva = useSalvaPezzo(clienteId);
  const form = useForm<PezzoFormValues>({
    resolver: zodResolver(pezzoSchema),
    defaultValues: { tipo: pezzo && eTipoPezzo(pezzo.tipo) ? pezzo.tipo : tipoIniziale, testo: pezzo?.testo ?? "" },
  });
  const tipo = form.watch("tipo");

  function onSubmit(v: PezzoFormValues) {
    salva.mutate({ id: pezzo?.id, tipo: v.tipo, testo: v.testo }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(aperto) => (aperto ? null : onClose())}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{pezzo ? "Correggi il pezzo" : "Aggiungi un pezzo"}</DialogTitle>
          <DialogDescription>Un fatto per pezzo, con le tue parole. Aura lo usa così com'è nei tuoi script.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4" noValidate>
            <FormField
              control={form.control}
              name="tipo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Che cos'è</FormLabel>
                  <div role="radiogroup" aria-label="Tipo di pezzo" className="flex flex-wrap gap-1.5">
                    {TIPI_PEZZO.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={field.value === t}
                        onClick={() => field.onChange(t)}
                        className={cn(
                          "h-8 rounded-full border px-3 text-[13px] font-medium transition-colors pointer-coarse:h-10",
                          field.value === t ? "border-foreground bg-foreground text-background" : "border-line bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {TIPO_PEZZO[t].breve}
                      </button>
                    ))}
                  </div>
                  <p className="text-[13px] text-muted-foreground">{TIPO_PEZZO[tipo].aiuto}</p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="testo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Il pezzo</FormLabel>
                  <FormControl>
                    <Textarea rows={5} maxLength={1200} placeholder="Es. Nei primi 14 giorni faccio tenere un diario: cosa mangia, cosa beve e una foto ogni sera." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={salva.isPending}>
                Annulla
              </Button>
              <Button type="submit" disabled={salva.isPending}>
                {salva.isPending ? "Salvo…" : "Salva"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
