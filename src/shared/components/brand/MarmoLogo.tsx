import { cn } from "@/lib/utils";

interface MarmoLogoProps {
  /** Altezza del marchio in px; la scritta si scala di conseguenza. */
  altezza?: number;
  /** Solo il marchio, senza la scritta. */
  soloMonogramma?: boolean;
  className?: string;
}

/**
 * Logo "UPSCALE" (dal 26/11/2026, prima «Wesley Caicedo») nella riga brand di Seto: il marchio e il nome in
 * maiuscolo spaziato (14/700, letter-spacing .08em). Dal 03/12/2026 il marchio è l'icona dell'app (le barre di
 * crescita che formano la U, `public/icone/`, la stessa della schermata Home) al posto del quadratino con la «U».
 */
export function MarmoLogo({ altezza = 20, soloMonogramma = false, className }: MarmoLogoProps) {
  // L'icona è un disegno (barre), non una lettera: un quarto più grande della vecchia «U» perché si legga.
  const lato = Math.round(altezza * 1.25);
  return (
    <span className={cn("inline-flex items-center gap-2 text-current", className)}>
      <img
        src="/icone/icona-192.png"
        alt=""
        aria-hidden
        width={lato}
        height={lato}
        className="shrink-0 object-cover"
        style={{ width: lato, height: lato, borderRadius: Math.max(5, Math.round(lato * 0.24)) }}
      />
      {soloMonogramma ? null : (
        <span className="font-bold tracking-[0.08em] whitespace-nowrap uppercase" style={{ fontSize: Math.max(12, Math.round(altezza * 0.7)) }}>
          Upscale
        </span>
      )}
    </span>
  );
}
