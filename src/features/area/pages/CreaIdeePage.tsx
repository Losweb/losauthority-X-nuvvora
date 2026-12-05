import { AvvisoSenzaAvatar } from "../components/percorso/AvvisoSenzaAvatar";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PanelLeftOpen, Plus, Sparkles } from "lucide-react";
import { useAuth } from "@/features/auth";
import { primoNome } from "@/features/scheda";
import {
  auraLavora,
  BARRA_COMPOSER,
  ComposerAura,
  FlussoMessaggi,
  LivelliIdee,
  RailSessioni,
  SheetIdeeSalvate,
  SheetVoce,
  StudioVuoto,
  ordinaIdee,
  useCambiaStatoIdea,
  useIdeeSalvate,
  useInviaAdAura,
  usePortaNelWorkflow,
  useRipristinaVersione,
  useSessione,
  useSessioni,
  useStili,
  useVoceCliente,
  type Idea,
  type Messaggio,
} from "@/features/idee";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import { eInvioFermato } from "@/shared/utils/invocaEdge";
import { cn } from "@/lib/utils";

/** Dove si ricorda la conversazione aperta (per utente) e il pannello conversazioni. */
const chiaveSessione = (clienteId: string) => `losauthority:crea-idee:sessione:${clienteId}`;
const CHIAVE_RAIL = "losauthority:crea-idee:rail";

/** localStorage può mancare o lanciare (navigazione privata, dati bloccati): allora non si ricorda nulla. */
function leggiRicordo(chiave: string): string | null {
  try {
    return window.localStorage.getItem(chiave);
  } catch {
    return null;
  }
}
function scriviRicordo(chiave: string, valore: string | null) {
  try {
    if (valore === null) window.localStorage.removeItem(chiave);
    else window.localStorage.setItem(chiave, valore);
  } catch {
    // Senza storage la pagina funziona lo stesso: si riparte solo da una sessione nuova.
  }
}

/**
 * /area/crea-idee → lo "studio" di Aura: a sinistra le sessioni, al centro la
 * conversazione con le proposte sotto ogni risposta, in basso il composer.
 * Con "/" nel composer (o arrivando da /area/stili con ?stile=) si aggancia
 * uno stile della pagina Stili: Aura scrive le proposte in quel format. Lo
 * stile resta agganciato per tutta la sessione (riaprendola torna quello
 * dell'ultimo messaggio) finché il cliente non lo toglie.
 */
export default function CreaIdeePage() {
  const { utente } = useAuth();
  const clienteId = utente?.id ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  /** Riparte dalla conversazione lasciata aperta: cambiando sezione e tornando qui non si riparte da zero. */
  // Arrivando con ?spunto= (una parola della Mappa di idee, 30/11/2026) si parte da una sessione nuova con il testo già nel campo.
  // Con ?nuova=1 (una serie appena diventata stile) idem, senza testo.
  const spuntoArrivo = searchParams.get("spunto")?.slice(0, 500) || undefined;
  const [sessioneId, setSessioneId] = useState<string | null>(() => (spuntoArrivo || searchParams.has("nuova") ? null : leggiRicordo(chiaveSessione(clienteId))));
  const [spunto, setSpunto] = useState<string | undefined>(spuntoArrivo);
  /** Pannello conversazioni: chiuso al primo ingresso, poi resta come l'ha lasciato il cliente. */
  const [railAperto, setRailAperto] = useState(() => leggiRicordo(CHIAVE_RAIL) === "1");
  /** La sessione ritrovata va controllata una volta: se nel frattempo non esiste più si riparte da una nuova. */
  const daVerificare = useRef(sessioneId);
  /**
   * Stile scelto a mano in questa sessione (da "/", dalla X della chip o dal link "Usa in Crea idee").
   * undefined = nessuna scelta: vale lo stile dell'ultimo messaggio della sessione.
   */
  const [stileManuale, setStileManuale] = useState<string | null | undefined>(() => searchParams.get("stile") ?? undefined);
  /**
   * Invio in corso: sessione da cui è partito (null = nuova), testo del cliente ("" per una riprova),
   * stile agganciato e id della risposta Aura attesa. Si vede SOLO in quella sessione.
   */
  const [pendente, setPendente] = useState<{ sessioneId: string | null; testo: string; stileId: string | null; auraId: string | null } | null>(null);
  /**
   * La matita: l'idea su cui il cliente lavora con Aura. Dal 05/12/2026 resta accesa finché non la chiude (prima
   * valeva per un messaggio): si può chiedere, discutere e ritoccare la stessa idea più volte.
   */
  const [ideaInModifica, setIdeaInModifica] = useState<Idea | null>(null);
  /** «Cosa Aura ha imparato di te». */
  const [voceAperta, setVoceAperta] = useState(false);
  /** Per il tasto stop: interrompe la richiesta in corso. */
  const fermaRef = useRef<AbortController | null>(null);
  /** Sessione a schermo, letta dalle callback dell'invio (che arrivano dopo, quando magari il cliente è altrove). */
  const sessioneAperta = useRef(sessioneId);
  useEffect(() => {
    sessioneAperta.current = sessioneId;
  }, [sessioneId]);

  useEffect(() => {
    scriviRicordo(chiaveSessione(clienteId), sessioneId);
  }, [clienteId, sessioneId]);
  useEffect(() => {
    scriviRicordo(CHIAVE_RAIL, railAperto ? "1" : null);
  }, [railAperto]);

  const sessioni = useSessioni(utente?.id);
  useEffect(() => {
    if (daVerificare.current === null || !sessioni.data) return;
    if (!sessioni.data.some((s) => s.id === daVerificare.current)) setSessioneId(null);
    daVerificare.current = null;
  }, [sessioni.data]);
  const sessione = useSessione(sessioneId);
  const salvate = useIdeeSalvate(utente?.id);
  const stili = useStili(utente?.id);
  const invia = useInviaAdAura(clienteId);
  const cambia = useCambiaStatoIdea(clienteId);
  const porta = usePortaNelWorkflow(clienteId);
  const ripristina = useRipristinaVersione(clienteId);
  const noteVoce = useVoceCliente(utente?.id);

  // ?stile= e ?spunto= servono solo all'arrivo: lo togliamo dall'URL per non riagganciarlo a ogni ricarica.
  useEffect(() => {
    if (searchParams.has("stile") || searchParams.has("spunto") || searchParams.has("nuova")) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Il segnaposto "Aura pensa" resta finché la risposta vera non compare tra i messaggi caricati (derivato, niente effetti),
  // e solo nella sessione da cui è partito: aprendo un'altra conversazione o "Nuova sessione" non ci deve comparire.
  const rispostaArrivata = pendente?.auraId != null && (sessione.data?.messaggi.some((m) => m.id === pendente.auraId) ?? false);
  const pendenteVisibile = pendente !== null && pendente.sessioneId === sessioneId && !rispostaArrivata ? pendente : null;

  if (!utente) return null;
  const nome = primoNome(utente.nombre);
  const occupato = cambia.isPending || porta.isPending || ripristina.isPending;
  // Solo quello che succede nella sessione a schermo: un invio partito da un'altra non blocca questa.
  const auraScrive = pendenteVisibile !== null || (sessione.data?.messaggi.some(auraLavora) ?? false);
  const listaStili = stili.data ?? [];
  const stileDellaSessione = (sessione.data?.messaggi.filter((m) => m.ruolo === "cliente").at(-1)?.stile_id ?? null);
  const stileId = stileManuale !== undefined ? stileManuale : stileDellaSessione;
  const stileScelto = stileId ? (listaStili.find((s) => s.id === stileId && s.stato === "pronta") ?? null) : null;

  /** Apre una sessione (null = nuova): lo stile riparte da quello della sessione aperta. */
  function apriSessione(id: string | null) {
    setSessioneId(id);
    setStileManuale(undefined);
    setIdeaInModifica(null);
  }

  function nuovoFerma() {
    const controller = new AbortController();
    fermaRef.current = controller;
    return controller.signal;
  }

  function manda(testo: string) {
    const conStile = stileScelto?.id ?? null;
    const da = sessioneId;
    // La matita resta accesa: i messaggi dopo continuano a parlare di quell'idea finché il cliente non la chiude.
    const daModificare = ideaInModifica && ideaInModifica.sessione_id === da ? ideaInModifica.id : null;
    setPendente({ sessioneId: da, testo, stileId: conStile, auraId: null });
    // Lo stile resta agganciato: i messaggi dopo il primo continuano nello stesso format.
    setStileManuale(conStile);
    invia.mutate(
      { sessioneId: da, messaggio: testo, stileId: conStile, ideaId: daModificare, signal: nuovoFerma() },
      {
        onSuccess: (r) => {
          // Se il cliente nel frattempo ha aperto un'altra conversazione non lo riportiamo indietro.
          if (sessioneAperta.current === da) setSessioneId(r.sessione_id);
          setPendente({ sessioneId: r.sessione_id, testo, stileId: conStile, auraId: r.messaggio_id });
        },
        onError: (err) => {
          setPendente(null);
          // Il testo torna nel composer: non si perde quello che il cliente ha scritto.
          // Fermato in una sessione esistente il messaggio è già nella conversazione (con «Riprova»).
          if (!eInvioFermato(err) || da === null) setSpunto(testo);
        },
      },
    );
  }
  function riprova(m: Messaggio) {
    setPendente({ sessioneId: m.sessione_id, testo: "", stileId: null, auraId: null });
    invia.mutate(
      { riprovaId: m.id, sessioneId: m.sessione_id, signal: nuovoFerma() },
      {
        onSuccess: (r) => setPendente({ sessioneId: m.sessione_id, testo: "", stileId: null, auraId: r.messaggio_id }),
        onError: () => setPendente(null),
      },
    );
  }
  /** Tasto stop: chiude la richiesta, aura-idee se ne accorge e segna la risposta come fermata. */
  function ferma() {
    fermaRef.current?.abort();
    fermaRef.current = null;
  }
  /** La matita su una scheda: il composer si prepara a modificare quell'idea (un secondo clic la lascia). */
  function modifica(idea: Idea) {
    setIdeaInModifica((attuale) => (attuale?.id === idea.id ? null : idea));
    if (window.matchMedia("(pointer: fine)").matches) document.getElementById("composer-aura")?.focus({ preventScroll: true });
  }
  /** «Chiedi ad Aura» su una frase selezionata: la matita va su quell'idea e la frase entra nel campo tra «». */
  function cita(idea: Idea, frase: string) {
    setIdeaInModifica(idea);
    setSpunto(`«${frase}» `);
    document.getElementById("composer-aura")?.focus({ preventScroll: true });
  }
  const salva = (idea: Idea) => cambia.mutate({ idea, stato: "salvata" });
  const scarta = (idea: Idea) => cambia.mutate({ idea, stato: "scartata" });
  const workflow = (idea: Idea) => porta.mutate(idea);

  // Con un invio in corso su una sessione nuova mostriamo già il flusso, non la schermata vuota.
  const vuota = sessioneId === null && pendenteVisibile === null;
  const messaggi = sessione.data?.messaggi ?? [];
  const idee = sessione.data?.idee ?? [];
  // L'etichetta della matita con il numero e il titolo di oggi (dopo una modifica il titolo può cambiare).
  const { correnti, numero } = ordinaIdee(idee);
  const ideaAttiva = ideaInModifica && ideaInModifica.sessione_id === sessioneId ? (correnti.find((i) => i.id === ideaInModifica.id) ?? ideaInModifica) : null;
  const etichettaMatita = ideaAttiva ? `${numero.get(ideaAttiva.id) ? `Idea ${numero.get(ideaAttiva.id)} · ` : ""}${ideaAttiva.titolo}` : null;
  // Una riprova mostra solo Aura che pensa (il messaggio del cliente è già nel flusso).
  const testoPendente = pendenteVisibile === null ? null : pendenteVisibile.testo;
  const stilePendente = pendenteVisibile?.stileId ? (listaStili.find((s) => s.id === pendenteVisibile.stileId)?.titolo ?? null) : null;

  return (
    // Pagina fissa: scorre solo la conversazione. Il main dello shell ha pt-10 + pb-20: con -mt-4 e -mb-16
    // il composer arriva a 1rem dal fondo della finestra e la pagina non scorre.
    // Sul telefono scorre la pagina e il composer resta incollato in basso (sticky); -mb-16 annulla il pb-16 del main.
    <div
      className={cn(
        // grid-rows minmax(0,1fr): la riga è alta quanto il contenitore anche se la chat è lunga (Safari incluso).
        "-mb-16 grid gap-6 md:-mb-10 md:h-[calc(var(--vh-finestra)-var(--header-h)-1.5rem)] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden",
        railAperto && "lg:grid-cols-[220px_minmax(0,1fr)]",
      )}
    >
      {railAperto ? (
        <div className="hidden min-h-0 lg:block">
          <RailSessioni
            sessioni={sessioni.data ?? []}
            correnteId={sessioneId}
            onApri={apriSessione}
            onNuova={() => apriSessione(null)}
            onChiudi={() => setRailAperto(false)}
          />
        </div>
      ) : null}

      <section className="flex min-h-0 min-w-0 flex-col" aria-label="Studio di Aura">
        {/* Sul telefono scorre la pagina (29/11/2026, Wesley: «devo risalire tutta la chat per arrivare ai tasti»):
            l'intestazione si «scioglie» (max-md:contents) e la riga di sessione e «Salvate» resta attaccata sotto
            la barra del sito; il titolo scorre via. Da md la chat scorre nel suo riquadro e non serve. */}
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 max-md:contents">
          <div className="flex items-center gap-3 max-md:mb-3">
            {!railAperto ? (
              <Button
                size="icon"
                variant="outline"
                className="hidden text-muted-foreground lg:inline-flex"
                aria-label="Mostra conversazioni"
                title="Mostra conversazioni"
                onClick={() => setRailAperto(true)}
              >
                <PanelLeftOpen aria-hidden />
              </Button>
            ) : null}
            <div className="grid min-w-0 gap-2">
              {/* I tre livelli della sezione Idee (30/11/2026): questa è «Idea Script». */}
              <LivelliIdee />
              <h2 className="text-[28px] leading-tight">Idea Script</h2>
            </div>
          </div>
          {/* Su telefono il gruppo si stringe (la select per prima): «Salvate» resta visibile. */}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 max-md:sticky max-md:top-(--header-h) max-md:z-20 max-md:-mx-4 max-md:mb-3 max-md:justify-between max-md:bg-background/95 max-md:px-4 max-md:py-2 max-md:backdrop-blur-sm">
            {!railAperto ? (
              <Button size="sm" variant="outline" className="hidden lg:inline-flex" disabled={sessioneId === null} onClick={() => apriSessione(null)}>
                <Plus aria-hidden /> Nuova sessione
              </Button>
            ) : null}
            <select
              aria-label="Sessione"
              className="h-8 max-w-[180px] min-w-0 flex-1 rounded-sm border bg-card px-2 text-base pointer-coarse:h-9 sm:flex-none md:text-sm lg:hidden"
              value={sessioneId ?? ""}
              onChange={(e) => apriSessione(e.target.value || null)}
            >
              <option value="">Nuova sessione</option>
              {(sessioni.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.titolo}
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" onClick={() => setVoceAperta(true)} title="Cosa Aura ha imparato di te">
              <Sparkles aria-hidden /> <span className="max-sm:sr-only">La tua voce</span>
              {(noteVoce.data?.length ?? 0) > 0 ? <span className="figure ml-1 rounded-full bg-muted px-1.5 text-[12px]">{noteVoce.data?.length}</span> : null}
            </Button>
            <SheetIdeeSalvate idee={salvate.data ?? []} occupato={occupato} onScarta={scarta} onWorkflow={workflow} />
            <SheetVoce clienteId={clienteId} aperto={voceAperta} onApertoChange={setVoceAperta} />
          </div>
        </header>

        <div data-chat-scroll className="min-h-0 flex-1 overflow-y-auto px-1 pb-4 [scrollbar-width:thin]" aria-live="polite">
          {vuota ? <div className="mx-auto mb-4 w-full max-w-[860px]"><AvvisoSenzaAvatar clienteId={utente.id} /></div> : null}
          {vuota ? <StudioVuoto nome={nome} onSpunto={setSpunto} /> : null}
          {!vuota && sessioneId !== null && sessione.isLoading ? <SkeletonBlocco altezza="h-48" /> : null}
          {!vuota && sessione.isError ? <ErroreCaricamento /> : null}
          {!vuota && (sessione.data || sessioneId === null) ? (
            <FlussoMessaggi
              messaggi={messaggi}
              idee={idee}
              stili={listaStili}
              pendente={testoPendente}
              pendenteStile={stilePendente}
              occupato={occupato}
              onRiprova={riprova}
              onSalva={salva}
              onScarta={scarta}
              onWorkflow={workflow}
              onModifica={auraScrive ? undefined : modifica}
              ideaInModifica={ideaInModifica?.id ?? null}
              onRipristina={auraScrive ? undefined : (v) => ripristina.mutate(v)}
              onCita={auraScrive ? undefined : cita}
              noteVoce={noteVoce.data}
              onApriVoce={() => setVoceAperta(true)}
            />
          ) : null}
        </div>

        <div className={BARRA_COMPOSER}>
          <ComposerAura
            auraViva={!vuota}
            inAttesa={auraScrive}
            onInvia={manda}
            onFerma={pendenteVisibile !== null && pendenteVisibile.auraId === null ? ferma : undefined}
            suggerito={spunto}
            onSuggeritoUsato={() => setSpunto(undefined)}
            stili={listaStili}
            stileScelto={stileScelto}
            onStileChange={(s) => setStileManuale(s?.id ?? null)}
            inModifica={etichettaMatita}
            onAnnullaModifica={() => setIdeaInModifica(null)}
          />
        </div>
      </section>
    </div>
  );
}
