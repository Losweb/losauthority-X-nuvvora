import { useQuery } from "@tanstack/react-query";
import { ExternalLink, GraduationCap, Radio } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

/** «3h», «ieri», «lun» come su Skool. */
function quando(iso: string): string {
  const minuti = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minuti < 60) return `${Math.max(minuti, 1)}m`;
  const ore = Math.round(minuti / 60);
  if (ore < 24) return `${ore}h`;
  const giorni = Math.round(ore / 24);
  return giorni === 1 ? "ieri" : `${giorni}g`;
}

function iniziali(nome: string | null): string {
  return (nome ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/** Un colore stabile per autore, come gli avatar senza foto di Skool. */
const COLORI = ["bg-[#5a7bef]", "bg-[#ef6c5a]", "bg-[#2fa37b]", "bg-[#c06ad8]", "bg-[#f2a93b]", "bg-[#3aa6c9]"];
function colore(nome: string | null): string {
  let h = 0;
  for (const c of nome ?? "") h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORI[h % COLORI.length];
}

const eLive = (titolo: string) => /\blive\b/i.test(titolo);

/**
 * Dashboard del cliente → «Novità su Skool» (01/12/2026), con le card nello stile di Skool:
 *  - le lezioni e le live nuove della classroom (aggiunte negli ultimi 7 giorni: quelle pubblicate dal
 *    gestionale entrano subito, quelle caricate su Skool con la lettura del lunedì);
 *  - i post della community delle ultime 24 ore (funzione `skool-novita`, ogni mattina).
 */
export function NovitaSkool() {
  const { data } = useQuery({
    queryKey: ["skool-novita"],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const settimanaFa = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const [post, lezioni] = await Promise.all([
        supabase.from("skool_novita").select("*").order("pubblicato_il", { ascending: false }).limit(40),
        supabase.from("lezioni").select("id, titolo, corso, url, created_at").eq("attiva", true).gte("created_at", settimanaFa).order("created_at", { ascending: false }).limit(30),
      ]);
      if (post.error) throw post.error;
      if (lezioni.error) throw lezioni.error;
      // I post dell'ultima lettura: quelli usciti nelle 24 ore prima della lettura più recente.
      const righe = post.data ?? [];
      const ultimo = righe[0] ? Date.parse(righe[0].created_at) : 0;
      return {
        post: righe.filter((r) => Date.parse(r.created_at) >= ultimo - 6 * 3_600_000 && Date.parse(r.pubblicato_il) >= ultimo - 24 * 3_600_000),
        lezioni: lezioni.data ?? [],
      };
    },
  });
  const post = data?.post ?? [];
  const lezioni = data?.lezioni ?? [];
  if (post.length === 0 && lezioni.length === 0) return null;

  return (
    <section className="grid gap-4 border-t pt-6" aria-labelledby="novita-skool">
      <h2 id="novita-skool" className="text-[18px] font-bold">
        Novità su Skool
      </h2>

      {lezioni.length > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Nuove lezioni e live · ultimi 7 giorni</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {lezioni.slice(0, 6).map((l) => {
              const live = eLive(l.titolo);
              const contenuto = (
                <>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", live ? "bg-red-500/10 text-red-600" : "bg-[#5a7bef]/10 text-[#5a7bef]")}>
                    {live ? <Radio className="size-5" aria-hidden /> : <GraduationCap className="size-5" aria-hidden />}
                  </span>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
                      {live ? <span className="rounded bg-red-500 px-1.5 py-px text-[10px] text-white">LIVE</span> : <span>NUOVA LEZIONE</span>}
                      <span className="truncate font-normal">{l.corso ?? "Classroom"}</span>
                    </span>
                    <span className="line-clamp-2 text-[14.5px] leading-snug font-semibold">{l.titolo}</span>
                    <span className="text-[12px] text-muted-foreground">Aggiunta {quando(l.created_at) === "ieri" ? "ieri" : `${quando(l.created_at)} fa`}</span>
                  </span>
                </>
              );
              return (
                <li key={l.id}>
                  {l.url ? (
                    <a href={l.url} target="_blank" rel="noreferrer" className="flex items-start gap-3 rounded-xl border bg-card p-3 transition-shadow hover:shadow-md">
                      {contenuto}
                    </a>
                  ) : (
                    <div className="flex items-start gap-3 rounded-xl border bg-card p-3">{contenuto}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {lezioni.length > 6 ? <p className="text-[12.5px] text-muted-foreground">E altre {lezioni.length - 6} nella classroom di Skool.</p> : null}
        </div>
      ) : null}

      {post.length > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Dalla community · ultime 24 ore</h3>
          <ul className="grid gap-3">
            {post.slice(0, 8).map((p) => (
              <li key={p.id}>
                <a href={p.url} target="_blank" rel="noreferrer" className="grid gap-2.5 rounded-xl border bg-card p-4 transition-shadow hover:shadow-md">
                  <span className="flex items-center gap-2.5">
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-white", colore(p.autore))} aria-hidden>
                      {iniziali(p.autore)}
                    </span>
                    <span className="grid min-w-0 leading-tight">
                      <span className="truncate text-[14.5px] font-semibold">{p.autore ?? "Membro della community"}</span>
                      <span className="text-[12.5px] text-muted-foreground">
                        {quando(p.pubblicato_il)}
                        {p.categoria ? ` · ${p.categoria}` : ""}
                        {eLive(p.titolo) ? <span className="ml-1.5 rounded bg-red-500 px-1.5 py-px text-[10px] font-semibold text-white">LIVE</span> : null}
                      </span>
                    </span>
                  </span>
                  <span className="text-[17px] leading-snug font-bold">{p.titolo}</span>
                  {p.anteprima ? <span className="line-clamp-3 text-[14.5px] leading-relaxed text-foreground/80">{p.anteprima}</span> : null}
                  <span className="flex items-center gap-1 text-[12.5px] font-medium text-muted-foreground">
                    Apri su Skool <ExternalLink className="size-3.5" aria-hidden />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
