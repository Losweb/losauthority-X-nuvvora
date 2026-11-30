import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Plus, Repeat, Trash2 } from "lucide-react";
import { NOME_PONTE, PUNTI_PONTE, SPIEGA_PONTE, type Serie } from "@serie-forma/forma";
import { useAuth } from "@/features/auth";
import { useMappaAvatar } from "@/features/avatar";
import { CardSerie, eFermo, SchedaSerieSheet, useContentSeries, useCreaSeries, useEliminaSeries, useSchedaSerie, useSerieInStile, type RigaSeries } from "@/features/content-series";
import { LivelliIdee, PensieroAura, linkCreaIdee } from "@/features/idee";
import { useOffertaCliente } from "@/features/offerta";
import { BarraMix } from "@/features/stories";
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
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { AltreAzioni } from "../components/AltreAzioni";
import { Riquadro } from "../components/PezziPianoStories";

const FASI = [
  "Rileggo il tuo avatar e la tua offerta",
  "Guardo dove stanno i video che pubblichi già",
  "Cerco più angoli per arrivare alla tua persona",
  "Passo ogni idea dal test della serie",
  "Scelgo il gruppo e da dove partire",
] as const;

/** Le frasi unite con un punto solo, anche quando finiscono già con il punto. */
const frase = (parti: string[]) => parti.map((p) => p.trim().replace(/[.\s]+$/, "")).filter(Boolean).join(". ") + ".";
/** Le serie scritte con l'id (s1, s2…) nelle righe di prima del 30/11/2026 diventano il loro nome. */
const conNomi = (t: string, serie: Serie[]) => t.replace(/\bs\d+x?\b/g, (id) => {
  const s = serie.find((x) => x.id === id);
  return s ? `«${s.nome}»` : id;
});

const dataBreve = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });

function InizioSerie({ errore, onCrea, onAnnulla }: { errore: boolean; onCrea: (richiesta: string) => void; onAnnulla?: () => void }) {
  const [testo, setTesto] = useState("");
  const invia = (e: FormEvent) => {
    e.preventDefault();
    onCrea(testo.trim());
  };
  return (
    <Riquadro
      titolo={errore ? "Aura non è riuscita a finire le serie" : "Le tue content series"}
      testo={
        errore
          ? "Riprova: di solito al secondo giro va."
          : "Una content series è un video che si ripete senza finire: una cosa resta fissa, una cambia. Aura ne pensa da 4 a 6 per il tuo cliente ideale, da angoli diversi: per dare valore, per farti conoscere e per vendere."
      }
    >
      <form onSubmit={invia} className="grid gap-3">
        <label htmlFor="richiesta-serie" className="text-[15px] font-semibold">
          Qualcosa da sapere? <span className="font-normal text-muted-foreground">(facoltativo)</span>
        </label>
        <Textarea id="richiesta-serie" rows={2} maxLength={1500} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Es. non voglio parlare in camera tutti i giorni, ho un'idea di serie da valutare, voglio vendere di più" />
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Repeat aria-hidden /> {errore ? "Riprova" : "Crea le serie"}
          </Button>
          {onAnnulla ? (
            <Button type="button" variant="ghost" onClick={onAnnulla}>
              Torna alle serie
            </Button>
          ) : null}
        </div>
      </form>
    </Riquadro>
  );
}

/**
 * /area/content-series (30/11/2026, richiesta di Wesley: il secondo livello della sezione Idee). Aura
 * scrive il gruppo di serie in sottofondo (aura-serie, metodo della skill LosContentSeries); la pagina
 * le mette sui tre punti del ponte. Ogni serie: scheda completa → stile → puntata in Idea Script.
 */
export default function ContentSeriesPage() {
  const { utente } = useAuth();
  const navigate = useNavigate();
  const gruppi = useContentSeries(utente?.id);
  const avatar = useMappaAvatar(utente?.id);
  const offerta = useOffertaCliente(utente?.id);
  const crea = useCreaSeries();
  const scheda = useSchedaSerie();
  const inStile = useSerieInStile();
  const elimina = useEliminaSeries();
  const [scelto, setScelto] = useState<string | null>(null);
  const [nuovo, setNuovo] = useState(false);
  const [aperta, setAperta] = useState<string | null>(null);
  const [daEliminare, setDaEliminare] = useState<RigaSeries | null>(null);
  if (!utente) return null;

  const testa = (azioni?: ReactNode) => (
    <div className="grid gap-4">
      <LivelliIdee />
      <PageHeader titolo="Content Series" azioni={azioni} className="mb-0 items-center" />
    </div>
  );

  if (gruppi.isLoading || avatar.isLoading || offerta.isLoading) return <div className="grid gap-5">{testa()}<SkeletonBlocco altezza="h-96" /></div>;
  if (gruppi.isError) return <div className="grid gap-5">{testa()}<ErroreCaricamento /></div>;

  const tutti = gruppi.data ?? [];
  const pronti = tutti.filter((g) => g.stato === "pronto" && g.contenuto.serie.length > 0);
  const ultimo = tutti[0];
  const scrive = crea.isPending || tutti.some((g) => g.stato === "in_corso" && !eFermo(g));
  const avatarPronto = avatar.data?.mappa.passo === "fatto" && (avatar.data?.schede.length ?? 0) > 0;
  const offertaPronta = !!offerta.data && (!!offerta.data.frase || !!offerta.data.scheda);

  // Le serie parlano a una persona precisa e portano a un'offerta precisa.
  if (!pronti.length && (!avatarPronto || !offertaPronta)) {
    return (
      <div className="grid gap-5">
        {testa()}
        <Riquadro
          titolo={avatarPronto ? "Prima la tua offerta" : "Prima il tuo avatar"}
          testo={`Le serie arrivano al tuo cliente ideale da angoli diversi e lo portano verso quello che vendi: Aura le pensa partendo dal tuo avatar e dalla tua offerta. ${avatarPronto ? "Scrivi l'offerta" : "Fai prima l'avatar, poi l'offerta"}, poi torna qui.`}
        >
          <Link to={avatarPronto ? "/area/cervello/offerta" : "/area/cervello/avatar"} className={buttonVariants({ size: "lg" })}>
            {avatarPronto ? "Vai all'offerta" : "Vai all'avatar"} <ArrowRight aria-hidden />
          </Link>
        </Riquadro>
      </div>
    );
  }

  if (scrive && (crea.isPending || ultimo?.stato === "in_corso" || !pronti.length)) {
    return (
      <div className="grid gap-5">
        {testa()}
        <Riquadro sfera={false} titolo="Aura sta pensando le tue serie" testo="Cerca più strade per arrivare alla stessa persona, passa ogni idea da un test e tiene le migliori.">
          <PensieroAura fasi={FASI} stima="Ci vogliono circa 1-2 minuti. Puoi anche chiudere la pagina: le serie arrivano lo stesso." intervalloMs={18000} />
        </Riquadro>
      </div>
    );
  }

  if (!pronti.length || nuovo) {
    return (
      <div className="grid gap-5">
        {testa()}
        <InizioSerie
          errore={!pronti.length && !!ultimo && (ultimo.stato === "errore" || eFermo(ultimo))}
          onAnnulla={pronti.length ? () => setNuovo(false) : undefined}
          onCrea={(r) => {
            setNuovo(false);
            setScelto(null);
            crea.mutate(r);
          }}
        />
      </div>
    );
  }

  const gruppo = pronti.find((g) => g.id === scelto) ?? pronti[0];
  const g = gruppo.contenuto;
  const partenza = new Set(g.partire?.serie ?? []);
  const serieAperta = g.serie.find((s) => s.id === aperta) ?? null;
  const occupato = scheda.isPending || inStile.isPending;
  const inScrittura = scheda.isPending ? scheda.variables?.serieId : undefined;

  const scriviScheda = (s: Serie) => scheda.mutate({ gruppoId: gruppo.id, serieId: s.id }, { onSuccess: () => setAperta(s.id) });
  const faiStile = (s: Serie) =>
    inStile.mutate(
      { gruppoId: gruppo.id, serieId: s.id },
      { onSuccess: (stileId) => navigate(`${linkCreaIdee(stileId)}&nuova=1`) },
    );

  const azioni = (
    <AltreAzioni
      voci={[
        { etichetta: "Nuove serie", icona: Plus, onClick: () => setNuovo(true), disabilitata: scrive || occupato },
        { etichetta: "Elimina queste serie", icona: Trash2, onClick: () => setDaEliminare(gruppo), distruttiva: true, disabilitata: scrive || occupato },
      ]}
    />
  );

  return (
    <div className="grid gap-6">
      {testa(azioni)}

      {pronti.length > 1 ? (
        <select aria-label="Quali serie" className="h-8 w-fit rounded-sm border bg-card px-2 text-[13px]" value={gruppo.id} onChange={(e) => setScelto(e.target.value)}>
          {pronti.map((r, i) => (
            <option key={r.id} value={r.id}>
              {i === 0 ? "Le più recenti" : "Serie"} del {dataBreve(r.created_at)}
            </option>
          ))}
        </select>
      ) : null}

      {/* Il quadro generale: cosa manca oggi, la proporzione, da dove partire. */}
      <section className="grid gap-4 rounded-2xl border bg-card p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:p-6">
        <div className="grid content-start gap-2">
          <h3 className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Cosa manca oggi</h3>
          <p className="text-[15px] leading-relaxed">{g.manca || "—"}</p>
          {g.partire ? (
            <p className="text-[14px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Primo mese:</span> {frase([g.partire.serie.map((id) => `«${g.serie.find((s) => s.id === id)?.nome ?? id}»`).join(", "), conNomi(g.partire.ritmo, g.serie), conNomi(g.partire.perche, g.serie)])}
            </p>
          ) : null}
        </div>
        {g.proporzione ? (
          <div className="grid content-start gap-2">
            <BarraMix mix={g.proporzione} etichetta="Quanto spazio a ogni lavoro" />
            {g.proporzione.perche ? <p className="text-[13px] leading-snug text-muted-foreground">{g.proporzione.perche}</p> : null}
          </div>
        ) : null}
      </section>

      {/* Le serie sui tre punti del ponte. */}
      {PUNTI_PONTE.map((p) => {
        const qui = g.serie.filter((s) => s.ponte === p);
        if (!qui.length) return null;
        return (
          <section key={p} className="grid gap-3" aria-label={NOME_PONTE[p]}>
            <div className="grid gap-0.5">
              <h3 className="text-[18px] font-semibold">{NOME_PONTE[p]}</h3>
              <p className="text-[13px] text-muted-foreground">{SPIEGA_PONTE[p]}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {qui.map((s) => (
                <CardSerie
                  key={s.id}
                  s={s}
                  partenza={partenza.has(s.id)}
                  scrive={inScrittura === s.id}
                  occupato={occupato}
                  onScheda={() => scriviScheda(s)}
                  onApri={() => setAperta(s.id)}
                  onStile={() => faiStile(s)}
                />
              ))}
            </div>
          </section>
        );
      })}

      <div className="divide-y rounded-2xl border bg-card px-4 md:px-5">
        {g.quadro.length ? (
          <Dettaglio titolo="Il quadro di partenza" riassunto="da cosa è partita Aura">
            <ul className="grid gap-1.5 text-[14px] leading-snug">
              {g.quadro.map((r) => (
                <li key={r}>· {r}</li>
              ))}
            </ul>
          </Dettaglio>
        ) : null}
        {g.scartate.length ? (
          <Dettaglio titolo="Idee scartate" riassunto={`${g.scartate.length} idee`}>
            <ul className="grid gap-2 text-[14px] leading-snug">
              {g.scartate.map((x) => (
                <li key={x.idea}>
                  <span className="font-medium">{x.idea}</span> <span className="text-muted-foreground">— {x.perche}</span>
                </li>
              ))}
            </ul>
          </Dettaglio>
        ) : null}
        {g.verificare.length ? (
          <Dettaglio titolo="Da verificare" riassunto={`${g.verificare.length} punti`}>
            <ul className="grid gap-1.5 text-[14px] leading-snug">
              {g.verificare.map((r) => (
                <li key={r}>· {r}</li>
              ))}
            </ul>
          </Dettaglio>
        ) : null}
      </div>

      <SchedaSerieSheet
        serie={serieAperta?.scheda ? serieAperta : null}
        occupato={occupato}
        onChiudi={() => setAperta(null)}
        onStile={() => serieAperta && faiStile(serieAperta)}
        onRiscrivi={() => {
          if (!serieAperta) return;
          setAperta(null);
          scriviScheda(serieAperta);
        }}
      />

      <AlertDialog open={!!daEliminare} onOpenChange={(v) => (v ? null : setDaEliminare(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare queste serie?</AlertDialogTitle>
            <AlertDialogDescription>Le serie e le loro schede si perdono e non si recuperano. Gli stili che hai già creato restano nella pagina Stili.</AlertDialogDescription>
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
