import { useRef, useState, type PointerEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { PuntoEditor } from "../schema";
import { DURATA_PREDEFINITA } from "../types";

interface EditorCurvaProps {
  punti: PuntoEditor[];
  onChange: (punti: PuntoEditor[]) => void;
  /** Durata del video (null se il file non la dice: l'asse parte da 60 s e si allarga). */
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

/**
 * L'editor della curva di retention (porting del grafico della skill diagnosi-retention): 0 s → 100 % fisso,
 * punti da trascinare sul grafico o da scrivere nelle righe. L'asse va da 0 alla durata del video e si
 * allarga se un punto la supera.
 */
export function EditorCurva({ punti, onChange, durata, errore }: EditorCurvaProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [trascina, setTrascina] = useState<number | null>(null);
  const ordinati = [...punti].sort((a, b) => a.t - b.t);
  const ultimo = ordinati[ordinati.length - 1];
  const asse = Math.max(durata ?? DURATA_PREDEFINITA, Math.ceil(ultimo.t));
  const X = (t: number) => L + ((R - L) * t) / asse;
  const Y = (p: number) => B - ((B - T) * p) / 100;
  const linea = ordinati.map((q) => `${X(q.t)},${Y(q.p)}`).join(" ");
  const passo = passoAsse(asse);
  const tacche = Array.from({ length: Math.floor(asse / passo) + 1 }, (_, i) => i * passo);

  function cambia(id: number, campo: "t" | "p", valore: number) {
    onChange(punti.map((q) => (q.id === id ? { ...q, [campo]: campo === "t" ? Math.max(0.5, tondo1(valore)) : Math.min(100, Math.max(0, Math.round(valore))) } : q)));
  }

  function aggiungi() {
    let t = ultimo.t >= asse ? asse / 2 : Math.min(asse, ultimo.t + Math.max(1, Math.round((asse - ultimo.t) / 3)));
    while (punti.some((q) => q.t === t) && t < asse) t += 0.5;
    const id = Math.max(...punti.map((q) => q.id)) + 1;
    onChange([...punti, { id, t, p: Math.max(0, Math.round(ultimo.p - 10)) }]);
  }

  function puntoDa(e: PointerEvent<SVGSVGElement>) {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return null;
    const x = ((e.clientX - r.left) * 640) / r.width;
    const y = ((e.clientY - r.top) * 260) / r.height;
    return {
      t: Math.min(asse, Math.max(0.5, Math.round(((x - L) / (R - L)) * asse * 2) / 2)),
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
            if (d && trascina !== null) onChange(punti.map((q) => (q.id === trascina ? { ...q, ...d } : q)));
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
          {ordinati.length > 1 ? (
            <>
              <polygon points={`${X(0)},${B} ${linea} ${X(ultimo.t)},${B}`} className="fill-foreground/8" />
              <polyline points={linea} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </>
          ) : null}
          {ordinati.map((q) => (
            <g key={q.id}>
              <circle
                cx={X(q.t)}
                cy={Y(q.p)}
                r={q.id === 0 ? 5 : 8}
                className={q.id === 0 ? "fill-foreground stroke-card" : "cursor-grab fill-foreground stroke-card"}
                strokeWidth={2}
                onPointerDown={(e) => {
                  if (q.id === 0) return;
                  e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                  setTrascina(q.id);
                }}
              />
              {q.id !== 0 ? (
                <text x={X(q.t)} y={Y(q.p) - 14} textAnchor="middle" className="fill-foreground text-[12px] font-medium">
                  {tondo1(q.t)}s · {Math.round(q.p)}%
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      </div>
      <p className="text-[13px] text-muted-foreground">Trascina i punti sul grafico o scrivi i valori qui sotto.</p>

      <ul className="grid divide-y divide-line">
        {ordinati.map((q) =>
          q.id === 0 ? (
            <li key={q.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-24 text-muted-foreground">Inizio</span>
              <span>0 s · 100%</span>
            </li>
          ) : (
            <li key={q.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <label className="flex items-center gap-2">
                <span className="text-muted-foreground">Secondo</span>
                <Input type="number" inputMode="decimal" step={0.5} min={0.5} value={tondo1(q.t)} className="w-24" onChange={(e) => e.target.value !== "" && cambia(q.id, "t", Number(e.target.value))} />
              </label>
              <label className="flex items-center gap-2">
                <span className="text-muted-foreground">Percentuale</span>
                <Input type="number" inputMode="numeric" step={1} min={0} max={100} value={Math.round(q.p)} className="w-20" onChange={(e) => e.target.value !== "" && cambia(q.id, "p", Number(e.target.value))} />
                <span className="text-muted-foreground">%</span>
              </label>
              <Button type="button" size="icon" variant="ghost" className="ml-auto text-muted-foreground" aria-label={`Togli il punto a ${tondo1(q.t)} secondi`} onClick={() => onChange(punti.filter((z) => z.id !== q.id))}>
                <Trash2 aria-hidden />
              </Button>
            </li>
          ),
        )}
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
