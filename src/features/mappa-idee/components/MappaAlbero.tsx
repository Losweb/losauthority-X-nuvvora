import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { NOMI_ALLARGATA, NOMI_PROCESSO, type MappaIdee, type ParolaMappa, type PilastroMappa } from "@mappa-forma/forma";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { cn } from "@/lib/utils";

/** Un colore per pilastro (solo il segno: puntino, bordo in alto, sfondo leggero delle parole). */
const COLORI = [
  { punto: "bg-sky-500", bordo: "border-t-sky-500", chip: "bg-sky-500/10 hover:bg-sky-500/20" },
  { punto: "bg-amber-500", bordo: "border-t-amber-500", chip: "bg-amber-500/10 hover:bg-amber-500/20" },
  { punto: "bg-emerald-500", bordo: "border-t-emerald-500", chip: "bg-emerald-500/10 hover:bg-emerald-500/20" },
  { punto: "bg-violet-500", bordo: "border-t-violet-500", chip: "bg-violet-500/10 hover:bg-violet-500/20" },
  { punto: "bg-rose-500", bordo: "border-t-rose-500", chip: "bg-rose-500/10 hover:bg-rose-500/20" },
  { punto: "bg-teal-500", bordo: "border-t-teal-500", chip: "bg-teal-500/10 hover:bg-teal-500/20" },
  { punto: "bg-orange-500", bordo: "border-t-orange-500", chip: "bg-orange-500/10 hover:bg-orange-500/20" },
  { punto: "bg-indigo-500", bordo: "border-t-indigo-500", chip: "bg-indigo-500/10 hover:bg-indigo-500/20" },
] as const;

/** Il link a Idea Script con la parola già nel campo. */
const linkIdea = (testo: string) => `/area/crea-idee?spunto=${encodeURIComponent(testo)}`;

/** Una parola chiave: al clic i sinonimi (come lo dice la gente) e «Crea un'idea» su questa parola. */
function Parola({ p, pilastro, chip }: { p: ParolaMappa; pilastro: string; chip: string }) {
  return (
    <Popover>
      <PopoverTrigger
        className={cn("inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-[13px] leading-snug font-medium text-foreground transition-colors pointer-coarse:min-h-10", chip)}
      >
        {p.k}
        {p.sinonimi.length ? <span className="text-[11px] text-muted-foreground">+{p.sinonimi.length}</span> : null}
      </PopoverTrigger>
      <PopoverContent className="grid w-72 gap-3">
        <div className="grid gap-1">
          <p className="text-[12px] text-muted-foreground">{pilastro}</p>
          <p className="text-[17px] leading-tight font-semibold">{p.k}</p>
        </div>
        {p.sinonimi.length ? (
          <div className="grid gap-1.5">
            <p className="text-[12px] font-medium text-muted-foreground">Come lo dice la gente</p>
            <div className="flex flex-wrap gap-1.5">
              {p.sinonimi.map((s) => (
                <span key={s} className="rounded-full border px-2.5 py-0.5 text-[13px]">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <Link
          to={linkIdea(`Un video su «${p.k}»${p.sinonimi.length ? ` (la gente dice anche: ${p.sinonimi.slice(0, 3).join(", ")})` : ""}`)}
          className="inline-flex items-center gap-1.5 justify-self-start rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-background"
        >
          Crea un'idea su questa parola <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </PopoverContent>
    </Popover>
  );
}

function Elenco({ titolo, voci }: { titolo: string; voci: string[] }) {
  if (!voci.length) return null;
  return (
    <div className="grid gap-1.5">
      <p className="text-[12px] font-semibold text-muted-foreground">{titolo}</p>
      <ul className="grid gap-1 text-[14px] leading-snug">
        {voci.map((v) => (
          <li key={v} className="flex gap-2">
            <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
            {v}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartaPilastro({ p, i }: { p: PilastroMappa; i: number }) {
  const c = COLORI[i % COLORI.length];
  return (
    <article className={cn("relative grid content-start gap-4 rounded-2xl border border-t-4 bg-card p-4 md:p-5", c.bordo)}>
      <header className="grid gap-1">
        <h3 className="flex items-center gap-2 text-[17px] leading-tight font-semibold">
          <span className={cn("size-2.5 shrink-0 rounded-full", c.punto)} aria-hidden />
          {p.nome}
        </h3>
        {p.perche ? <p className="text-[13px] leading-snug text-muted-foreground">{p.perche}</p> : null}
      </header>
      <div className="flex flex-wrap gap-1.5">
        {p.parole.map((x) => (
          <Parola key={x.k} p={x} pilastro={p.nome} chip={c.chip} />
        ))}
      </div>
      {p.problemi.length || p.soluzioni.length ? (
        <div className="grid gap-3 border-t pt-3">
          <Elenco titolo="Problemi (ogni problema è un gancio)" voci={p.problemi} />
          <Elenco titolo="Soluzioni (ogni soluzione è una promessa)" voci={p.soluzioni} />
        </div>
      ) : null}
    </article>
  );
}

/**
 * La mappa di idee disegnata nella pagina (30/11/2026): il centro in alto, una linea che scende e si
 * apre sui pilastri (le carte, un colore ciascuna), sotto i livelli in più come righe che si aprono.
 */
export function MappaAlbero({ m }: { m: MappaIdee }) {
  const allargata = (Object.keys(NOMI_ALLARGATA) as (keyof MappaIdee["allargata"])[]).filter((k) => m.allargata[k].length);
  const processo = (Object.keys(NOMI_PROCESSO) as (keyof MappaIdee["processo"])[]).filter((k) => m.processo[k].length);
  const lr = m.linee_rosse;
  return (
    <div className="grid gap-8">
      {/* Il centro e i rami */}
      <div className="grid justify-items-center">
        <div className="rounded-full bg-foreground px-6 py-3 text-center text-[20px] leading-tight font-semibold text-background shadow-sm md:text-[24px]">{m.centro || "La tua nicchia"}</div>
        <div className="h-6 w-px bg-border" aria-hidden />
        <div className="grid w-full gap-4 md:grid-cols-2 xl:grid-cols-3">
          {m.pilastri.map((p, i) => (
            <CartaPilastro key={p.nome} p={p} i={i} />
          ))}
        </div>
      </div>

      <div className="divide-y rounded-2xl border bg-card px-4 md:px-5">
        {processo.length ? (
          <Dettaglio titolo="Prima, durante, dopo" riassunto="l'esperienza di chi compra" aperto>
            <div className="grid gap-4 md:grid-cols-3">
              {processo.map((k) => (
                <Elenco key={k} titolo={NOMI_PROCESSO[k]} voci={m.processo[k]} />
              ))}
            </div>
          </Dettaglio>
        ) : null}
        {allargata.length ? (
          <Dettaglio titolo="Nicchia allargata" riassunto="per arrivare a più persone">
            <div className="grid gap-4 sm:grid-cols-2">
              {allargata.map((k) => (
                <Elenco key={k} titolo={NOMI_ALLARGATA[k]} voci={m.allargata[k]} />
              ))}
            </div>
          </Dettaglio>
        ) : null}
        {m.storia.length ? (
          <Dettaglio titolo="Storia e casi" riassunto="dopo che la gente ti conosce">
            <Elenco titolo="Cosa puoi raccontare" voci={m.storia} />
          </Dettaglio>
        ) : null}
        {m.differenziatori.length ? (
          <Dettaglio titolo="Cosa ti rende diverso" riassunto={`${m.differenziatori.length} punti`}>
            <Elenco titolo="Differenziatori" voci={m.differenziatori} />
          </Dettaglio>
        ) : null}
        {m.focus || lr.si.length || lr.no.length || lr.negoziabili.length ? (
          <Dettaglio titolo="Focus e linee rosse" riassunto={m.focus ? `focus ${m.focus.tipo}` : undefined}>
            {m.focus ? (
              <p className="text-[14px] leading-relaxed">
                <span className="font-semibold">Focus {m.focus.tipo}.</span> {m.focus.perche}
              </p>
            ) : null}
            <div className="grid gap-4 md:grid-cols-3">
              <Elenco titolo="Si può fare" voci={lr.si} />
              <Elenco titolo="Non si fa" voci={lr.no} />
              <Elenco titolo="Si può trattare" voci={lr.negoziabili.map((x) => `${x.cosa} → ${x.proposta}`)} />
            </div>
          </Dettaglio>
        ) : null}
        {m.da_cercare.length ? (
          <Dettaglio titolo="Da cercare su TikTok e Instagram" riassunto={`${m.da_cercare.length} parole`}>
            <div className="flex flex-wrap gap-1.5">
              {m.da_cercare.map((x) => (
                <a
                  key={x}
                  href={`https://www.tiktok.com/search?q=${encodeURIComponent(x.split("/")[0].trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] hover:bg-surface"
                >
                  <Search className="size-3.5 text-muted-foreground" aria-hidden />
                  {x}
                </a>
              ))}
            </div>
          </Dettaglio>
        ) : null}
      </div>
    </div>
  );
}
