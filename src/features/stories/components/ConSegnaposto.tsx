/**
 * Un testo delle storie con i segnaposto in evidenza (29/11/2026): le parti tra parentesi quadre
 * ([risultato vero], [cosa è venuto fuori dalla call]) le completa il cliente prima di pubblicare.
 * Colori fissi: compare anche dentro l'anteprima del telefono, che ha colori suoi.
 */
export function ConSegnaposto({ testo }: { testo: string }) {
  const parti = testo.split(/(\[[^\]\n]{2,80}\])/g);
  if (parti.length === 1) return <>{testo}</>;
  return (
    <>
      {parti.map((p, i) =>
        /^\[[^\]\n]{2,80}\]$/.test(p) ? (
          <mark key={i} title="Da completare" className="rounded-sm bg-amber-200 px-0.5 text-neutral-900 underline decoration-amber-700 decoration-dashed underline-offset-2">
            {p}
          </mark>
        ) : (
          p
        ),
      )}
    </>
  );
}
