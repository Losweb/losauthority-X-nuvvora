import { Clapperboard } from "lucide-react";
import { COLONNE_FOGLIO, ALTO_FOTOGRAMMA, ETICHETTA_FOTOGRAMMA, LARGO_FOTOGRAMMA } from "../lib/fotogrammi";
import { useCopertina } from "../hooks/useLaboratorio";

/** Il fotogramma della copertina dentro il primo foglio: quello a 1 s (lo 0 è spesso nero o una dissolvenza). */
const CASELLA = 2;
const RIGHE = 2;

const largoFoglio = LARGO_FOTOGRAMMA * COLONNE_FOGLIO;
const altoFoglio = (ALTO_FOTOGRAMMA + ETICHETTA_FOTOGRAMMA) * RIGHE;
const x = (CASELLA % COLONNE_FOGLIO) * LARGO_FOTOGRAMMA;
const y = Math.floor(CASELLA / COLONNE_FOGLIO) * (ALTO_FOTOGRAMMA + ETICHETTA_FOTOGRAMMA) + ETICHETTA_FOTOGRAMMA;

/** Ritaglio del foglio con lo sfondo CSS: dimensione e posizione in percentuale della casella. */
const ritaglio = {
  backgroundSize: `${(largoFoglio / LARGO_FOTOGRAMMA) * 100}% ${(altoFoglio / ALTO_FOTOGRAMMA) * 100}%`,
  backgroundPosition: `${(x / (largoFoglio - LARGO_FOTOGRAMMA)) * 100}% ${(y / (altoFoglio - ALTO_FOTOGRAMMA)) * 100}%`,
};

/**
 * La copertina del reel in 9:16, come negli insights di Instagram. Non c'è un file a parte: si ritaglia dal primo
 * foglio dei fotogrammi che il browser ha già caricato per Aura, così vale anche per i video aggiunti prima.
 */
export function CopertinaVideo({ percorso, titolo }: { percorso: string | null; titolo: string }) {
  const url = useCopertina(percorso);
  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-lg bg-muted">
      {url.data ? (
        <div role="img" aria-label={`Copertina di «${titolo}»`} className="absolute inset-0 bg-no-repeat" style={{ backgroundImage: `url("${url.data}")`, ...ritaglio }} />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-muted-foreground">
          {percorso && url.isLoading ? <span className="size-full animate-pulse bg-muted-foreground/10" /> : <Clapperboard aria-hidden className="size-7" />}
        </div>
      )}
    </div>
  );
}
