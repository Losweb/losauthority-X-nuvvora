import { useRef, type ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Film } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/lib/utils";
import type { NuovoVideoFormValues } from "../schema";
import { durataBreve, ESITI, ETICHETTA_ESITO, ETICHETTA_PIATTAFORMA, PIATTAFORME } from "../types";

type Form = UseFormReturn<NuovoVideoFormValues>;

/** Una pillola di scelta (piattaforma, esito): `grande` per le due scelte del secondo passo. */
function Scelta({ attiva, onClick, children, grande = false }: { attiva: boolean; onClick: () => void; children: ReactNode; grande?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={attiva}
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center rounded-full border font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        grande ? "h-14 flex-1 px-6 text-base" : "h-10 px-4 text-sm",
        attiva ? "border-foreground bg-muted text-foreground" : "border-line bg-card text-muted-foreground hover:border-input hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

interface PassoVideoProps {
  form: Form;
  file: File | null;
  durata: number | null;
  erroreFile: string | null;
  onFile: (file: File | null) => void;
}

/** Passo 1 «Il video»: il file (letto solo qui, sul computer), il titolo e la piattaforma. */
export function PassoVideo({ form, file, durata, erroreFile, onFile }: PassoVideoProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid gap-2">
        <span className="text-sm font-medium">Il file del video *</span>
        <input ref={input} type="file" accept="video/*" className="sr-only" aria-label="Scegli il file del video" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
        <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-dashed border-line bg-card px-4 py-3">
          <Film className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm">
            {file ? (
              <>
                <span className="font-medium">{file.name}</span>
                <span className="text-muted-foreground">{durata ? ` · ${durataBreve(durata)}` : " · durata non letta"}</span>
              </>
            ) : (
              <span className="text-muted-foreground">Il reel come l'hai pubblicato, dal tuo computer o telefono.</span>
            )}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()}>
            {file ? "Cambia video" : "Scegli il video"}
          </Button>
        </div>
        {erroreFile ? (
          <p role="alert" className="text-[13px] text-danger">
            {erroreFile}
          </p>
        ) : null}
        <p className="text-[13px] text-muted-foreground">Il video resta sul tuo computer: ad Aura arrivano solo l'audio e alcuni fotogrammi.</p>
      </div>

      <FormField
        control={form.control}
        name="titolo"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Titolo *</FormLabel>
            <FormControl>
              <Input maxLength={120} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="piattaforma"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Dove l'hai pubblicato</FormLabel>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Piattaforma">
              {PIATTAFORME.map((p) => (
                <Scelta key={p} attiva={field.value === p} onClick={() => field.onChange(p)}>
                  {ETICHETTA_PIATTAFORMA[p]}
                </Scelta>
              ))}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

/** Passo 2 «Com'è andato?»: le due scelte grandi e le visualizzazioni (facoltative). */
export function PassoEsito({ form }: { form: Form }) {
  return (
    <div className="grid min-w-0 gap-5">
      <FormField
        control={form.control}
        name="esito"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Com'è andato questo video? *</FormLabel>
            <div className="flex flex-col gap-3 sm:flex-row" role="group" aria-label="Com'è andato">
              {ESITI.map((e) => (
                <Scelta key={e} grande attiva={field.value === e} onClick={() => form.setValue("esito", e, { shouldValidate: true })}>
                  {ETICHETTA_ESITO[e]}
                </Scelta>
              ))}
            </div>
            <p className="text-[13px] text-muted-foreground">
              {field.value === "ha_funzionato"
                ? "Aura ti dice perché ha tenuto, così lo rifai."
                : field.value === "da_migliorare"
                  ? "Aura ti dice dove la gente è uscita e come sistemarlo."
                  : "Scegli in base a come lo giudichi tu: più visualizzazioni, più messaggi, più clienti."}
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="visualizzazioni"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Visualizzazioni (facoltativo)</FormLabel>
            <FormControl>
              <Input inputMode="numeric" className="max-w-56" {...field} />
            </FormControl>
            <p className="text-[13px] text-muted-foreground">Con poche visualizzazioni Aura guarda solo i cali netti.</p>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
