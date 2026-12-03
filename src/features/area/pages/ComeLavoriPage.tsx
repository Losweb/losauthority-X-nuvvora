import { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { FlussoAvatar, SceltaVista, type VistaMobile } from "@/features/avatar";
import { ComposerAura, PensieroAura } from "@/features/idee";
import {
  BancaMetodo,
  DocumentiMetodo,
  FASI_AURA_METODO,
  useDocumentiMetodo,
  useFermaMetodo,
  useIniziaMetodo,
  useInviaMetodo,
  useMessaggiMetodo,
  usePezziMetodo,
  type MessaggioMetodo,
} from "@/features/metodo";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { cn } from "@/lib/utils";

/**
 * /area/cervello/offerta/come-lavori → «Spiegami come lavori» (03/12/2026, dentro la fase Offerta).
 * A sinistra l'intervista con Aura (una domanda alla volta, si risponde anche a voce); a destra i documenti
 * caricati e la banca del metodo che si riempie. Da quella banca Idea Script prende i passi veri del cliente.
 */
export default function ComeLavoriPage() {
  const { utente } = useAuth();
  const [pendente, setPendente] = useState<{ testo: string; auraId: string | null } | null>(null);
  const [daRipristinare, setDaRipristinare] = useState<string | undefined>(undefined);
  const [vista, setVista] = useState<VistaMobile>("chat");
  const [attivo, setAttivo] = useState(false);
  const fermaRef = useRef<AbortController | null>(null);

  const inizia = useIniziaMetodo();
  const invia = useInviaMetodo();
  const ferma = useFermaMetodo();
  const messaggi = useMessaggiMetodo(utente?.id);
  const documenti = useDocumentiMetodo(utente?.id);
  const leggeDocumento = (documenti.data ?? []).some((d) => d.stato === "in_corso" || d.stato === "da_leggere");
  const pezzi = usePezziMetodo(utente?.id, attivo || leggeDocumento);

  const lista = messaggi.data ?? [];
  const rispostaArrivata = pendente?.auraId != null && lista.some((m) => m.id === pendente.auraId);
  const pendenteVisibile = pendente !== null && !rispostaArrivata ? pendente : null;
  const auraScrive = pendenteVisibile !== null || invia.isPending || inizia.isPending || lista.some((m) => m.stato === "in_corso");
  if (auraScrive !== attivo) setAttivo(auraScrive);

  if (!utente) return null;

  function nuovoStop() {
    fermaRef.current = new AbortController();
    return fermaRef.current.signal;
  }
  function manda(testo: string) {
    setPendente({ testo, auraId: null });
    invia.mutate(
      { messaggio: testo, signal: nuovoStop() },
      {
        onSuccess: (r) => setPendente({ testo, auraId: r.messaggio_id }),
        onError: () => {
          setPendente(null);
          setDaRipristinare(testo);
        },
      },
    );
  }
  function riprova(m: MessaggioMetodo) {
    setPendente({ testo: "", auraId: null });
    invia.mutate({ riprovaId: m.id, signal: nuovoStop() }, { onSuccess: (r) => setPendente({ testo: "", auraId: r.messaggio_id }), onError: () => setPendente(null) });
  }

  const intestazione = (
    <>
      <Link to="/area/cervello/offerta" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground pointer-coarse:-my-2 pointer-coarse:min-h-9 pointer-coarse:py-2">
        <ArrowLeft className="size-3.5" aria-hidden /> La tua offerta
      </Link>
      <PageHeader titolo="Spiegami come lavori" sottotitolo="Racconta ad Aura il tuo metodo, anche a voce, o carica un documento. Ogni cosa che dici finisce nella tua banca: i tuoi video partiranno dai tuoi passi veri." />
    </>
  );

  if (messaggi.isLoading || pezzi.isLoading) return <div className="grid gap-7">{intestazione}<SkeletonBlocco altezza="h-96" /></div>;
  if (messaggi.isError || pezzi.isError) return <div className="grid gap-7">{intestazione}<ErroreCaricamento /></div>;

  const iniziata = lista.length > 0 || auraScrive;

  return (
    <div className="grid gap-5">
      {intestazione}
      <SceltaVista vista={vista} onCambia={setVista} seconda="Banca" />

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,520px)] lg:items-start">
        <section
          aria-label="Conversazione con Aura"
          className={cn(
            "relative min-h-[360px] min-w-0 flex-col rounded-2xl border bg-card/70 h-[calc(var(--vh-finestra)-var(--header-h)-15rem)] md:h-auto md:min-h-[460px] lg:h-[calc(var(--vh-finestra)-var(--header-h)-12rem)]",
            vista === "chat" ? "flex" : "hidden md:flex",
          )}
        >
          {iniziata ? (
            <>
              <div data-chat-scroll className="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-width:thin] md:p-5" aria-live="polite">
                {lista.length === 0 && inizia.isPending ? <PensieroAura fasi={["Aura legge la tua offerta", "Prepara la prima domanda"]} /> : null}
                <FlussoAvatar messaggi={lista} pendente={pendenteVisibile === null ? null : pendenteVisibile.testo} occupato={invia.isPending} onRiprova={riprova} fasi={FASI_AURA_METODO} />
              </div>
              <div className="shrink-0 p-2 md:p-3">
                <ComposerAura inAttesa={auraScrive} onInvia={manda} onFerma={auraScrive && !inizia.isPending ? () => ferma(fermaRef.current) : undefined} suggerito={daRipristinare} onSuggeritoUsato={() => setDaRipristinare(undefined)} placeholder="Rispondi ad Aura, anche a voce…" />
              </div>
            </>
          ) : (
            <div className="m-auto grid max-w-[460px] gap-5 p-6 md:p-8">
              <div className="flex items-start gap-4">
                <AuraSfera dimensione={56} conNome={false} />
                <div className="grid gap-2">
                  <h2 className="text-[22px] leading-tight font-bold">Come lavori, passo per passo?</h2>
                  <p className="text-[15px] leading-relaxed text-muted-foreground">
                    Aura ti fa una domanda alla volta: cosa fai fare per primo, cosa vieti, gli errori che vedi, un caso vero. Rispondi come viene, anche con il microfono. Dieci minuti bastano per iniziare.
                  </p>
                </div>
              </div>
              <div className="border-t pt-5">
                <Button size="lg" disabled={inizia.isPending} onClick={() => inizia.mutate()}>
                  Iniziamo
                </Button>
              </div>
            </div>
          )}
        </section>

        <aside className={cn("min-w-0 grid-cols-1 content-start gap-5", vista === "carta" ? "grid" : "hidden md:grid")}>
          <DocumentiMetodo clienteId={utente.id} documenti={documenti.data ?? []} />
          <BancaMetodo clienteId={utente.id} pezzi={pezzi.data ?? []} />
        </aside>
      </div>
    </div>
  );
}
