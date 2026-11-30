import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarDays, CalendarPlus, MessageSquareText, Pencil, Trash2, WandSparkles, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { useMappaAvatar } from "@/features/avatar";
import { PensieroAura } from "@/features/idee";
import { useOffertaCliente } from "@/features/offerta";
import { usePosizionamento } from "@/features/posizionamento";
import { primoNome } from "@/features/scheda";
import {
  InizioPiano,
  nomePiano,
  PortaNelCalendarioDialog,
  RinominaPianoDialog,
  ScegliSettimana,
  SchedaPiano,
  StorieOggi,
  useCambiaPiano,
  useCreaPiano,
  useEliminaPiano,
  usePianiStories,
  useRinominaPiano,
  useMixStorie,
  useSvuotaOggi,
  type RigaPiano,
} from "@/features/stories";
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
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { cn } from "@/lib/utils";
import { AltreAzioni } from "../components/AltreAzioni";
import { CampoCambia, Riquadro } from "../components/PezziPianoStories";

// Più tempi (30/11/2026): prima Aura decide la settimana, poi cerca l'angolo di ogni giorno, poi scrive le storie.
const FASI_DECIDE = ["Rileggo il tuo avatar e la tua offerta", "Guardo cosa succede questa settimana", "Scelgo l'obiettivo e l'arco della settimana", "Decido cosa deve muovere ogni giorno"] as const;
const FASI_SCRIVE = ["Cerco gli angoli di ogni giorno", "Li metto a confronto e tengo i migliori", "Scrivo le storie, una per una", "Controllo che ogni set sia un ragionamento", "Scrivo i messaggi del dopo"] as const;

/**
 * /area/piano-stories (29/11/2026, richiesta di Wesley): una settimana di storie Instagram
 * disegnata storia per storia. Si inizia con le domande di Aura (`InizioPiano`), poi lei la scrive
 * in due tempi (30/11/2026: prima la strategia, poi le storie) da avatar, offerta, posizionamento e risposte;
 * il cliente la cambia chiedendo ad Aura.
 * Ogni piano resta: si sceglie dall'elenco «Le tue settimane».
 * Due schede (29/11/2026, richiesta di Wesley): «Settimana» (il piano) e «Oggi» (`StorieOggi`: la chat in
 * cui Aura dà il set di storie del giorno). La scheda sta nell'indirizzo: «Oggi» è quella di partenza, `?vista=settimana` il piano.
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
  const rinomina = useRinominaPiano(utente?.id ?? "");
  const [scelto, setScelto] = useState<string | null>(null);
  const [cambiaAperto, setCambiaAperto] = useState(false);
  const [nuova, setNuova] = useState(false);
  const [daPortare, setDaPortare] = useState<RigaPiano | null>(null);
  const navigate = useNavigate();
  const [parametri, setParametri] = useSearchParams();
  // «Oggi» è la scheda di partenza (29/11/2026, Wesley: «prima il tasto di oggi, poi settimana»).
  const vista = parametri.get("vista") === "settimana" ? "settimana" : "oggi";
  const svuota = useSvuotaOggi(utente?.id ?? "");
  const [svuotaAperto, setSvuotaAperto] = useState(false);
  const [mix, setMix] = useMixStorie(utente?.id);
  const [daEliminare, setDaEliminare] = useState<RigaPiano | null>(null);
  const [daRinominare, setDaRinominare] = useState<RigaPiano | null>(null);
  if (!utente) return null;

  // Titolo, poi le due schede a tutta larghezza. Con `fissa` (chat di «Oggi», 29/11/2026) schede e ⋯ restano
  // attaccate in alto mentre si scorre: sono figlie dirette della pagina, così lo «sticky» vale per tutta la chat.
  const intestazione = (azioni?: ReactNode, fissa = false) => (
    <>
      <div className="grid gap-3">
        <Link to="/area/dashboard" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground pointer-coarse:-my-2 pointer-coarse:min-h-9 pointer-coarse:py-2">
          <ArrowLeft className="size-3.5" aria-hidden /> Il tuo percorso
        </Link>
        <PageHeader titolo="Piano Stories" azioni={fissa ? undefined : azioni} className="mb-0 items-center" />
      </div>
      <div className={cn("-mt-2", fissa && "sticky top-(--header-h) z-20 -mx-4 flex items-center gap-2 bg-background/95 px-4 py-2 backdrop-blur-sm md:top-0 md:-mx-1 md:px-1")}>
        <Tabs className={cn(fissa && "min-w-0 flex-1")} value={vista} onValueChange={(v) => setParametri(v === "settimana" ? { vista: "settimana" } : {}, { replace: true })}>
          <TabsList aria-label="Quali storie" className="grid w-full grid-cols-2 sm:inline-flex sm:w-fit pointer-coarse:min-h-[46px]">
            <TabsTrigger value="oggi" className="sm:px-5 pointer-coarse:min-h-10">
              <MessageSquareText aria-hidden /> Oggi
            </TabsTrigger>
            <TabsTrigger value="settimana" className="sm:px-5 pointer-coarse:min-h-10">
              <CalendarDays aria-hidden /> Settimana
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {fissa ? azioni : null}
      </div>
    </>
  );

  if (piani.isLoading || avatar.isLoading || offerta.isLoading) return <div className="grid gap-5">{intestazione()}<SkeletonBlocco altezza="h-96" /></div>;
  if (piani.isError) return <div className="grid gap-5">{intestazione()}<ErroreCaricamento /></div>;

  const handle = posizionamento.data?.contenuto.profilo?.utente || nome?.toLowerCase() || "il_tuo_profilo";
  const tutti = piani.data ?? [];
  const pronti = tutti.filter((p) => p.stato === "pronto" && (p.contenuto.giorni?.length ?? 0) > 0);
  const ultimo = tutti[0];
  const avatarPronto = avatar.data?.mappa.passo === "fatto" && (avatar.data?.schede.length ?? 0) > 0;
  const offertaPronta = !!offerta.data && (!!offerta.data.frase || !!offerta.data.scheda);
  const auraScrive = crea.isPending || cambia.isPending || ultimo?.stato === "in_corso" || tutti.some((p) => p.stato === "in_corso");

  // Prima avatar e offerta: le storie parlano a una persona precisa e portano a un'offerta precisa.
  if (!pronti.length && (!avatarPronto || !offertaPronta)) {
    return (
      <div className="grid gap-5">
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

  // «Oggi»: la chat del set di storie del giorno.
  if (vista === "oggi") {
    return (
      <div className="grid gap-5">
        {intestazione(<AltreAzioni voci={[{ etichetta: "Cancella la chat", icona: Trash2, onClick: () => setSvuotaAperto(true), distruttiva: true, disabilitata: svuota.isPending }]} />, true)}
        <StorieOggi clienteId={utente.id} utente={handle} nome={nome ?? undefined} mix={mix} onMix={setMix} />
        <AlertDialog open={svuotaAperto} onOpenChange={setSvuotaAperto}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancellare la chat di «Oggi»?</AlertDialogTitle>
              <AlertDialogDescription>Si cancellano i messaggi e le storie che non hai portato nel calendario. Quelle già nel calendario restano.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annulla</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => svuota.mutate(undefined, { onSuccess: () => setSvuotaAperto(false) })}>
                Cancella
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // Aura sta scrivendo un piano nuovo (non c'è ancora niente da mostrare, o ne ha appena chiesto un altro).
  if (auraScrive && (crea.isPending || ultimo?.stato === "in_corso" || !pronti.length)) {
    // Strategia già decisa (primo tempo finito): si mostra l'obiettivo mentre Aura scrive.
    const decisa = ultimo?.stato === "in_corso" && !crea.isPending ? ultimo.contenuto.strategia?.obiettivo : undefined;
    return (
      <div className="grid gap-5">
        {intestazione()}
        {decisa ? (
          <Riquadro sfera={false} titolo="Ho deciso la settimana: ora cerco gli angoli e scrivo le storie" testo={`L'obiettivo: ${decisa}`}>
            <PensieroAura key="scrive" fasi={FASI_SCRIVE} stima="Ancora qualche minuto. Puoi anche chiudere la pagina." intervalloMs={20000} />
          </Riquadro>
        ) : (
          <Riquadro sfera={false} titolo="Aura sta pensando la tua settimana di storie" testo="Prima decide la settimana, poi per ogni giorno cerca più angoli e tiene il migliore, poi scrive le storie una per una.">
            <PensieroAura key="decide" fasi={FASI_DECIDE} stima="Ci vogliono circa 4-5 minuti. Puoi anche chiudere la pagina: il piano arriva lo stesso." intervalloMs={20000} />
          </Riquadro>
        )}
      </div>
    );
  }

  // Nessun piano ancora, o ne vuole uno nuovo: si inizia dalle domande di Aura.
  if (!pronti.length || nuova) {
    return (
      <div className="grid gap-5">
        {intestazione()}
        <InizioPiano
          nome={nome ?? undefined}
          nuova={pronti.length > 0}
          errore={!pronti.length && ultimo?.stato === "errore"}
          onAnnulla={pronti.length ? () => setNuova(false) : undefined}
          mix={mix}
          onMix={setMix}
          onCrea={(risposte) => {
            setNuova(false);
            setScelto(null);
            crea.mutate({ risposte, mix });
          }}
        />
      </div>
    );
  }

  const piano = pronti.find((p) => p.id === scelto) ?? pronti[0];

  return (
    <div className="grid gap-5">
      {intestazione()}

      {/* Le azioni della settimana: sul telefono su due righe (quale settimana + ⋯, poi i due tasti), da md in una. */}
      <div className="grid gap-2 md:flex md:items-center md:gap-3">
        <div className="flex min-w-0 items-center gap-2 md:flex-1">
          <div className="min-w-0 flex-1">
            <ScegliSettimana
              piani={pronti}
              apertoId={piano.id}
              bloccato={auraScrive}
              onApri={setScelto}
              onRinomina={setDaRinominare}
              onElimina={setDaEliminare}
              onNuova={() => setNuova(true)}
            />
          </div>
          <AltreAzioni
            voci={[
              { etichetta: "Nuova settimana", icona: CalendarPlus, onClick: () => setNuova(true), disabilitata: auraScrive },
              { etichetta: "Rinomina questa settimana", icona: Pencil, onClick: () => setDaRinominare(piano), disabilitata: auraScrive },
              { etichetta: "Elimina questo piano", icona: Trash2, onClick: () => setDaEliminare(piano), distruttiva: true, disabilitata: auraScrive },
            ]}
          />
        </div>
        <div className="flex gap-2">
          <Button className="flex-1 md:flex-none" disabled={auraScrive} onClick={() => setDaPortare(piano)}>
            <CalendarCheck aria-hidden /> Porta nel calendario
          </Button>
          <Button variant="outline" disabled={auraScrive} aria-expanded={cambiaAperto} onClick={() => setCambiaAperto((v) => !v)}>
            <WandSparkles aria-hidden /> <span className="sm:hidden">Cambia</span>
            <span className="hidden sm:inline">Cambia con Aura</span>
          </Button>
        </div>
      </div>

      {cambiaAperto || cambia.isPending ? (
        <section aria-label="Chiedi ad Aura di cambiare" className="relative grid max-w-[860px] gap-3 rounded-2xl border bg-card/70 p-4 md:p-5">
          {cambia.isPending ? (
            <PensieroAura fasi={["Rileggo la tua richiesta", "Riscrivo le storie"]} stima="Può volerci un paio di minuti." intervalloMs={20000} />
          ) : (
            <>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Chiudi" className="absolute top-2 right-2 text-muted-foreground" onClick={() => setCambiaAperto(false)}>
                <X aria-hidden />
              </Button>
              <CampoCambia onInvia={(t) => cambia.mutate({ pianoId: piano.id, richiesta: t }, { onSuccess: () => setCambiaAperto(false) })} />
            </>
          )}
        </section>
      ) : null}

      <SchedaPiano p={piano.contenuto} utente={handle} />

      <PortaNelCalendarioDialog
        clienteId={utente.id}
        piano={daPortare}
        onChiudi={() => setDaPortare(null)}
        onFatto={() => {
          setDaPortare(null);
          navigate("/area/workflow?tipo=stories");
        }}
      />

      <RinominaPianoDialog
        piano={daRinominare}
        predefinito={daRinominare ? nomePiano({ ...daRinominare, nome: null }, pronti) : ""}
        onChiudi={() => setDaRinominare(null)}
        onSalva={(n) => {
          if (daRinominare) rinomina.mutate({ id: daRinominare.id, nome: n });
          setDaRinominare(null);
        }}
      />

      <AlertDialog open={!!daEliminare} onOpenChange={(v) => (v ? null : setDaEliminare(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare «{daEliminare ? nomePiano(daEliminare, pronti) : ""}»?</AlertDialogTitle>
            <AlertDialogDescription>Le storie di questa settimana si perdono e non si recuperano. Le altre settimane restano, e anche i giorni che hai già portato nel calendario.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={elimina.isPending}
              onClick={() => {
                if (!daEliminare) return;
                const id = daEliminare.id;
                elimina.mutate(id, {
                  onSuccess: () => {
                    setDaEliminare(null);
                    // Se si elimina il piano aperto si torna al più recente; altrimenti resta quello che si guarda.
                    setScelto((s) => (s === id ? null : s));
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
