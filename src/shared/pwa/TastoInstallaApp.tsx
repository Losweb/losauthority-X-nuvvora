import { useState } from "react";
import { ArrowLeft, Chrome, Compass, EllipsisVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useSidebarCompattaAttiva } from "@/shared/hooks/useSidebarCompatta";
import { cn } from "@/lib/utils";
import { browserIphone, dispositivo, useInstallazione } from "./installazione";

/**
 * «Installa l'app» nel menu dell'area cliente (03/12/2026). Su Chrome e Android apre la finestra del browser con
 * un clic; su iPhone (dove non si può con un clic) la finestra chiede prima «Sei su Safari o su Chrome?» con due
 * icone (Wesley: «si aprono due icone, sei su Safari o Chrome, e da lì le istruzioni»; quello in uso è segnato) e poi
 * mostra i passaggi di quel browser. Sparisce quando l'app è già installata o aperta dalla schermata Home.
 */
export function TastoInstallaApp() {
  const { puoiConUnClic, installata, installa } = useInstallazione();
  const compatta = useSidebarCompattaAttiva();
  const [guida, setGuida] = useState(false);
  const [browser, setBrowser] = useState<Browser | null>(null);
  if (installata) return null;
  const tipo = dispositivo();
  // Sul computer il tasto c'è solo se il browser sa installare (Chrome, Edge): altrimenti non serve.
  if (tipo === "computer" && !puoiConUnClic) return null;

  const apri = async () => {
    if (puoiConUnClic && (await installa())) return;
    if (puoiConUnClic) return;
    // Su Android si va dritti ai passaggi; su iPhone prima si sceglie il browser.
    setBrowser(tipo === "iphone" ? null : "android");
    setGuida(true);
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
            <DialogDescription>
              {browser ? "Non serve lo store: la aggiungi alla schermata Home e si apre a schermo intero, come un'app." : "Da quale browser hai aperto UPSCALE?"}
            </DialogDescription>
          </DialogHeader>
          {browser ? (
            <>
              <Passaggi browser={browser} />
              <div className="grid gap-2">
                <Button className="w-full" onClick={() => setGuida(false)}>
                  Ho capito
                </Button>
                {tipo === "iphone" ? (
                  <Button variant="ghost" className="w-full" onClick={() => setBrowser(null)}>
                    <ArrowLeft aria-hidden /> Cambia browser
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <SceltaBrowser onScegli={setBrowser} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

type Browser = "safari" | "chrome" | "android";

/** «Sei su Safari o su Chrome?»: due icone grandi; quella del browser in uso è segnata. */
function SceltaBrowser({ onScegli }: { onScegli: (b: Browser) => void }) {
  const attuale = browserIphone();
  const scelte = [
    { b: "safari" as const, nome: "Safari", Icona: Compass },
    { b: "chrome" as const, nome: "Chrome", Icona: Chrome },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {scelte.map(({ b, nome, Icona }) => (
        <button
          key={b}
          type="button"
          onClick={() => onScegli(b)}
          className={cn(
            "grid justify-items-center gap-2 rounded-2xl border p-5 transition-colors hover:bg-accent",
            attuale === b && "border-primary/60 bg-primary/5",
          )}
        >
          <Icona className="size-10 text-foreground" strokeWidth={1.5} aria-hidden />
          <span className="text-[16px] font-semibold">{nome}</span>
          <span className={cn("text-[12px]", attuale === b ? "font-medium text-primary" : "text-transparent")} aria-hidden={attuale !== b}>
            Lo stai usando
          </span>
        </button>
      ))}
    </div>
  );
}

function Passaggi({ browser }: { browser: Browser }) {
  const passi =
    browser === "safari"
      ? [
          { icona: <Share className="size-4" aria-hidden />, testo: "Tocca Condividi (il quadrato con la freccia in su), nella barra in basso o in alto." },
          { icona: <PlusSquare className="size-4" aria-hidden />, testo: "Scorri e tocca «Aggiungi alla schermata Home»." },
          { icona: <Smartphone className="size-4" aria-hidden />, testo: "Tocca «Aggiungi»: trovi UPSCALE tra le tue app." },
        ]
      : browser === "chrome"
        ? [
            { icona: <Share className="size-4" aria-hidden />, testo: "Tocca Condividi (il quadrato con la freccia in su), in alto a destra accanto all'indirizzo." },
            { icona: <PlusSquare className="size-4" aria-hidden />, testo: "Scorri e tocca «Aggiungi alla schermata Home»." },
            { icona: <Smartphone className="size-4" aria-hidden />, testo: "Tocca «Aggiungi»: trovi UPSCALE tra le tue app. Se non vedi la voce, apri questa pagina in Safari." },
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
