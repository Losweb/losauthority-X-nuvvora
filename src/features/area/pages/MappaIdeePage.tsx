import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Network, Pencil, Plus, Trash2, WandSparkles, X } from "lucide-react";
import { contaParole } from "@mappa-forma/forma";
import { useAuth } from "@/features/auth";
import { LivelliIdee, PensieroAura } from "@/features/idee";
import { eFerma, MappaAlbero, useCambiaMappa, useCreaMappa, useEliminaMappa, useMappe, useModificaMappa, type RigaMappa } from "@/features/mappa-idee";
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
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { AltreAzioni } from "../components/AltreAzioni";
import { CampoCambia, Riquadro } from "../components/PezziPianoStories";

const FASI = ["Rileggo il tuo lavoro e la tua offerta", "Faccio l'inventario di tutto quello che fai", "Raggruppo in pilastri", "Cerco le parole che usa la tua gente", "Aggiungo problemi, soluzioni e linee rosse"] as const;

const dataBreve = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });

/** Il campo facoltativo prima di creare: su cosa concentrarsi. */
function InizioMappa({ errore, onCrea, onAnnulla }: { errore: boolean; onCrea: (richiesta: string) => void; onAnnulla?: () => void }) {
  const [testo, setTesto] = useState("");
  const invia = (e: FormEvent) => {
    e.preventDefault();
    onCrea(testo.trim());
  };
  return (
    <Riquadro
      titolo={errore ? "Aura non è riuscita a finire la mappa" : "La mappa di tutto il tuo lavoro"}
      testo={
        errore
          ? "Riprova: di solito al secondo giro va."
          : "Aura parte da quello che sa di te (il tuo lavoro, il tuo cliente ideale, la tua offerta) e disegna i temi di cui puoi parlare, con le parole che usa davvero la tua gente. È la base da cui nascono le idee."
      }
    >
      <form onSubmit={invia} className="grid gap-3">
        <label htmlFor="richiesta-mappa" className="text-[15px] font-semibold">
          Vuoi che si concentri su qualcosa? <span className="font-normal text-muted-foreground">(facoltativo)</span>
        </label>
        <Textarea id="richiesta-mappa" rows={2} maxLength={1500} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Es. il servizio che voglio vendere di più, un pubblico in particolare" />
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Network aria-hidden /> {errore ? "Riprova" : "Crea la mappa"}
          </Button>
          {onAnnulla ? (
            <Button type="button" variant="ghost" onClick={onAnnulla}>
              Torna alla mappa
            </Button>
          ) : null}
        </div>
      </form>
    </Riquadro>
  );
}

/**
 * /area/mappa-idee (30/11/2026, richiesta di Wesley: il terzo livello della sezione Idee, «basato
 * sulla mia skill Mappa di Idee»). Aura scrive la mappa in sottofondo (aura-mappa); la pagina la
 * disegna (`MappaAlbero`): al clic su una parola i sinonimi e «Crea un'idea» in Idea Script.
 */
export default function MappaIdeePage() {
  const { utente } = useAuth();
  const mappe = useMappe(utente?.id);
  const crea = useCreaMappa();
  const cambia = useCambiaMappa();
  const elimina = useEliminaMappa();
  const [scelta, setScelta] = useState<string | null>(null);
  const [nuova, setNuova] = useState(false);
  const [cambiaAperto, setCambiaAperto] = useState(false);
  const [daEliminare, setDaEliminare] = useState<RigaMappa | null>(null);
  /** Modalità «Modifica» (30/11/2026): matite e «+» sempre visibili, anche sul telefono. */
  const [inModifica, setInModifica] = useState(false);
  const correggi = useModificaMappa(utente?.id ?? "");
  if (!utente) return null;

  const testa = (azioni?: ReactNode) => (
    <div className="grid gap-4">
      <LivelliIdee />
      <PageHeader titolo="Mappa di idee" azioni={azioni} className="mb-0 items-center" />
    </div>
  );

  if (mappe.isLoading) return <div className="grid gap-5">{testa()}<SkeletonBlocco altezza="h-96" /></div>;
  if (mappe.isError) return <div className="grid gap-5">{testa()}<ErroreCaricamento /></div>;

  const tutte = mappe.data ?? [];
  // Una mappa che Aura sta riscrivendo («Cambia con Aura») resta visibile: ha già i pilastri.
  const pronte = tutte.filter((m) => m.stato !== "errore" && m.contenuto.pilastri.length > 0);
  const ultima = tutte[0];
  const scrive = crea.isPending || tutte.some((m) => m.stato === "in_corso" && !eFerma(m));

  if (scrive && (crea.isPending || (ultima?.stato === "in_corso" && !ultima.contenuto.pilastri.length) || !pronte.length)) {
    return (
      <div className="grid gap-5">
        {testa()}
        <Riquadro sfera={false} titolo="Aura sta disegnando la tua mappa" testo="Prima mette in fila tutto quello che fai, poi lo raggruppa in pilastri e cerca come lo dice la tua gente.">
          <PensieroAura fasi={FASI} stima="Ci vogliono circa 1-2 minuti. Puoi anche chiudere la pagina: la mappa arriva lo stesso." intervalloMs={18000} />
        </Riquadro>
      </div>
    );
  }

  if (!pronte.length || nuova) {
    return (
      <div className="grid gap-5">
        {testa()}
        <InizioMappa
          errore={!pronte.length && !!ultima && (ultima.stato === "errore" || eFerma(ultima))}
          onAnnulla={pronte.length ? () => setNuova(false) : undefined}
          onCrea={(r) => {
            setNuova(false);
            setScelta(null);
            crea.mutate(r);
          }}
        />
      </div>
    );
  }

  const mappa = pronte.find((m) => m.id === scelta) ?? pronte[0];
  const m = mappa.contenuto;
  const modificabile = mappa.stato === "pronto" && !scrive;
  const azioni = (
    <>
      <Button variant={inModifica ? "default" : "outline"} disabled={!modificabile} aria-pressed={inModifica} onClick={() => setInModifica((v) => !v)}>
        {inModifica ? <Check aria-hidden /> : <Pencil aria-hidden />} {inModifica ? "Fatto" : "Modifica"}
      </Button>
      <Button variant="outline" disabled={scrive} aria-expanded={cambiaAperto} onClick={() => setCambiaAperto((v) => !v)}>
        <WandSparkles aria-hidden /> <span className="sm:hidden">Aura</span>
        <span className="hidden sm:inline">Cambia con Aura</span>
      </Button>
      <AltreAzioni
        voci={[
          { etichetta: "Nuova mappa", icona: Plus, onClick: () => setNuova(true), disabilitata: scrive },
          { etichetta: "Elimina questa mappa", icona: Trash2, onClick: () => setDaEliminare(mappa), distruttiva: true, disabilitata: scrive },
        ]}
      />
    </>
  );

  return (
    <div className="grid min-w-0 gap-5">
      {testa(azioni)}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] text-muted-foreground">
        <span>
          {m.pilastri.length} rami · {contaParole(m)} parole.{" "}
          {inModifica ? (
            <span className="text-foreground">Usa la matita per correggere o eliminare, il «+» per aggiungere.</span>
          ) : (
            <span className="max-sm:hidden">Tocca una parola per vedere come la dice la gente e creare un'idea. Passa sopra un box per correggerlo.</span>
          )}
        </span>
        {pronte.length > 1 ? (
          <select aria-label="Quale mappa" className="h-8 rounded-sm border bg-card px-2 text-[13px] text-foreground" value={mappa.id} onChange={(e) => setScelta(e.target.value)}>
            {pronte.map((r, i) => (
              <option key={r.id} value={r.id}>
                {i === 0 ? "La più recente" : "Mappa"} del {dataBreve(r.created_at)}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {cambiaAperto || cambia.isPending || mappa.stato === "in_corso" ? (
        <section aria-label="Chiedi ad Aura di cambiare" className="relative grid max-w-[860px] gap-3 rounded-2xl border bg-card/70 p-4 md:p-5">
          {cambia.isPending || (mappa.stato === "in_corso" && !eFerma(mappa)) ? (
            <PensieroAura fasi={["Rileggo la tua richiesta", "Riscrivo la mappa"]} stima="Ci vuole un paio di minuti." intervalloMs={20000} />
          ) : (
            <>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Chiudi" className="absolute top-2 right-2 text-muted-foreground" onClick={() => setCambiaAperto(false)}>
                <X aria-hidden />
              </Button>
              <CampoCambia
                esempio="Es. aggiungi un pilastro sui prezzi, più parole per chi parte da zero, togli la nicchia allargata"
                onInvia={(t) => cambia.mutate({ mappaId: mappa.id, richiesta: t }, { onSuccess: () => setCambiaAperto(false) })}
              />
            </>
          )}
        </section>
      ) : null}

      {mappa.richiesta ? (
        <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
          <Pencil className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Hai chiesto: «{mappa.richiesta}»
        </p>
      ) : null}

      <MappaAlbero m={m} modifica={inModifica} onModifica={modificabile ? (c) => correggi.mutate({ mappaId: mappa.id, modifica: c }) : undefined} />

      <AlertDialog open={!!daEliminare} onOpenChange={(v) => (v ? null : setDaEliminare(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa mappa?</AlertDialogTitle>
            <AlertDialogDescription>La mappa si perde e non si recupera. Le idee che hai già creato restano.</AlertDialogDescription>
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
                    setScelta((s) => (s === id ? null : s));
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
