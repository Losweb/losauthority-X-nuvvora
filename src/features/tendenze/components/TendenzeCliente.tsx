import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { useSettimaneCliente, useTendenzeCliente } from "../hooks/useTendenze";
import { nomeSettimana, type VideoTendenza } from "../types";
import { CardVideo } from "./CardVideo";
import { LettoreVideo } from "./LettoreVideo";

/** «sab 5 dic» */
function breve(settimana: string): string {
  return new Date(`${settimana}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * Area cliente → Tendenze (`/area/tendenze`): i video della settimana (gli argomenti leva hanno la loro
 * pagina, `/area/leve`, dal 01/12/2026) (01/12/2026): video dall'Italia, dall'estero e
 * argomenti leva. Escono il sabato alle 19:00; il cliente sfoglia le ultime 4 settimane (le più vecchie
 * si cancellano da sole). Prima della prima uscita la sezione non c'è.
 */
export function SceltaSettimana({ elenco, scelta, onScegli }: { elenco: { settimana: string }[]; scelta: string; onScegli: (s: string) => void }) {
  if (elenco.length <= 1) return <p className="text-[13.5px] text-muted-foreground">Uscite {nomeSettimana(scelta)}.</p>;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Settimana">
      {elenco.map((w, i) => (
        <Button key={w.settimana} size="sm" variant={w.settimana === scelta ? "default" : "outline"} aria-pressed={w.settimana === scelta} onClick={() => onScegli(w.settimana)}>
          {i === 0 ? `Questa settimana · ${breve(w.settimana)}` : breve(w.settimana)}
        </Button>
      ))}
    </div>
  );
}

export function TendenzeCliente() {
  const settimane = useSettimaneCliente();
  const [scelta, setScelta] = useState<string | null>(null);
  const elenco = settimane.data ?? [];
  const settimana = elenco.find((w) => w.settimana === scelta) ?? elenco[0] ?? null;
  const { data } = useTendenzeCliente(settimana);
  const [aperto, setAperto] = useState<VideoTendenza | null>(null);
  if (!settimana) return null;

  const video = data?.video ?? [];
  const italia = video.filter((v) => !v.estero);
  const estero = video.filter((v) => v.estero);

  return (
    <>
      <SceltaSettimana elenco={elenco} scelta={settimana.settimana} onScegli={setScelta} />
      {italia.length > 0 ? (
        <RigaVideo id="idee-italia" titolo="Dall'Italia" testo="I video di professionisti italiani con più «mi piace», scelti da Wesley e da Aura." video={italia} onGuarda={setAperto} />
      ) : null}
      {estero.length > 0 ? (
        <RigaVideo id="idee-estero" titolo="Dall'estero: idee che in Italia non si vedono ancora" testo="I reel stranieri più apprezzati. Guarda l'idea: Aura ti spiega come rifarla in italiano per il tuo lavoro." video={estero} onGuarda={setAperto} />
      ) : null}
      <LettoreVideo video={aperto} onChiudi={() => setAperto(null)} />
    </>
  );
}

function RigaVideo({ id, titolo, testo, video, onGuarda }: { id: string; titolo: string; testo: string; video: VideoTendenza[]; onGuarda: (v: VideoTendenza) => void }) {
  return (
    <section className="grid gap-3" aria-labelledby={id}>
      <div className="grid gap-1">
        <h2 id={id} className="text-[20px] font-bold">
          {titolo}
        </h2>
        <p className="text-[13.5px] text-muted-foreground">{testo}</p>
        <p className="text-[12px] text-muted-foreground">I video appartengono ai loro autori: usali come ispirazione, non copiarli.</p>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {video.map((v) => (
          <CardVideo key={v.id} video={v} onGuarda={onGuarda} conRifai className="w-[min(86vw,340px)] shrink-0 snap-start" />
        ))}
      </div>
    </section>
  );
}
