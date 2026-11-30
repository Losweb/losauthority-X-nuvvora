import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { NOMI_ALLARGATA, NOMI_PROCESSO, type MappaIdee, type ParolaMappa, type PilastroMappa } from "@mappa-forma/forma";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { cn } from "@/lib/utils";

/** Un colore per pilastro: il ramo, il puntino, lo sfondo leggero delle foglie. */
const COLORI = [
  { punto: "bg-sky-500", ramo: "stroke-sky-500", nodo: "border-sky-500", chip: "bg-sky-500/10 hover:bg-sky-500/20" },
  { punto: "bg-amber-500", ramo: "stroke-amber-500", nodo: "border-amber-500", chip: "bg-amber-500/10 hover:bg-amber-500/20" },
  { punto: "bg-emerald-500", ramo: "stroke-emerald-500", nodo: "border-emerald-500", chip: "bg-emerald-500/10 hover:bg-emerald-500/20" },
  { punto: "bg-violet-500", ramo: "stroke-violet-500", nodo: "border-violet-500", chip: "bg-violet-500/10 hover:bg-violet-500/20" },
  { punto: "bg-rose-500", ramo: "stroke-rose-500", nodo: "border-rose-500", chip: "bg-rose-500/10 hover:bg-rose-500/20" },
  { punto: "bg-teal-500", ramo: "stroke-teal-500", nodo: "border-teal-500", chip: "bg-teal-500/10 hover:bg-teal-500/20" },
  { punto: "bg-orange-500", ramo: "stroke-orange-500", nodo: "border-orange-500", chip: "bg-orange-500/10 hover:bg-orange-500/20" },
  { punto: "bg-indigo-500", ramo: "stroke-indigo-500", nodo: "border-indigo-500", chip: "bg-indigo-500/10 hover:bg-indigo-500/20" },
] as const;
type Colore = (typeof COLORI)[number];
const colore = (i: number): Colore => COLORI[i % COLORI.length];

/** Il link a Idea Script con la parola già nel campo. */
const linkIdea = (testo: string) => `/area/crea-idee?spunto=${encodeURIComponent(testo)}`;

/** Una parola chiave (foglia): al clic i sinonimi (come lo dice la gente) e «Crea un'idea» su questa parola. */
function Parola({ p, pilastro, c, className }: { p: ParolaMappa; pilastro: string; c: Colore; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger
        className={cn("inline-flex h-7 items-center gap-1 rounded-full px-3 text-[13px] leading-none font-medium whitespace-nowrap text-foreground transition-colors pointer-coarse:h-9", c.chip, className)}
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

/** Il contenuto di un pilastro (perché, problemi, soluzioni): nel popover del ramo e nell'albero del telefono. */
function DentroPilastro({ p }: { p: PilastroMappa }) {
  return (
    <div className="grid gap-3">
      {p.perche ? <p className="text-[13px] leading-snug text-muted-foreground">{p.perche}</p> : null}
      <Elenco titolo="Problemi (ogni problema è un gancio)" voci={p.problemi} />
      <Elenco titolo="Soluzioni (ogni soluzione è una promessa)" voci={p.soluzioni} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * La mappa con i rami (da md in su): il centro in mezzo, i pilastri divisi a destra e a sinistra,
 * le parole chiave come foglie. Le coordinate sono calcolate qui (niente librerie): le linee sono un
 * SVG sotto i nodi HTML, che restano testo vero e cliccabile. Il disegno si scala per stare nella pagina.
 * ---------------------------------------------------------------------------------------------- */
const L = 1200; // larghezza del disegno
const CX = L / 2;
const LARGO_CENTRO = 200;
const LARGO_PILASTRO = 176;
const DIST_PILASTRO = 250; // dal centro al centro del pilastro
const STACCO_FOGLIE = 44; // dal bordo del pilastro all'inizio delle foglie
const RIGA = 36; // altezza di una foglia
const SPAZIO = 30; // tra due pilastri dello stesso lato
const MARGINE = 24;

interface Nodo {
  p: PilastroMappa;
  i: number;
  lato: 1 | -1;
  y: number;
  foglie: number[];
}

function disponi(m: MappaIdee): { nodi: Nodo[]; altezza: number } {
  // I pilastri si dividono tra destra e sinistra tenendo i due lati alti uguali.
  const alt = (p: PilastroMappa) => Math.max(p.parole.length, 2) * RIGA;
  const lati: { 1: number[]; [-1]: number[] } = { 1: [], [-1]: [] };
  const peso = { 1: 0, [-1]: 0 } as Record<1 | -1, number>;
  m.pilastri.forEach((p, i) => {
    const lato: 1 | -1 = peso[1] <= peso[-1] ? 1 : -1;
    lati[lato].push(i);
    peso[lato] += alt(p) + SPAZIO;
  });
  const altezza = Math.max(peso[1], peso[-1]) - SPAZIO + MARGINE * 2;
  const nodi: Nodo[] = [];
  for (const lato of [1, -1] as const) {
    let y = (altezza - (peso[lato] - SPAZIO)) / 2;
    for (const i of lati[lato]) {
      const p = m.pilastri[i];
      const h = alt(p);
      const inizio = y + (h - p.parole.length * RIGA) / 2;
      nodi.push({ p, i, lato, y: y + h / 2, foglie: p.parole.map((_, k) => inizio + k * RIGA + RIGA / 2) });
      y += h + SPAZIO;
    }
  }
  return { nodi, altezza };
}

/** Curva morbida da (x1,y1) a (x2,y2), che parte e arriva in orizzontale. */
const curva = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
};

function MappaRami({ m }: { m: MappaIdee }) {
  const fuori = useRef<HTMLDivElement>(null);
  const [scala, setScala] = useState(1);
  useLayoutEffect(() => {
    const el = fuori.current;
    if (!el) return;
    const misura = () => setScala(Math.min(1, el.clientWidth / L));
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { nodi, altezza } = disponi(m);
  const cy = altezza / 2;

  return (
    <div ref={fuori} className="relative w-full overflow-hidden" style={{ height: altezza * scala }}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: L, height: altezza, transform: `scale(${scala})` }}>
        <svg className="pointer-events-none absolute inset-0" width={L} height={altezza} aria-hidden fill="none">
          {nodi.map((n) => {
            const c = colore(n.i);
            const px = CX + n.lato * DIST_PILASTRO;
            const daCentro = CX + n.lato * (LARGO_CENTRO / 2);
            const versoPilastro = px - n.lato * (LARGO_PILASTRO / 2);
            const bordo = px + n.lato * (LARGO_PILASTRO / 2);
            const xFoglia = bordo + n.lato * STACCO_FOGLIE;
            return (
              // I rami si disegnano entrando (stessa animazione delle linee del Cervello): prima il ramo, poi le foglie.
              <g key={n.p.nome} className={c.ramo}>
                <path d={curva(daCentro, cy, versoPilastro, n.y)} strokeWidth={3} strokeLinecap="round" pathLength={1} className="marmo-cervello-linea" style={{ animationDelay: `${n.i * 90}ms` }} />
                {n.foglie.map((fy, k) => (
                  <path
                    key={k}
                    d={curva(bordo, n.y, xFoglia, fy)}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    opacity={0.55}
                    pathLength={1}
                    className="marmo-cervello-linea"
                    style={{ animationDelay: `${300 + n.i * 90 + k * 25}ms` }}
                  />
                ))}
              </g>
            );
          })}
        </svg>

        {/* Il centro */}
        <div
          className="absolute grid place-items-center rounded-full bg-foreground px-5 py-3 text-center text-[20px] leading-tight font-semibold text-background shadow-md"
          style={{ left: CX, top: cy, width: LARGO_CENTRO, transform: "translate(-50%, -50%)" }}
        >
          {m.centro || "La tua nicchia"}
        </div>

        {nodi.map((n) => {
          const c = colore(n.i);
          const px = CX + n.lato * DIST_PILASTRO;
          const bordo = px + n.lato * (LARGO_PILASTRO / 2);
          const xFoglia = bordo + n.lato * STACCO_FOGLIE;
          return (
            <div key={n.p.nome}>
              {/* Il pilastro: al clic perché, problemi e soluzioni. */}
              <Popover>
                <PopoverTrigger
                  className={cn("absolute grid min-h-11 place-items-center rounded-2xl border-2 bg-card px-3 py-2 text-center text-[14px] leading-tight font-semibold shadow-sm transition-shadow hover:shadow-md", c.nodo)}
                  style={{ left: px, top: n.y, width: LARGO_PILASTRO, transform: "translate(-50%, -50%)" }}
                >
                  {n.p.nome}
                </PopoverTrigger>
                <PopoverContent className="grid w-80 gap-2">
                  <p className="flex items-center gap-2 text-[16px] font-semibold">
                    <span className={cn("size-2.5 rounded-full", c.punto)} aria-hidden />
                    {n.p.nome}
                  </p>
                  <DentroPilastro p={n.p} />
                </PopoverContent>
              </Popover>
              {n.p.parole.map((x, k) => (
                <div key={x.k} className="absolute" style={{ left: xFoglia, top: n.foglie[k], transform: n.lato === 1 ? "translate(0, -50%)" : "translate(-100%, -50%)" }}>
                  <Parola p={x} pilastro={n.p.nome} c={c} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Sul telefono la mappa diventa un albero verticale: il centro in alto, un tronco a sinistra da cui
 * esce un ramo per pilastro, e dal pilastro le foglie. Problemi e soluzioni si aprono sotto.
 * ---------------------------------------------------------------------------------------------- */
function AlberoVerticale({ m }: { m: MappaIdee }) {
  return (
    <div className="grid gap-0">
      <div className="justify-self-start rounded-full bg-foreground px-5 py-2.5 text-[18px] leading-tight font-semibold text-background shadow-sm">{m.centro || "La tua nicchia"}</div>
      <ul className="relative ml-5 grid gap-5 border-l-2 border-border pt-5 pb-1">
        {m.pilastri.map((p, i) => {
          const c = colore(i);
          return (
            <li key={p.nome} className="relative grid gap-2.5 pl-6">
              {/* il ramo dal tronco al pilastro */}
              <span className="absolute top-5 -left-0.5 h-0.5 w-5 bg-border" aria-hidden />
              <p className={cn("justify-self-start rounded-2xl border-2 bg-card px-3 py-2 text-[15px] leading-tight font-semibold", c.nodo)}>{p.nome}</p>
              <div className="ml-3 flex flex-wrap gap-1.5 border-l-2 border-dashed border-border py-1 pl-4">
                {p.parole.map((x) => (
                  <Parola key={x.k} p={x} pilastro={p.nome} c={c} />
                ))}
              </div>
              {p.perche || p.problemi.length || p.soluzioni.length ? (
                <details className="group ml-3 rounded-xl border bg-card px-3 py-2">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center text-[13px] font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
                    Problemi e soluzioni <span className="ml-auto transition-transform group-open:rotate-180">⌄</span>
                  </summary>
                  <div className="pt-2 pb-1">
                    <DentroPilastro p={p} />
                  </div>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * La mappa di idee disegnata nella pagina (30/11/2026; con i rami su richiesta di Wesley, «una mappa
 * visiva, con rami»): da md la mappa mentale (`MappaRami`), sul telefono l'albero verticale; sotto,
 * i livelli in più come righe che si aprono.
 */
export function MappaAlbero({ m }: { m: MappaIdee }) {
  const allargata = (Object.keys(NOMI_ALLARGATA) as (keyof MappaIdee["allargata"])[]).filter((k) => m.allargata[k].length);
  const processo = (Object.keys(NOMI_PROCESSO) as (keyof MappaIdee["processo"])[]).filter((k) => m.processo[k].length);
  const lr = m.linee_rosse;
  return (
    <div className="grid gap-8">
      <div className="hidden rounded-2xl border bg-card p-4 md:block">
        <MappaRami m={m} />
      </div>
      <div className="md:hidden">
        <AlberoVerticale m={m} />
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
