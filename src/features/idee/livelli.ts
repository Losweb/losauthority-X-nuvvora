import { Network, Repeat, WandSparkles, type LucideIcon } from "lucide-react";

/**
 * I tre livelli della sezione Idee (30/11/2026, richiesta di Wesley): cliccando «Idee» nel menu si
 * apre una finestra con le tre scelte. Idea Script è il «Crea idee» di prima.
 */
export interface LivelloIdee {
  chiave: "script" | "serie" | "mappa";
  href: string;
  titolo: string;
  /** Il nome sul telefono, dove le tre pastiglie stanno in una riga. */
  corto: string;
  /** Una riga: cosa ci fai. */
  descrizione: string;
  icona: LucideIcon;
}

export const LIVELLI_IDEE: LivelloIdee[] = [
  { chiave: "script", href: "/area/crea-idee", titolo: "Idea Script", corto: "Script", descrizione: "Aura ti propone idee e script pronti per i tuoi prossimi video.", icona: WandSparkles },
  { chiave: "serie", href: "/area/content-series", titolo: "Content Series", corto: "Serie", descrizione: "Serie che si ripetono e arrivano al tuo cliente ideale da angoli diversi.", icona: Repeat },
  { chiave: "mappa", href: "/area/mappa-idee", titolo: "Mappa di idee", corto: "Mappa", descrizione: "Tutti i temi del tuo lavoro e le parole che usa la tua gente.", icona: Network },
];

/** La voce «Idee» del menu è attiva su tutte e tre le pagine. */
export const ePaginaIdee = (pathname: string) => LIVELLI_IDEE.some((l) => pathname === l.href || pathname.startsWith(`${l.href}/`));
