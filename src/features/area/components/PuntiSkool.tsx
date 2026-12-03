import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const COMMUNITY_URL = "https://www.skool.com/loscreators";
const numero = (n: number) => n.toLocaleString("it-IT");

interface Premio {
  livello: number;
  titolo: string | null;
  soglia: number;
  premio: string | null;
}

/**
 * Dove sta il cliente sulla linea, in percentuale della larghezza. I traguardi stanno al centro di tre colonne
 * uguali (1/6, 3/6, 5/6), la linea parte da 0 punti a sinistra: ogni tratto si riempie in proporzione ai punti
 * che servono per passare da un traguardo al successivo.
 */
function posizione(punti: number, premi: Premio[]): number {
  const n = premi.length;
  const centro = (i: number) => ((2 * i + 1) / (2 * n)) * 100;
  let da = 0;
  let sogliaDa = 0;
  for (let i = 0; i < n; i++) {
    const a = centro(i);
    if (punti < premi[i].soglia) return da + ((punti - sogliaDa) / (premi[i].soglia - sogliaDa)) * (a - da);
    da = a;
    sogliaDa = premi[i].soglia;
  }
  return centro(n - 1);
}

/**
 * Dashboard del cliente → i premi Skool come una linea con tre traguardi (02/12/2026, Wesley: «visivamente come una
 * time line con i 3 punti da raggiungere, un po' come il percorso; sopra ogni punto scritto il premio, e la barra
 * indica a che punto è e quanti punti»). Punti e livello li legge ogni mattina `skool-punti` (la RLS dà al cliente
 * solo la sua riga); traguardi e premi da `skool_premi`, scritti dal team nella pagina Lezioni. Se il cliente non è
 * abbinato a un membro Skool, la sezione non c'è.
 */
export function PuntiSkool({ clienteId }: { clienteId: string }) {
  const { data } = useQuery({
    queryKey: ["skool-punti", clienteId],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const [punti, premi] = await Promise.all([
        supabase.from("skool_punti").select("punti, livello").eq("cliente_id", clienteId).maybeSingle(),
        supabase.from("skool_premi").select("livello, titolo, soglia, premio").order("livello"),
      ]);
      if (punti.error) throw punti.error;
      if (premi.error) throw premi.error;
      return { io: punti.data, premi: (premi.data ?? []) as Premio[] };
    },
  });
  const io = data?.io;
  const premi = data?.premi ?? [];
  if (!io || premi.length === 0) return null;

  const fatto = (p: Premio) => io.punti >= p.soglia || io.livello >= p.livello;
  const prossimo = premi.find((p) => !fatto(p));
  const quota = posizione(io.punti, premi);

  return (
    <section className="grid gap-5 rounded-2xl border bg-card p-5" aria-labelledby="punti-skool">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="punti-skool" className="text-[17px] font-bold">
          I premi della community
        </h2>
        <p className="text-[13.5px] text-muted-foreground">
          Sei al <span className="font-semibold text-foreground">livello {io.livello}</span> su Skool
        </p>
      </div>

      <div className="grid gap-2">
        {/* Sopra ogni traguardo, il premio. */}
        <ol className="grid grid-cols-3 items-end gap-2" aria-label="I premi">
          {premi.map((p) => (
            <li key={p.livello} className="flex flex-col items-center gap-1 text-center">
              <span className={cn("grid size-7 place-items-center rounded-full", fatto(p) ? "bg-status-active/15 text-status-active" : "bg-amber-500/15 text-amber-600")}>
                <Gift className="size-3.5" aria-hidden />
              </span>
              <span className={cn("line-clamp-4 text-[12px] leading-snug font-semibold sm:text-[13.5px]", !p.premio && "font-normal text-muted-foreground italic")}>
                {p.premio ?? "Premio in arrivo"}
              </span>
            </li>
          ))}
        </ol>

        {/* La linea: piena fino a dove sei, con i tuoi punti sopra. */}
        <div className="relative mt-9 h-9" role="img" aria-label={`${numero(io.punti)} punti${prossimo ? `: ne mancano ${numero(prossimo.soglia - io.punti)} al livello ${prossimo.livello}` : ""}`}>
          <div className="absolute top-1/2 right-[calc(100%/6)] left-0 h-2.5 -translate-y-1/2 rounded-full bg-muted dark:bg-white/10" aria-hidden />
          <div className="absolute top-1/2 left-0 h-2.5 -translate-y-1/2 rounded-full bg-status-active transition-[width] duration-700" style={{ width: `${quota}%` }} aria-hidden />
          <span
            className="absolute -top-8 -translate-x-1/2 rounded-full bg-status-active px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap text-background shadow-sm after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[5px] after:border-t-[5px] after:border-x-transparent after:border-t-status-active"
            style={{ left: `clamp(2.6rem, ${quota}%, calc(100% - 2.6rem))` }}
            aria-hidden
          >
            {numero(io.punti)} punti
          </span>
          {premi.map((p, i) => (
            <span
              key={p.livello}
              aria-hidden
              className={cn(
                "absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[12px] font-bold ring-4 ring-card",
                fatto(p) && "size-8 bg-status-active text-background",
                !fatto(p) && prossimo?.livello === p.livello && "size-9 border-2 border-status-active bg-background text-status-active shadow-md",
                !fatto(p) && prossimo?.livello !== p.livello && "size-8 border-2 border-line-strong bg-background text-muted-foreground",
              )}
              style={{ left: `${((2 * i + 1) / (2 * premi.length)) * 100}%` }}
            >
              {fatto(p) ? <Check className="size-4" strokeWidth={3} /> : p.livello}
            </span>
          ))}
        </div>

        {/* Sotto ogni traguardo: il livello e quanto manca. */}
        <ol className="grid grid-cols-3 gap-2">
          {premi.map((p) => (
            <li key={p.livello} className="grid justify-items-center gap-0.5 text-center leading-tight">
              <span className="text-[12.5px] font-semibold sm:text-[13.5px]">Livello {p.livello}</span>
              {p.titolo ? <span className="text-[11.5px] text-muted-foreground sm:text-[12.5px]">{p.titolo}</span> : null}
              <span className={cn("mt-0.5 text-[11.5px] sm:text-[12.5px]", fatto(p) ? "font-semibold text-status-active" : "text-muted-foreground")}>
                {fatto(p) ? "Sbloccato" : `${numero(p.soglia)} punti`}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="rounded-xl bg-muted/60 px-4 py-3 text-[14px] leading-relaxed">
        {!prossimo ? (
          <>Hai sbloccato tutti i premi. 🏆</>
        ) : (
          <>
            Ti mancano <span className="font-bold tabular-nums">{numero(prossimo.soglia - io.punti)} punti</span> per il livello {prossimo.livello}
            {prossimo.premio ? <> e il suo premio: {prossimo.premio}</> : null}.
          </>
        )}
        <span className="mt-1 block text-[12.5px] text-muted-foreground">
          Su Skool guadagni un punto ogni volta che qualcuno mette «mi piace» a un tuo post o commento. Si aggiorna ogni 3 giorni.{" "}
          <a href={COMMUNITY_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-foreground underline-offset-2 hover:underline">
            Vai alla community <ExternalLink className="size-3" aria-hidden />
          </a>
        </span>
      </p>
    </section>
  );
}
