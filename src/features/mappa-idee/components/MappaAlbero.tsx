import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { MAX_NOME, MAX_PAROLA, MAX_PAROLE, MAX_PILASTRI, NOMI_ALLARGATA, NOMI_PROCESSO, type MappaIdee, type ParolaMappa, type PilastroMappa } from "@mappa-forma/forma";
import type { ModificaMappa } from "../modifica";
import { Matita, Piu } from "./Modifiche";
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
      <PopoverContent className="grid w-60 gap-2.5 p-3">
        <div className="grid gap-0.5">
          <p className="text-[11px] text-muted-foreground">{pilastro}</p>
          <p className="text-[14px] leading-tight font-semibold">{p.k}</p>
        </div>
        {p.sinonimi.length ? (
          <div className="grid gap-1">
            <p className="text-[11px] font-medium text-muted-foreground">Come lo dice la gente</p>
            <div className="flex flex-wrap gap-1">
              {p.sinonimi.map((s) => (
                <span key={s} className="rounded-full border px-2 py-0.5 text-[12px]">
                  {s}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <Link
          to={linkIdea(`Un video su «${p.k}»${p.sinonimi.length ? ` (la gente dice anche: ${p.sinonimi.slice(0, 3).join(", ")})` : ""}`)}
          className="inline-flex items-center gap-1 justify-self-start rounded-full bg-foreground px-3 py-1 text-[12px] font-medium text-background"
        >
          Crea un'idea <ArrowRight className="size-3" aria-hidden />
        </Link>
      </PopoverContent>
    </Popover>
  );
}

function Elenco({ titolo, voci, piccolo = false }: { titolo: string; voci: string[]; piccolo?: boolean }) {
  if (!voci.length) return null;
  return (
    <div className={cn("grid", piccolo ? "gap-1" : "gap-1.5")}>
      <p className={cn("font-semibold text-muted-foreground", piccolo ? "text-[11px]" : "text-[12px]")}>{titolo}</p>
      <ul className={cn("grid gap-1 leading-snug", piccolo ? "text-[12.5px]" : "text-[14px]")}>
        {voci.map((v) => (
          <li key={v} className="flex gap-2">
            <span className="mt-[0.5em] size-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
            {v}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Il contenuto di un pilastro (perché, problemi, soluzioni): nel riquadrino del ramo e nell'albero del telefono. */
function DentroPilastro({ p }: { p: PilastroMappa }) {
  if (!p.perche && !p.problemi.length && !p.soluzioni.length) return <p className="text-[12.5px] text-muted-foreground">Ramo aggiunto da te: ancora niente problemi e soluzioni.</p>;
  return (
    <div className="grid gap-2.5">
      {p.perche ? <p className="text-[12.5px] leading-snug text-muted-foreground">{p.perche}</p> : null}
      <Elenco piccolo titolo="Problemi (ogni problema è un gancio)" voci={p.problemi} />
      <Elenco piccolo titolo="Soluzioni (ogni soluzione è una promessa)" voci={p.soluzioni} />
    </div>
  );
}

/** Le correzioni a mano: chi può modificare riceve `onModifica`; `sempre` = modalità «Modifica» accesa. */
interface PropsModifica {
  onModifica?: (c: ModificaMappa) => void;
  sempre: boolean;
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
const MARGINE = 28;

interface Nodo {
  p: PilastroMappa;
  i: number;
  lato: 1 | -1;
  y: number;
  foglie: number[];
}

function disponi(m: MappaIdee): { nodi: Nodo[]; altezza: number } {
  // I pilastri si dividono tra destra e sinistra tenendo i due lati alti uguali; un ramo aggiunto
  // a mano con il «+» di un lato resta da quel lato.
  const alt = (p: PilastroMappa) => Math.max(p.parole.length, 2) * RIGA;
  const lati: Record<1 | -1, number[]> = { 1: [], [-1]: [] };
  const peso: Record<1 | -1, number> = { 1: 0, [-1]: 0 };
  m.pilastri.forEach((p, i) => {
    const lato: 1 | -1 = p.lato === "dx" ? 1 : p.lato === "sx" ? -1 : peso[1] <= peso[-1] ? 1 : -1;
    lati[lato].push(i);
    peso[lato] += alt(p) + SPAZIO;
  });
  const altezza = Math.max(peso[1], peso[-1], 2 * RIGA + SPAZIO) - SPAZIO + MARGINE * 2;
  const nodi: Nodo[] = [];
  for (const lato of [1, -1] as const) {
    let y = (altezza - Math.max(peso[lato] - SPAZIO, 0)) / 2;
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

function MappaRami({ m, onModifica, sempre }: { m: MappaIdee } & PropsModifica) {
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
  const puoi = !!onModifica;
  const altriRami = m.pilastri.length < MAX_PILASTRI;

  return (
    <div ref={fuori} className="relative w-full" style={{ height: altezza * scala }}>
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
              <g key={`${n.i}-${n.p.nome}`} className={c.ramo}>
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

        {/* Il centro, con la matita e un «+» per lato (aggiunge un ramo da quella parte). */}
        <div className="group absolute" style={{ left: CX, top: cy, width: LARGO_CENTRO, transform: "translate(-50%, -50%)" }}>
          <div className="grid place-items-center rounded-full bg-foreground px-5 py-3 text-center text-[20px] leading-tight font-semibold text-background shadow-md">{m.centro || "La tua nicchia"}</div>
          {puoi ? (
            <>
              <Matita etichetta="Il centro della mappa" valore={m.centro} max={MAX_NOME} sempre={sempre} onSalva={(t) => onModifica({ tipo: "centro", testo: t })} />
              {altriRami
                ? ([-1, 1] as const).map((lato) => (
                    <Piu
                      key={lato}
                      etichetta="Nuovo ramo"
                      max={MAX_NOME}
                      sempre={sempre}
                      onAggiungi={(t) => onModifica({ tipo: "aggiungi-ramo", testo: t, lato: lato === 1 ? "dx" : "sx" })}
                      className={cn("absolute top-1/2 -translate-y-1/2", lato === 1 ? "-right-9" : "-left-9")}
                    />
                  ))
                : null}
            </>
          ) : null}
        </div>

        {nodi.map((n) => {
          const c = colore(n.i);
          const px = CX + n.lato * DIST_PILASTRO;
          const bordo = px + n.lato * (LARGO_PILASTRO / 2);
          const xFoglia = bordo + n.lato * STACCO_FOGLIE;
          return (
            <div key={`${n.i}-${n.p.nome}`}>
              {/* Il pilastro: al clic perché, problemi e soluzioni; matita nell'angolo, «+» sul lato esterno. */}
              <div className="group absolute" style={{ left: px, top: n.y, width: LARGO_PILASTRO, transform: "translate(-50%, -50%)" }}>
                <Popover>
                  <PopoverTrigger className={cn("grid min-h-11 w-full place-items-center rounded-2xl border-2 bg-card px-3 py-2 text-center text-[14px] leading-tight font-semibold shadow-sm transition-shadow hover:shadow-md", c.nodo)}>
                    {n.p.nome}
                  </PopoverTrigger>
                  <PopoverContent className="grid w-64 gap-2 p-3">
                    <p className="flex items-center gap-2 text-[14px] font-semibold">
                      <span className={cn("size-2 rounded-full", c.punto)} aria-hidden />
                      {n.p.nome}
                    </p>
                    <DentroPilastro p={n.p} />
                  </PopoverContent>
                </Popover>
                {puoi ? (
                  <>
                    <Matita
                      etichetta="Il nome del ramo"
                      valore={n.p.nome}
                      max={MAX_NOME}
                      sempre={sempre}
                      onSalva={(t) => onModifica({ tipo: "rinomina-ramo", ramo: n.i, testo: t })}
                      onElimina={() => onModifica({ tipo: "elimina-ramo", ramo: n.i })}
                      eliminaTesto={n.p.parole.length ? `Si cancellano anche le sue ${n.p.parole.length} parole.` : undefined}
                    />
                    {n.p.parole.length < MAX_PAROLE ? (
                      <Piu
                        etichetta="Nuova parola"
                        max={MAX_PAROLA}
                        sempre={sempre}
                        onAggiungi={(t) => onModifica({ tipo: "aggiungi-parola", ramo: n.i, testo: t })}
                        className={cn("absolute top-1/2 -translate-y-1/2", n.lato === 1 ? "-right-[34px]" : "-left-[34px]")}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
              {n.p.parole.map((x, k) => (
                <div key={x.k} className="group absolute" style={{ left: xFoglia, top: n.foglie[k], transform: n.lato === 1 ? "translate(0, -50%)" : "translate(-100%, -50%)" }}>
                  <Parola p={x} pilastro={n.p.nome} c={c} />
                  {puoi ? (
                    <Matita
                      etichetta="La parola"
                      valore={x.k}
                      max={MAX_PAROLA}
                      sempre={sempre}
                      className="size-5 -top-2.5 -right-2.5"
                      onSalva={(t) => onModifica({ tipo: "rinomina-parola", ramo: n.i, parola: k, testo: t })}
                      onElimina={() => onModifica({ tipo: "elimina-parola", ramo: n.i, parola: k })}
                    />
                  ) : null}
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
 * Sul telefono la mappa diventa un albero verticale compatto: il centro in alto, un tronco a sinistra
 * da cui esce un ramo per pilastro, e dal pilastro le foglie. Problemi e soluzioni si aprono al tocco.
 * In «Modifica» compaiono le matite, «+ parola» in fondo a ogni ramo e «+ Aggiungi un ramo» in fondo.
 * ---------------------------------------------------------------------------------------------- */
function AlberoVerticale({ m, onModifica, sempre }: { m: MappaIdee } & PropsModifica) {
  const modifica = !!onModifica && sempre;
  return (
    <div>
      <div className="group relative inline-block">
        <div className="rounded-full bg-foreground px-4 py-2 text-[16px] leading-tight font-semibold text-background shadow-sm">{m.centro || "La tua nicchia"}</div>
        {modifica ? <Matita etichetta="Il centro della mappa" valore={m.centro} max={MAX_NOME} sempre onSalva={(t) => onModifica({ tipo: "centro", testo: t })} /> : null}
      </div>
      <ul className="ml-4 grid gap-4 border-l-2 border-border pt-4">
        {m.pilastri.map((p, i) => {
          const c = colore(i);
          return (
            <li key={`${i}-${p.nome}`} className="relative grid gap-2 pl-4">
              {/* il ramo dal tronco al pilastro */}
              <span className={cn("absolute top-[17px] left-0 h-0.5 w-4", c.punto)} aria-hidden />
              <div className="group relative justify-self-start">
                <details className="group/ramo">
                  <summary className={cn("flex cursor-pointer list-none items-center gap-1.5 rounded-xl border-2 bg-card px-2.5 py-1.5 text-[14px] leading-tight font-semibold [&::-webkit-details-marker]:hidden", c.nodo)}>
                    {p.nome}
                    <span className="text-[11px] font-normal text-muted-foreground transition-transform group-open/ramo:rotate-180" aria-hidden>
                      ⌄
                    </span>
                  </summary>
                  <div className="mt-2 max-w-[300px] rounded-xl border bg-card p-3">
                    <DentroPilastro p={p} />
                  </div>
                </details>
                {modifica ? (
                  <Matita
                    etichetta="Il nome del ramo"
                    valore={p.nome}
                    max={MAX_NOME}
                    sempre
                    onSalva={(t) => onModifica({ tipo: "rinomina-ramo", ramo: i, testo: t })}
                    onElimina={() => onModifica({ tipo: "elimina-ramo", ramo: i })}
                    eliminaTesto={p.parole.length ? `Si cancellano anche le sue ${p.parole.length} parole.` : undefined}
                  />
                ) : null}
              </div>
              <div className={cn("ml-2 flex flex-wrap gap-1.5 border-l-2 border-dashed border-border py-0.5 pl-3", modifica && "gap-2.5 pt-2")}>
                {p.parole.map((x, k) => (
                  <div key={x.k} className="group relative">
                    {/* In «Modifica» la parola lascia spazio alla matita a destra. */}
                    <Parola p={x} pilastro={p.nome} c={c} className={cn("h-7 px-2.5 text-[12.5px] pointer-coarse:h-8", modifica && "pr-6")} />
                    {modifica ? (
                      <Matita
                        etichetta="La parola"
                        valore={x.k}
                        max={MAX_PAROLA}
                        sempre
                        className="top-1/2 -right-1.5 size-6 -translate-y-1/2 pointer-coarse:size-6"
                        onSalva={(t) => onModifica({ tipo: "rinomina-parola", ramo: i, parola: k, testo: t })}
                        onElimina={() => onModifica({ tipo: "elimina-parola", ramo: i, parola: k })}
                      />
                    ) : null}
                  </div>
                ))}
                {modifica && p.parole.length < MAX_PAROLE ? (
                  <Piu etichetta="Nuova parola" max={MAX_PAROLA} sempre onAggiungi={(t) => onModifica({ tipo: "aggiungi-parola", ramo: i, testo: t })}>
                    <span className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed px-2.5 text-[12.5px] text-muted-foreground">+ parola</span>
                  </Piu>
                ) : null}
              </div>
            </li>
          );
        })}
        {modifica && m.pilastri.length < MAX_PILASTRI ? (
          <li className="relative pl-4">
            <span className="absolute top-[17px] left-0 h-0.5 w-4 bg-border" aria-hidden />
            <Piu etichetta="Nuovo ramo" max={MAX_NOME} sempre onAggiungi={(t) => onModifica({ tipo: "aggiungi-ramo", testo: t, lato: "dx" })}>
              <span className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-dashed px-3 text-[13px] font-medium text-muted-foreground">+ Aggiungi un ramo</span>
            </Piu>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/**
 * La mappa di idee disegnata nella pagina (30/11/2026; con i rami su richiesta di Wesley, «una mappa
 * visiva, con rami», poi modificabile a mano: matita nell'angolo dei box, «+» sul lato): da md la mappa
 * mentale (`MappaRami`), sul telefono l'albero verticale; sotto, i livelli in più come righe che si aprono.
 */
export function MappaAlbero({ m, onModifica, modifica = false }: { m: MappaIdee; onModifica?: (c: ModificaMappa) => void; modifica?: boolean }) {
  const allargata = (Object.keys(NOMI_ALLARGATA) as (keyof MappaIdee["allargata"])[]).filter((k) => m.allargata[k].length);
  const processo = (Object.keys(NOMI_PROCESSO) as (keyof MappaIdee["processo"])[]).filter((k) => m.processo[k].length);
  const lr = m.linee_rosse;
  return (
    <div className="grid gap-6 md:gap-8">
      <div className={cn("hidden rounded-2xl border bg-card px-12 py-4 md:block", modifica && "border-dashed border-foreground/30")}>
        <MappaRami m={m} onModifica={onModifica} sempre={modifica} />
      </div>
      <div className="md:hidden">
        <AlberoVerticale m={m} onModifica={onModifica} sempre={modifica} />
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
