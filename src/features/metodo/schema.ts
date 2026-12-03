import { z } from "zod";
import { TIPI_PEZZO } from "./types";

export const pezzoSchema = z.object({
  tipo: z.enum(TIPI_PEZZO),
  testo: z.string().trim().min(3, "Scrivi almeno qualche parola.").max(1200, "Massimo 1200 caratteri: se è lungo, dividilo in due pezzi."),
});
export type PezzoFormValues = z.infer<typeof pezzoSchema>;
