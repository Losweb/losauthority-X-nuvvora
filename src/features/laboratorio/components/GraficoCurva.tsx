import { retentionA, type PuntoCurva } from "@laboratorio-forma/curva";
import { cn } from "@/lib/utils";

export interface ZonaGrafico {
  da: number;
  a: number;
  /** Numero mostrato nel tondo (lo stesso della carta del momento). */
  numero: number;
  /** true = tratto che ha tenuto (verde), false = tratto dove si è perso (rosso). */
  tenuto: boolean;
}

interface GraficoCurvaProps {
  curva: PuntoCurva[];
  durata: number;
  zone: ZonaGrafico[];
}

const L = 40;
const R = 620;
const T = 22;
const B = 220;

/** La curva del video in sola lettura, con i momenti di Aura ombreggiati e numerati. */
export function GraficoCurva({ curva, durata, zone }: GraficoCurvaProps) {
  // L'asse arriva fin dove la curva è segnata (e i momenti di Aura): oltre non c'è niente da leggere.
  const segnata = Math.max(curva[curva.length - 1]?.t ?? durata, ...zone.map((z) => z.a));
  const asse = Math.max(Math.min(durata, segnata) * (segnata < durata ? 1.1 : 1), 1);
  const X = (t: number) => L + ((R - L) * Math.min(t, asse)) / asse;
  const Y = (p: number) => B - ((B - T) * Math.min(p, 100)) / 100;
  const linea = curva.map((q) => `${X(q.t)},${Y(q.p)}`).join(" ");
  const passo = asse <= 20 ? 2 : asse <= 60 ? 10 : asse <= 120 ? 20 : asse <= 300 ? 60 : 120;
  const tacche = Array.from({ length: Math.floor(asse / passo) + 1 }, (_, i) => i * passo);
  const ultimo = curva[curva.length - 1];

  return (
    <svg viewBox="0 0 640 250" className="w-full" role="img" aria-label="Curva di retention del video con i momenti analizzati">
      {zone.map((z) => (
        <rect key={`z${z.numero}`} x={X(z.da)} y={T} width={Math.max(3, X(z.a) - X(z.da))} height={B - T} className={z.tenuto ? "fill-status-active-soft" : "fill-status-churn-soft"} />
      ))}
      {[0, 50, 100].map((p) => (
        <g key={p}>
          <line x1={L} x2={R} y1={Y(p)} y2={Y(p)} className="stroke-line" strokeWidth={1} />
          <text x={L - 8} y={Y(p) + 4} textAnchor="end" className="fill-muted-foreground text-[12px]">
            {p}%
          </text>
        </g>
      ))}
      {tacche.map((t) => (
        <text key={t} x={X(t)} y={B + 22} textAnchor="middle" className="fill-muted-foreground text-[12px]">
          {t}s
        </text>
      ))}
      {ultimo ? <polygon points={`${X(0)},${B} ${linea} ${X(ultimo.t)},${B}`} className="fill-foreground/6" /> : null}
      <polyline points={linea} fill="none" className="stroke-foreground" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {curva.map((q) => (
        <circle key={`p${q.t}`} cx={X(q.t)} cy={Y(q.p)} r={3.5} className="fill-foreground" />
      ))}
      {zone.map((z) => {
        const cx = X((z.da + z.a) / 2);
        const cy = Math.max(T + 11, Y(retentionA(curva, (z.da + z.a) / 2)) - 18);
        return (
          <g key={`n${z.numero}`}>
            <circle cx={cx} cy={cy} r={11} className={cn(z.tenuto ? "fill-status-active" : "fill-status-churn")} />
            <text x={cx} y={cy + 4} textAnchor="middle" className="fill-background text-[12px] font-semibold">
              {z.numero}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface SparklineProps {
  curva: PuntoCurva[];
  durata: number;
  tono: "verde" | "rosso";
  tratteggiata?: boolean;
}

/** La curva in piccolo nelle righe della lista. */
export function Sparkline({ curva, durata, tono, tratteggiata = false }: SparklineProps) {
  // In piccolo conta la forma: l'asse arriva all'ultimo punto segnato (spesso prima della fine del video).
  const asse = Math.max(Math.min(durata, curva[curva.length - 1]?.t ?? durata), 1);
  const punti = curva.map((q) => `${2 + (q.t / asse) * 92},${3 + (1 - Math.min(q.p, 100) / 100) * 30}`).join(" ");
  return (
    <svg viewBox="0 0 96 36" className="h-9 w-24 shrink-0" aria-hidden>
      <line x1={2} x2={94} y1={33} y2={33} className="stroke-line" strokeWidth={1} />
      <polyline
        points={punti}
        fill="none"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={tratteggiata ? "4 3" : undefined}
        className={tono === "verde" ? "stroke-status-active" : "stroke-status-churn"}
      />
    </svg>
  );
}
