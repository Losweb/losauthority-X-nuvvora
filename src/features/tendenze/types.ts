import type { Tables } from "@/integrations/supabase/types";

/**
 * Tendenze della settimana (01/12/2026): video di professionisti più apprezzati della settimana,
 * video scelti da Wesley e argomenti leva (notizie). Escono il sabato alle 19:00.
 */
export type Settimana = Tables<"tendenze_settimane">;
export type VideoTendenza = Tables<"tendenze_video">;
export type Leva = Tables<"tendenze_leve">;
export type Mestiere = Tables<"tendenze_mestieri">;

export const ETICHETTA_CATEGORIA: Record<string, string> = {
  personaggi: "Personaggi",
  giochi: "Videogiochi",
  moda: "Moda",
  politica: "Politica",
  evento: "Evento",
  spettacolo: "Spettacolo",
  cinema_tv: "Film e serie",
  musica: "Musica",
  sport: "Sport",
  cronaca: "Cronaca",
  tecnologia: "Tecnologia",
  economia: "Economia",
  costume: "Costume",
  altro: "Attualità",
};

export const ETICHETTA_STATO_LAVORO: Record<string, string> = {
  da_fare: "da fare",
  in_corso: "in corso",
  angoli: "notizie scelte, angoli in arrivo",
  angoli_in_corso: "Aura scrive gli angoli",
  fatte: "pronti",
  fatti: "pronti",
  errore: "non riusciti",
};

/** «sabato 5 dicembre» */
export function nomeSettimana(settimana: string): string {
  return new Date(`${settimana}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** 12.300 → «12,3 mila»; 1.200.000 → «1,2 mln» */
export function numeroBreve(n: number | null): string | null {
  if (n === null || n === undefined) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("it-IT", { maximumFractionDigits: 1 })} mln`;
  if (n >= 10_000) return `${(n / 1000).toLocaleString("it-IT", { maximumFractionDigits: 1 })} mila`;
  return n.toLocaleString("it-IT");
}

/** Testo per Idea Script quando il cliente vuole rifare un video. */
export function spuntoVideo(v: VideoTendenza): string {
  return [
    `Voglio rifare per il mio mestiere questa idea vista sui social (${v.mestiere ?? "un professionista"}):`,
    v.gancio ? `«${v.gancio}»` : null,
    v.come_rifarlo ? `Come si rifà: ${v.come_rifarlo}` : null,
  ].filter(Boolean).join("\n").slice(0, 500);
}

/** Un angolo di una leva (scritto da Aura nel secondo passaggio). */
export interface AngoloLeva {
  tipo: string;
  idea: string;
  esempio: string;
}

export function angoliDi(l: Leva): AngoloLeva[] {
  return Array.isArray(l.angoli)
    ? (l.angoli as unknown[]).flatMap((a) => {
        if (!a || typeof a !== "object") return [];
        const o = a as Record<string, unknown>;
        return typeof o.idea === "string" && typeof o.esempio === "string" ? [{ tipo: typeof o.tipo === "string" ? o.tipo : "Angolo", idea: o.idea, esempio: o.esempio }] : [];
      })
    : [];
}

/** Testo per Idea Script quando il cliente vuole usare un argomento leva (con l'angolo scelto, se c'è). */
export function spuntoLeva(l: Leva, angolo?: AngoloLeva): string {
  return [
    `Voglio fare un video agganciandomi a questa notizia della settimana: ${l.titolo}.`,
    l.cuore ? `Il cuore: ${l.cuore}` : l.cosa_succede,
    angolo ? `Angolo «${angolo.tipo}»: ${angolo.idea}` : l.come_usarla ? `Idea: ${l.come_usarla}` : null,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 500);
}

/** Il lettore ufficiale della piattaforma da incorporare (niente copie del video), o null. */
export function indirizzoLettore(v: VideoTendenza): string | null {
  if (v.piattaforma === "instagram" && /^[A-Za-z0-9_-]+$/.test(v.codice)) return `https://www.instagram.com/p/${v.codice}/embed/`;
  if (v.piattaforma === "tiktok" && /^\d+$/.test(v.codice)) return `https://www.tiktok.com/embed/v2/${v.codice}`;
  return null;
}
