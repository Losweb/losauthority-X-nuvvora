import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { MAX_NOME, MAX_PAROLA, MAX_PAROLE, MAX_PILASTRI, NOMI_ALLARGATA, NOMI_PROCESSO, type MappaIdee, type ParolaMappa, type PilastroMappa } from "@mappa-forma/forma";
import { puoiAggiungereSotto, type ModificaMappa } from "../modifica";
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
 * La mappa con i rami (da md in su): il centro in mezzo, i pilastri divisi a destra e a sinistra, le
 * parole chiave come foglie e, dalle parole, i rami che aggiunge il cliente (più livelli). Le coordinate
 * sono calcolate qui (niente librerie): le linee sono un SVG sotto i nodi HTML, che restano testo vero e
 * cliccabile. La larghezza cresce con i livelli; il disegno si scala per stare nella pagina (sotto il 72%
 * non si rimpicciolisce più e la mappa scorre di lato).
 * ---------------------------------------------------------------------------------------------- */
const LARGO_CENTRO = 200;
const LARGO_PILASTRO = 176;
const DIST_PILASTRO = 250; // dal centro al centro del pilastro
const STACCO = 44; // dal pilastro alle sue parole
const STACCO_FIGLI = 40; // da una parola ai suoi rami
const RIGA = 36; // altezza di una foglia
const SPAZIO = 30; // tra due pilastri dello stesso lato
const MARGINE = 28;
const BORDO = 48; // spazio ai lati per i «+»
const SCALA_MIN = 0.72;

/** Una foglia disegnata: dove sta (distanza dal centro del suo bordo interno), quanto è larga, da dove parte il suo ramo. */
interface Foglia {
  p: ParolaMappa;
  ramo: number;
  percorso: number[];
  lato: 1 | -1;
  dentro: number;
  largo: number;
  y: number;
  padre: { x: number; y: number };
  etichetta: string;
}

interface Nodo {
  p: PilastroMappa;
  i: number;
  lato: 1 | -1;
  y: number;
}

/** Misura il testo di una foglia come lo disegna il browser (stesso carattere della pagina). */
function misuratore(): (p: ParolaMappa) => number {
  const ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  const famiglia = typeof document !== "undefined" ? getComputedStyle(document.body).fontFamily : "sans-serif";
  const larghezza = (t: string, font: string) => {
    if (!ctx) return t.length * 7.2;
    ctx.font = font;
    return ctx.measureText(t).width;
  };
  return (p) => Math.ceil(larghezza(p.k, `500 13px ${famiglia}`) + (p.sinonimi.length ? larghezza(`+${p.sinonimi.length}`, `400 11px ${famiglia}`) + 4 : 0) + 26);
}

const altezzaParola = (p: ParolaMappa): number => (p.figli?.length ? Math.max(RIGA, p.figli.reduce((n, f) => n + altezzaParola(f), 0)) : RIGA);
const altezzaPilastro = (p: PilastroMappa) => Math.max(2 * RIGA, p.parole.reduce((n, f) => n + altezzaParola(f), 0));

function disponi(m: MappaIdee, misura: (p: ParolaMappa) => number) {
  // I pilastri si dividono tra destra e sinistra tenendo i due lati alti uguali; un ramo aggiunto
  // a mano con il «+» di un lato resta da quel lato.
  const lati: Record<1 | -1, number[]> = { 1: [], [-1]: [] };
  const peso: Record<1 | -1, number> = { 1: 0, [-1]: 0 };
  m.pilastri.forEach((p, i) => {
    const lato: 1 | -1 = p.lato === "dx" ? 1 : p.lato === "sx" ? -1 : peso[1] <= peso[-1] ? 1 : -1;
    lati[lato].push(i);
    peso[lato] += altezzaPilastro(p) + SPAZIO;
  });
  const altezza = Math.max(peso[1], peso[-1], 2 * RIGA + SPAZIO) - SPAZIO + MARGINE * 2;
  const nodi: Nodo[] = [];
  const foglie: Foglia[] = [];
  const esterno = DIST_PILASTRO + LARGO_PILASTRO / 2;
  // Quanto si allunga ogni lato: il centro si sposta verso il lato più corto, così non resta spazio vuoto.
  const estensione: Record<1 | -1, number> = { 1: esterno + STACCO, [-1]: esterno + STACCO };

  const metti = (lista: ParolaMappa[], ramo: number, base: number[], lato: 1 | -1, cima: number, alto: number, dentro: number, padre: { x: number; y: number }, etichetta: string) => {
    const totale = lista.reduce((n, f) => n + altezzaParola(f), 0);
    let y = cima + (alto - totale) / 2;
    lista.forEach((p, k) => {
      const h = altezzaParola(p);
      const largo = misura(p);
      const centro = y + h / 2;
      const percorso = [...base, k];
      foglie.push({ p, ramo, percorso, lato, dentro, largo, y: centro, padre, etichetta });
      estensione[lato] = Math.max(estensione[lato], dentro + largo);
      if (p.figli?.length) metti(p.figli, ramo, percorso, lato, y, h, dentro + largo + STACCO_FIGLI, { x: dentro + largo, y: centro }, `${etichetta} › ${p.k}`);
      y += h;
    });
  };

  for (const lato of [1, -1] as const) {
    let y = (altezza - Math.max(peso[lato] - SPAZIO, 0)) / 2;
    for (const i of lati[lato]) {
      const p = m.pilastri[i];
      const h = altezzaPilastro(p);
      nodi.push({ p, i, lato, y: y + h / 2 });
      metti(p.parole, i, [], lato, y, h, esterno + STACCO, { x: esterno, y: y + h / 2 }, p.nome);
      y += h + SPAZIO;
    }
  }
  return { nodi, foglie, altezza, larghezza: estensione[1] + estensione[-1] + 2 * BORDO, centro: estensione[-1] + BORDO };
}

/** Curva morbida da (x1,y1) a (x2,y2), che parte e arriva in orizzontale. */
const curva = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
};

function MappaRami({ m, onModifica, sempre }: { m: MappaIdee } & PropsModifica) {
  const fuori = useRef<HTMLDivElement>(null);
  const [spazio, setSpazio] = useState(1200);
  useLayoutEffect(() => {
    const el = fuori.current;
    if (!el) return;
    const misura = () => setSpazio(el.clientWidth);
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { nodi, foglie, altezza, larghezza: L, centro: CX } = useMemo(() => disponi(m, misuratore()), [m]);
  const scala = Math.max(SCALA_MIN, Math.min(1, spazio / L));
  const cy = altezza / 2;
  const puoi = !!onModifica;
  const altriRami = m.pilastri.length < MAX_PILASTRI;

  return (
    <div ref={fuori} className="w-full min-w-0 overflow-x-auto [scrollbar-width:thin]">
      <div className="relative" style={{ width: L * scala, height: altezza * scala }}>
        <div className="absolute top-0 left-0 origin-top-left" style={{ width: L, height: altezza, transform: `scale(${scala})` }}>
          <svg className="pointer-events-none absolute inset-0" width={L} height={altezza} aria-hidden fill="none">
            {nodi.map((n) => {
              const px = CX + n.lato * DIST_PILASTRO;
              return (
                // I rami si disegnano entrando (stessa animazione delle linee del Cervello).
                <path
                  key={`r${n.i}`}
                  className={cn(colore(n.i).ramo, "marmo-cervello-linea")}
                  d={curva(CX + n.lato * (LARGO_CENTRO / 2), cy, px - n.lato * (LARGO_PILASTRO / 2), n.y)}
                  strokeWidth={3}
                  strokeLinecap="round"
                  pathLength={1}
                  style={{ animationDelay: `${n.i * 90}ms` }}
                />
              );
            })}
            {foglie.map((f, j) => (
              <path
                key={`f${f.ramo}-${f.percorso.join(".")}`}
                className={cn(colore(f.ramo).ramo, "marmo-cervello-linea")}
                d={curva(CX + f.lato * f.padre.x, f.padre.y, CX + f.lato * f.dentro, f.y)}
                strokeWidth={f.percorso.length > 1 ? 1.25 : 1.5}
                strokeLinecap="round"
                opacity={f.percorso.length > 1 ? 0.45 : 0.55}
                pathLength={1}
                style={{ animationDelay: `${300 + Math.min(j, 40) * 20}ms` }}
              />
            ))}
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

          {/* I pilastri: al clic perché, problemi e soluzioni; matita nell'angolo, «+» sul lato esterno. */}
          {nodi.map((n) => {
            const c = colore(n.i);
            return (
              <div key={`p${n.i}-${n.p.nome}`} className="group absolute" style={{ left: CX + n.lato * DIST_PILASTRO, top: n.y, width: LARGO_PILASTRO, transform: "translate(-50%, -50%)" }}>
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
                        onAggiungi={(t) => onModifica({ tipo: "aggiungi-parola", ramo: n.i, percorso: [], testo: t })}
                        className={cn("absolute top-1/2 -translate-y-1/2", n.lato === 1 ? "-right-[34px]" : "-left-[34px]")}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            );
          })}

          {/* Le foglie (parole e i loro rami): matita nell'angolo, «+» sul lato esterno per un ramo da qui. */}
          {foglie.map((f) => {
            const c = colore(f.ramo);
            const figli = f.p.figli?.length ?? 0;
            const sotto = puoi && puoiAggiungereSotto(f.percorso, figli);
            return (
              <div
                key={`w${f.ramo}-${f.percorso.join(".")}-${f.p.k}`}
                className="group absolute"
                style={{ left: CX + f.lato * f.dentro, top: f.y, width: f.largo, transform: f.lato === 1 ? "translate(0, -50%)" : "translate(-100%, -50%)" }}
              >
                <Parola p={f.p} pilastro={f.etichetta} c={c} className={cn("w-full justify-center", f.percorso.length > 1 && "bg-card ring-1 ring-border")} />
                {puoi ? (
                  <>
                    <Matita
                      etichetta="La parola"
                      valore={f.p.k}
                      max={MAX_PAROLA}
                      sempre={sempre}
                      className="size-5 -top-2.5 -right-2.5"
                      onSalva={(t) => onModifica({ tipo: "rinomina-parola", ramo: f.ramo, percorso: f.percorso, testo: t })}
                      onElimina={() => onModifica({ tipo: "elimina-parola", ramo: f.ramo, percorso: f.percorso })}
                      eliminaTesto={figli ? `Si cancellano anche i suoi ${figli} rami.` : undefined}
                      onAggiungiSotto={sotto ? (t) => onModifica({ tipo: "aggiungi-parola", ramo: f.ramo, percorso: f.percorso, testo: t }) : undefined}
                    />
                    {sotto ? (
                      <Piu
                        etichetta={`Nuovo ramo da «${f.p.k}»`}
                        max={MAX_PAROLA}
                        sempre={sempre}
                        onAggiungi={(t) => onModifica({ tipo: "aggiungi-parola", ramo: f.ramo, percorso: f.percorso, testo: t })}
                        className={cn("absolute top-1/2 size-5 -translate-y-1/2", f.lato === 1 ? "-right-[30px]" : "-left-[30px]")}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Sul telefono la mappa diventa un albero verticale compatto: il centro in alto, un tronco a sinistra
 * da cui esce un ramo per pilastro, e dal pilastro le foglie; le parole con dei rami li hanno sotto,
 * rientrati. Problemi e soluzioni si aprono al tocco del pilastro. In «Modifica» compaiono le matite
 * (con «Ramo da qui»), «+ parola» in fondo a ogni pilastro e «+ Aggiungi un ramo» in fondo.
 * ---------------------------------------------------------------------------------------------- */
function FogliaTelefono({ p, ramo, percorso, etichetta, c, onModifica, modifica }: { p: ParolaMappa; ramo: number; percorso: number[]; etichetta: string; c: Colore; onModifica?: (m: ModificaMappa) => void; modifica: boolean }) {
  const figli = p.figli?.length ?? 0;
  return (
    <div className="group relative">
      {/* In «Modifica» la parola lascia spazio alla matita a destra. */}
      <Parola p={p} pilastro={etichetta} c={c} className={cn("h-7 px-2.5 text-[12.5px] pointer-coarse:h-8", percorso.length > 1 && "bg-card ring-1 ring-border", modifica && "pr-6")} />
      {modifica && onModifica ? (
        <Matita
          etichetta="La parola"
          valore={p.k}
          max={MAX_PAROLA}
          sempre
          className="top-1/2 -right-1.5 size-6 -translate-y-1/2 pointer-coarse:size-6"
          onSalva={(t) => onModifica({ tipo: "rinomina-parola", ramo, percorso, testo: t })}
          onElimina={() => onModifica({ tipo: "elimina-parola", ramo, percorso })}
          eliminaTesto={figli ? `Si cancellano anche i suoi ${figli} rami.` : undefined}
          onAggiungiSotto={puoiAggiungereSotto(percorso, figli) ? (t) => onModifica({ tipo: "aggiungi-parola", ramo, percorso, testo: t }) : undefined}
        />
      ) : null}
    </div>
  );
}

/** Le parole di un livello: quelle senza rami in fila, quelle con i rami con il loro sotto-albero. */
function ParoleTelefono({ parole, ramo, base, etichetta, c, onModifica, modifica }: { parole: ParolaMappa[]; ramo: number; base: number[]; etichetta: string; c: Colore; onModifica?: (m: ModificaMappa) => void; modifica: boolean }) {
  const gruppi: { conFigli: boolean; voci: { p: ParolaMappa; k: number }[] }[] = [];
  parole.forEach((p, k) => {
    const conFigli = !!p.figli?.length;
    const ultimo = gruppi[gruppi.length - 1];
    if (!conFigli && ultimo && !ultimo.conFigli) ultimo.voci.push({ p, k });
    else gruppi.push({ conFigli, voci: [{ p, k }] });
  });
  return (
    <>
      {gruppi.map((g, gi) =>
        g.conFigli ? (
          <div key={gi} className="grid w-full gap-1.5">
            <div className="justify-self-start">
              <FogliaTelefono p={g.voci[0].p} ramo={ramo} percorso={[...base, g.voci[0].k]} etichetta={etichetta} c={c} onModifica={onModifica} modifica={modifica} />
            </div>
            <div className={cn("ml-3 flex flex-wrap gap-1.5 border-l-2 border-border py-0.5 pl-3", modifica && "gap-2.5")}>
              <ParoleTelefono
                parole={g.voci[0].p.figli ?? []}
                ramo={ramo}
                base={[...base, g.voci[0].k]}
                etichetta={`${etichetta} › ${g.voci[0].p.k}`}
                c={c}
                onModifica={onModifica}
                modifica={modifica}
              />
            </div>
          </div>
        ) : (
          g.voci.map(({ p, k }) => <FogliaTelefono key={`${k}-${p.k}`} p={p} ramo={ramo} percorso={[...base, k]} etichetta={etichetta} c={c} onModifica={onModifica} modifica={modifica} />)
        ),
      )}
    </>
  );
}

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
              <div className={cn("ml-2 flex flex-wrap gap-1.5 border-l-2 border-dashed border-border py-0.5 pl-3", modifica && "gap-2.5")}>
                <ParoleTelefono parole={p.parole} ramo={i} base={[]} etichetta={p.nome} c={c} onModifica={onModifica} modifica={modifica} />
                {modifica && p.parole.length < MAX_PAROLE ? (
                  <Piu etichetta="Nuova parola" max={MAX_PAROLA} sempre onAggiungi={(t) => onModifica({ tipo: "aggiungi-parola", ramo: i, percorso: [], testo: t })}>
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
    <div className="grid min-w-0 gap-6 md:gap-8">
      {/* min-w-0: una mappa larga scorre dentro il suo riquadro invece di allargare la pagina. */}
      <div className={cn("hidden min-w-0 rounded-2xl border bg-card px-6 py-4 md:block", modifica && "border-dashed border-foreground/30")}>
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
