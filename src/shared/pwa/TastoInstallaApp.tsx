import { useState } from "react";
import { EllipsisVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useSidebarCompattaAttiva } from "@/shared/hooks/useSidebarCompatta";
import { cn } from "@/lib/utils";
import { dispositivo, type Dispositivo, useInstallazione } from "./installazione";

/**
 * «Installa l'app» nel menu dell'area cliente (03/12/2026). Su Chrome e Android apre la finestra del browser con
 * un clic; su iPhone (dove Safari non lo permette) e quando il browser non lo offre spiega i passaggi giusti per
 * quel telefono. Sparisce quando l'app è già installata o aperta dalla schermata Home.
 */
export function TastoInstallaApp() {
  const { puoiConUnClic, installata, installa } = useInstallazione();
  const compatta = useSidebarCompattaAttiva();
  const [guida, setGuida] = useState(false);
  if (installata) return null;
  const tipo = dispositivo();
  // Sul computer il tasto c'è solo se il browser sa installare (Chrome, Edge): altrimenti non serve.
  if (tipo === "computer" && !puoiConUnClic) return null;

  const apri = async () => {
    if (puoiConUnClic && (await installa())) return;
    if (!puoiConUnClic) setGuida(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void apri()}
        title="Installa l'app"
        className={cn(
          "mb-2 flex items-center gap-3 rounded-xl border border-dashed text-left transition-colors hover:bg-accent",
          compatta ? "mx-auto size-10 justify-center" : "px-3 py-2",
        )}
      >
        <Smartphone className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
        {compatta ? (
          <span className="sr-only">Installa l&apos;app</span>
        ) : (
          <span className="grid min-w-0 leading-tight">
            <span className="truncate text-sm font-semibold">Installa l&apos;app</span>
            <span className="truncate text-[12px] text-muted-foreground">UPSCALE sul tuo telefono</span>
          </span>
        )}
      </button>
      <Dialog open={guida} onOpenChange={setGuida}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Installa UPSCALE sul telefono</DialogTitle>
            <DialogDescription>Non serve lo store: la aggiungi alla schermata Home e si apre a schermo intero, come un'app.</DialogDescription>
          </DialogHeader>
          <Passaggi tipo={tipo} />
          <Button className="w-full" onClick={() => setGuida(false)}>
            Ho capito
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Passaggi({ tipo }: { tipo: Dispositivo }) {
  const passi =
    tipo === "iphone"
      ? [
          { icona: <Share className="size-4" aria-hidden />, testo: "Apri questa pagina in Safari e tocca Condividi (il quadrato con la freccia in su), in basso o in alto." },
          { icona: <PlusSquare className="size-4" aria-hidden />, testo: "Scorri e tocca «Aggiungi alla schermata Home»." },
          { icona: <Smartphone className="size-4" aria-hidden />, testo: "Tocca «Aggiungi»: trovi UPSCALE tra le tue app." },
        ]
      : [
          { icona: <EllipsisVertical className="size-4" aria-hidden />, testo: "Apri questa pagina in Chrome e tocca il menu con i tre puntini, in alto a destra." },
          { icona: <PlusSquare className="size-4" aria-hidden />, testo: "Tocca «Installa app» (o «Aggiungi a schermata Home»)." },
          { icona: <Smartphone className="size-4" aria-hidden />, testo: "Conferma: trovi UPSCALE tra le tue app." },
        ];
  return (
    <ol className="grid gap-3">
      {passi.map((p, i) => (
        <li key={p.testo} className="flex items-start gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[13px] font-semibold">{i + 1}</span>
          <span className="flex items-start gap-2 pt-1 text-[14.5px] leading-snug">
            <span className="mt-0.5 shrink-0 text-muted-foreground">{p.icona}</span>
            {p.testo}
          </span>
        </li>
      ))}
    </ol>
  );
}
