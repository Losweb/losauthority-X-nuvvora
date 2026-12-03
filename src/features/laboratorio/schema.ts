import { z } from "zod";
import { DURATA_PREDEFINITA, ESITI, PIATTAFORME } from "./types";

/** L'id dei due punti fissi: l'inizio (0 s → 100 %) e la fine del video (secondo = durata, percentuale da scrivere). */
export const ID_INIZIO = 0;
export const ID_FINE = -1;

/**
 * Un punto della curva nell'editor (id per React e per il trascinamento). Solo la fine può avere `t` e `p` vuoti:
 * `t` vuoto finché il file non dice la durata (sul grafico vale 60 s), `p` vuoto finché il cliente non la scrive.
 */
export interface PuntoEditor {
  id: number;
  t: number | null;
  p: number | null;
}

/** Il secondo di un punto sul grafico: la fine senza durata vale 60 s. */
export const secondoDi = (q: PuntoEditor) => q.t ?? DURATA_PREDEFINITA;

/** La curva: inizio e fine fissi, la fine compilata, mai due punti sullo stesso secondo né dopo la fine. */
export const curvaSchema = z
  .array(z.object({ id: z.number(), t: z.number().min(0).max(900).nullable(), p: z.number().min(0).max(100).nullable() }))
  .superRefine((punti, ctx) => {
    const fine = punti.find((q) => q.id === ID_FINE);
    if (!fine || fine.t === null) {
      ctx.addIssue({ code: "custom", message: "Scrivi quanti secondi dura il video." });
      return;
    }
    if (fine.p === null) {
      ctx.addIssue({ code: "custom", message: "Scrivi la percentuale alla fine del video." });
      return;
    }
    if (punti.some((q) => q.id !== ID_FINE && q.id !== ID_INIZIO && (q.t === null || q.p === null))) {
      ctx.addIssue({ code: "custom", message: "Completa secondo e percentuale di ogni punto." });
      return;
    }
    if (punti.some((q) => q.id !== ID_FINE && q.t !== null && q.t >= fine.t!)) {
      ctx.addIssue({ code: "custom", message: "Un punto è oltre la fine del video. Spostalo prima." });
      return;
    }
    const secondi = punti.map((q) => Math.round(secondoDi(q) * 10) / 10);
    if (new Set(secondi).size !== secondi.length) ctx.addIssue({ code: "custom", message: "Due punti sono sullo stesso secondo. Spostane uno." });
  });

export const nuovoVideoSchema = z.object({
  titolo: z.string().trim().min(1, "Scrivi il titolo del video.").max(120, "Massimo 120 caratteri."),
  piattaforma: z.enum(PIATTAFORME),
  esito: z.enum(ESITI, { message: "Scegli com'è andato." }).optional().refine((v) => v !== undefined, "Scegli com'è andato."),
  visualizzazioni: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{1,10}$/.test(v.replace(/[.\s]/g, "")), "Scrivi solo il numero, senza lettere."),
  curva: curvaSchema,
});

export type NuovoVideoFormValues = z.input<typeof nuovoVideoSchema>;

/** Inizio a 100 % e fine del video ancora da compilare (Wesley, 3 dicembre: «un tempo fisso di 0:00 a 100% e uno che indichi la fine»). */
export const CURVA_INIZIALE: PuntoEditor[] = [
  { id: ID_INIZIO, t: 0, p: 100 },
  { id: ID_FINE, t: null, p: null },
];

export const NUOVO_VIDEO_INIZIALE: NuovoVideoFormValues = {
  titolo: "",
  piattaforma: "instagram",
  esito: undefined,
  visualizzazioni: "",
  curva: CURVA_INIZIALE,
};

/** I campi di ogni passo: «Prosegui» valida solo quelli. */
export const CAMPI_PASSO = [["titolo", "piattaforma"], ["esito", "visualizzazioni"], ["curva"]] as const;

export const visualizzazioniInNumero = (v: string) => (v.trim() === "" ? null : Number(v.replace(/[.\s]/g, "")));

/** La curva da mandare: punti in ordine, la fine al secondo della durata. */
export const curvaDaInviare = (punti: PuntoEditor[]) =>
  [...punti].sort((a, b) => secondoDi(a) - secondoDi(b)).map((q) => ({ t: secondoDi(q), p: q.p ?? 0 }));
