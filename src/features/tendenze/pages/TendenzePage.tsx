import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, Newspaper, Plus, RotateCcw, Search, Settings2, Trash2 } from "lucide-react";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ErroreCaricamento, SkeletonBlocco, StatoVuoto } from "@/shared/components/layout/StatoCaricamento";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/lib/utils";
import { CardLeva } from "../components/CardLeva";
import { CardVideo } from "../components/CardVideo";
import { LettoreVideo } from "../components/LettoreVideo";
import { MestieriDialog } from "../components/MestieriDialog";
import {
  useAggiungiVideo,
  useAvviaTendenze,
  useEliminaVideo,
  useModificaVideo,
  useNascondiLeva,
  useRiprovaVideo,
  useSettimaneTendenze,
  useTendenzeSettimana,
} from "../hooks/useTendenze";
import { ETICHETTA_STATO_LAVORO, nomeSettimana, type VideoTendenza } from "../types";

/** Il sabato della prossima uscita (oggi se è sabato prima delle 19:00), ora italiana. */
function prossimoSabato(): string {
  const ora = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Rome" }));
  const giorno = ora.getDay(); // 6 = sabato
  const mancano = giorno === 6 ? (ora.getHours() < 19 ? 0 : 7) : (6 - giorno + 7) % 7;
  const d = new Date(ora);
  d.setDate(ora.getDate() + mancano);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Gestionale → Tendenze (01/12/2026): quello che i clienti vedono nella dashboard ogni sabato
 * dalle 19:00. Wesley aggiunge i suoi video, nasconde quello che non gli piace, rifà argomenti o
 * ricerca e cura i mestieri da cercare.
 */
export default function TendenzePage() {
  const prossima = prossimoSabato();
  const settimane = useSettimaneTendenze();
  const [scelta, setScelta] = useState<string | null>(null);
  const settimana = scelta ?? prossima;
  const dati = useTendenzeSettimana(settimana);
  const avvia = useAvviaTendenze();
  const [mestieriAperti, setMestieriAperti] = useState(false);

  const elencoSettimane = Array.from(new Set([prossima, ...(settimane.data ?? []).map((s) => s.settimana)])).sort().reverse();
  const s = dati.data?.settimana;
  const video = dati.data?.video ?? [];
  const leve = dati.data?.leve ?? [];
  const [aperto, setAperto] = useState<VideoTendenza | null>(null);
  const futura = settimana >= prossima;

  return (
    <>
      <PageHeader
        titolo="Tendenze"
        sottotitolo="Video e argomenti leva che i clienti vedono nella dashboard. Escono da soli ogni sabato alle 19:00: qui togli quello che non ti piace e aggiungi i tuoi video."
        azioni={
          <Button variant="outline" onClick={() => setMestieriAperti(true)}>
            <Settings2 aria-hidden />
            Mestieri da cercare
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Settimana">
        {elencoSettimane.map((w) => (
          <Button key={w} size="sm" variant={w === settimana ? "default" : "outline"} aria-pressed={w === settimana} onClick={() => setScelta(w)}>
            {w === prossima ? `Prossima · ${nomeSettimana(w)}` : nomeSettimana(w)}
          </Button>
        ))}
      </div>

      {dati.isLoading ? <SkeletonBlocco altezza="h-64" /> : null}
      {dati.isError ? <ErroreCaricamento /> : null}

      {!dati.isLoading && !dati.isError ? (
        <div className="grid gap-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-3 text-[13.5px]">
            <span>
              {futura ? "Esce" : "Uscita"} <strong>{nomeSettimana(settimana)}</strong> alle 19:00
            </span>
            <Stato etichetta="Argomenti leva" stato={s?.leve_stato ?? "da_fare"} />
            <Stato etichetta="Ricerca video" stato={s?.video_stato ?? "da_fare"} />
            {s?.errore ? <span className="text-destructive">{s.errore}</span> : null}
            <span className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={avvia.isPending || ["in_corso", "angoli", "angoli_in_corso"].includes(s?.leve_stato ?? "")} onClick={() => avvia.mutate({ azione: "leve", settimana })}>
                <Newspaper aria-hidden />
                {leve.length ? "Rifai gli argomenti" : "Scrivi gli argomenti adesso"}
              </Button>
              <Button size="sm" variant="outline" disabled={avvia.isPending || s?.video_stato === "in_corso"} onClick={() => avvia.mutate({ azione: "ricerca", settimana })}>
                <Search aria-hidden />
                {video.some((v) => v.origine === "ricerca") ? "Cerca di nuovo i video" : "Cerca i video adesso"}
              </Button>
            </span>
          </div>

          <section className="grid gap-3" aria-labelledby="video-team">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid gap-1">
                <h2 id="video-team" className="text-[18px] font-bold">Le idee della settimana</h2>
                <p className="text-[13px] text-muted-foreground">I tuoi video, poi i migliori italiani e stranieri della ricerca su Instagram. I video salvati nella cartella «alunni» li porta Claudio il sabato mattina.</p>
              </div>
              {futura ? <AggiungiVideo /> : null}
            </div>
            {video.length === 0 ? (
              <StatoVuoto titolo="Ancora nessun video" testo="La ricerca parte da sola sabato alle 7:00, oppure aggiungi un link qui sopra." />
            ) : (
              <>
                <GruppoVideo titolo="Scelti da te" video={video.filter((v) => v.origine === "wesley")} onGuarda={setAperto} />
                <GruppoVideo titolo="Dall'Italia" video={video.filter((v) => v.origine === "ricerca" && !v.estero)} onGuarda={setAperto} />
                <GruppoVideo titolo="Dall'estero" video={video.filter((v) => v.origine === "ricerca" && v.estero)} onGuarda={setAperto} />
              </>
            )}
          </section>

          <section className="grid gap-3" aria-labelledby="leve-team">
            <h2 id="leve-team" className="text-[18px] font-bold">Argomenti leva della settimana</h2>
            {leve.length === 0 ? (
              <StatoVuoto titolo="Ancora nessun argomento" testo="Aura li scrive da sola sabato alle 7:00, oppure premi «Scrivi gli argomenti adesso»." />
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {leve.map((l, i) => (
                  <CardLeva key={l.id} leva={l} numero={i + 1} azioni={<NascondiLeva id={l.id} nascosta={l.nascosta} />} />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      <MestieriDialog aperto={mestieriAperti} onChiudi={() => setMestieriAperti(false)} />
      <LettoreVideo video={aperto} onChiudi={() => setAperto(null)} />
    </>
  );
}

function GruppoVideo({ titolo, video, onGuarda }: { titolo: string; video: VideoTendenza[]; onGuarda: (v: VideoTendenza) => void }) {
  if (video.length === 0) return null;
  return (
    <div className="grid gap-2">
      <h3 className="text-[14px] font-semibold text-muted-foreground">
        {titolo} · {video.length}
      </h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-3">
        {video.map((v) => (
          <CardVideoTeam key={v.id} video={v} onGuarda={onGuarda} />
        ))}
      </div>
    </div>
  );
}

function Stato({ etichetta, stato }: { etichetta: string; stato: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {stato === "in_corso" || stato.startsWith("angoli") ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <span className={cn("size-2 rounded-full", stato === "errore" ? "bg-destructive" : stato === "da_fare" ? "bg-muted-foreground/40" : "bg-emerald-500")} aria-hidden />}
      {etichetta}: {ETICHETTA_STATO_LAVORO[stato] ?? stato}
    </span>
  );
}

function AggiungiVideo() {
  const aggiungi = useAggiungiVideo();
  const [url, setUrl] = useState("");
  const valido = /(instagram\.com|tiktok\.com)\//i.test(url);
  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    aggiungi.mutate(url.trim(), { onSuccess: () => setUrl("") });
  };
  return (
    <form onSubmit={invia} className="flex w-full gap-2 sm:w-auto">
      <Input aria-label="Link del video" placeholder="Incolla il link di Instagram o TikTok" value={url} onChange={(e) => setUrl(e.target.value)} className="min-w-0 flex-1 sm:w-80 sm:flex-none" />
      <Button type="submit" disabled={!valido || aggiungi.isPending}>
        <Plus aria-hidden />
        Aggiungi
      </Button>
    </form>
  );
}

function CardVideoTeam({ video, onGuarda }: { video: VideoTendenza; onGuarda: (v: VideoTendenza) => void }) {
  const modifica = useModificaVideo();
  const riprova = useRiprovaVideo();
  const elimina = useEliminaVideo();
  if (video.stato === "da_leggere" || video.stato === "errore") {
    return (
      <article className="grid content-start gap-2 rounded-2xl border border-dashed bg-card p-4 text-[13.5px]">
        <p className="break-all text-muted-foreground">{video.url}</p>
        {video.stato === "da_leggere" ? (
          <p className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Aura sta leggendo il video…
          </p>
        ) : (
          <>
            <p className="text-destructive">{video.errore ?? "Video non letto."}</p>
            <Button size="sm" variant="outline" className="justify-self-start" onClick={() => riprova.mutate(video.id)}>
              <RotateCcw aria-hidden />
              Riprova
            </Button>
          </>
        )}
        <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => elimina.mutate(video.id)}>
          <Trash2 aria-hidden />
          Togli
        </Button>
      </article>
    );
  }
  return (
    <CardVideo
      video={video}
      onGuarda={onGuarda}
      azioni={
        <>
          <Button size="sm" variant="ghost" onClick={() => modifica.mutate({ id: video.id, nascosto: !video.nascosto })}>
            {video.nascosto ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
            {video.nascosto ? "Mostra ai clienti" : "Nascondi"}
          </Button>
          {video.origine === "wesley" ? (
            <Button size="sm" variant="ghost" onClick={() => elimina.mutate(video.id)}>
              <Trash2 aria-hidden />
              Togli
            </Button>
          ) : null}
          {video.stato === "scartato" ? <span className="text-[12px] text-muted-foreground">Scartato</span> : null}
        </>
      }
    />
  );
}

function NascondiLeva({ id, nascosta }: { id: string; nascosta: boolean }) {
  const nascondi = useNascondiLeva();
  return (
    <Button size="sm" variant="ghost" onClick={() => nascondi.mutate({ id, nascosta: !nascosta })}>
      {nascosta ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
      {nascosta ? "Mostra ai clienti" : "Nascondi"}
    </Button>
  );
}
