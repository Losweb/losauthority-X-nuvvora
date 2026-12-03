import type { LogicaLaboratorio } from "../types";

/** «La tua logica»: cosa tiene e cosa fa uscire la gente nei TUOI video, scritto da Aura dalle analisi. */
export function BoxLogica({ logica }: { logica: LogicaLaboratorio | null }) {
  const righe = (logica?.testo ?? "")
    .split("\n")
    .map((r) => r.replace(/^[-•\s]+/, "").trim())
    .filter(Boolean);
  return (
    <section className="grid gap-2 rounded-lg bg-muted/60 px-5 py-4" aria-label="La tua logica">
      <h3 className="text-[15px] font-semibold">{logica ? `La tua logica · da ${logica.basata_su} video` : "La tua logica"}</h3>
      {righe.length > 0 ? (
        <ul className="grid gap-1.5 text-[14px] leading-relaxed">
          {righe.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-muted-foreground">Analizza almeno due video e qui trovi cosa funziona per te.</p>
      )}
    </section>
  );
}
