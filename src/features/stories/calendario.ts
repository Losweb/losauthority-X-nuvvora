/**
 * Calendario delle stories (29/11/2026): le storie di un giorno con la loro data e il loro stato.
 * Nascono dal Piano Stories («Porta nel calendario»). La forma di `storie` e `dopo` è quella
 * del piano (`@stories-forma/forma`).
 */
import { addDays, format, nextMonday, parseISO, startOfWeek } from "date-fns";
import { GIORNI, type Giorno, type GiornoPiano, type RigaDopo, type Storia } from "@stories-forma/forma";

export const STATI_STORIA = ["da_fare", "pronta", "pubblicata"] as const;
export type StatoStoria = (typeof STATI_STORIA)[number];
export const ETICHETTA_STATO_STORIA: Record<StatoStoria, string> = { da_fare: "Da girare", pronta: "Pronta", pubblicata: "Pubblicata" };
export const eStatoStoria = (v: string): v is StatoStoria => (STATI_STORIA as readonly string[]).includes(v);

/** Una riga di `storie_calendario` con i documenti JSON già tipizzati. */
export interface GiornoCalendarioStories {
  id: string;
  cliente_id: string;
  /** "YYYY-MM-DD" */
  data: string;
  titolo: string;
  per: string | null;
  fine: string | null;
  reel: string | null;
  storie: Storia[];
  dopo: RigaDopo[];
  stato: StatoStoria;
  note: string | null;
  piano_id: string | null;
  giorno: Giorno | null;
}

const ISO = "yyyy-MM-dd";

/** Il lunedì proposto per portare un piano nel calendario: quello della settimana in corso se è lunedì, altrimenti il prossimo. */
export function lunediProposto(oggi = new Date()): string {
  return format(oggi.getDay() === 1 ? oggi : nextMonday(oggi), ISO);
}

/** Il lunedì della settimana di una data qualsiasi ("YYYY-MM-DD" → "YYYY-MM-DD"). */
export function lunediDi(data: string): string {
  return format(startOfWeek(parseISO(data), { weekStartsOn: 1 }), ISO);
}

/** La data di un giorno del piano, partendo dal lunedì della settimana scelta. */
export function dataDelGiorno(lunedi: string, giorno: Giorno): string {
  return format(addDays(parseISO(lunedi), GIORNI.indexOf(giorno)), ISO);
}

/** Come si vede un giorno del piano dentro la scheda del calendario. */
export function comeGiornoPiano(g: GiornoCalendarioStories): GiornoPiano {
  return { giorno: g.giorno ?? "lun", titolo: g.titolo, per: g.per ?? "", fine: g.fine ?? "", reel: g.reel ?? undefined, storie: g.storie, dopo: g.dopo };
}
