import { z } from "zod";
import { ESITI, PIATTAFORME } from "./types";

/** Un punto della curva nell'editor (id per React e per il trascinamento; 0 = l'inizio fisso). */
export interface PuntoEditor {
  id: number;
  t: number;
  p: number;
}

/** La curva: almeno un punto oltre l'inizio, mai due punti sullo stesso secondo. */
export const curvaSchema = z
  .array(z.object({ id: z.number(), t: z.number().min(0).max(900), p: z.number().min(0).max(100) }))
  .superRefine((punti, ctx) => {
    if (punti.filter((q) => q.id !== 0).length === 0) {
      ctx.addIssue({ code: "custom", message: "Aggiungi almeno un punto oltre all'inizio." });
      return;
    }
    const secondi = punti.map((q) => Math.round(q.t * 10) / 10);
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

export const NUOVO_VIDEO_INIZIALE: NuovoVideoFormValues = {
  titolo: "",
  piattaforma: "instagram",
  esito: undefined,
  visualizzazioni: "",
  curva: [{ id: 0, t: 0, p: 100 }],
};

/** I campi di ogni passo: «Prosegui» valida solo quelli. */
export const CAMPI_PASSO = [["titolo", "piattaforma"], ["esito", "visualizzazioni"], ["curva"]] as const;

export const visualizzazioniInNumero = (v: string) => (v.trim() === "" ? null : Number(v.replace(/[.\s]/g, "")));
