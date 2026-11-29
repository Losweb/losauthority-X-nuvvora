import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarPlus, Trash2, WandSparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { useMappaAvatar } from "@/features/avatar";
import { PensieroAura } from "@/features/idee";
import { useOffertaCliente } from "@/features/offerta";
import { usePosizionamento } from "@/features/posizionamento";
import { primoNome } from "@/features/scheda";
import { SchedaPiano, useCambiaPiano, useCreaPiano, useEliminaPiano, usePianiStories, type RigaPiano } from "@/features/stories";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { AltreAzioni } from "../components/AltreAzioni";

const FASI = ["Rileggo il tuo avatar e la tua offerta", "Scelgo la promessa della settimana", "Decido che segnale manda ogni storia", "Scrivo le storie, una per una", "Scrivo i messaggi del dopo"] as const;

const giornoMese = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long" });

/** Il riquadro centrale degli stati senza piano (prima l'avatar, crea, errore, Aura scrive). */
function Riquadro({ titolo, testo, children, sfera = true }: { titolo: string; testo: string; children: ReactNode; sfera?: boolean }) {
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

/** Il campo «cosa succede questa settimana» (facoltativo) o «cosa vuoi cambiare» (obbligatorio). */
function CampoRichiesta({ id, etichetta, esempio, bottone, minimo, onInvia }: { id: string; etichetta: string; esempio: string; bottone: string; minimo: number; onInvia: (t: string) => void }) {
  const [testo, setTesto] = useState("");
  function invia(e: FormEvent) {
    e.preventDefault();
    if (testo.trim().length >= minimo) onInvia(testo.trim());
  }
  return (
    <form onSubmit={invia} className="grid gap-3">
      <label htmlFor={id} className="pr-8 text-[15px] font-semibold">
        {etichetta}
      </label>
      <Textarea id={id} rows={3} maxLength={1500} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder={esempio} />
      <Button type="submit" size="lg" className="justify-self-start" disabled={testo.trim().length < minimo}>
        {bottone}
      </Button>
    </form>
  );
}

/**
 * /area/piano-stories (29/11/2026, richiesta di Wesley): una settimana di storie Instagram
 * disegnata storia per storia. La scrive Aura in un colpo da avatar, offerta e posizionamento;
 * il cliente la cambia chiedendo ad Aura. Ogni piano resta: si sceglie dalla riga in alto.
 */
export default function PianoStoriesPage() {
  const { utente } = useAuth();
  const nome = primoNome(utente?.nombre);
  const piani = usePianiStories(utente?.id);
  const avatar = useMappaAvatar(utente?.id);
  const offerta = useOffertaCliente(utente?.id);
  const posizionamento = usePosizionamento(utente?.id);
  const crea = useCreaPiano();
  const cambia = useCambiaPiano();
  const elimina = useEliminaPiano();
  const [scelto, setScelto] = useState<string | null>(null);
  const [pannello, setPannello] = useState<"cambia" | "nuova" | null>(null);
  const [daEliminare, setDaEliminare] = useState<RigaPiano | null>(null);
  if (!utente) return null;

  const intestazione = (azioni?: ReactNode) => (
    <>
      <Link to="/area/dashboard" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground pointer-coarse:-my-2 pointer-coarse:min-h-9 pointer-coarse:py-2">
        <ArrowLeft className="size-3.5" aria-hidden /> Il tuo percorso
      </Link>
      <PageHeader titolo="Piano Stories" azioni={azioni} />
    </>
  );

  if (piani.isLoading || avatar.isLoading || offerta.isLoading) return <div className="grid gap-7">{intestazione()}<SkeletonBlocco altezza="h-96" /></div>;
  if (piani.isError) return <div className="grid gap-7">{intestazione()}<ErroreCaricamento /></div>;

  const tutti = piani.data ?? [];
  const pronti = tutti.filter((p) => p.stato === "pronto" && (p.contenuto.giorni?.length ?? 0) > 0);
  const ultimo = tutti[0];
  const avatarPronto = avatar.data?.mappa.passo === "fatto" && (avatar.data?.schede.length ?? 0) > 0;
  const offertaPronta = !!offerta.data && (!!offerta.data.frase || !!offerta.data.scheda);
  const auraScrive = crea.isPending || cambia.isPending || ultimo?.stato === "in_corso" || tutti.some((p) => p.stato === "in_corso");

  // Prima avatar e offerta: le storie parlano a una persona precisa e portano a un'offerta precisa.
  if (!pronti.length && (!avatarPronto || !offertaPronta)) {
    return (
      <div className="grid gap-7">
        {intestazione()}
        <Riquadro
          titolo={avatarPronto ? "Prima la tua offerta" : "Prima il tuo avatar"}
          testo={`Le storie parlano a una persona precisa e la portano verso quello che vendi: Aura le scrive partendo dal tuo avatar e dalla tua offerta. ${avatarPronto ? "Scrivi l'offerta" : "Fai prima l'avatar, poi l'offerta"}, poi torna qui.`}
        >
          <Link to={avatarPronto ? "/area/cervello/offerta" : "/area/cervello/avatar"} className={buttonVariants({ size: "lg" })}>
            {avatarPronto ? "Vai all'offerta" : "Vai all'avatar"} <ArrowRight aria-hidden />
          </Link>
        </Riquadro>
      </div>
    );
  }

  // Aura sta scrivendo un piano nuovo (non c'è ancora niente da mostrare, o ne ha appena chiesto un altro).
  if (auraScrive && (crea.isPending || ultimo?.stato === "in_corso" || !pronti.length)) {
    return (
      <div className="grid gap-7">
        {intestazione()}
        <Riquadro sfera={false} titolo="Aura sta scrivendo la tua settimana di storie" testo="Rilegge avatar e offerta, sceglie la promessa della settimana e scrive le storie una per una.">
          <PensieroAura fasi={FASI} stima="Può volerci un paio di minuti." intervalloMs={18000} />
        </Riquadro>
      </div>
    );
  }

  if (!pronti.length) {
    const errore = ultimo?.stato === "errore";
    return (
      <div className="grid gap-7">
        {intestazione()}
        <Riquadro
          titolo={errore ? "Aura non è riuscita a scriverlo" : nome ? `${nome}, cosa pubblichi nelle storie questa settimana?` : "Cosa pubblichi nelle storie questa settimana?"}
          testo={errore ? "Riprova: di solito al secondo giro va." : "Aura scrive una settimana di storie pronta da girare: cosa riprendi, cosa scrivi sullo schermo, cosa dici, e cosa rispondi a chi ti scrive in privato."}
        >
          <CampoRichiesta
            id="richiesta-piano"
            etichetta="Succede qualcosa di particolare questa settimana? (facoltativo)"
            esempio="Es. martedì ho la live con il gruppo, giovedì registro con un cliente, sabato sono a un evento"
            bottone={errore ? "Riprova" : "Crea il piano"}
            minimo={0}
            onInvia={(t) => crea.mutate(t)}
          />
        </Riquadro>
      </div>
    );
  }

  const piano = pronti.find((p) => p.id === scelto) ?? pronti[0];
  const handle = posizionamento.data?.contenuto.profilo?.utente || nome?.toLowerCase() || "il_tuo_profilo";

  const azioni = (
    <>
      <Button disabled={auraScrive} onClick={() => setPannello((v) => (v === "cambia" ? null : "cambia"))}>
        <WandSparkles aria-hidden /> Cambia con Aura
      </Button>
      <AltreAzioni
        voci={[
          { etichetta: "Nuova settimana", icona: CalendarPlus, onClick: () => setPannello("nuova"), disabilitata: auraScrive },
          { etichetta: "Elimina questo piano", icona: Trash2, onClick: () => setDaEliminare(piano), distruttiva: true, disabilitata: auraScrive },
        ]}
      />
    </>
  );

  return (
    <div className="grid gap-6">
      {intestazione(azioni)}

      {pronti.length > 1 ? (
        <nav aria-label="Le tue settimane" className="flex flex-wrap items-center gap-1.5">
          {pronti.map((p) => (
            <Button key={p.id} variant={p.id === piano.id ? "secondary" : "ghost"} size="sm" aria-pressed={p.id === piano.id} onClick={() => setScelto(p.id)}>
              Creato il {giornoMese(p.created_at)}
            </Button>
          ))}
        </nav>
      ) : null}

      {pannello || cambia.isPending ? (
        <section aria-label={pannello === "nuova" ? "Crea una nuova settimana" : "Chiedi ad Aura di cambiare"} className="relative grid max-w-[860px] gap-3 rounded-2xl border bg-card/70 p-4 md:p-5">
          {cambia.isPending ? (
            <PensieroAura fasi={["Rileggo la tua richiesta", "Riscrivo le storie"]} stima="Può volerci un paio di minuti." intervalloMs={20000} />
          ) : (
            <>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Chiudi" className="absolute top-2 right-2 text-muted-foreground" onClick={() => setPannello(null)}>
                <X aria-hidden />
              </Button>
              {pannello === "nuova" ? (
                <CampoRichiesta
                  id="richiesta-nuova"
                  etichetta="Succede qualcosa di particolare nella nuova settimana? (facoltativo)"
                  esempio="Es. martedì ho la live con il gruppo, giovedì registro con un cliente"
                  bottone="Crea la nuova settimana"
                  minimo={0}
                  onInvia={(t) => {
                    setPannello(null);
                    setScelto(null);
                    crea.mutate(t);
                  }}
                />
              ) : (
                <CampoRichiesta
                  id="richiesta-cambia"
                  etichetta="Cosa vuoi cambiare?"
                  esempio="Es. meno video parlati, il giovedì parla del prezzo, togli la sequenza del venerdì"
                  bottone="Chiedi ad Aura"
                  minimo={3}
                  onInvia={(t) => cambia.mutate({ pianoId: piano.id, richiesta: t }, { onSuccess: () => setPannello(null) })}
                />
              )}
            </>
          )}
        </section>
      ) : null}

      <SchedaPiano p={piano.contenuto} utente={handle} />

      <AlertDialog open={!!daEliminare} onOpenChange={(v) => (v ? null : setDaEliminare(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo piano?</AlertDialogTitle>
            <AlertDialogDescription>Le storie di questa settimana si perdono. Gli altri piani restano.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={elimina.isPending}
              onClick={() => {
                if (!daEliminare) return;
                elimina.mutate(daEliminare.id, {
                  onSuccess: () => {
                    setDaEliminare(null);
                    setScelto(null);
                  },
                });
              }}
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
