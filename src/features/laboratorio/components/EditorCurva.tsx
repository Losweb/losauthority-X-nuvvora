import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { ID_FINE, ID_INIZIO, secondoDi, type PuntoEditor } from "../schema";
import { durataBreve } from "../types";

interface EditorCurvaProps {
  punti: PuntoEditor[];
  onChange: (punti: PuntoEditor[]) => void;
  /** Durata del video letta dal file (null se il file non la dice: la fine si scrive a mano, sul grafico vale 60 s). */
  durata: number | null;
  errore?: string;
}

const L = 44;
const R = 620;
const T = 14;
const B = 228;
const tondo1 = (v: number) => Math.round(v * 10) / 10;

/** Passo delle etichette dell'asse dei secondi. */
const passoAsse = (d: number) => (d <= 20 ? 2 : d <= 60 ? 5 : d <= 120 ? 10 : d <= 300 ? 30 : 60);

/** La rotella sopra una casella numerica cambiava il valore mentre si scorreva la finestra: la casella perde il focus. */
const nienteRotella = (e: WheelEvent<HTMLInputElement>) => e.currentTarget.blur();

/**
 * L'editor della curva di retention (porting del grafico della skill diagnosi-retention). Due punti fissi:
 * l'inizio (0 s → 100 %) e la fine del video (secondo = durata del file, percentuale da scrivere: Wesley, 3 dicembre).
 * In mezzo i punti si aggiungono, si trascinano sul grafico o si scrivono nelle righe. L'asse va da 0 alla fine.
 */
export function EditorCurva({ punti, onChange, durata, errore }: EditorCurvaProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [trascina, setTrascina] = useState<number | null>(null);
  const fine = punti.find((q) => q.id === ID_FINE) ?? { id: ID_FINE, t: durata, p: null };
  const asse = Math.max(1, secondoDi(fine));
  const centrali = punti.filter((q) => q.id !== ID_INIZIO && q.id !== ID_FINE).sort((a, b) => secondoDi(a) - secondoDi(b));
  const conValore = [...punti].filter((q) => q.p !== null).sort((a, b) => secondoDi(a) - secondoDi(b));
  const X = (t: number) => L + ((R - L) * Math.min(t, asse)) / asse;
  const Y = (p: number) => B - ((B - T) * p) / 100;
  const linea = conValore.map((q) => `${X(secondoDi(q))},${Y(q.p!)}`).join(" ");
  const ultimo = conValore[conValore.length - 1];
  const passo = passoAsse(asse);
  const tacche = Array.from({ length: Math.floor(asse / passo) + 1 }, (_, i) => i * passo);

  function cambia(id: number, campo: "t" | "p", grezzo: string) {
    const v = grezzo === "" ? null : Number(grezzo);
    if (v !== null && !Number.isFinite(v)) return;
    onChange(
      punti.map((q) => {
        if (q.id !== id) return q;
        if (campo === "p") return { ...q, p: v === null ? (id === ID_FINE ? null : q.p) : Math.min(100, Math.max(0, Math.round(v))) };
        if (v === null) return id === ID_FINE ? { ...q, t: null } : q;
        return { ...q, t: Math.max(0.5, tondo1(v)) };
      }),
    );
  }

  function aggiungi() {
    const prima = centrali.length ? centrali[centrali.length - 1] : punti.find((q) => q.id === ID_INIZIO)!;
    const da = secondoDi(prima);
    let t = Math.round(da + Math.max(1, (asse - da) / 2));
    while (punti.some((q) => secondoDi(q) === t) && t < asse - 0.5) t += 0.5;
    if (t >= asse) t = Math.max(0.5, tondo1((da + asse) / 2));
    const id = Math.max(0, ...punti.map((q) => q.id)) + 1;
    const base = [...conValore].reverse().find((q) => secondoDi(q) <= t)?.p ?? 100;
    onChange([...punti, { id, t, p: Math.max(0, Math.round(base - 10)) }]);
  }

  function puntoDa(e: PointerEvent<SVGSVGElement>) {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return null;
    const x = ((e.clientX - r.left) * 640) / r.width;
    const y = ((e.clientY - r.top) * 260) / r.height;
    return {
      t: Math.min(asse - 0.5, Math.max(0.5, Math.round(((x - L) / (R - L)) * asse * 2) / 2)),
      p: Math.min(100, Math.max(0, Math.round(((B - y) / (B - T)) * 100))),
    };
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="rounded-lg border border-line bg-card px-2 pt-3 pb-1">
        <svg
          ref={svg}
          viewBox="0 0 640 260"
          className="w-full touch-none select-none"
          role="img"
          aria-label="Curva di retention modificabile"
          onPointerMove={(e) => {
            const d = trascina !== null ? puntoDa(e) : null;
            if (!d || trascina === null) return;
            // la fine si muove solo in alto e in basso: il suo secondo è la durata del video
            onChange(punti.map((q) => (q.id !== trascina ? q : q.id === ID_FINE ? { ...q, p: d.p } : { ...q, ...d })));
          }}
          onPointerUp={() => setTrascina(null)}
          onPointerLeave={() => setTrascina(null)}
        >
          {[0, 25, 50, 75, 100].map((p) => (
            <g key={p}>
              <line x1={L} x2={R} y1={Y(p)} y2={Y(p)} className="stroke-line" strokeWidth={1} />
              <text x={L - 8} y={Y(p) + 4} textAnchor="end" className="fill-muted-foreground text-[12px]">
                {p}%
              </text>
            </g>
          ))}
          {tacche.map((t) => (
            <text key={t} x={X(t)} y={B + 20} textAnchor="middle" className="fill-muted-foreground text-[12px]">
              {t}s
            </text>
          ))}
          {/* dove finisce il video: una riga tratteggiata finché la percentuale non c'è */}
          <line x1={X(asse)} x2={X(asse)} y1={T} y2={B} className="stroke-muted-foreground" strokeWidth={1} strokeDasharray="4 4" />
          {fine.p === null ? (
            <text x={X(asse) - 6} y={T + 12} textAnchor="end" className="fill-muted-foreground text-[12px]">
              Fine
            </text>
          ) : null}
          {conValore.length > 1 ? (
            <>
              <polygon points={`${X(0)},${B} ${linea} ${X(secondoDi(ultimo))},${B}`} className="fill-foreground/8" />
              <polyline points={linea} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </>
          ) : null}
          {conValore.map((q) => (
            <g key={q.id}>
              <circle
                cx={X(secondoDi(q))}
                cy={Y(q.p!)}
                r={q.id === ID_INIZIO ? 5 : 8}
                className={q.id === ID_INIZIO ? "fill-foreground stroke-card" : "cursor-grab fill-foreground stroke-card"}
                strokeWidth={2}
                onPointerDown={(e) => {
                  if (q.id === ID_INIZIO) return;
                  e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                  setTrascina(q.id);
                }}
              />
              {q.id !== ID_INIZIO ? (
                <text x={X(secondoDi(q))} y={Y(q.p!) - 14} textAnchor={q.id === ID_FINE ? "end" : "middle"} className="fill-foreground text-[12px] font-medium">
                  {tondo1(secondoDi(q))}s · {Math.round(q.p!)}%
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      </div>
      <p className="text-[13px] text-muted-foreground">Trascina i punti sul grafico o scrivi i valori qui sotto.</p>

      <ul className="grid divide-y divide-line">
        <li className="flex items-center gap-3 py-2 text-sm">
          <span className="w-24 text-muted-foreground">Inizio</span>
          <span>0 s · 100%</span>
        </li>
        {centrali.map((q) => (
          <li key={q.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground">Secondo</span>
              <Input type="number" inputMode="decimal" step={0.5} min={0.5} value={q.t ?? ""} className="w-24" onWheel={nienteRotella} onChange={(e) => cambia(q.id, "t", e.target.value)} />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-muted-foreground">Percentuale</span>
              <Input type="number" inputMode="numeric" step={1} min={0} max={100} value={q.p ?? ""} className="w-20" onWheel={nienteRotella} onChange={(e) => cambia(q.id, "p", e.target.value)} />
              <span className="text-muted-foreground">%</span>
            </label>
            <Button type="button" size="icon" variant="ghost" className="ml-auto text-muted-foreground" aria-label={`Togli il punto a ${tondo1(secondoDi(q))} secondi`} onClick={() => onChange(punti.filter((z) => z.id !== q.id))}>
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
        <li className="flex flex-wrap items-center gap-2 py-2 text-sm">
          <span className="w-24 text-muted-foreground">Fine</span>
          {durata !== null ? (
            <span className="w-24">{durataBreve(durata)}</span>
          ) : (
            <label className="flex items-center gap-2">
              <span className="sr-only">Secondi del video</span>
              <Input type="number" inputMode="decimal" step={1} min={1} placeholder="60" value={fine.t ?? ""} className="w-24" onWheel={nienteRotella} onChange={(e) => cambia(ID_FINE, "t", e.target.value)} />
              <span className="text-muted-foreground">s</span>
            </label>
          )}
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Percentuale</span>
            <Input type="number" inputMode="numeric" step={1} min={0} max={100} placeholder="?" value={fine.p ?? ""} className="w-20" onWheel={nienteRotella} onChange={(e) => cambia(ID_FINE, "p", e.target.value)} />
            <span className="text-muted-foreground">%</span>
          </label>
        </li>
      </ul>
      <div>
        <Button type="button" variant="outline" size="sm" onClick={aggiungi}>
          <Plus aria-hidden /> Aggiungi punto
        </Button>
      </div>
      {errore ? (
        <p role="alert" className="text-[13px] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
