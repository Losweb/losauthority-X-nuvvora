import { RotateCcw } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { formatDateShort } from "@/shared/utils/formatDate";
import { durataBreve, eFermo, ETICHETTA_ESITO, percento, type VideoLaboratorio } from "../types";
import { Sparkline } from "./GraficoCurva";

interface RigaVideoProps {
  video: VideoLaboratorio;
  occupato: boolean;
  onApri: (v: VideoLaboratorio) => void;
  onRiprova: (v: VideoLaboratorio) => void;
}

/** Un video nella lista: la curva in piccolo, titolo, «data · durata · X% a 3 s», esito e stato. */
export function RigaVideo({ video: v, occupato, onApri, onRiprova }: RigaVideoProps) {
  const inCorso = v.stato === "in_corso" && !eFermo(v);
  const daRifare = v.stato === "errore" || v.stato === "bozza" || eFermo(v);
  return (
    <li className="flex items-center gap-2 rounded-lg border border-line bg-card pr-3 transition-shadow hover:shadow-sm">
      <button
        type="button"
        onClick={() => onApri(v)}
        className="flex min-w-0 flex-1 items-center gap-4 rounded-lg py-3 pl-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Sparkline curva={v.curva} durata={v.durata} tono={v.esito === "ha_funzionato" ? "verde" : "rosso"} tratteggiata={inCorso} />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate text-[15px] font-semibold">{v.titolo}</span>
          <span className="truncate text-[13px] text-muted-foreground">
            {formatDateShort(v.creato)} · {durataBreve(v.durata)} · {percento(v.curva, 3)} a 3 s
          </span>
          {inCorso ? (
            <span className="text-[13px] text-muted-foreground" role="status">
              Aura sta guardando il video…
            </span>
          ) : null}
          {daRifare ? <span className="truncate text-[13px] text-danger">{v.errore ?? "L'analisi non è partita."}</span> : null}
          <Badge variant={v.esito === "ha_funzionato" ? "active" : "churn"} className="mt-1 sm:hidden">
            {ETICHETTA_ESITO[v.esito]}
          </Badge>
        </span>
        <Badge variant={v.esito === "ha_funzionato" ? "active" : "churn"} className="max-sm:hidden">
          {ETICHETTA_ESITO[v.esito]}
        </Badge>
      </button>
      {daRifare ? (
        <Button size="sm" variant="outline" disabled={occupato} onClick={() => onRiprova(v)}>
          <RotateCcw aria-hidden /> Riprova
        </Button>
      ) : null}
    </li>
  );
}
